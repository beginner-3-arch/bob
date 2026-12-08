// Lumi Desktop — Tauri 2 main entry
// Spec 01: Shell Overlay — window placement, setPanelSize, global shortcut, tray
// Spec 10: AI Hint Engine — llm_hint command, hint_memory SQLite, clear_lumi_memory

use tauri::{
    App, AppHandle, Manager, Runtime, WebviewWindow,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

// ── Demo / seeded-day state ──────────────────────────────────────────────────
//
// Parsed once at startup from CLI args (--seeded-day YYYY-MM-DD).
// Stored in Tauri managed state so the `get_demo_config` command can read it.

#[derive(Debug, Clone, serde::Serialize)]
pub struct DemoConfig {
    /// ISO date string (YYYY-MM-DD) when --seeded-day is set, otherwise null.
    pub seeded_day: Option<String>,
    /// True when --scripted CLI flag is passed (forces prototype seed answers).
    pub scripted: bool,
}

fn parse_seeded_day() -> Option<String> {
    let args: Vec<String> = std::env::args().collect();
    let mut iter = args.iter().peekable();
    while let Some(arg) = iter.next() {
        if arg == "--seeded-day" {
            if let Some(val) = iter.next() {
                return Some(val.clone());
            }
        }
        // also support --seeded-day=YYYY-MM-DD
        if let Some(val) = arg.strip_prefix("--seeded-day=") {
            return Some(val.to_string());
        }
    }
    None
}

fn parse_scripted_flag() -> bool {
    std::env::args().any(|arg| arg == "--scripted")
}

// ── Window panel state sizes (spec 01 + spec 11 + spec 18) ──────────────────
//
// minimized  : 200×34
// compact    : 420×42
// listening  : 420×120
// panel      : 780×344 overlay (760×312 inner, 16px top padding)
// onboarding : 640×760

#[derive(Debug, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PanelState {
    Minimized,
    Compact,
    Listening,
    Panel,
    Onboarding,
}

struct WindowSize {
    width: u32,
    height: u32,
}

