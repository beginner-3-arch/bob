import { useCallback, useEffect, useRef, useState } from "react";

/** 8 minutes in ms — Spec 06 F4 "focus broken" threshold */
const IDLE_THRESHOLD_MS = 8 * 60 * 1000;

export function formatMMSS(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export interface FocusTimerController {
  active: boolean;
  durationMin: 25 | 50 | 75;
  remainingMs: number;
  paused: boolean;
  showStillThere: boolean;
  start: (duration?: 25 | 50 | 75) => void;
  togglePause: () => void;
  restart: () => void;
  stop: () => void;
  dismissStillThere: () => void;
}

/**
 * Lifted focus timer state so the timer keeps ticking accurately via
 * requestAnimationFrame + Date.now() wall-clock anchor even when the
 * panel collapses to the idle notch.
 */
export function useFocusTimer(
  defaultDuration: 25 | 50 | 75,
  onComplete: () => void
): FocusTimerController {
  const [active, setActive] = useState(false);
  const [durationMin, setDurationMin] = useState<25 | 50 | 75>(defaultDuration);
  const [remainingMs, setRemainingMs] = useState(defaultDuration * 60 * 1000);
  const [paused, setPaused] = useState(false);
  const [showStillThere, setShowStillThere] = useState(false);

  const endAtRef = useRef<number>(0);
  const remainingRef = useRef<number>(defaultDuration * 60 * 1000);
  const lastDisplaySecRef = useRef<number>(defaultDuration * 60);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const clearCompletionTimer = useCallback(() => {
    if (completionTimerRef.current !== null) {
      clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
  }, []);

  const armIdleTimer = useCallback(() => {
    clearIdleTimer();
    idleTimerRef.current = setTimeout(() => {
      setShowStillThere(true);
    }, IDLE_THRESHOLD_MS);
  }, [clearIdleTimer]);

  const finishSession = useCallback(() => {
    clearIdleTimer();
    clearCompletionTimer();
    remainingRef.current = 0;
    lastDisplaySecRef.current = 0;
    setRemainingMs(0);
    setActive(false);
    setPaused(false);
    setShowStillThere(false);
    onCompleteRef.current();
  }, [clearIdleTimer, clearCompletionTimer]);

  // Keep rAF + visibilitychange synced whenever active & unpaused
  useEffect(() => {
    if (!active || paused) {
      clearCompletionTimer();
      return;
    }

    endAtRef.current = Date.now() + remainingRef.current;
    let rafId = 0;
    let cancelled = false;

    // Backup completion timeout in case rAF is suspended while window is hidden
    completionTimerRef.current = setTimeout(() => {
      if (!cancelled && Date.now() >= endAtRef.current) {
        finishSession();
      }
    }, remainingRef.current + 50);

    const syncFromClock = () => {
      if (cancelled) return;
      const left = Math.max(0, endAtRef.current - Date.now());
      remainingRef.current = left;
      const displaySec = Math.ceil(left / 1000);
      if (displaySec !== lastDisplaySecRef.current || left <= 0) {
        lastDisplaySecRef.current = displaySec;
        setRemainingMs(left);
      }
      if (left <= 0) {
        finishSession();
        return;
      }
      rafId = requestAnimationFrame(syncFromClock);
    };

    const handleVisibilityChange = () => {
      if (!document.hidden && !cancelled) {
        const left = Math.max(0, endAtRef.current - Date.now());
        remainingRef.current = left;
        lastDisplaySecRef.current = Math.ceil(left / 1000);
        setRemainingMs(left);
        if (left <= 0) finishSession();
      }
    };

    rafId = requestAnimationFrame(syncFromClock);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      clearCompletionTimer();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [active, paused, finishSession, clearCompletionTimer]);

  // Cleanup idle timer on unmount
  useEffect(() => () => clearIdleTimer(), [clearIdleTimer]);

  const start = useCallback((duration?: 25 | 50 | 75) => {
    const mins = duration ?? defaultDuration;
    const totalMs = mins * 60 * 1000;
    setDurationMin(mins);
    remainingRef.current = totalMs;
    endAtRef.current = Date.now() + totalMs;
    lastDisplaySecRef.current = mins * 60;
    setRemainingMs(totalMs);
    setPaused(false);
    setShowStillThere(false);
    setActive(true);
    armIdleTimer();
  }, [defaultDuration, armIdleTimer]);

  const togglePause = useCallback(() => {
    if (!active) return;
    setPaused((wasPaused) => {
      if (wasPaused) {
        endAtRef.current = Date.now() + remainingRef.current;
        return false;
      }
      const left = Math.max(0, endAtRef.current - Date.now());
      remainingRef.current = left;
      lastDisplaySecRef.current = Math.ceil(left / 1000);
      setRemainingMs(left);
      return true;
    });
    setShowStillThere(false);
    armIdleTimer();
  }, [active, armIdleTimer]);

  const restart = useCallback(() => {
    const totalMs = durationMin * 60 * 1000;
    remainingRef.current = totalMs;
    endAtRef.current = Date.now() + totalMs;
    lastDisplaySecRef.current = durationMin * 60;
    setRemainingMs(totalMs);
    setPaused(false);
    setShowStillThere(false);
    setActive(true);
    armIdleTimer();
  }, [durationMin, armIdleTimer]);

  const stop = useCallback(() => {
    clearIdleTimer();
    clearCompletionTimer();
    setActive(false);
    setPaused(false);
    setShowStillThere(false);
  }, [clearIdleTimer, clearCompletionTimer]);

  const dismissStillThere = useCallback(() => {
    setShowStillThere(false);
    armIdleTimer();
  }, [armIdleTimer]);

  return {
    active,
    durationMin,
    remainingMs,
    paused,
    showStillThere,
    start,
    togglePause,
    restart,
    stop,
    dismissStillThere,
  };
}
