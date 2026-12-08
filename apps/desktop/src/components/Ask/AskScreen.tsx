import { useState } from "react";
import styles from "./AskScreen.module.css";
import type { PanelScreen } from "../../lib/shellState";

// ---- Suggestion pills (spec 04: tab routing) -----------------------
// switchTab values: "calendar" | "tasks" | null (stay on current tab)
type SwitchTab = "calendar" | "tasks" | null;

const SUGGESTIONS: Array<{ label: string; switchTab: SwitchTab }> = [
  { label: "what's my schedule today?",  switchTab: "calendar" },
  { label: "check my assignments",       switchTab: "tasks"    },
  { label: "what's due tonight?",        switchTab: null       },
];

// ---- Ask bar (shared with HomeScreen, self-contained here) ---------
interface AskBarProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (q: string) => void;
}

function AskBar({ value, onChange, onSubmit }: AskBarProps) {
  return (
    <div className={styles.askBar}>
      <input
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        className={styles.askInput}
        type="text"
        placeholder="Ask Lumi…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            const q = value.trim();
            if (q) onSubmit(q);
          }
        }}
        aria-label="Ask Lumi"
      />
      <button
        className={`${styles.askSend} ${value.trim() ? styles.askSendActive : ""}`}
        aria-label="Send"
        disabled={!value.trim()}
        onClick={() => { const q = value.trim(); if (q) onSubmit(q); }}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
          <path d="M7 12V2M7 2L3 6M7 2L11 6"
            stroke="currentColor" strokeWidth="1.5"
            strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

// ---- Main component ------------------------------------------------

interface AskScreenProps {
  /** Pre-filled question (from HomeScreen task click or pill) */
  initialQuestion?: string;
  onSubmit: (question: string) => void;
  /** Spec 04: switch to Home with a specific tab after submitting */
  onSwitchTab?: (tab: "calendar" | "tasks") => void;
  onNavigate?: (screen: PanelScreen) => void;
}

function resolveSwitchTab(q: string, explicit?: SwitchTab): SwitchTab {
  if (explicit !== undefined) return explicit;
  const normalized = q.trim().toLowerCase();
  const matched = SUGGESTIONS.find((s) => s.label.toLowerCase() === normalized);
  if (matched) return matched.switchTab;
  if (normalized.includes("schedule") || normalized.includes("calendar")) return "calendar";
  if (normalized.includes("assignment") || normalized.includes("tasks")) return "tasks";
  return null;
}

export default function AskScreen({ initialQuestion = "", onSubmit, onSwitchTab }: AskScreenProps) {
  const [query, setQuery] = useState(initialQuestion);

  function handleSubmit(q: string, switchTab?: SwitchTab) {
    onSubmit(q);
    const targetTab = resolveSwitchTab(q, switchTab);
    if (targetTab && onSwitchTab) {
      onSwitchTab(targetTab);
    }
  }

  function handleSuggestion(s: typeof SUGGESTIONS[number]) {
    handleSubmit(s.label, s.switchTab);
  }

  // Current day context (spec 03: "X things, Y due 23:59")
  const now = new Date();
  const dayLabel = now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className={styles.root}>
      {/* Suggestions section */}
      <div className={styles.section}>
        <span className={styles.sectionLabel}>TRY</span>
        <div className={styles.pills}>
          {SUGGESTIONS.map((s) => (
            <button
              key={s.label}
              className={styles.pill}
              onClick={() => handleSuggestion(s)}
            >
              {s.label}
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden
                style={{ opacity: 0.5, flexShrink: 0 }}>
                <path d="M2 8L8 2M8 2H4M8 2V6"
                  stroke="currentColor" strokeWidth="1.2"
                  strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ))}
        </div>
        <p className={styles.hint}>
          Lumi answers, then opens the view or the task for you.
        </p>
        <div className={styles.shortcuts}>
          <span className={styles.kbd}>↵</span>
          <span className={styles.shortcutLabel}>to send</span>
          <span className={styles.kbd}>esc</span>
          <span className={styles.shortcutLabel}>to close</span>
        </div>
      </div>

      {/* Context panel */}
      <div className={styles.contextPanel}>
        <div className={styles.contextHeader}>
          <span className={styles.contextTitle}>IN CONTEXT</span>
          <span className={styles.contextNote}>only when you ask</span>
        </div>
        <div className={styles.contextRow}>
          <span className={styles.contextKey}>DAY</span>
          <span className={styles.contextValue}>{dayLabel} · 3 things, 1 due 23:59</span>
        </div>
        <p className={styles.contextPrivacy}>
          Reads the file, never writes the solution. No chat history, no feed.
        </p>
      </div>

      {/* Ask bar */}
      <AskBar value={query} onChange={setQuery} onSubmit={(q) => handleSubmit(q)} />
    </div>
  );
}
