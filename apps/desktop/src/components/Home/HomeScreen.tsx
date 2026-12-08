import { useState, useEffect } from "react";
import styles from "./HomeScreen.module.css";
import { useTodayTasks, formatDue, isDueTonight, type Task } from "../../lib/useTodayTasks";
import { getEventDays, getEventsForDay, type CalendarEvent } from "../../lib/useCalendarEvents";
import type { PanelScreen } from "../../lib/shellState";

// ---- Tab state (persisted to localStorage) -------------------------

type Tab = "today" | "calendar" | "tasks";
const TAB_KEY = "lumi_active_tab";

function readTab(): Tab {
  try {
    const v = localStorage.getItem(TAB_KEY);
    if (v === "calendar" || v === "tasks") return v;
  } catch { /* ignore */ }
  return "today";
}

function saveTab(t: Tab) {
  try { localStorage.setItem(TAB_KEY, t); } catch { /* ignore */ }
}

// ---- Tab bar -------------------------------------------------------

interface TabBarProps {
  active: Tab;
  doneCount: number;
  totalCount: number;
  onSelect: (t: Tab) => void;
}

function TabBar({ active, doneCount, totalCount, onSelect }: TabBarProps) {
  return (
    <div className={styles.tabBar} role="tablist">
      <button
        role="tab"
        aria-selected={active === "today"}
        className={`${styles.tab} ${active === "today" ? styles.tabActive : ""}`}
        onClick={() => onSelect("today")}
      >
        Today
      </button>
      <button
        role="tab"
        aria-selected={active === "calendar"}
        className={`${styles.tab} ${active === "calendar" ? styles.tabActive : ""}`}
        onClick={() => onSelect("calendar")}
      >
        Calendar
      </button>
      <button
        role="tab"
        aria-selected={active === "tasks"}
        className={`${styles.tab} ${active === "tasks" ? styles.tabActive : ""}`}
        onClick={() => onSelect("tasks")}
      >
        Tasks
        <span className={styles.tabBadge}>{doneCount}/{totalCount}</span>
      </button>
    </div>
  );
}

// ---- Task row (shared between Today and Tasks tabs) ----------------

interface TaskRowProps {
  task: Task;
  onToggle: (id: string) => void;
  onOpen: (task: Task) => void;
  onDefer?: (id: string) => void;
  showDay?: boolean;
}

