// Lumi Desktop — Tauri 2 main entry
// Spec 01: Shell Overlay — window placement, setPanelSize, global shortcut, tray

use tauri::{
    App, AppHandle, Manager, Runtime, WebviewWindow,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut};

// ── Demo / seeded-day state ──────────────────────────────────────────────────
//
// Parsed once at startup from CLI args (--seeded-day YYYY-MM-DD).
// Stored in Tauri managed state so the `get_demo_config` command can read it.

#[derive(Debug, Clone, serde::Serialize)]
pub struct DemoConfig {
    /// ISO date string (YYYY-MM-DD) when --seeded-day is set, otherwise null.
    pub seeded_day: Option<String>,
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

// ── Tray icon setup ──────────────────────────────────────────────────────────

fn setup_tray<R: Runtime>(app: &App<R>) -> tauri::Result<()> {
    let open_item    = MenuItem::with_id(app, "open",         "Open",         true, None::<&str>)?;
    let finish_item  = MenuItem::with_id(app, "finish_setup", "Finish setup", true, None::<&str>)?;
    let sep          = PredefinedMenuItem::separator(app)?;
    let quit_item    = MenuItem::with_id(app, "quit",         "Quit Lumi",    true, None::<&str>)?;

    // Dev-only: Reset onboarding (only compiled in debug builds)
    #[cfg(debug_assertions)]
    let reset_item = MenuItem::with_id(app, "reset_onboarding", "Reset onboarding (dev)", true, None::<&str>)?;

    #[cfg(debug_assertions)]
    let menu = Menu::with_items(app, &[
        &open_item,
        &finish_item,
        &sep,
        &reset_item,
        &quit_item,
    ])?;

    #[cfg(not(debug_assertions))]
    let menu = Menu::with_items(app, &[
        &open_item,
        &finish_item,
        &sep,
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
    let demo_config = DemoConfig { seeded_day: parse_seeded_day() };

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
        .invoke_handler(tauri::generate_handler![set_panel_size, set_click_through, get_demo_config, set_finish_setup_visible])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
