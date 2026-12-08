/**
 * useOnline — Spec 16 · Offline resilience
 *
 * Tracks navigator.onLine and fires when connectivity changes.
 * Returns `online: boolean` and the previous value so callers can detect
 * the transition back (offline → online → show "Back online." toast).
 */

import { useState, useEffect } from "react";

export function useOnline() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    function handleOnline() { setOnline(true); }
    function handleOffline() { setOnline(false); }

    window.addEventListener("online",  handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online",  handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return online;
}