fn size_for_state(state: &PanelState) -> WindowSize {
    match state {
        PanelState::Minimized   => WindowSize { width: 200,  height: 34  },
        PanelState::Compact     => WindowSize { width: 420,  height: 42  },
        PanelState::Listening   => WindowSize { width: 420,  height: 120 },
        PanelState::Panel       => WindowSize { width: 780,  height: 344 },
        PanelState::Onboarding  => WindowSize { width: 640,  height: 760 },
    }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/// Reposition the window to the top-center of the primary monitor.
/// macOS: square top edge mates with notch geometry.
/// Windows: 8px gap from the top edge (pill style).
fn reposition_top_center<R: Runtime>(window: &WebviewWindow<R>, w: u32, h: u32) {
    if let Some(monitor) = window.current_monitor().ok().flatten() {
        let screen_size = monitor.size();
        let scale = monitor.scale_factor();

        let logical_screen_w = screen_size.width as f64 / scale;

        let x = ((logical_screen_w - w as f64) / 2.0) as i32;

        #[cfg(target_os = "windows")]
        let y: i32 = 8; // pill offset

        #[cfg(not(target_os = "windows"))]
        let y: i32 = 0; // notch flush with top

        let _ = window.set_position(tauri::LogicalPosition::new(x, y));
    }
}

// ── Spec 10: LLM config ──────────────────────────────────────────────────────

/// llm.json file schema (host-owned, gitignored, lives in apps/hermes-skill/).
/// Falls back to env vars LLM_BASE_URL / LLM_MODEL / LLM_API_KEY.
#[derive(Debug, Deserialize, Default)]
struct LlmConfig {
    base_url: Option<String>,
    model:    Option<String>,
    api_key:  Option<String>,
    /// If true, always return scripted seed answer (dev/demo override).
    #[serde(default)]
    scripted: bool,
}

fn load_llm_config(app: &AppHandle) -> LlmConfig {
    // 1. Try app config dir (tauri resolves per-platform)
    let mut cfg_path: Option<PathBuf> = None;
    if let Ok(config_dir) = app.path().app_config_dir() {
        let p = config_dir.join("llm.json");
        if p.exists() { cfg_path = Some(p); }
    }
    // 2. Try hermes-skill folder next to binary (dev convenience)
    if cfg_path.is_none() {
        if let Ok(exe) = std::env::current_exe() {
            // Walk up to workspace root (up to 5 levels)
            let mut dir = exe.parent().map(|p| p.to_path_buf());
            for _ in 0..6 {
                if let Some(d) = &dir {
                    let p = d.join("apps").join("hermes-skill").join("llm.json");
                    if p.exists() { cfg_path = Some(p); break; }
                    dir = d.parent().map(|p| p.to_path_buf());
                }
            }
        }
    }

    let mut cfg = LlmConfig::default();
    if let Some(path) = cfg_path {
        if let Ok(raw) = std::fs::read_to_string(&path) {
            cfg = serde_json::from_str(&raw).unwrap_or_default();
        }
    }

    // Env vars & CLI flags override file (spec 10 §Config host-owned)
    if let Ok(v) = std::env::var("LLM_BASE_URL") { cfg.base_url = Some(v); }
    if let Ok(v) = std::env::var("LLM_MODEL")    { cfg.model    = Some(v); }
    if let Ok(v) = std::env::var("LLM_API_KEY")  { cfg.api_key  = Some(v); }
    if std::env::var("LLM_SCRIPTED").as_deref() == Ok("1") || parse_scripted_flag() {
        cfg.scripted = true;
    }

    cfg
}

// ── Spec 10: request / response types ───────────────────────────────────────

#[derive(Debug, Deserialize)]
pub struct LlmHintTask {
    pub course: Option<String>,
    pub title:  Option<String>,
    pub topic:  Option<String>,
    pub due:    Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct LlmHintPersona {
    pub tags:  Vec<String>,
    pub plans: Vec<String>,
    pub lang:  String,
}

#[derive(Debug, Deserialize)]
pub struct LlmHintScreen {
    pub source:    Option<String>,
    pub file_name: Option<String>,
    pub language:  Option<String>,
    pub start_line: Option<u32>,
    pub end_line:   Option<u32>,
    pub text:       Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct HintResponse {
    pub intent:     String,
    pub read:       String,
    pub hint:       String,
    pub line:       Option<u32>,
    pub actions:    Vec<String>,
    pub switch_tab: Option<String>,
}

// ── Spec 10: seed answers (scripted / fallback) ───────────────────────────────

fn seed_bfs() -> HintResponse {
    HintResponse {
        intent:     "technical".into(),
        read:       "READING · CS204 · lab3.py · line 40".into(),
        hint:       "You mark the node visited before enqueuing it — by the time it reaches the front, its neighbours are already skipped. Mark it on pop, line 40.".into(),
        line:       Some(40),
        actions:    vec!["focus".into(), "buddy".into()],
        switch_tab: None,
    }
}

fn seed_schedule() -> HintResponse {
    HintResponse {
        intent:     "schedule".into(),
        read:       "READING · today".into(),
        hint:       "You have CS204 lab 3 due at 23:59, plus Stats and Writing open. One tight deadline tonight.".into(),
        line:       None,
        actions:    vec!["focus".into()],
        switch_tab: Some("calendar".into()),
    }
}

fn seed_assignments() -> HintResponse {
    HintResponse {
        intent:     "assignments".into(),
        read:       "READING · today".into(),
        hint:       "Three things open: BFS lab 3 (due tonight), Stats problem set, and Writing 200 words. BFS is the urgent one.".into(),
        line:       None,
        actions:    vec!["focus".into()],
        switch_tab: Some("tasks".into()),
    }
}

fn seed_fallback() -> HintResponse {
    HintResponse {
        intent:     "fallback".into(),
        read:       "READING · today".into(),
        hint:       "I can see the day and the line you are on — ask me about your tasks or the code you're working on.".into(),
        line:       None,
        actions:    vec![],
        switch_tab: None,
    }
}

fn seed_for_request(question: &str, task: &Option<LlmHintTask>) -> HintResponse {
    let q = question.to_lowercase();
    if q.contains("schedule") || q.contains("calendar") || q.contains("today")
        || q.contains("jadwal") || q.contains("kalender") || q.contains("hari ini")
    {
        return seed_schedule();
    }
    if q.contains("assignment") || q.contains("task") || q.contains("due") || q.contains("homework")
        || q.contains("tugas") || q.contains("tenggat") || q.contains("malam ini")
    {
        return seed_assignments();
    }
    if q.contains("why") || q.contains("how") || q.contains("error") || q.contains("line")
        || q.contains("code") || q.contains("bug") || q.contains("bfs") || q.contains("queue")
        || q.contains("kenapa") || q.contains("mengapa") || q.contains("bagaimana")
        || q.contains("gimana") || q.contains("jelaskan") || q.contains("baris")
        || q.contains("kode") || q.contains("antrian") || q.contains("kosong")
    {
        let is_cs204 = task
            .as_ref()
            .and_then(|t| t.course.as_deref())
            .map(|c| c == "CS204")
            .unwrap_or(true);
        if is_cs204 {
            return seed_bfs();
        }
    }
    seed_fallback()
}

// ── Spec 10: system prompt assembly ─────────────────────────────────────────

fn build_system_prompt(
    persona: &Option<LlmHintPersona>,
    memory_summary: Option<&str>,
    retry_count: u8,
) -> String {
    // CORE (fixed — never overridden)
    let core = "You are Lumi, a quiet study companion for university students. \
You give ONE hint pointing at the specific line or concept — never the full solution, \
never corrected code, never grades. Short, warm, specific; never nags, never guilt. Max 60 words.";

    let mut adaptive = String::new();

    if let Some(p) = persona {
        // Language instruction
        if p.lang == "id" {
            adaptive.push_str("\nReply in Bahasa Indonesia (use 'baris' when referring to line numbers).");
        } else {
            adaptive.push_str("\nReply in English.");
        }
        // Hobby analogy
        if !p.tags.is_empty() {
            let tags = p.tags.join(", ");
            adaptive.push_str(&format!(
                "\nUse analogies from the user's interests when helpful: {tags}."
            ));
        }
        // Work type framing
        if !p.plans.is_empty() {
            let plans = p.plans.join(", ");
            adaptive.push_str(&format!(
                "\nFrame your hint for the user's work type: {plans}."
            ));
        }
    }

    // Compact pattern memory (patterns only, never overrides CORE)
    if let Some(mem) = memory_summary {
        adaptive.push_str(&format!(
            "\n{mem} Never override CORE rules; never mention streaks, guilt, or past failures."
        ));
    }

    if retry_count > 0 {
        adaptive.push_str(
            "\nIMPORTANT: Previous draft failed validation. Keep hint <=60 words, no code blocks >3 lines, never write 'solution:' or 'here's the fix', mention line/baris for technical questions, and match the user's language.",
        );
    }

    // Response format instruction
    let format_instruction = r#"

Always respond with valid JSON only (no markdown, no extra text):
{
  "intent": "schedule | assignments | technical | fallback",
  "read": "READING · <course> · <file> · line <N>",
  "hint": "<≤60 words>",
  "line": <number or null>,
  "actions": ["focus", "buddy"],
  "switch_tab": "calendar | tasks | null"
}"#;

    format!("{core}{adaptive}{format_instruction}")
}

fn build_user_message(
    question: &str,
    task: &Option<LlmHintTask>,
    screen: &Option<LlmHintScreen>,
    day_open_count: u32,
    day_due_tonight: u32,
) -> String {
    let task_str = match task {
        Some(t) => {
            let course = t.course.as_deref().unwrap_or("?");
            let title  = t.title.as_deref().unwrap_or("?");
            let topic  = t.topic.as_deref().unwrap_or("");
            let due    = t.due.as_deref().unwrap_or("");
            format!("Task: {course} · {title} (topic: {topic}, due: {due})")
        }
        None => "Task: none".into(),
    };

    let screen_str = match screen {
        Some(s) => {
            let file = s.file_name.as_deref().unwrap_or("unknown");
            let lang = s.language.as_deref().unwrap_or("");
            let range = match (s.start_line, s.end_line) {
                (Some(a), Some(b)) => format!("lines {a}–{b}"),
                (Some(a), None)    => format!("line {a}"),
                _                  => "unknown lines".into(),
            };
            let snippet = s.text.as_deref().unwrap_or("(no snippet)");
            format!("Screen: {file} ({lang}) {range}\n{snippet}")
        }
        None => "Screen: not available".into(),
    };

    format!(
        "Question: {question}\n{task_str}\n{screen_str}\nDay: {day_open_count} open, {day_due_tonight} due tonight"
    )
}

// ── Spec 10: OpenAI-compatible chat completions call ─────────────────────────

#[derive(Serialize)]
struct ChatMessage {
    role:    &'static str,
    content: String,
}

#[derive(Serialize)]
struct ChatRequest {
    model:       String,
    messages:    Vec<ChatMessage>,
    max_tokens:  u32,
    temperature: f32,
}

#[derive(Deserialize)]
struct ChatChoice {
    message: ChatChoiceMessage,
}

#[derive(Deserialize)]
struct ChatChoiceMessage {
    content: String,
}

#[derive(Deserialize)]
struct ChatResponse {
    choices: Vec<ChatChoice>,
}

async fn call_llm(
    base_url: &str,
    model: &str,
    api_key: &str,
    system: String,
    user: String,
) -> Result<String, String> {
    let url = format!("{}/chat/completions", base_url.trim_end_matches('/'));

    let req = ChatRequest {
        model: model.to_string(),
        messages: vec![
            ChatMessage { role: "system", content: system },
            ChatMessage { role: "user",   content: user   },
        ],
        max_tokens:  200,
        temperature: 0.4,
    };

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;

    let mut builder = client.post(&url).json(&req);
    if !api_key.is_empty() {
        builder = builder.bearer_auth(api_key);
    }

    let resp = builder.send().await.map_err(|e| e.to_string())?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("LLM HTTP {status}: {body}"));
    }

    let chat: ChatResponse = resp.json().await.map_err(|e| e.to_string())?;
    chat.choices
        .into_iter()
        .next()
        .map(|c| c.message.content)
        .ok_or_else(|| "empty choices".into())
}

fn parse_hint_response(raw: &str) -> Result<HintResponse, String> {
    // Strip possible markdown code fences the model may add despite instruction
    let trimmed = raw.trim();
    let json_str = if trimmed.starts_with("```") {
        trimmed
            .lines()
            .skip(1)
            .take_while(|l| !l.starts_with("```"))
            .collect::<Vec<_>>()
            .join("\n")
    } else {
        trimmed.to_string()
    };
    serde_json::from_str::<HintResponse>(&json_str).map_err(|e| e.to_string())
}

// ── Spec 10: hint_memory SQLite (migration 002, TTL 14 days, cap 50) ─────────

/// Returns the app database path (same directory tauri-plugin-sql uses).
fn db_path<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|d| d.join("lumi.db"))
        .map_err(|e| e.to_string())
}

