import { useState, useCallback } from "react";
import styles from "./Panel.module.css";
import type { PanelScreen } from "../../lib/shellState";
import type { DemoState } from "../../lib/useDemoMode";
import { toLocalISO, type Task, type TodayTasksResult } from "../../lib/useTodayTasks";
import type { FocusTimerController } from "../../lib/useFocusTimer";
import HomeScreen from "../Home/HomeScreen";
import AskScreen from "../Ask/AskScreen";
import FocusScreen from "../Focus/FocusScreen";
import AnswerScreen from "../Answer/AnswerScreen";
import CheckinScreen from "../Checkin/CheckinScreen";
import DoneScreen from "../Done/DoneScreen";
import BuddyScreen from "../Buddy/BuddyScreen";
import { saveDayRecord } from "../../lib/dayRecord";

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
  focusTimer: FocusTimerController;
  /** anon_id from profile — passed to BuddyScreen for server requests */
  anonId: string;
  /** first hobby tag from profile — used in match request */
  hobbyTag: string;
}

// Buddy is intentionally excluded from global nav — spec 07 AC #1:
// "Layar buddy tidak bisa diakses kecuali dari task/answer; tidak ada nav global ke buddy."
const APP_ICONS: Array<{ id: PanelScreen | "settings" | "close"; label: string }> = [
  { id: "settings",   label: "Settings" },
  { id: "home",       label: "Calendar" },
  { id: "home",       label: "Tasks"    },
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
  focusTimer,
  anonId,
  hobbyTag,
}: PanelProps) {
  /** Pre-filled ask query carried from HomeScreen → AskScreen */
  const [pendingQuestion, setPendingQuestion] = useState<string | undefined>(undefined);
  /** Spec 05: last submitted question (for Answer screen) */
  const [activeQuestion, setActiveQuestion] = useState<string>("");
  /** Spec 04: tab to open on Home after an Ask suggestion lands */
  const [pendingTab, setPendingTab] = useState<HomeTab | undefined>(undefined);

  const activeTask = todayTasks.activeTask;
  const dateISO = toLocalISO(demo.frozenDate ?? new Date());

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

  const handleOpenTask = useCallback((task: Task) => {
    todayTasks.openTaskContext(task);
    setActiveQuestion(`Tell me about ${task.course} · ${task.title}`);
    navigateTo("answer");
  }, [todayTasks, navigateTo]);

  function handleAskSubmit(question: string) {
    setActiveQuestion(question);
    navigateTo("answer");
  }

  function handleSwitchTab(tab: HomeTab) {
    setPendingTab(tab);
    onNavigate("home");
  }

  // ---- Check-in handlers ---------------------------------------------------

  const handleCheckinDone = useCallback(() => {
    if (activeTask) {
      todayTasks.markDone(activeTask.id);
    }
    navigateTo("done");
  }, [activeTask, todayTasks, navigateTo]);

  const handleCheckinStuck = useCallback(() => {
    // S8.b2 → back to Answer for next hint
    navigateTo("answer");
  }, [navigateTo]);

  const handleCheckinBreak = useCallback(() => {
    // S8.b3 → close panel (back to home/idle)
    navigateTo("home");
    onClose();
  }, [navigateTo, onClose]);

  const handleCheckinIgnored = useCallback(() => {
    // After 60 s of no interaction — silently close panel
    navigateTo("home");
    onClose();
  }, [navigateTo, onClose]);

  // ---- Done screen handlers ------------------------------------------------

  const handleNoteChange = useCallback((taskId: string, note: string) => {
    saveDayRecord(taskId, note, dateISO);
  }, [dateISO]);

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
            activeTask={activeTask}
          />
        );
      case "answer":
        return (
          <AnswerScreen
            question={activeQuestion}
            task={activeTask}
            scripted={demo.active}
            onStartFocus={() => {
              focusTimer.start(defaultFocusDuration);
              navigateTo("focus");
            }}
            onFindBuddy={() => navigateTo("buddy")}
            onSwitchTab={handleSwitchTab}
          />
        );
      case "focus":
        return (
          <FocusScreen
            remainingMs={focusTimer.remainingMs}
            paused={focusTimer.paused}
            showStillThere={focusTimer.showStillThere}
            taskLabel={activeTask ? `${activeTask.course} · ${activeTask.title} · deep work` : undefined}
            onTogglePause={focusTimer.togglePause}
            onRestart={focusTimer.restart}
            onEndGently={() => {
              focusTimer.stop();
              navigateTo("checkin");
            }}
            onDeferToTomorrow={activeTask ? () => {
              focusTimer.stop();
              todayTasks.deferToTomorrow(activeTask.id);
              navigateTo("home");
            } : undefined}
          />
        );
      case "checkin":
        return (
          <CheckinScreen
            taskLabel={activeTask ? `${activeTask.course} · ${activeTask.title}` : undefined}
            taskId={activeTask?.id}
            dateISO={dateISO}
            onDone={handleCheckinDone}
            onStuck={handleCheckinStuck}
            onBreak={handleCheckinBreak}
            onIgnored={handleCheckinIgnored}
          />
        );
      case "done":
        return (
          <DoneScreen
            tasks={todayTasks.allTasks.filter(
              (t) => t.planned_day === dateISO && t.state !== "deferred"
            )}
            doneCount={todayTasks.doneCount}
            totalCount={todayTasks.totalCount}
            dateISO={dateISO}
            onBackToLumi={onClose}
            onToggleDone={todayTasks.toggleDone}
            onNoteChange={handleNoteChange}
          />
        );
      case "buddy":
        return (
          <BuddyScreen
            task={activeTask}
            anonId={anonId}
            hobbyTag={hobbyTag}
            demo={demo.active}
            onClose={() => navigateTo("answer")}
            onOpenSession={() => navigateTo("session")}
          />
        );
      case "session":   return <ScreenPlaceholder name="Session" />;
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
