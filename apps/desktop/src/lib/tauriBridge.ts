/**
 * Tauri bridge — wrappers for Rust commands defined in src-tauri/
 *
 * In web-only dev (no Tauri context), all calls are no-ops.
 */
import { invoke } from "@tauri-apps/api/core";
import { PANEL_SIZES, type PanelState } from "@lumi/tokens";

function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Resize and reposition the overlay window for the given panel state.
 * Rust command: `set_panel_size(state: &str)` → returns unit.
 */
export async function setPanelSize(state: PanelState): Promise<void> {
  if (!isTauri()) return;
  const { w, h } = PANEL_SIZES[state];
  try {
    await invoke<void>("set_panel_size", { state, width: w, height: h });
  } catch (e) {
    console.warn("[tauri] set_panel_size failed:", e);
  }
}

/**
 * Enable/disable click-through on the overlay window.
 * Rust command: `set_click_through(enabled: bool)` → returns unit.
 */
export async function setClickThrough(enabled: boolean): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke<void>("set_click_through", { enabled });
  } catch (e) {
    console.warn("[tauri] set_click_through failed:", e);
  }
}

/**
 * Show/hide the "Finish setup" tray menu item.
 * Rust command: `set_finish_setup_visible(visible: bool)` → returns unit.
 */
export async function setFinishSetupVisible(visible: boolean): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke<void>("set_finish_setup_visible", { visible });
  } catch (e) {
    console.warn("[tauri] set_finish_setup_visible failed:", e);
  }
}

/**
 * Load persisted settings map from SQLite (migration 003).
 */
export async function loadSettingsFromDb(): Promise<Record<string, string> | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<Record<string, string>>("load_settings");
  } catch (e) {
    console.warn("[tauri] load_settings failed:", e);
    return null;
  }
}

/**
 * Persist a single key/value pair into SQLite settings table (migration 003).
 */
export async function saveSettingToDb(key: string, value: string): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke<void>("save_setting", { key, value });
  } catch (e) {
    console.warn("[tauri] save_setting failed:", e);
  }
}

/**
 * Clear all local SQLite tables (settings, hint_memory, etc.).
 */
export async function clearAllDataInDb(): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke<void>("clear_all_data");
  } catch (e) {
    console.warn("[tauri] clear_all_data failed:", e);
  }
}

export interface DbTaskRow {
  id: string;
  course: string;
  title: string;
  due_at: string | null;
  state: string;
  planned_day: string;
  sort: number;
  weight: string;
}

/**
 * Load persisted tasks from SQLite (migration 004).
 */
export async function loadTasksFromDb(): Promise<DbTaskRow[] | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<DbTaskRow[]>("load_tasks");
  } catch (e) {
    console.warn("[tauri] load_tasks failed:", e);
    return null;
  }
}

/**
 * Upsert a task row into SQLite (INSERT … ON CONFLICT id DO UPDATE).
 */
export async function saveTaskToDb(task: DbTaskRow): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke<void>("save_task", { task });
  } catch (e) {
    console.warn("[tauri] save_task failed:", e);
  }
}
