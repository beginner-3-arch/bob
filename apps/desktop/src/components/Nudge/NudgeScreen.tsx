/**
 * NudgeScreen — Spec 16 · Screen 26
 *
 * Deadline nudge full-screen panel.  Reached from the nudge card in Today tab.
 *
 * Actions:
 *   Start 25 min → focus
 *   Open task   → Answer
 *   Later       → close panel + toast "1 nudge"
 */

import styles from "./NudgeScreen.module.css";

interface NudgeScreenProps {
  /** e.g. "CS204 · BFS lab 3" */
  taskLabel: string;
  /** e.g. "2 hours" */
  timeLeft: string;
  onStartFocus: () => void;
  onOpenTask: () => void;
  onLater: () => void;
}

export default function NudgeScreen({
  taskLabel,
  timeLeft,
  onStartFocus,
  onOpenTask,
  onLater,
}: NudgeScreenProps) {
  const title = `${taskLabel} is due in ${timeLeft}`;
  const sub = "One session is enough to start.";

  return (
    <div className={styles.root} data-testid="screen-nudge">
      {/* Countdown ring (decorative) */}
      <div className={styles.ringWrap} aria-hidden>
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="21" stroke="var(--border-subtle)" strokeWidth="2" />
          {/* partial arc representing ~25% left */}
          <circle
            cx="24" cy="24" r="21"
            stroke="var(--accent-orange)"
            strokeWidth="2.5"
            strokeDasharray="33 99"
            strokeDashoffset="0"
            strokeLinecap="round"
            transform="rotate(-90 24 24)"
          />
          <text x="24" y="28" textAnchor="middle" fontSize="11" fill="var(--accent-orange)">⏰</text>
        </svg>
      </div>

      <span className={styles.label}>DEADLINE NUDGE</span>
      <p className={styles.title}>{title}</p>
      <p className={styles.sub}>{sub}</p>

      <div className={styles.ctaRow}>
        <button
          type="button"
          className={styles.ctaPrimary}
          onClick={onStartFocus}
          data-testid="btn-nudge-start-focus"
        >
          Start 25 min
        </button>
        <button
          type="button"
          className={styles.ctaSecondary}
          onClick={onOpenTask}
          data-testid="btn-nudge-open-task"
        >
          Open task
        </button>
        <button
          type="button"
          className={styles.ctaTertiary}
          onClick={onLater}
          data-testid="btn-nudge-later"
        >
          Later
        </button>
      </div>
    </div>
  );
}
