/**
 * Shell state machine — Spec 01 + Spec 11
 *
 * idle (minimized/compact notch) ──hold──▶ listening ──release──▶ panel(lastScreen)
 * idle ──click──▶ panel(lastScreen)
 * panel ──Esc──▶ idle
 */

/** Visible notch sub-state (spec 11) */
export type NotchMode = "minimized" | "compact";

/** Active full-screen panel (spec 03–08, spec 12–14, spec 16–17) */
export type PanelScreen =
  | "home"
  | "ask"
  | "answer"
  | "focus"
  | "checkin"
  | "buddy"
  | "session"
  | "done"
  | "onboarding"
  | "settings"
  | "profile"
  | "delete"
  | "task-new"
  | "task-edit"
  | "calendar-connect"
  | "calendar-connected"
  | "spotify-connect"
  | "spotify"
  | "spotify-lyrics"
  | "offline"
  | "answer-failed"
  | "nudge"
  /** Spec 17: permission screen (screen 25) */
  | "permission";

export type ShellState =
  | { mode: "idle";      notch: NotchMode; lastScreen: PanelScreen }
  | { mode: "listening"; lastScreen: PanelScreen }
  | { mode: "panel";     screen: PanelScreen };

export type ShellAction =
  | "HOLD_START"
  | "HOLD_END"
  | "CLICK"
  | "ESC"
  | "MOUSE_ENTER"
  | "MOUSE_LEAVE"
  | { type: "OPEN_SCREEN"; screen: PanelScreen };

export function shellReducer(
  state: ShellState,
  action: ShellAction
): ShellState {
  const a = typeof action === "string" ? { type: action } : action;

  switch (state.mode) {
    case "idle": {
      switch (a.type) {
        case "HOLD_START":
          return { mode: "listening", lastScreen: state.lastScreen };
        case "CLICK":
          return { mode: "panel", screen: state.lastScreen };
        case "MOUSE_ENTER":
          return { ...state, notch: "compact" };
        case "MOUSE_LEAVE":
          return { ...state, notch: "minimized" };
        case "OPEN_SCREEN":
          return { mode: "panel", screen: a.screen };
        default:
          return state;
      }
    }
    case "listening": {
      switch (a.type) {
        case "HOLD_END":
          return { mode: "panel", screen: state.lastScreen };
        case "ESC":
          return { mode: "idle", notch: "minimized", lastScreen: state.lastScreen };
        default:
          return state;
      }
    }
    case "panel": {
      switch (a.type) {
        case "ESC":
          return { mode: "idle", notch: "minimized", lastScreen: state.screen };
        case "OPEN_SCREEN":
          return { mode: "panel", screen: a.screen };
        default:
          return state;
      }
    }
  }
}
