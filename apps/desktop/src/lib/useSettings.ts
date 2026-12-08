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
  /**
   * Spec 17 — Screen access level persisted to storage.
   * "always" = persisted on-disk; "none" = default.
   * "once" is session-only and NOT stored here — see sessionScreenAccess below.
   */
  screen_access: "none" | "always";
  /** CONTROLS — Quiet while I focus */
  quiet_focus: boolean;
  /** CONTROLS — Deadline nudges */
  deadline_nudges: boolean;
  /** Profile — first name (stored in settings per spec; revealed only on mutual match) */
  first_name: string;
  /** Spec 13 — calendar connected flag ("1"/"0") */
  calendar_connected: boolean;
  /** Spec 14 — Spotify connected flag ("1"/"0") */
  spotify_connected: boolean;
}

/**
 * Session-scoped "once" flag for screen access — stored in memory only, never persisted.
 * When true, effective screen access is "once" for this session.
 */
let _sessionScreenOnce = false;

export function getEffectiveScreenAccess(settings: Settings): "none" | "once" | "always" {
  if (settings.screen_access === "always") return "always";
  if (_sessionScreenOnce) return "once";
  return "none";
}

export function setSessionScreenOnce(value: boolean) {
  _sessionScreenOnce = value;
}

const STORAGE_KEY = "lumi_settings";

function parseSettingsMap(parsed: Partial<Record<string, string>>): Settings {
  return {
    screen_access:       (parsed["screen_access"] === "always" ? "always" : "none"),
    quiet_focus:         parsed["quiet_focus"]         === "1",
    deadline_nudges:     parsed["deadline_nudges"]     !== "0", // default ON
    first_name:          parsed["first_name"]          ?? "",
    calendar_connected:  parsed["calendar_connected"]  === "1",
    spotify_connected:   parsed["spotify_connected"]   === "1",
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
    screen_access:      "none",
    quiet_focus:        false,
    deadline_nudges:    true,  // spec: default on
    first_name:         "",
    calendar_connected: false,
    spotify_connected:  false,
  };
}

function persistSettings(s: Settings) {
  const map: Record<string, string> = {
    screen_access:      s.screen_access,
    quiet_focus:        s.quiet_focus        ? "1" : "0",
    deadline_nudges:    s.deadline_nudges    ? "1" : "0",
    first_name:         s.first_name,
    calendar_connected: s.calendar_connected ? "1" : "0",
    spotify_connected:  s.spotify_connected  ? "1" : "0",
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

const settingsListeners = new Set<(next: Settings) => void>();

function notifySettingsListeners(next: Settings) {
  for (const listener of settingsListeners) {
    listener(next);
  }
}

export function useSettings() {
  const [settings, setSettingsState] = useState<Settings>(loadSettings);

  useEffect(() => {
    settingsListeners.add(setSettingsState);
    return () => {
      settingsListeners.delete(setSettingsState);
    };
  }, []);

  // Hydrate from SQLite settings table when running inside Tauri
  useEffect(() => {
    let cancelled = false;
    void loadSettingsFromDb().then((dbMap) => {
      if (cancelled || !dbMap || Object.keys(dbMap).length === 0) return;
      const prev = loadSettings();
      const merged = parseSettingsMap({
        screen_access:      prev.screen_access,
        quiet_focus:        prev.quiet_focus        ? "1" : "0",
        deadline_nudges:    prev.deadline_nudges    ? "1" : "0",
        first_name:         prev.first_name,
        calendar_connected: prev.calendar_connected ? "1" : "0",
        spotify_connected:  prev.spotify_connected  ? "1" : "0",
        ...dbMap,
      });
      persistSettings(merged);
      notifySettingsListeners(merged);
    });
    return () => { cancelled = true; };
  }, []);

  const saveSetting = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    const strVal = typeof value === "boolean" ? (value ? "1" : "0") : String(value);
    void saveSettingToDb(key, strVal);
    const next = { ...loadSettings(), [key]: value };
    persistSettings(next);
    notifySettingsListeners(next);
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
  _sessionScreenOnce = false;
  notifySettingsListeners(loadSettings());
}
