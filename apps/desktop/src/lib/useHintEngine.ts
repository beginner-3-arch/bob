/**
 * useHintEngine — Spec 05 + Spec 10
 *
 * Calls the local Hermes LLM (via Tauri `llm_hint` command) with the
 * assembled context. Falls back to seed answer when Hermes is unavailable
 * or `--scripted` / demo mode is active.
 *
 * Guardrails (spec 10, executed in-app):
 *   1. hint ≤ 60 words
 *   2. No code block > 3 lines
 *   3. No "solution:" / "here's the fix" / full assignment text
 *   4. Technical question + screen → hint must mention "line"
 *   → retry ×1 on violation, then fall back to seed
 */

import { useState, useCallback } from "react";
import type { Task } from "./useTodayTasks";

// ---- Types (match spec 10 contract) ------------------------------------

export type HintIntent = "schedule" | "assignments" | "technical" | "fallback";

export interface HintScreen {
  source?: "seed-editor" | "file" | "clipboard";
  file_name?: string;
  language?: string;
  start_line?: number;
  end_line?: number;
  text?: string;
}

export interface HintPersona {
  tags: string[];
  plans: string[];
  lang: string;
}

export interface HintRequest {
  question: string;
  task: Task | null;
  /** Whether demo/scripted mode is active — forces seed answer */
  scripted?: boolean;
  screen?: HintScreen;
  persona?: HintPersona;
  /** Number of open tasks today (for context) */
  dayOpenCount?: number;
  /** Number of tasks due tonight (for context) */
  dayDueTonight?: number;
}

export interface HintResponse {
  intent: HintIntent;
  read: string;            // "READING · CS204 · lab3.py · line 40"
  hint: string;            // ≤ 60 words
  line: number | null;
  actions: Array<"focus" | "buddy">;
  switch_tab: "calendar" | "tasks" | null;
}

// ---- Seed answers (prototype copy — spec 05 AC: "identical with copy seed prototype") ---

const SEED_BFS: HintResponse = {
  intent: "technical",
  read: "READING · CS204 · lab3.py · line 40",
  hint: "You mark the node visited before enqueuing it — by the time it reaches the front, its neighbours are already skipped. Mark it on pop, line 40.",
  line: 40,
  actions: ["focus", "buddy"],
  switch_tab: null,
};

const SEED_SCHEDULE: HintResponse = {
  intent: "schedule",
  read: "READING · today",
  hint: "You have CS204 lab 3 due at 23:59, plus Stats and Writing open. One tight deadline tonight.",
  line: null,
  actions: ["focus"],
  switch_tab: "calendar",
};

const SEED_ASSIGNMENTS: HintResponse = {
  intent: "assignments",
  read: "READING · today",
  hint: "Three things open: BFS lab 3 (due tonight), Stats problem set, and Writing 200 words. BFS is the urgent one.",
  line: null,
  actions: ["focus"],
  switch_tab: "tasks",
};

const SEED_TECHNICAL_NO_SCREEN: HintResponse = {
  intent: "technical",
  read: "READING · today",
  hint: "Trace when your loop marks items visited versus when they enter the queue — allow screen access if you want a line-specific hint.",
  line: null,
  actions: ["focus", "buddy"],
  switch_tab: null,
};

const SEED_FALLBACK: HintResponse = {
  intent: "fallback",
  read: "READING · today",
  hint: "I can see the day and the line you are on — ask me about your tasks or the code you're working on.",
  line: null,
  actions: [],
  switch_tab: null,
};

// ---- Intent & language detection (client-side, mirrors spec 10) ------

const ID_QUESTION_WORDS = new Set([
  "apa", "apakah", "kenapa", "mengapa", "bagaimana", "gimana", "kapan", "mana",
  "siapa", "jelaskan", "tolong", "bantu", "bisa", "cek", "baris", "tugas",
  "jadwal", "kalender", "antrian", "saya", "aku", "kamu", "ini", "itu", "yang",
  "di", "ke", "dari", "hari", "malam", "besok", "kosong", "salah", "tenggat",
  "kok", "nggak", "gak", "tidak", "bukan", "sudah", "belum", "kodenya",
]);

const EN_QUESTION_WORDS = new Set([
  "what", "whats", "why", "how", "when", "where", "who", "explain", "help",
  "please", "can", "check", "line", "lines", "task", "tasks", "assignment",
  "assignments", "schedule", "calendar", "queue", "my", "me", "you", "this",
  "that", "the", "is", "are", "today", "tonight", "tomorrow", "empty",
  "wrong", "due", "not", "does", "do", "did", "code", "function",
]);

