import { useReducer, useCallback, useEffect, useRef } from "react";
import { shellReducer, type ShellState, type ShellAction, type PanelScreen } from "./shellState";
import { setPanelSize, setClickThrough } from "./tauriBridge";
import type { PanelState } from "@lumi/tokens";

/** Map shell state → PanelState key for window sizing */
function toPanelState(state: ShellState): PanelState {
  if (state.mode === "idle") {
    return state.notch === "compact" ? "compact" : "minimized";
  }
  if (state.mode === "listening") return "listening";
  if (state.mode === "panel") {
    return state.screen === "onboarding" ? "onboarding" : "panel";
  }
  return "minimized";
}

const INITIAL_STATE: ShellState = { mode: "idle", notch: "minimized", lastScreen: "home" };

export function useShell() {
  const [state, dispatch] = useReducer(shellReducer, INITIAL_STATE);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync window size + click-through on every state change
  useEffect(() => {
    const panelState = toPanelState(state);
    void setPanelSize(panelState);

    // Click-through only when minimized/compact (idle notch) — no dead-space clicks
    const clickThrough = state.mode === "idle";
    void setClickThrough(clickThrough);
  }, [state]);

  const send = useCallback((action: ShellAction) => {
    dispatch(action);
  }, []);

  /** Open a named panel screen directly */
  const openScreen = useCallback((screen: PanelScreen) => {
    dispatch({ type: "OPEN_SCREEN", screen });
  }, []);

  /** Call on pointerdown for hold-to-talk (hold Space or hold mascot) */
  const startHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      clearTimeout(holdTimerRef.current);
    }
    holdTimerRef.current = setTimeout(() => {
      holdTimerRef.current = null;
      dispatch("HOLD_START");
    }, 150); // 150 ms threshold distinguishes hold from click
  }, []);

  /** Call on pointerup / keyup */
  const endHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
      // Short press = click (open panel)
      dispatch("CLICK");
    } else {
      // Long press released
      dispatch("HOLD_END");
    }
  }, []);

  const cancelHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  return { state, send, openScreen, startHold, endHold, cancelHold };
}
