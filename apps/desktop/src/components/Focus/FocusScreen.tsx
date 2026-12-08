import { useEffect, useRef, useState } from "react";
import styles from "./FocusScreen.module.css";

interface FocusScreenProps {
  /** Default block length from onboarding profile (25 | 50 | 75 min) */
  defaultDuration: 25 | 50 | 75;
  taskLabel?: string;
  onEndGently: () => void;
  onComplete: () => void;
}

function formatMMSS(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function FocusScreen({
  defaultDuration,
  taskLabel = "CS204 · BFS lab 3 · deep work",
  onEndGently,
  onComplete,
}: FocusScreenProps) {
  const totalMs = defaultDuration * 60 * 1000;
  const [remainingMs, setRemainingMs] = useState(totalMs);
  const [paused, setPaused] = useState(false);

  const endAtRef = useRef<number>(Date.now() + totalMs);
  const remainingRef = useRef<number>(totalMs);

  useEffect(() => {
    const nextTotal = defaultDuration * 60 * 1000;
    remainingRef.current = nextTotal;
    endAtRef.current = Date.now() + nextTotal;
    setRemainingMs(nextTotal);
    setPaused(false);
  }, [defaultDuration]);

  useEffect(() => {
    if (paused) return;

    endAtRef.current = Date.now() + remainingRef.current;
    let rafId = 0;

    const tick = () => {
      const left = Math.max(0, endAtRef.current - Date.now());
      remainingRef.current = left;
      setRemainingMs(left);
      if (left <= 0) {
        onComplete();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused, onComplete]);

  function togglePause() {
    if (paused) {
      endAtRef.current = Date.now() + remainingRef.current;
      setPaused(false);
    } else {
      remainingRef.current = Math.max(0, endAtRef.current - Date.now());
      setRemainingMs(remainingRef.current);
      setPaused(true);
    }
  }

  return (
    <div className={styles.root}>
      <div className={styles.taskLabel}>{taskLabel}</div>
      <div className={styles.timer} aria-live="off">
        {formatMMSS(remainingMs)}
      </div>
      <div className={styles.controls}>
        <button className={styles.btnSecondary} onClick={togglePause}>
          {paused ? "Resume" : "Pause"}
        </button>
        <button className={styles.btnGhost} onClick={onEndGently}>
          End gently
        </button>
      </div>
    </div>
  );
}