const ID_HINT_MARKERS = new Set([
  "yang", "dan", "di", "ke", "dari", "untuk", "dengan", "pada", "tidak",
  "bukan", "saat", "sebelum", "sesudah", "kamu", "saya", "aku", "ini", "itu",
  "baris", "antrian", "tugas", "jadwal", "cek", "bayangkan", "bisa", "akan",
  "sudah", "masih", "malam", "tenggat", "keluar", "masuk", "tandai", "grafik",
  "tetangga", "kata", "tiga", "buka", "selesaikan", "kalau", "lebih",
]);

const EN_HINT_MARKERS = new Set([
  "the", "you", "your", "is", "are", "not", "before", "after", "when", "with",
  "from", "this", "that", "line", "mark", "think", "have", "due",
  "tonight", "open", "three", "ask", "working", "skipped", "visited", "pop",
  "already", "their", "neighbours", "neighbors", "check", "try",
]);

function tokenizeWords(s: string): string[] {
  return s.toLowerCase().replace(/['’]/g, "").match(/[a-z0-9]+/g) ?? [];
}

export function detectQuestionLang(question: string): "id" | "en" {
  const words = tokenizeWords(question);
  let idScore = 0;
  let enScore = 0;
  for (const w of words) {
    if (ID_QUESTION_WORDS.has(w)) idScore++;
    if (EN_QUESTION_WORDS.has(w)) enScore++;
  }
  return idScore > enScore ? "id" : "en";
}

export function routeIntent(question: string): HintIntent {
  const q = question.toLowerCase();
  if (
    q.includes("schedule") || q.includes("calendar") || q.includes("today") ||
    q.includes("jadwal") || q.includes("kalender") || q.includes("hari ini")
  ) {
    return "schedule";
  }
  if (
    q.includes("assignment") || q.includes("task") || q.includes("due") || q.includes("homework") ||
    q.includes("tugas") || q.includes("tenggat") || q.includes("malam ini")
  ) {
    return "assignments";
  }
  if (
    q.includes("why") || q.includes("how") || q.includes("error") || q.includes("line") ||
    q.includes("code") || q.includes("bug") || q.includes("bfs") || q.includes("queue") ||
    q.includes("kenapa") || q.includes("mengapa") || q.includes("bagaimana") || q.includes("gimana") ||
    q.includes("jelaskan") || q.includes("baris") || q.includes("kode") || q.includes("antrian") ||
    q.includes("kosong") || q.includes("salah")
  ) {
    return "technical";
  }
  return "fallback";
}

export function pickSeed(
  intent: HintIntent,
  task: Task | null,
  question = "",
  hasScreen = false,
): HintResponse {
  if (intent === "schedule") return SEED_SCHEDULE;
  if (intent === "assignments") return SEED_ASSIGNMENTS;
  if (intent === "technical" && (!task || task.course === "CS204")) {
    return hasScreen ? SEED_BFS : SEED_TECHNICAL_NO_SCREEN;
  }
  if (!task && /\bbuddy\b/i.test(question)) {
    return { ...SEED_FALLBACK, actions: ["buddy"] };
  }
  return SEED_FALLBACK;
}

// ---- Guardrails (spec 10) ------------------------------------------------

function countWords(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

function hasLongCodeBlock(hint: string): boolean {
  // 1. Fenced code blocks ```...``` with > 3 content lines
  const fenced = hint.match(/```[\s\S]*?```/g);
  if (fenced) {
    for (const block of fenced) {
      const lines = block.split("\n").length - 2; // subtract fence lines
      if (lines > 3) return true;
    }
  }
  // 2. Indented code blocks (4 spaces or tab) with > 3 consecutive lines
  let consecutiveIndented = 0;
  for (const line of hint.split("\n")) {
    if (/^(?: {4}|\t)\S/.test(line)) {
      consecutiveIndented++;
      if (consecutiveIndented > 3) return true;
    } else {
      consecutiveIndented = 0;
    }
  }
  return false;
}

function hasForbiddenPhrases(hint: string): boolean {
  const lower = hint.toLowerCase();
  return lower.includes("solution:") ||
    lower.includes("here's the fix") ||
    lower.includes("here is the fix") ||
    lower.includes("full solution") ||
    lower.includes("solusi:") ||
    lower.includes("ini perbaikannya");
}

function matchesExpectedLanguage(hint: string, expectedLang: "id" | "en"): boolean {
  const words = tokenizeWords(hint);
  let idCount = 0;
  let enCount = 0;
  for (const w of words) {
    if (ID_HINT_MARKERS.has(w)) idCount++;
    if (EN_HINT_MARKERS.has(w)) enCount++;
  }
  if (expectedLang === "id" && enCount > idCount) return false;
  if (expectedLang === "en" && idCount > enCount) return false;
  return true;
}

export function passesGuardrails(
  resp: HintResponse,
  intent: HintIntent,
  expectedLang: "id" | "en" = "en",
): boolean {
  if (!resp.hint.trim()) return false;
  if (countWords(resp.hint) > 60) return false;
  if (hasLongCodeBlock(resp.hint)) return false;
  if (hasForbiddenPhrases(resp.hint)) return false;
  if (intent === "technical" && !/\b(line|baris)\b/i.test(resp.hint)) return false;
  if (!matchesExpectedLanguage(resp.hint, expectedLang)) return false;
  return true;
}

// ---- Normalise raw Tauri response (Rust HintResponse uses Vec<String> for actions) ----

function normaliseResponse(raw: unknown): HintResponse {
  const r = raw as Record<string, unknown>;
  return {
    intent:     (r.intent    as HintIntent) ?? "fallback",
    read:       (r.read      as string)     ?? "",
    hint:       (r.hint      as string)     ?? "",
    line:       (r.line      as number | null) ?? null,
    actions:    (r.actions   as Array<"focus" | "buddy">) ?? [],
    switch_tab: (r.switch_tab as "calendar" | "tasks" | null) ?? null,
  };
}

// ---- Hook ---------------------------------------------------------------

export type HintStatus = "idle" | "loading" | "done" | "error" | "providerError";

export interface HintState {
  status: HintStatus;
  response: HintResponse | null;
  error: string | null;
}

export function useHintEngine() {
  const [state, setState] = useState<HintState>({ status: "idle", response: null, error: null });

  const ask = useCallback(async (req: HintRequest) => {
    setState({ status: "loading", response: null, error: null });

    const intent = routeIntent(req.question);
    const expectedLang: "id" | "en" =
      req.persona?.lang === "id" || req.persona?.lang === "en"
        ? req.persona.lang
        : detectQuestionLang(req.question);

    const hasScreen = Boolean(req.screen);

    // Demo / scripted mode — always return seed
    if (req.scripted) {
      const seed = pickSeed(intent, req.task, req.question, hasScreen);
      setState({ status: "done", response: seed, error: null });
      return;
    }

    // Build task payload for Rust (only the fields it needs)
    const taskPayload = req.task
      ? {
          course: req.task.course,
          title:  req.task.title,
          topic:  req.task.course,          // task has no separate topic field
          due:    req.task.due_at ?? undefined,
        }
      : null;

    // Spec 16: only emit providerError when Tauri is running and llm_hint actually fails.
    // In a plain browser (no __TAURI_INTERNALS__) we always fall back to seed — the
    // answer-failed screen is for real provider failures inside the desktop app.
    const tauriAvailable =
      typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

    if (!tauriAvailable) {
      // Web preview / test environment — seed fallback (no provider error)
      setState({ status: "done", response: pickSeed(intent, req.task, req.question, hasScreen), error: null });
      return;
    }

    // Try Tauri llm_hint command (Hermes local)
    try {
      const { invoke } = await import("@tauri-apps/api/core");

      const rawFirst = await invoke<unknown>("llm_hint", {
        question:        req.question,
        task:            taskPayload,
        screen:          req.screen ?? null,
        persona:         req.persona ?? null,
        dayOpenCount:    req.dayOpenCount  ?? 0,
        dayDueTonight:   req.dayDueTonight ?? 0,
        retryCount:      0,
      });

      const first = normaliseResponse(rawFirst);

      // Guardrail pass 1
      if (passesGuardrails(first, intent, expectedLang)) {
        setState({ status: "done", response: first, error: null });
        return;
      }

      // Retry ×1
      const rawRetry = await invoke<unknown>("llm_hint", {
        question:        req.question,
        task:            taskPayload,
        screen:          req.screen ?? null,
        persona:         req.persona ?? null,
        dayOpenCount:    req.dayOpenCount  ?? 0,
        dayDueTonight:   req.dayDueTonight ?? 0,
        retryCount:      1,
      });

      const retry = normaliseResponse(rawRetry);
      if (passesGuardrails(retry, intent, expectedLang)) {
        setState({ status: "done", response: retry, error: null });
        return;
      }

      // Guardrail failed twice — seed fallback
      setState({ status: "done", response: pickSeed(intent, req.task, req.question, hasScreen), error: null });
    } catch {
      // Tauri invocation failed (Hermes error / plugin unavailable) → providerError
      setState({
        status: "providerError",
        response: pickSeed(intent, req.task, req.question, hasScreen),
        error: "provider_unavailable",
      });
    }
  }, []);

  const reset = useCallback(() => {
    setState({ status: "idle", response: null, error: null });
  }, []);

  return { ...state, ask, reset };
}