function TaskRow({ task, onToggle, onOpen, onDefer, showDay }: TaskRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const due = formatDue(task);
  const tonight = isDueTonight(task);
  const done = task.state === "done";

  return (
    <div
      className={`${styles.taskRow} ${done ? styles.taskRowDone : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`${task.course} · ${task.title}${due ? `, ${due}` : ""}`}
      onClick={() => { if (!menuOpen) onOpen(task); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onOpen(task); }}
    >
      {/* Status circle */}
      <button
        className={`${styles.circle} ${done ? styles.circleDone : ""}`}
        aria-label={done ? "Mark as open" : "Mark as done"}
        onClick={(e) => {
          e.stopPropagation();
          onToggle(task.id);
        }}
      >
        {done && (
          <svg width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden>
            <path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.5"
              strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>

      {/* Task info */}
      <div className={styles.taskInfo}>
        <span className={styles.taskTitle}>
          <span className={styles.taskCourse}>{task.course}</span>
          {" · "}
          {task.title}
        </span>
        <div className={styles.taskMeta}>
          {showDay && (
            <span className={styles.taskDay}>{task.planned_day}</span>
          )}
          {due && (
            <span className={`${styles.taskDue} ${tonight ? styles.taskDueTonight : ""}`}>
              {due}
            </span>
          )}
        </div>
      </div>

      {/* Task actions menu (Tasks tab only) */}
      {onDefer && !done && (
        <div className={styles.taskActions}>
          <button
            className={styles.actionMenuBtn}
            aria-label="Task actions"
            onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
              <circle cx="7" cy="3" r="1.2" fill="currentColor" />
              <circle cx="7" cy="7" r="1.2" fill="currentColor" />
              <circle cx="7" cy="11" r="1.2" fill="currentColor" />
            </svg>
          </button>
          {menuOpen && (
            <div className={styles.actionMenu} role="menu">
              <button
                className={styles.actionItem}
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  onOpen(task); // Start focus → navigates to focus screen (spec 06)
                }}
              >
                Start focus
              </button>
              <button
                className={styles.actionItem}
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  onDefer(task.id);
                }}
              >
                Defer to tomorrow
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---- Section header ------------------------------------------------

function SectionHeader({ dueCount }: { dueCount: number }) {
  return (
    <div className={styles.sectionHeader}>
      <span className={styles.sectionLabel}>TODAY</span>
      {dueCount > 0 && (
        <>
          <span className={styles.sectionDot} aria-hidden />
          <span className={styles.sectionLabel}>
            {dueCount} DUE {dueCount === 1 ? "TONIGHT" : "TONIGHT"}
          </span>
        </>
      )}
    </div>
  );
}

// ---- Calendar event row -------------------------------------------

function EventRow({ event }: { event: CalendarEvent }) {
  const kindClass =
    event.kind === "class"    ? styles.eventClass :
    event.kind === "free"     ? styles.eventFree  :
    styles.eventDeadline;

  return (
    <div className={`${styles.eventRow} ${kindClass}`}>
      <span className={styles.eventTime}>
        {event.startTime}
        {event.kind !== "deadline" && event.endTime !== event.startTime
          ? `–${event.endTime}`
          : ""}
      </span>
      <span className={styles.eventLabel}>{event.label}</span>
      {event.kind === "deadline" && (
        <span className={styles.eventBadge}>DUE</span>
      )}
    </div>
  );
}

// ---- Calendar view -------------------------------------------------

function CalendarView() {
  const days = getEventDays();
  const todayISO = new Date().toISOString().slice(0, 10);
  const [selectedDay, setSelectedDay] = useState<string>(todayISO);

  const events = getEventsForDay(selectedDay);

  function formatDayLabel(iso: string): string {
    const d = new Date(iso + "T00:00:00");
    const diff = Math.round(
      (d.getTime() - new Date(todayISO + "T00:00:00").getTime()) / 86400000
    );
    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  }

  return (
    <div className={styles.calendarView}>
      {/* Day selector */}
      <div className={styles.daySelector} role="tablist" aria-label="Select day">
        {days.map((day) => (
          <button
            key={day}
            role="tab"
            aria-selected={selectedDay === day}
            className={`${styles.dayBtn} ${selectedDay === day ? styles.dayBtnActive : ""}`}
            onClick={() => setSelectedDay(day)}
          >
            {formatDayLabel(day)}
          </button>
        ))}
      </div>

      {/* Events list */}
      <div className={styles.eventList}>
        {events.length === 0 ? (
          <p className={styles.emptyState}>Nothing scheduled — free day.</p>
        ) : (
          events.map((e) => <EventRow key={e.id} event={e} />)
        )}
      </div>
    </div>
  );
}

// ---- Tasks view (all tasks across days) ---------------------------

interface TasksViewProps {
  allTasks: Task[];
  doneCount: number;
  totalCount: number;
  onToggle: (id: string) => void;
  onOpen: (task: Task) => void;
  onDefer: (id: string) => void;
}

function TasksView({ allTasks, doneCount, totalCount, onToggle, onOpen, onDefer }: TasksViewProps) {
  const todayISO = new Date().toISOString().slice(0, 10);

  const openTasks = allTasks.filter(
    (t) => t.state !== "done" && t.state !== "deferred"
  );
  const doneTodayTasks = allTasks.filter(
    (t) => t.state === "done" && t.planned_day === todayISO
  );

  return (
    <div className={styles.tasksView}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionLabel}>OPEN</span>
        <span className={styles.sectionDot} aria-hidden />
        <span className={styles.sectionLabel}>{openTasks.length} tasks</span>
      </div>
      <div className={styles.taskList}>
        {openTasks.length === 0 ? (
          <p className={styles.emptyState}>All done! Nothing open.</p>
        ) : (
          openTasks.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              onToggle={onToggle}
              onOpen={onOpen}
              onDefer={onDefer}
              showDay={t.planned_day !== todayISO}
            />
          ))
        )}
      </div>

      {doneTodayTasks.length > 0 && (
        <>
          <div className={`${styles.sectionHeader} ${styles.sectionHeaderMuted}`}>
            <span className={styles.sectionLabel}>DONE TODAY</span>
            <span className={styles.sectionDot} aria-hidden />
            <span className={styles.sectionLabel}>{doneCount}/{totalCount}</span>
          </div>
          <div className={styles.taskList}>
            {doneTodayTasks.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                onToggle={onToggle}
                onOpen={onOpen}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ---- Ask bar -------------------------------------------------------

interface AskBarProps {
  onSubmit: (q: string) => void;
  onFocus: () => void;
}

function AskBar({ onSubmit, onFocus }: AskBarProps) {
  const [value, setValue] = useState("");

  function submit() {
    const q = value.trim();
    if (!q) return;
    onSubmit(q);
    setValue("");
  }

  return (
    <div className={styles.askBar}>
      <input
        className={styles.askInput}
        type="text"
        placeholder="Ask Lumi…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onFocus={onFocus}
        onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        aria-label="Ask Lumi"
      />
      <button
        className={`${styles.askSend} ${value.trim() ? styles.askSendActive : ""}`}
        aria-label="Send"
        onClick={submit}
        disabled={!value.trim()}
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

interface HomeScreenProps {
  onNavigate?: (screen: PanelScreen) => void;
  onAsk: (question?: string) => void;
  /** Spec 04: allow external callers (Ask→answer) to force a tab */
  initialTab?: Tab;
}

export default function HomeScreen({ onAsk, initialTab }: HomeScreenProps) {
  const [tab, setTab] = useState<Tab>(() => initialTab ?? readTab());
  const { tasks, allTasks, doneCount, totalCount, dueTonightCount, toggleDone, deferToTomorrow } = useTodayTasks();

  // Keep tab in sync with external force (e.g. Answer screen switching to calendar)
  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
      saveTab(initialTab);
    }
  }, [initialTab]);

  function switchTab(t: Tab) {
    setTab(t);
    saveTab(t);
  }

  function handleOpenTask(task: Task) {
    onAsk(`Tell me about ${task.course} · ${task.title}`);
  }

  return (
    <div className={styles.root}>
      {/* Tab bar */}
      <TabBar
        active={tab}
        doneCount={doneCount}
        totalCount={totalCount}
        onSelect={switchTab}
      />

      {/* Body */}
      <div className={styles.body}>
        {tab === "today" && (
          <>
            <SectionHeader dueCount={dueTonightCount} />
            <div className={styles.taskList}>
              {tasks.length === 0 ? (
                <p className={styles.emptyState}>Nothing due today — enjoy the quiet.</p>
              ) : (
                tasks.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    onToggle={toggleDone}
                    onOpen={handleOpenTask}
                  />
                ))
              )}
            </div>
          </>
        )}

        {tab === "calendar" && <CalendarView />}

        {tab === "tasks" && (
          <TasksView
            allTasks={allTasks}
            doneCount={doneCount}
            totalCount={totalCount}
            onToggle={toggleDone}
            onOpen={handleOpenTask}
            onDefer={deferToTomorrow}
          />
        )}
      </div>

      {/* Pre-ask caption + ask bar — always visible */}
      <p className={styles.preAskNote}>
        Lumi can open your calendar or a task. It never opens a feed.
      </p>
      <AskBar
        onSubmit={(q) => onAsk(q)}
        onFocus={() => onAsk()}
      />
    </div>
  );
}
