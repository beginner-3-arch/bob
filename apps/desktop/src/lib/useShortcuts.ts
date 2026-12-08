/**
 * Keyboard shortcuts for the shell overlay.
 * - Ctrl+Shift+Space  →  toggle panel (global, also wired via Rust plugin)
 * - Escape            →  collapse to idle
 * - Space (hold)      →  listening when overlay is focused
 *
 * This hook handles keyboard events within the web view.
 * The *global* (OS-level) Ctrl+Shift+Space is handled by Tauri
 * (src-tauri/src/main.rs) which emits a "toggle-panel" event.
 */
import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import type { ShellAction, PanelScreen } from "./shellState";

function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

interface UseShortcutsOptions {
  send: (action: ShellAction) => void;
  openScreen: (screen: PanelScreen) => void;
  isPanel: boolean;
  startHold: () => void;
  endHold: () => void;
}

export function useShortcuts({ send, openScreen, isPanel, startHold, endHold }: UseShortcutsOptions) {
  // In-webview keyboard handlers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Shift+Space toggle (fallback if global shortcut not registered)
      if (e.ctrlKey && e.shiftKey && e.code === "Space") {
        e.preventDefault();
        if (isPanel) {
          send("ESC");
        } else {
          openScreen("home");
        }
        return;
      }
      // Escape to collapse
      if (e.code === "Escape" && isPanel) {
        send("ESC");
        return;
      }
      // Space hold — listening (only when idle/notch has focus, not when typing in panel)
      if (e.code === "Space" && !isPanel && !e.repeat) {
        e.preventDefault();
        startHold();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && !isPanel) {
        e.preventDefault();
        endHold();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [send, openScreen, isPanel, startHold, endHold]);

  // Tauri event: "toggle-panel" emitted by the global shortcut plugin
  useEffect(() => {
    if (!isTauri()) return;

    let unlisten: (() => void) | undefined;

    listen<void>("toggle-panel", () => {
      if (isPanel) {
        send("ESC");
      } else {
        openScreen("home");
      }
    }).then((fn) => { unlisten = fn; }).catch(console.error);

    return () => { unlisten?.(); };
  }, [send, openScreen, isPanel]);

  // Tauri event: "open-screen" and "tray:settings" emitted by tray menu items
  useEffect(() => {
    if (!isTauri()) return;

    let unlistenScreen: (() => void) | undefined;
    let unlistenTraySettings: (() => void) | undefined;

    listen<string>("open-screen", (event) => {
      openScreen(event.payload as PanelScreen);
    }).then((fn) => { unlistenScreen = fn; }).catch(console.error);

    listen<void>("tray:settings", () => {
      openScreen("settings");
    }).then((fn) => { unlistenTraySettings = fn; }).catch(console.error);

    return () => {
      unlistenScreen?.();
      unlistenTraySettings?.();
    };
  }, [openScreen]);

  // Tauri event: "reset-onboarding" emitted by dev tray item
  useEffect(() => {
    if (!isTauri()) return;

    let unlisten: (() => void) | undefined;

    listen<void>("reset-onboarding", () => {
      // clearProfile is exposed on window by App.tsx
      const reset = (window as unknown as Record<string, unknown>).__lumi_reset_onboarding;
      if (typeof reset === "function") (reset as () => void)();
    }).then((fn) => { unlisten = fn; }).catch(console.error);

    return () => { unlisten?.(); };
  }, []);
}
