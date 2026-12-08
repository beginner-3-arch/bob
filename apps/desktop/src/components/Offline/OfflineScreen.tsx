/**
 * OfflineScreen — Spec 16 · Screen 28
 *
 * Shown when navigator.onLine === false (after onboarding).
 * Copy and actions match the spec exactly.
 */

import styles from "./OfflineScreen.module.css";

interface OfflineScreenProps {
  /** Called when user taps "Try again" */
  onTryAgain: () => void;
  /** Called when user taps "Work offline" */
  onWorkOffline: () => void;
}

export default function OfflineScreen({ onTryAgain, onWorkOffline }: OfflineScreenProps) {
  return (
    <div className={styles.root} data-testid="screen-offline">
      <div>
        {/* Icon */}
        <div className={styles.iconWrap} aria-hidden>
          <svg width="28" height="28" viewBox="0 0 40 40" fill="none">
            <circle cx="20" cy="20" r="19" stroke="var(--border-strong)" strokeWidth="2" />
            {/* Wifi-off lines */}
            <path d="M8 12 L32 28" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" />
            <path d="M12 20 Q20 14 28 20" stroke="var(--text-muted)" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.5" />
            <path d="M15.5 24 Q20 20.5 24.5 24" stroke="var(--text-muted)" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.5" />
            <circle cx="20" cy="28" r="1.5" fill="var(--text-muted)" />
          </svg>
        </div>

        {/* Heading */}
        <span className={styles.label}>NO CONNECTION</span>
        <p className={styles.title}>Can't reach the internet.</p>
        <p className={styles.sub}>Your plan and tasks still work on this Mac.</p>

        {/* Actions */}
        <div className={styles.ctaRow}>
          <button
            type="button"
            className={styles.ctaPrimary}
            onClick={onTryAgain}
            data-testid="btn-try-again"
          >
            Try again
          </button>
          <button
            type="button"
            className={styles.ctaSecondary}
            onClick={onWorkOffline}
            data-testid="btn-work-offline"
          >
            Work offline
          </button>
        </div>
      </div>

      {/* What still works */}
      <div className={styles.splitGrid}>
        <div className={styles.splitCol}>
          <span className={styles.colHead}>STILL WORKS</span>
          <span className={styles.colItem}>Calendar</span>
          <span className={styles.colItem}>Tasks</span>
          <span className={styles.colItem}>Focus session</span>
        </div>
        <div className={styles.splitCol}>
          <span className={styles.colHead}>NEEDS INTERNET</span>
          <span className={`${styles.colItem} ${styles.colItemDim}`}>Chat answers</span>
          <span className={`${styles.colItem} ${styles.colItemDim}`}>Buddy</span>
          <span className={`${styles.colItem} ${styles.colItemDim}`}>Spotify</span>
        </div>
      </div>
    </div>
  );
}
