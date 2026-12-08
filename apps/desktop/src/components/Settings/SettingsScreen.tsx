/**
 * SettingsScreen — Spec 12 §Settings (screen 24) + Spec 17 §Settings
 *
 * Sections:
 *   CONTROLS — Screen access (→ permission screen), quiet_focus, deadline_nudges
 *   YOUR DATA — Spotify, Calendar, Your profile, Delete data
 *
 * No tabs, no composer. Footer: "Everything stays on this Mac. Nothing is posted."
 */
import styles from "./SettingsScreen.module.css";
import type { Settings } from "../../lib/useSettings";
import { getEffectiveScreenAccess } from "../../lib/useSettings";

interface SettingsScreenProps {
  settings: Settings;
  onToggle: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  onOpenProfile: () => void;
  onOpenDelete: () => void;
  /** Spec 13: open calendar connect/connected screen */
  onOpenCalendar?: () => void;
  /** Spec 14: open Spotify connect/player screen */
  onOpenSpotify?: () => void;
  /** Spec 17: open the permission screen for screen access */
  onOpenScreenAccess?: () => void;
}

export default function SettingsScreen({
  settings,
  onToggle,
  onOpenProfile,
  onOpenDelete,
  onOpenCalendar,
  onOpenSpotify,
  onOpenScreenAccess,
}: SettingsScreenProps) {
  const effectiveScreenAccess = getEffectiveScreenAccess(settings);
  const screenAccessLabel =
    effectiveScreenAccess === "always"
      ? "always allowed"
      : effectiveScreenAccess === "once"
        ? "allowed once"
        : "not allowed";

  return (
    <div className={styles.root}>
      <div className={styles.grid}>
        {/* ── Left column: CONTROLS ───────────────────────────────── */}
        <div className={styles.col}>
          <div className={styles.sectionLabel}>Controls</div>

          {/* Spec 17: Screen access row → opens permission screen */}
          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowLabel}>Screen access</span>
              <span className={styles.rowSub}>{screenAccessLabel}</span>
            </div>
            <button
              type="button"
              className={styles.rowAction}
              onClick={onOpenScreenAccess}
              aria-label="Screen access settings"
            >
              Manage <span className={styles.rowChevron}>›</span>
            </button>
          </div>

          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowLabel}>Quiet while I focus</span>
              <span className={styles.rowSub}>no chat, no badge</span>
            </div>
            <input
              type="checkbox"
              role="switch"
              className={styles.toggle}
              checked={settings.quiet_focus}
              aria-label="Quiet while I focus"
              onChange={(e) => onToggle("quiet_focus", e.target.checked)}
            />
          </div>

          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowLabel}>Deadline nudges</span>
              <span className={styles.rowSub}>one, two hours before</span>
            </div>
            <input
              type="checkbox"
              role="switch"
              className={styles.toggle}
              checked={settings.deadline_nudges}
              aria-label="Deadline nudges"
              onChange={(e) => onToggle("deadline_nudges", e.target.checked)}
            />
          </div>

          <p className={styles.footer}>
            Everything stays on this Mac. Nothing is posted.
          </p>
        </div>

        {/* ── Right column: YOUR DATA ─────────────────────────────── */}
        <div className={styles.col}>
          <div className={styles.sectionLabel}>Your Data</div>

          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowLabel}>Spotify</span>
              <span className={styles.rowSub}>
                {settings.spotify_connected ? "only what is playing" : "not connected"}
              </span>
            </div>
            <button
              type="button"
              className={styles.rowAction}
              onClick={onOpenSpotify}
              aria-label="Spotify settings"
            >
              {settings.spotify_connected ? "Player" : "Connect"}{" "}
              <span className={styles.rowChevron}>›</span>
            </button>
          </div>

          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowLabel}>Calendar</span>
              <span className={styles.rowSub}>
                {settings.calendar_connected ? "Google Calendar · read-only" : "not connected"}
              </span>
            </div>
            <button
              type="button"
              className={styles.rowAction}
              onClick={onOpenCalendar}
              aria-label="Calendar settings"
            >
              {settings.calendar_connected ? "Manage" : "Connect"}{" "}
              <span className={styles.rowChevron}>›</span>
            </button>
          </div>

          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowLabel}>Your profile</span>
              <span className={styles.rowSub}>what matches see</span>
            </div>
            <button
              type="button"
              className={styles.rowAction}
              onClick={onOpenProfile}
              aria-label="Open profile editor"
            >
              Edit <span className={styles.rowChevron}>›</span>
            </button>
          </div>

          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowLabel}>Delete data</span>
              <span className={styles.rowSub}>tasks, chat and profile</span>
            </div>
            <button
              type="button"
              className={`${styles.rowAction} ${styles.rowActionDanger}`}
              onClick={onOpenDelete}
              aria-label="Delete all data"
            >
              Delete <span className={styles.rowChevron}>›</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
