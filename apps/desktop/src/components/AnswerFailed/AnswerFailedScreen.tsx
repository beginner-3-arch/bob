/**
 * AnswerFailedScreen — Spec 16 · Screen 28b
 *
 * Shown when hint engine fires providerError, or when ?hintfail=1 is in the URL
 * (dev aid for UI testing).  The last question is preserved and shown again so
 * "Try again" can resend it.
 */

import styles from "./AnswerFailedScreen.module.css";

interface AnswerFailedScreenProps {
  /** The question that failed — displayed in Try-this list and resent on Try again */
  savedQuestion?: string;
  /** Called when user taps "Try again" — should re-trigger the hint engine */
  onTryAgain: () => void;
  /** Called when user taps "Ask differently" — returns to Ask with the draft question */
  onAskDifferently: () => void;
}

export default function AnswerFailedScreen({
  savedQuestion,
  onTryAgain,
  onAskDifferently,
}: AnswerFailedScreenProps) {
  return (
    <div className={styles.root} data-testid="screen-answer-failed">
      <div>
        {/* Icon */}
        <div className={styles.iconWrap} aria-hidden>
          <svg width="26" height="26" viewBox="0 0 36 36" fill="none">
            <circle cx="18" cy="18" r="17" stroke="var(--border-strong)" strokeWidth="2" />
            <path d="M18 10 L18 20" stroke="var(--danger)" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="18" cy="25" r="1.5" fill="var(--danger)" />
          </svg>
        </div>

        {/* Heading — two variants per spec */}
        <span className={styles.label}>SOMETHING FAILED</span>
        <p className={styles.title}>That one didn't go through.</p>
        <p className={styles.sub}>
          ANSWER TIMED OUT · Your question is saved. Nothing was lost.
        </p>

        {/* Actions */}
        <div className={styles.ctaRow}>
          <button
            type="button"
            className={styles.ctaPrimary}
            onClick={onTryAgain}
            data-testid="btn-try-again-failed"
          >
            Try again
          </button>
          <button
            type="button"
            className={styles.ctaSecondary}
            onClick={onAskDifferently}
            data-testid="btn-ask-differently"
          >
            Ask differently
          </button>
        </div>
      </div>

      <div>
        {/* Try this list */}
        <ul className={styles.tipList} aria-label="Try this">
          <li>wait a few seconds</li>
          <li>shorten the question</li>
          <li>name the line number</li>
        </ul>

        {/* Saved question preview */}
        {savedQuestion && (
          <p className={styles.savedQ} aria-label="Saved question">
            "{savedQuestion}"
          </p>
        )}
      </div>
    </div>
  );
}
