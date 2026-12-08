/**
 * useSettings — Spec 12 · Settings · Privacy
 *
 * Persists to localStorage (device-only) under key "lumi_settings".
 * Migration 003: settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)
 * Toggle values "1"/"0", first_name stored here.
 *
 * clearAllData() removes: checkin, focus_session, task, day_record,
 * hint_memory, settings, profile — all local tables / storage.
 */

import { useState, useCallback, useEffect } from "react";
import { loadSettingsFromDb, saveSettingToDb, clearAllDataInDb } from "./tauriBridge";

export interface Settings {
  /** CONTROLS — Read my screen */
  read_screen: boolean;
  /** CONTROLS — Quiet while I focus */
  quiet_focus: boolean;
  /** CONTROLS — Deadline nudges */
  deadline_nudges: boolean;
  /** Profile — first name (stored in settings per spec; revealed only on mutual match) */
  first_name: string;
  /** Spec 13 — calendar connected flag ("1"/"0") */
  calendar_connected: boolean;
}

const STORAGE_KEY = "lumi_settings";

function parseSettingsMap(parsed: Partial<Record<string, string>>): Settings {
  return {
    read_screen:         parsed["read_screen"]         === "1",
    quiet_focus:         parsed["quiet_focus"]         === "1",
    deadline_nudges:     parsed["deadline_nudges"]     !== "0", // default ON
    first_name:          parsed["first_name"]          ?? "",
    calendar_connected:  parsed["calendar_connected"]  === "1",
  };
}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return parseSettingsMap(JSON.parse(raw) as Partial<Record<string, string>>);
    }
  } catch { /* ignore */ }
  return {
    read_screen:        false,
    quiet_focus:        false,
    deadline_nudges:    true,  // spec: default on
    first_name:         "",
    calendar_connected: false,
  };
}

function persistSettings(s: Settings) {
  const map: Record<string, string> = {
    read_screen:        s.read_screen        ? "1" : "0",
    quiet_focus:        s.quiet_focus        ? "1" : "0",
    deadline_nudges:    s.deadline_nudges    ? "1" : "0",
    first_name:         s.first_name,
    calendar_connected: s.calendar_connected ? "1" : "0",
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

export function useSettings() {
  const [settings, setSettingsState] = useState<Settings>(loadSettings);

  // Hydrate from SQLite settings table when running inside Tauri
  useEffect(() => {
    let cancelled = false;
    void loadSettingsFromDb().then((dbMap) => {
      if (cancelled || !dbMap || Object.keys(dbMap).length === 0) return;
      setSettingsState((prev) => {
        const merged = parseSettingsMap({
          read_screen:        prev.read_screen        ? "1" : "0",
          quiet_focus:        prev.quiet_focus        ? "1" : "0",
          deadline_nudges:    prev.deadline_nudges    ? "1" : "0",
          first_name:         prev.first_name,
          calendar_connected: prev.calendar_connected ? "1" : "0",
          ...dbMap,
        });
        persistSettings(merged);
        return merged;
      });
    });
    return () => { cancelled = true; };
  }, []);

  const saveSetting = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    const strVal = typeof value === "boolean" ? (value ? "1" : "0") : String(value);
    void saveSettingToDb(key, strVal);
    setSettingsState((prev) => {
      const next = { ...prev, [key]: value };
      persistSettings(next);
      return next;
    });
  }, []);

  return { settings, saveSetting };
}

/**
 * clearAllData — spec 12 §Delete data
 *
 * Removes all local storage keys and local SQLite tables used by Lumi
 * (checkin, focus_session, task, day_record, hint_memory, settings, profile).
 * After this the app behaves as a fresh install.
 */
export function clearAllData() {
  const keysToRemove = [
    "lumi_settings",
    "lumi_profile",
    "lumi_tasks",
    "lumi_day_records",
    "lumi:day_records",
    "lumi_active_tab",
  ];
  for (const k of keysToRemove) {
    try { localStorage.removeItem(k); } catch { /* ignore */ }
  }

  // Also clear any dynamically-generated keys that start with "lumi_" or "lumi:"
  try {
    const all = Object.keys(localStorage);
    for (const k of all) {
      if (k.startsWith("lumi_") || k.startsWith("lumi:")) {
        localStorage.removeItem(k);
      }
    }
  } catch { /* ignore */ }

  // Clear SQLite local tables in Tauri
  void clearAllDataInDb();
}
