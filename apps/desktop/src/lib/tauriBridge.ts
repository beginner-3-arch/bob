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