fn ensure_and_prune_hint_memory(conn: &rusqlite::Connection) -> Result<(), rusqlite::Error> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS hint_memory (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            intent      TEXT    NOT NULL,
            latency_ms  INTEGER NOT NULL,
            retry_count INTEGER NOT NULL DEFAULT 0,
            created_at  INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        );
        DELETE FROM hint_memory
        WHERE created_at < strftime('%s','now') - 14*86400;
        DELETE FROM hint_memory WHERE id NOT IN (
            SELECT id FROM hint_memory ORDER BY id DESC LIMIT 50
        );"
    )
}

/// Read compact non-PII pattern summary for adaptive prompt assembly.
fn load_memory_summary(app: &AppHandle) -> Option<String> {
    let path = db_path(app).ok()?;
    let conn = rusqlite::Connection::open(&path).ok()?;
    ensure_and_prune_hint_memory(&conn).ok()?;

    let total: i64 = conn
        .query_row("SELECT COUNT(*) FROM hint_memory", rusqlite::params![], |r| r.get(0))
        .ok()?;
    if total == 0 {
        return None;
    }

    let top_intent: String = conn
        .query_row(
            "SELECT intent FROM hint_memory GROUP BY intent ORDER BY COUNT(*) DESC LIMIT 1",
            rusqlite::params![],
            |row| row.get(0),
        )
        .ok()?;

    Some(format!(
        "Pattern memory (last 14 days, {total} hints): most frequent topic is '{top_intent}'."
    ))
}

