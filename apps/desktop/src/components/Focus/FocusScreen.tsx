import styles from "./FocusScreen.module.css";
import { formatMMSS } from "../../lib/useFocusTimer";

/** Spec 06 — Focus screen
 *
 * - Timer state is driven by lifted useFocusTimer (rAF + wall-clock anchor)
 *   so collapsing to the notch and re-opening never pauses or resets the clock.
 * - Pause/resume from both panel and notch.
 * - F4: if no interaction for 8 min, show "Still there?" banner with Restart / Move to tomorrow.
 */

interface FocusScreenProps {
  remainingMs: number;
  paused: boolean;
  showStillThere: boolean;
  taskLabel?: string;
  onTogglePause: () => void;
  onRestart: () => void;
  onEndGently: () => void;
  onGiveUp?: () => void;
  /** Called when user chooses "Move to tomorrow" after focus-broken prompt */
  onDeferToTomorrow?: () => void;
}

export { formatMMSS };

export default function FocusScreen({
  remainingMs,
  paused,
  showStillThere,
  taskLabel = "CS204 · BFS lab 3 · deep work",
  onTogglePause,
  onRestart,
  onEndGently,
  onGiveUp,
  onDeferToTomorrow,
}: FocusScreenProps) {
  function handleStillThereTomorrow() {
    if (onDeferToTomorrow) {
      onDeferToTomorrow();
    } else {
      onEndGently();
    }
  }

  return (
    <div className={styles.root}>
      {/* F4 "Still there?" overlay */}
      {showStillThere && (
        <div className={styles.stillThereOverlay} role="alert">
          <span className={styles.stillThereText}>Still there?</span>
          <div className={styles.stillThereActions}>
            <button className={styles.btnSecondary} onClick={onRestart}>
              Restart block
            </button>
            <button className={styles.btnGhost} onClick={handleStillThereTomorrow}>
              Move to tomorrow
            </button>
          </div>
        </div>
      )}

      {/* Spec 18: left column — timer 440px */}
      <div className={styles.timerCol}>
        <div className={styles.taskLabel}>{taskLabel}</div>
        <div className={styles.timer} aria-live="off">
          {formatMMSS(remainingMs)}
        </div>
        <div className={styles.controls}>
          <button className={styles.btnSecondary} onClick={onTogglePause}>
            {paused ? "Resume" : "Pause"}
          </button>
          <button className={styles.btnGhost} onClick={onGiveUp ?? onEndGently}>
            Give up
          </button>
        </div>
      </div>

      {/* Spec 18: right column — step / actions 270px */}
      <div className={styles.stepCol}>
        <span className={styles.stepLabel}>FOCUS STEP</span>
        <span className={styles.stepText}>
          {paused ? "Session paused — resume when ready." : "Deep work mode on. Stay in the zone."}
        </span>
        <button className={styles.btnSecondary} onClick={onEndGently} style={{ marginTop: 6 }}>
          Done early
        </button>
      </div>
    </div>
  );
}
