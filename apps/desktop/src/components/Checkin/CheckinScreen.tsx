import { useEffect, useRef } from "react";
import styles from "./CheckinScreen.module.css";
import { saveCheckinAnswer } from "../../lib/dayRecord";

/** Spec 06 — Check-in screen (after timer ends or End gently)
 *
 * Single question, 3 answers, no essay.
 * Ignoring for 60 s auto-sets answer = "ignored" and calls onIgnored.
 */
interface CheckinScreenProps {
  taskLabel?: string;
  /** Task id for persisting the checkin answer */
  taskId?: string;
  /** Date string (YYYY-MM-DD) for dayRecord persistence */
  dateISO?: string;
  /** Called when user taps "Done" */
  onDone: () => void;
  /** Called when user taps "Stuck" → back to Answer */
  onStuck: () => void;
  /** Called when user taps "Need a break" → close panel */
  onBreak: () => void;
  /** Called after 60 s of no interaction */
  onIgnored: () => void;
}

const IGNORE_TIMEOUT_MS = 60_000;

export default function CheckinScreen({
  taskLabel,
  taskId,
  dateISO,
  onDone,
  onStuck,
  onBreak,
  onIgnored,
}: CheckinScreenProps) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-ignore after 60 s — no ping, no guilt
  useEffect(() => {
    timerRef.current = setTimeout(() => {
      if (taskId) saveCheckinAnswer(taskId, "ignored", dateISO);
      onIgnored();
    }, IGNORE_TIMEOUT_MS);
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, [onIgnored, taskId, dateISO]);

  function clearTimer() {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  return (
    <div className={styles.root}>
      {taskLabel && (
        <div className={styles.taskLabel}>{taskLabel}</div>
      )}
      <div className={styles.question}>How did that block go?</div>
      <div className={styles.answers}>
        <button
          className={`${styles.answer} ${styles.answerDone}`}
          onClick={() => {
            clearTimer();
            if (taskId) saveCheckinAnswer(taskId, "done", dateISO);
            onDone();
          }}
        >
          Done
        </button>
        <button
          className={`${styles.answer} ${styles.answerStuck}`}
          onClick={() => {
            clearTimer();
            if (taskId) saveCheckinAnswer(taskId, "stuck", dateISO);
            onStuck();
          }}
        >
          Stuck
        </button>
        <button
          className={`${styles.answer} ${styles.answerBreak}`}
          onClick={() => {
            clearTimer();
            if (taskId) saveCheckinAnswer(taskId, "need_a_break", dateISO);
            onBreak();
          }}
        >
          Need a break
        </button>
      </div>
    </div>
  );
}
