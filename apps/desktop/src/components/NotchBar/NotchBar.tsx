import styles from "./NotchBar.module.css";
import type { NotchMode } from "../../lib/shellState";
// Spec 18: same dot-face avatar as panel top bar
import avatarUrl from "../../assets/avatar.svg?url";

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
  title: "today",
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
      {/* Spec 18: dot-face avatar — same as panel top bar */}
      <span className={styles.mascot} aria-hidden>
        <img src={avatarUrl} width={20} height={20} alt="" draggable={false} />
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