/// Clear all rows from hint_memory (creates table first if missing).
fn clear_hint_memory_db<R: Runtime>(app: &AppHandle<R>) -> Result<(), String> {
    let path = db_path(app)?;
    let conn = rusqlite::Connection::open(&path).map_err(|e| e.to_string())?;
    ensure_and_prune_hint_memory(&conn).map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM hint_memory", rusqlite::params![])
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ── Spec 12: settings SQLite (migration 003) & clearAllData ──────────────────

fn ensure_settings_table(conn: &rusqlite::Connection) -> Result<(), rusqlite::Error> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS settings (
            key   TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );"
    )
}

#[tauri::command]
fn load_settings(app: AppHandle) -> Result<std::collections::HashMap<String, String>, String> {
    let path = db_path(&app)?;
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let conn = rusqlite::Connection::open(&path).map_err(|e| e.to_string())?;
    ensure_settings_table(&conn).map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT key, value FROM settings")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(rusqlite::params![], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })
        .map_err(|e| e.to_string())?;

    let mut map = std::collections::HashMap::new();
    for r in rows {
        if let Ok((k, v)) = r {
            map.insert(k, v);
        }
    }
    Ok(map)
}

#[tauri::command]
fn save_setting(app: AppHandle, key: String, value: String) -> Result<(), String> {
    let path = db_path(&app)?;
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let conn = rusqlite::Connection::open(&path).map_err(|e| e.to_string())?;
    ensure_settings_table(&conn).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        rusqlite::params![key, value],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

// ── Spec 13: task SQLite (migration 004 weight) ──────────────────────────────

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct DbTask {
    pub id: String,
    pub course: String,
    pub title: String,
    pub due_at: Option<String>,
    pub state: String,
    pub planned_day: String,
    pub sort: i64,
    pub weight: String,
}

fn ensure_task_table(conn: &rusqlite::Connection) -> Result<(), rusqlite::Error> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS task (
            id          TEXT PRIMARY KEY,
            course      TEXT NOT NULL,
            title       TEXT NOT NULL,
            due_at      TEXT,
            state       TEXT NOT NULL DEFAULT 'open',
            planned_day TEXT NOT NULL,
            sort        INTEGER NOT NULL DEFAULT 0,
            weight      TEXT NOT NULL DEFAULT 'medium'
        );"
    )?;
    // Migration 004: add weight column if table existed from earlier migration
    let has_weight: bool = conn
        .prepare("PRAGMA table_info(task)")?
        .query_map(rusqlite::params![], |row| row.get::<_, String>(1))?
        .filter_map(Result::ok)
        .any(|col| col == "weight");
    if !has_weight {
        conn.execute(
            "ALTER TABLE task ADD COLUMN weight TEXT NOT NULL DEFAULT 'medium'",
            rusqlite::params![],
        )?;
    }
    Ok(())
}

