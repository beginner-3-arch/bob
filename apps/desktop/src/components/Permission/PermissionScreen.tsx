/**
 * PermissionScreen — Spec 17 · Screen 25
 *
 * Triggered when a task with screen context (e.g. CS204) is opened for the
 * first time and screenAccess === "none".
 *
 * Actions:
 *   Allow once     → screenAccess = "once" (session only), navigate to Answer,
 *                    toast "Read once. Nothing saved."
 *   Always allow   → persist screenAccess = "always", navigate to Answer
 *   Not now        → navigate to Home, toast "No problem. Lumi can still plan your day."
 *   Turn off       → persist screenAccess = "none" (shown only when access was "always")
 */

import styles from "./PermissionScreen.module.css";

export type ScreenAccess = "none" | "once" | "always";

interface PermissionScreenProps {
  /** The file name shown in the copy (e.g. "lab3.py") */
  fileName?: string;
  /** Current access state — determines whether "Turn off" button is shown */
  currentAccess: ScreenAccess;
  onAllowOnce: () => void;
  onAlwaysAllow: () => void;
  onNotNow: () => void;
  /** Only shown when currentAccess !== "none" */
  onTurnOff?: () => void;
}

export default function PermissionScreen({
  fileName = "the open file",
  currentAccess,
  onAllowOnce,
  onAlwaysAllow,
  onNotNow,
  onTurnOff,
}: PermissionScreenProps) {
  return (
    <div className={styles.root}>
      <div className={styles.infoCol}>
        <div className={styles.eyebrow}>LUMI ASKS FIRST</div>

        <h1 className={styles.heading}>
          Can I read{" "}
          <span className={styles.filename}>{fileName}</span>{" "}
          to give one hint?
        </h1>

        <p className={styles.sub}>Only this window, only now.</p>

        <div className={styles.whatBox}>
          <div className={styles.whatTitle}>WHAT HAPPENS</div>
          <ul className={styles.whatList}>
            <li>Reads the open file</li>
            <li>Nothing is saved</li>
            <li>Hint only, no solution</li>
            <li>Change it in Settings</li>
          </ul>
        </div>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.btnPrimary}
          onClick={onAlwaysAllow}
        >
          Always allow
        </button>

        <button
          type="button"
          className={styles.btnSecondary}
          onClick={onAllowOnce}
        >
          Allow once
        </button>

        <button
          type="button"
          className={styles.btnGhost}
          onClick={onNotNow}
        >
          Not now
        </button>

        {currentAccess !== "none" && onTurnOff && (
          <button
            type="button"
            className={styles.btnDanger}
            onClick={onTurnOff}
          >
            Turn off screen access
          </button>
        )}
      </div>
    </div>
  );
}
