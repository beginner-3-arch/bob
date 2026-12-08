import { useState, useCallback } from "react";
import styles from "./Panel.module.css";
import type { PanelScreen } from "../../lib/shellState";
import type { DemoState } from "../../lib/useDemoMode";
import type { TodayTasksResult } from "../../lib/useTodayTasks";
import HomeScreen from "../Home/HomeScreen";
import AskScreen from "../Ask/AskScreen";
import FocusScreen from "../Focus/FocusScreen";

type HomeTab = "today" | "calendar" | "tasks";

// Placeholder screen components — filled in by later specs
function ScreenPlaceholder({ name }: { name: string }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      height: "100%",
      color: "var(--text-muted)",
      fontFamily: "var(--font-sans)",
      fontSize: 14,
    }}>
      {name} (coming in next spec)
    </div>
  );
}

interface PanelProps {
  screen: PanelScreen;
  onClose: () => void;
  onNavigate: (screen: PanelScreen) => void;
  demo: DemoState;
  todayTasks: TodayTasksResult;
  defaultFocusDuration: 25 | 50 | 75;
}

const APP_ICONS: Array<{ id: PanelScreen | "settings" | "close"; label: string }> = [
  { id: "settings",   label: "Settings" },
  { id: "home",       label: "Calendar" },
  { id: "home",       label: "Tasks"    },
  { id: "buddy",      label: "Buddy"    },
  { id: "ask",        label: "Screen"   },
  { id: "close",      label: "Close"    },
];

export default function Panel({
  screen,
  onClose,
  onNavigate,
  demo,
  todayTasks,
  defaultFocusDuration,
}: PanelProps) {
  /** Pre-filled ask query carried from HomeScreen → AskScreen */
  const [pendingQuestion, setPendingQuestion] = useState<string | undefined>(undefined);
  /** Spec 03: task opened for Answer context */
  const [pendingTaskLabel, setPendingTaskLabel] = useState<string | undefined>(undefined);
  /** Spec 04: tab to open on Home after an Ask suggestion lands */
  const [pendingTab, setPendingTab] = useState<HomeTab | undefined>(undefined);

  const navigateTo = useCallback((nextScreen: PanelScreen) => {
    if (nextScreen !== "home") {
      setPendingTab(undefined);
    }
    onNavigate(nextScreen);
  }, [onNavigate]);

  function handleAsk(question?: string) {
    setPendingQuestion(question);
    navigateTo("ask");
  }

  const handleOpenTask = useCallback((task: import("../../lib/useTodayTasks").Task) => {
    setPendingTaskLabel(`${task.course} · ${task.title}`);
    navigateTo("answer");
  }, [navigateTo]);

  function handleAskSubmit(question: string) {
    // TODO spec 05: route to Answer with question
    console.log("[ask]", question);
    navigateTo("answer");
  }

  function handleSwitchTab(tab: HomeTab) {
    setPendingTab(tab);
    onNavigate("home");
  }

  function renderScreen() {
    switch (screen) {
      case "home":
        return (
          <HomeScreen
            onNavigate={onNavigate}
            onAsk={handleAsk}
            onOpenTask={handleOpenTask}
            initialTab={pendingTab}
            todayTasks={todayTasks}
            frozenDate={demo.frozenDate}
          />
        );
      case "ask":
        return (
          <AskScreen
            initialQuestion={pendingQuestion}
            onSubmit={handleAskSubmit}
            onSwitchTab={handleSwitchTab}
            onNavigate={onNavigate}
          />
        );
      case "answer":    return <ScreenPlaceholder name={pendingTaskLabel ? `Answer · ${pendingTaskLabel}` : "Answer"} />;
      case "focus":
        return (
          <FocusScreen
            defaultDuration={defaultFocusDuration}
            onEndGently={() => onNavigate("checkin")}
            onComplete={() => onNavigate("checkin")}
          />
        );
      case "checkin":   return <ScreenPlaceholder name="Check-in" />;
      case "buddy":     return <ScreenPlaceholder name="Buddy" />;
      case "session":   return <ScreenPlaceholder name="Session" />;
      case "done":      return <ScreenPlaceholder name="Done" />;
      case "onboarding":return <ScreenPlaceholder name="Onboarding" />;
    }
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        {/* Top bar — 56px */}
        <header className={styles.topBar}>
          <div className={styles.topBarLeft}>
            <span className={styles.avatar} aria-hidden>
              <svg width="27" height="27" viewBox="0 0 27 27" fill="none">
                <circle cx="13.5" cy="13.5" r="13.5" fill="var(--accent-orange)" />
                <circle cx="9.5"  cy="12" r="2" fill="var(--bg-canvas)" />
                <circle cx="17.5" cy="12" r="2" fill="var(--bg-canvas)" />
                <path d="M9 18 Q13.5 21 18 18" stroke="var(--bg-canvas)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
              </svg>
            </span>
            <div className={styles.topBarText}>
              <span className={styles.topBarTitle}>Lumi</span>
              <span className={styles.topBarSub}>your study companion</span>
            </div>
          </div>

          {/* App icon bar (right) */}
          <nav className={styles.iconRow} aria-label="App icons">
            {APP_ICONS.map((icon) => (
              <button
                key={icon.label}
                className={`${styles.iconBtn} ${icon.id === "close" ? styles.iconClose : ""}`}
                aria-label={icon.label}
                onClick={() => {
                  if (icon.id === "close") onClose();
                  else if (icon.label === "Calendar") handleSwitchTab("calendar");
                  else if (icon.label === "Tasks") handleSwitchTab("tasks");
                  else if (icon.id !== "settings") navigateTo(icon.id as PanelScreen);
                }}
              >
                <span className={styles.iconGlyph} aria-hidden>
                  {icon.id === "close"           ? "✕"  :
                   icon.label === "Settings"     ? "⚙"  :
                   icon.label === "Calendar"     ? "📅" :
                   icon.label === "Tasks"        ? "✓"  :
                   icon.label === "Buddy"        ? "👤" :
                   icon.label === "Screen"       ? "⬜" : "?"}
                </span>
              </button>
            ))}
          </nav>
        </header>

        {/* Body — flex fill between top bar and bottom bar */}
        <main className={styles.body}>
          {renderScreen()}
        </main>

        {/* Bottom bar — 38px */}
        <footer className={styles.bottomBar}>
          <span className={styles.statusDot} aria-hidden />
          <span className={styles.statusText}>Ready</span>
        </footer>
      </div>
    </div>
  );
}