#[tauri::command]
fn load_tasks(app: AppHandle) -> Result<Vec<DbTask>, String> {
    let path = db_path(&app)?;
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let conn = rusqlite::Connection::open(&path).map_err(|e| e.to_string())?;
    ensure_task_table(&conn).map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, course, title, due_at, state, planned_day, sort, weight FROM task ORDER BY sort ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(rusqlite::params![], |row| {
            Ok(DbTask {
                id: row.get(0)?,
                course: row.get(1)?,
                title: row.get(2)?,
                due_at: row.get(3)?,
                state: row.get(4)?,
                planned_day: row.get(5)?,
                sort: row.get(6)?,
                weight: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;
    let mut tasks = Vec::new();
    for r in rows {
        if let Ok(t) = r {
            tasks.push(t);
        }
    }
    Ok(tasks)
}

#[tauri::command]
fn save_task(app: AppHandle, task: DbTask) -> Result<(), String> {
    let path = db_path(&app)?;
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let conn = rusqlite::Connection::open(&path).map_err(|e| e.to_string())?;
    ensure_task_table(&conn).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO task (id, course, title, due_at, state, planned_day, sort, weight)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(id) DO UPDATE SET
           course      = excluded.course,
           title       = excluded.title,
           due_at      = excluded.due_at,
           state       = excluded.state,
           planned_day = excluded.planned_day,
           sort        = excluded.sort,
           weight      = excluded.weight",
        rusqlite::params![
            task.id,
            task.course,
            task.title,
            task.due_at,
            task.state,
            task.planned_day,
            task.sort,
            task.weight,
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn clear_all_data(app: AppHandle) -> Result<(), String> {
    let path = db_path(&app)?;
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let conn = rusqlite::Connection::open(&path).map_err(|e| e.to_string())?;
    ensure_settings_table(&conn).map_err(|e| e.to_string())?;
    ensure_and_prune_hint_memory(&conn).map_err(|e| e.to_string())?;

    let tables = [
        "checkin",
        "focus_session",
        "task",
        "day_record",
        "hint_memory",
        "settings",
        "profile",
    ];
    for table in tables {
        let exists: bool = conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name=?1)",
                rusqlite::params![table],
                |row| row.get(0),
            )
            .unwrap_or(false);
        if exists {
            conn.execute(&format!("DELETE FROM {table}"), rusqlite::params![])
                .map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

/// Save a compact memory pattern. Fire-and-forget; failures are non-fatal.
fn save_hint_memory(app: &AppHandle, intent: &str, latency_ms: u64, retry_count: u8) {
    // We call sqlite directly with rusqlite — avoids async plugin for a one-line insert.
    // If the table doesn't exist yet we create it here (migration 002).
    let path = match db_path(app) {
        Ok(p) => p,
        Err(_) => return,
    };
    let intent_owned = intent.to_string();
    let _ = std::thread::spawn(move || {
        let intent = intent_owned;
        if let Ok(conn) = rusqlite::Connection::open(&path) {
            let _ = ensure_and_prune_hint_memory(&conn);
            let _ = conn.execute(
                "INSERT INTO hint_memory (intent, latency_ms, retry_count) VALUES (?1, ?2, ?3)",
                rusqlite::params![intent, latency_ms as i64, retry_count as i32],
            );
        }
    });
}

// ── Tauri commands ───────────────────────────────────────────────────────────

/// Resize the overlay window for the given panel state and re-center it.
/// Called from React via `invoke("set_panel_size", { state, width, height })`.
#[tauri::command]
fn set_panel_size(
    app: AppHandle,
    state: PanelState,
    width: u32,
    height: u32,
) -> Result<(), String> {
    // `width` and `height` come from JS but we re-derive them from the enum
    // to ensure values can't drift between front-end and back-end.
    let _ = (width, height);
    let sz = size_for_state(&state);

    let window = app
        .get_webview_window("main")
        .ok_or("window not found")?;

    window
        .set_size(tauri::LogicalSize::new(sz.width, sz.height))
        .map_err(|e| e.to_string())?;

    reposition_top_center(&window, sz.width, sz.height);
    Ok(())
}

/// Enable or disable click-through (ignore cursor events) on the overlay.
/// Used for idle/minimized states so user can click through the transparent area.
#[tauri::command]
fn set_click_through(app: AppHandle, enabled: bool) -> Result<(), String> {
    let window = app
        .get_webview_window("main")
        .ok_or("window not found")?;
    window
        .set_ignore_cursor_events(enabled)
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// Return the demo configuration (seeded_day) to the front-end.
/// Called from React on startup to decide whether demo mode is active.
#[tauri::command]
fn get_demo_config(app: AppHandle) -> DemoConfig {
    app.state::<DemoConfig>().inner().clone()
}

/// Show or hide the "Finish setup" tray menu item.
/// Called from React after onboarding completes (or resumes).
#[tauri::command]
fn set_finish_setup_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    // Retrieve the tray menu item by id and toggle its enabled state.
    // We use enabled=false as a proxy for hidden since MenuItem has no hide().
    if let Some(tray) = app.tray_by_id("tray") {
        if let Some(menu) = tray.menu() {
            if let Some(item) = menu.get("finish_setup") {
                use tauri::menu::MenuItemKind;
                if let MenuItemKind::MenuItem(mi) = item {
                    let _ = mi.set_enabled(visible);
                }
            }
        }
    }
    Ok(())
}

/// Spec 10: Clear Lumi memory — deletes all rows from hint_memory.
/// Triggered by tray menu "Clear Lumi memory".
#[tauri::command]
fn clear_lumi_memory(app: AppHandle) -> Result<(), String> {
    clear_hint_memory_db(&app)
}

/// Spec 10: llm_hint — main AI hint command.
///
/// Reads LLM config (llm.json / env), assembles the persona prompt,
/// calls the OpenAI-compatible endpoint, parses & returns HintResponse.
/// Returns Err on provider failure so the client can apply the intent-matched
/// fallback chain (spec 10 §Fallback chain).
/// Scripted mode (--scripted / LLM_SCRIPTED=1 / llm.json scripted:true)
/// always returns the matching prototype seed without an LLM call.
#[tauri::command]
async fn llm_hint(
    app: AppHandle,
    question: String,
    task: Option<LlmHintTask>,
    screen: Option<LlmHintScreen>,
    persona: Option<LlmHintPersona>,
    day_open_count: Option<u32>,
    day_due_tonight: Option<u32>,
    retry_count: Option<u8>,
) -> Result<HintResponse, String> {
    let t0 = std::time::Instant::now();

    let cfg = load_llm_config(&app);

    // Scripted / demo mode → prototype seed immediately
    if cfg.scripted {
        return Ok(seed_for_request(&question, &task));
    }

    let base_url = match cfg.base_url {
        Some(ref u) if !u.is_empty() => u.clone(),
        _ => return Err("LLM base_url is not configured".into()),
    };
    let model   = cfg.model.as_deref().unwrap_or("qwen2.5:3b").to_string();
    let api_key = cfg.api_key.as_deref().unwrap_or("").to_string();

    let retries = retry_count.unwrap_or(0);
    let memory_summary = load_memory_summary(&app);
    let system = build_system_prompt(&persona, memory_summary.as_deref(), retries);
    let user   = build_user_message(
        &question,
        &task,
        &screen,
        day_open_count.unwrap_or(0),
        day_due_tonight.unwrap_or(0),
    );

    let raw = call_llm(&base_url, &model, &api_key, system, user)
        .await
        .map_err(|e| {
            eprintln!("[llm_hint] LLM call failed: {e}");
            e
        })?;

    let resp = parse_hint_response(&raw).map_err(|e| {
        eprintln!("[llm_hint] parse failed: {e}\nraw: {raw}");
        e
    })?;

    let latency_ms = t0.elapsed().as_millis() as u64;
    save_hint_memory(&app, &resp.intent, latency_ms, retries);

    Ok(resp)
}

// ── Tray icon setup ──────────────────────────────────────────────────────────

fn setup_tray<R: Runtime>(app: &App<R>) -> tauri::Result<()> {
    let open_item        = MenuItem::with_id(app, "open",              "Open",                  true, None::<&str>)?;
    let finish_item      = MenuItem::with_id(app, "finish_setup",      "Finish setup",          true, None::<&str>)?;
    let settings_item    = MenuItem::with_id(app, "settings",          "Settings",              true, None::<&str>)?;
    let sep              = PredefinedMenuItem::separator(app)?;
    let clear_mem_item   = MenuItem::with_id(app, "clear_lumi_memory", "Clear Lumi memory",     true, None::<&str>)?;
    let sep2             = PredefinedMenuItem::separator(app)?;
    let quit_item        = MenuItem::with_id(app, "quit",              "Quit Lumi",             true, None::<&str>)?;

    // Dev-only: Reset onboarding (only compiled in debug builds)
    #[cfg(debug_assertions)]
    let reset_item = MenuItem::with_id(app, "reset_onboarding", "Reset onboarding (dev)", true, None::<&str>)?;

    #[cfg(debug_assertions)]
    let menu = Menu::with_items(app, &[
        &open_item,
        &finish_item,
        &settings_item,
        &sep,
        &clear_mem_item,
        &sep2,
        &reset_item,
        &quit_item,
    ])?;

    #[cfg(not(debug_assertions))]
    let menu = Menu::with_items(app, &[
        &open_item,
        &finish_item,
        &settings_item,
        &sep,
        &clear_mem_item,
        &sep2,
        &quit_item,
    ])?;

    TrayIconBuilder::with_id("tray")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            // Left-click = toggle panel
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.emit("toggle-panel", ());
                }
            }
        })
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.emit("toggle-panel", ());
                }
            }
            "finish_setup" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.emit("open-screen", "onboarding");
                }
            }
            "settings" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.emit("open-screen", "settings");
                }
            }
            "clear_lumi_memory" => {
                // Clear hint_memory table; notify front-end for toast
                let _ = clear_hint_memory_db(app);
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.emit("lumi-memory-cleared", ());
                }
            }
            "reset_onboarding" => {
                // Dev-only: tell the front-end to clear profile and reload
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.emit("reset-onboarding", ());
                }
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .build(app)?;

    Ok(())
}

