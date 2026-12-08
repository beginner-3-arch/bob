import styles from "./Listening.module.css";

interface ListeningProps {
  onRelease: () => void;
}

const LEFT_BARS = [
  { h: 10, color: "#d8ca7a" },
  { h: 18, color: "#c2b7e6" },
  { h: 24, color: "#9ec5e6" },
  { h: 16, color: "#a5ceb5" },
  { h: 10, color: "#c2b7e6" },
];

const RIGHT_BARS = [...LEFT_BARS].reverse();

/** Spec 01 — listening state (420×120): waveform + hold indicator */
export default function Listening({ onRelease }: ListeningProps) {
  return (
    <div
      className={styles.listening}
      onPointerUp={onRelease}
      onPointerLeave={onRelease}
      role="status"
      aria-live="polite"
      aria-label="Listening… release to send"
    >
      <div className={styles.stage}>
        <div className={styles.waveform} aria-hidden>
          {LEFT_BARS.map((bar, i) => (
            <span
              key={i}
              className={styles.bar}
              style={
                {
                  "--bar-h": `${bar.h}px`,
                  "--bar-delay": `${i * 70}ms`,
                  background: bar.color,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        <div className={styles.mascotRing} aria-hidden>
          <div className={styles.mascot}>
            <svg width="44" height="44" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="16" r="16" fill="var(--accent-amber)" />
              {/* oval eyes */}
              <ellipse cx="12" cy="15.5" rx="1.8" ry="2.6" fill="var(--notch-bg)" />
              <ellipse cx="20" cy="15.5" rx="1.8" ry="2.6" fill="var(--notch-bg)" />
            </svg>
          </div>
        </div>

        <div className={styles.waveform} aria-hidden>
          {RIGHT_BARS.map((bar, i) => (
            <span
              key={i}
              className={styles.bar}
              style={
                {
                  "--bar-h": `${bar.h}px`,
                  "--bar-delay": `${(RIGHT_BARS.length - 1 - i) * 70}ms`,
                  background: bar.color,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      </div>

      <div className={styles.labels}>
        <span className={styles.title}>Listening...</span>
        <span className={styles.hint}>release to send</span>
      </div>
    </div>
  );
}
