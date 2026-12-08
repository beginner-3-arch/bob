import styles from "./NotchBar.module.css";
import type { NotchMode } from "../../lib/shellState";

interface NotchCompactContext {
  title: string;
  sub: string;
  action?: { label: string; onClick: () => void };
  dueDot?: boolean;
}

interface NotchBarProps {
  mode: NotchMode;
  context?: NotchCompactContext;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onPointerDown: () => void;
  onPointerUp: () => void;
  onPointerCancel?: () => void;
  onHoldStart: () => void;
  onHoldEnd: () => void;
}

/** Default compact context (home/today) */
const DEFAULT_CONTEXT: NotchCompactContext = {
  title: "Lumi · today",
  sub: "nothing yet · hold to start",
};

export default function NotchBar({
  mode,
  context = DEFAULT_CONTEXT,
  onMouseEnter,
  onMouseLeave,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onHoldStart,
  onHoldEnd,
}: NotchBarProps) {
  return (
    <div
      className={`${styles.notch} ${styles[mode]}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      role="button"
      aria-label="Lumi — hold to listen"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.code === "Space" && !e.repeat) {
          e.preventDefault(); // prevent page scroll
          e.stopPropagation(); // avoid double-triggering window listener
          onHoldStart();
        }
      }}
      onKeyUp={(e) => {
        if (e.code === "Space") {
          e.preventDefault();
          e.stopPropagation();
          onHoldEnd();
        }
      }}
    >
      {/* Mascot avatar (dot-face, spec 18) */}
      <span className={styles.mascot} aria-hidden>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="10" fill="var(--accent-amber)" />
          {/* half-closed eyes */}
          <path d="M 5.5 9.2 A 1.7 1.7 0 0 0 8.9 9.2 Z" fill="var(--notch-bg)" />
          <path d="M 11.1 9.2 A 1.7 1.7 0 0 0 14.5 9.2 Z" fill="var(--notch-bg)" />
        </svg>
      </span>

      {/* Due dot (minimized) */}
      {mode === "minimized" && context.dueDot && (
        <span className={styles.dueDot} aria-hidden />
      )}

      {/* Compact content */}
      {mode === "compact" && (
        <div className={styles.content}>
          <span className={styles.title}>{context.title}</span>
          {context.dueDot && <span className={styles.dueDotInline} aria-hidden />}
          <span className={styles.sub}>{context.sub}</span>
          {context.action && (
            <button
              className={styles.action}
              onPointerDown={(e) => e.stopPropagation()} // don't trigger hold
              onPointerUp={(e) => e.stopPropagation()}   // don't trigger endHold/CLICK
              onKeyDown={(e) => {
                if (e.code === "Space" || e.code === "Enter") {
                  e.stopPropagation();
                }
              }}
              onKeyUp={(e) => {
                if (e.code === "Space" || e.code === "Enter") {
                  e.stopPropagation();
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                context.action?.onClick();
              }}
            >
              {context.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