// ── Global shortcut: Ctrl+Shift+Space ────────────────────────────────────────

fn setup_global_shortcut<R: Runtime>(app: &App<R>) -> tauri::Result<()> {
    // Ctrl+Shift+Space — does not conflict with Windows Alt+Space system menu
    let shortcut = Shortcut::new(
        Some(Modifiers::CONTROL | Modifiers::SHIFT),
        Code::Space,
    );

    app.global_shortcut().on_shortcut(shortcut, move |app, _shortcut, _event| {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.emit("toggle-panel", ());
        }
    })?;

    Ok(())
}

// ── App setup ────────────────────────────────────────────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let demo_config = DemoConfig {
        seeded_day: parse_seeded_day(),
        scripted: parse_scripted_flag(),
    };

    tauri::Builder::default()
        .manage(demo_config)
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_sql::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            setup_tray(app)?;
            setup_global_shortcut(app)?;

            // If --seeded-day is set, notify the front-end immediately after the
            // window is ready (emit demo-mode so the JS hook activates).
            let seeded = app.state::<DemoConfig>().seeded_day.clone();
            if seeded.is_some() {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.emit("demo-mode", ());
                }
            }

            // Position the window on startup
            if let Some(window) = app.get_webview_window("main") {
                reposition_top_center(&window, 200, 34);
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_panel_size,
            set_click_through,
            get_demo_config,
            set_finish_setup_visible,
            llm_hint,
            clear_lumi_memory,
            load_settings,
            save_setting,
            load_tasks,
            save_task,
            clear_all_data,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
