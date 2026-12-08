/**
 * useDemoMode — reads --seeded-day from the Tauri back-end (or the
 * "demo-mode" event emitted by the tray "Demo mode" menu item) and
 * returns a frozen story-clock date plus a flag that enables the demo rail.
 *
 * In web-only dev (no Tauri context) the hook is a no-op; demo mode is off.
 */
import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

interface DemoConfig {
  seeded_day: string | null;
  scripted?: boolean;
}

export interface DemoState {
  /** true when demo mode is active */
  active: boolean;
  /** true when --scripted CLI flag is set (forces seed answers without freezing date) */
  scripted: boolean;
  /**
   * Frozen Date representing the story clock.
   * null when demo mode is off (use real Date.now()).
   */
  frozenDate: Date | null;
}

function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function parseDate(iso: string): Date {
  // YYYY-MM-DD → noon local time so day comparisons stay stable
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function useDemoMode(): DemoState {
  const [state, setState] = useState<DemoState>({ active: false, scripted: false, frozenDate: null });

  useEffect(() => {
    if (!isTauri()) return;

    // 1. Read the config once on mount (handles --seeded-day / --scripted on startup)
    invoke<DemoConfig>("get_demo_config")
      .then((cfg) => {
        if (cfg.seeded_day || cfg.scripted) {
          setState({
            active: Boolean(cfg.seeded_day),
            scripted: Boolean(cfg.scripted),
            frozenDate: cfg.seeded_day ? parseDate(cfg.seeded_day) : null,
          });
        }
      })
      .catch(console.warn);

    // 2. Also listen for the "demo-mode" event (tray menu click or startup emit)
    let unlisten: (() => void) | undefined;
    listen<void>("demo-mode", () => {
      // When activated from tray without a seeded-day, freeze to today
      invoke<DemoConfig>("get_demo_config")
        .then((cfg) => {
          const date = cfg.seeded_day ? parseDate(cfg.seeded_day) : new Date();
          setState({ active: true, scripted: Boolean(cfg.scripted), frozenDate: date });
        })
        .catch(() => {
          setState((prev) => ({ ...prev, active: true, frozenDate: new Date() }));
        });
    })
      .then((fn) => { unlisten = fn; })
      .catch(console.warn);

    return () => { unlisten?.(); };
  }, []);

  return state;
}
