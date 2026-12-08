/**
 * Lumi Design Tokens — TypeScript constants
 * Mirrors packages/tokens/src/styles.css for use in JS/TS logic
 */

export const COLORS = {
  ink950: "#0f1114",
  ink900: "#14161a",
  ink800: "#1c1f24",
  ink700: "#262a31",
  ink600: "#3a3f48",
  ink400: "#6b717c",
  mist300: "#a7adb8",
  mist200: "#c9cdd4",
  paper50:  "#fbf8f2",
  paper100: "#f6f1e7",
  paper200: "#ece5d6",
  paper300: "#ddd4c1",
  lamp300: "#f9cf7e",
  lamp500: "#f5b84b",
  lamp700: "#b87a12",
  sage300: "#c3d8c3",
  sage500: "#9dbf9e",
  sage700: "#4f7a52",
  clay500: "#e9a07a",
  red500:  "#e5675a",
} as const;

export const NOTCH_COLORS = {
  bg:     "#050608",
  text:   "#f5f6f8",
  muted:  "#9aa0ab",
  ink:    "#161917",
  cover:  "#15171b",
  amber:  "#f5b84b",
  orange: "#e89e7a",
  lilac:  "#b7aee0",
  sage:   "#a8c8b4",
  blue:   "#a6c1e3",
  clay:   "#e5675a",
} as const;

/** Window sizes per UI state (spec 01, spec 11, spec 18) */
export const PANEL_SIZES = {
  minimized:   { w: 200, h: 34 },
  compact:     { w: 420, h: 42 },
  listening:   { w: 420, h: 120 },
  panel:       { w: 760, h: 312, overlayW: 780, overlayH: 344 },
  onboarding:  { w: 640, h: 760 },
} as const;

export type PanelState = keyof typeof PANEL_SIZES;
