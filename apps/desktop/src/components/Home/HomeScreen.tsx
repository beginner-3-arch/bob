import { useState, useEffect, useRef } from "react";
import styles from "./HomeScreen.module.css";
import { useTodayTasks, formatDue, isDueTonight, toLocalISO, type Task, type TodayTasksResult } from "../../lib/useTodayTasks";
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
  now?: Date;
  onToggle: (id: string) => void;
  onOpen: (task: Task) => void;
  onDefer?: (id: string) => void;
  /** Spec 13: show Edit button when provided */
  onEdit?: (task: Task) => void;
  showDay?: boolean;
}

function TaskRow({ task, now, onToggle, onOpen, onDefer, onEdit, showDay }: TaskRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const due = formatDue(task, now);
  const tonight = isDueTonight(task, now);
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
      {!done && (onDefer || onEdit) && (
        <div className={styles.taskActions}>
          {onEdit && (
            <button
              className={styles.editBtn}
              aria-label="Edit task"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(task);
              }}
            >
              Edit
            </button>
          )}
          {onDefer && (
            <>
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
                      onOpen(task);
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
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ---- Date/greeting header ------------------------------------------

function getGreeting(now: Date): string {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function getDayCondition(dueTonightCount: number): string {
  if (dueTonightCount === 1) return "One due at 23:59";
  if (dueTonightCount > 1) return `${dueTonightCount} due tonight`;
  return "Nothing due today";
}

function DateHeader({ dueTonightCount, now }: { dueTonightCount: number; now: Date }) {
  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric",
  });
  const condition = getDayCondition(dueTonightCount);
  const isDeadline = dueTonightCount > 0;

  return (
    <div className={styles.dateHeader}>
      <div className={styles.dateRow}>
        <span className={styles.dateGreeting}>{getGreeting(now)}</span>
        <span className={styles.dateLabel}>{dateLabel}</span>
      </div>
      <span className={`${styles.dateCondition} ${isDeadline ? styles.dateConditionDue : ""}`}>
        {condition}
      </span>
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
            {dueCount} DUE TONIGHT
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

interface CalendarViewProps {
  now: Date;
  connected: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

function CalendarView({ now, connected, onConnect, onDisconnect }: CalendarViewProps) {
  const days = getEventDays(now);
  const todayISO = toLocalISO(now);
  const [selectedDay, setSelectedDay] = useState<string>(todayISO);

  useEffect(() => {
    if (!days.includes(selectedDay)) {
      setSelectedDay(todayISO);
    }
  }, [todayISO, days, selectedDay]);

  const events = getEventsForDay(selectedDay, now);

  function formatDayLabel(iso: string): string {
    const d = new Date(iso + "T00:00:00");
    const diff = Math.round(
      (d.getTime() - new Date(todayISO + "T00:00:00").getTime()) / 86400000
    );
    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  }

  // ---- Not connected: empty state + CTA ----
  if (!connected) {
    const now2 = now;
    const tueLabel = now2.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }).toUpperCase();
    return (
      <div className={styles.calendarEmpty}>
        <div className={styles.calendarEmptyLabel}>{tueLabel} · NOTHING CONNECTED</div>
        <p className={styles.calendarEmptyCopy}>No classes imported yet.</p>
        <button type="button" className={styles.ctaBtn} onClick={onConnect}>
          Connect calendar
        </button>
      </div>
    );
  }

  // ---- Connected: badge + Disconnect + events ----
  return (
    <div className={styles.calendarView}>
      {/* Connected badge */}
      <div className={styles.calendarConnectedBar}>
        <span className={styles.calendarBadge}>Google Calendar · read-only</span>
        <button type="button" className={styles.disconnectSmallBtn} onClick={onDisconnect}>
          Disconnect
        </button>
      </div>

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
  now: Date;
  doneCount: number;
  totalCount: number;
  onToggle: (id: string) => void;
  onOpen: (task: Task) => void;
  onDefer: (id: string) => void;
  /** Spec 13: open the new-task form */
  onAddTask: () => void;
  /** Spec 13: open the edit form for a task */
  onEditTask: (task: Task) => void;
}

function TasksView({ allTasks, now, doneCount, onToggle, onOpen, onDefer, onAddTask, onEditTask }: TasksViewProps) {
  const todayISO = toLocalISO(now);

  const openTasks = allTasks.filter(
    (t) => t.state !== "done" && t.state !== "deferred"
  );
  const doneTodayTasks = allTasks.filter(
    (t) => t.state === "done" && t.planned_day === todayISO
  );

  return (
    <div className={styles.tasksView}>
      {/* ASSIGNMENTS header with + Add task CTA */}
      <div className={styles.sectionHeader}>
        <span className={styles.sectionLabel}>ASSIGNMENTS</span>
        <span className={styles.sectionDot} aria-hidden />
        <span className={styles.sectionLabel}>
          {openTasks.length === 0 ? "nothing yet" : `${openTasks.length} open`}
        </span>
        <div className={styles.headerSpacer} />
        <button
          type="button"
          className={styles.addTaskBtn}
          aria-label="Add task"
          onClick={onAddTask}
        >
          + Add task
        </button>
      </div>

      {/* OPEN section */}
      <div className={styles.sectionHeader}>
        <span className={styles.sectionLabel}>OPEN</span>
        <span className={styles.sectionDot} aria-hidden />
        <span className={styles.sectionLabel}>{openTasks.length}</span>
      </div>
      <div className={styles.taskList}>
        {openTasks.length === 0 ? (
          <div className={styles.emptyBlock}>
            <p className={styles.emptyState}>No tasks yet</p>
            <p className={styles.emptyHint}>Add one and Lumi plans your evening around it.</p>
            <button type="button" className={styles.ctaBtn} onClick={onAddTask}>
              Add your first task
            </button>
          </div>
        ) : (
          openTasks.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              now={now}
              onToggle={onToggle}
              onOpen={onOpen}
              onDefer={onDefer}
              onEdit={onEditTask}
              showDay={t.planned_day !== todayISO}
            />
          ))
        )}
      </div>

      {/* DONE section */}
      <div className={`${styles.sectionHeader} ${styles.sectionHeaderMuted}`}>
        <span className={styles.sectionLabel}>DONE</span>
        <span className={styles.sectionDot} aria-hidden />
        <span className={styles.sectionLabel}>{doneCount}</span>
      </div>
      {doneTodayTasks.length === 0 ? (
        <p className={styles.emptyStateSmall}>Finished tasks show up here.</p>
      ) : (
        <div className={styles.taskList}>
          {doneTodayTasks.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              now={now}
              onToggle={onToggle}
              onOpen={onOpen}
            />
          ))}
        </div>
      )}

      {/* THIS WEEK hint when no open tasks */}
      {openTasks.length === 0 && doneTodayTasks.length === 0 && (
        <>
          <div className={`${styles.sectionHeader} ${styles.sectionHeaderMuted}`}>
            <span className={styles.sectionLabel}>THIS WEEK</span>
          </div>
          <p className={styles.emptyStateSmall}>Your week fills in as you add tasks.</p>
        </>
      )}
    </div>
  );
}

// ---- Ask bar with suggestion pills ---------------------------------

const HOME_SUGGESTIONS = [
  "what's my schedule today?",
  "check my assignments",
  "what's due tonight?",
] as const;

interface AskBarProps {
  onSubmit: (q: string) => void;
  onFocus: () => void;
}

function AskBar({ onSubmit, onFocus }: AskBarProps) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function submit(q?: string) {
    const text = (q ?? value).trim();
    if (!text) return;
    onSubmit(text);
    setValue("");
  }

  function handlePill(label: string) {
    submit(label);
  }

  return (
    <div className={styles.askBarWrapper}>
      <div className={styles.pillRow}>
        {HOME_SUGGESTIONS.map((s) => (
          <button
            key={s}
            className={styles.suggestionPill}
            tabIndex={0}
            onClick={() => handlePill(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className={styles.askBar}>
        <input
          ref={inputRef}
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
          onClick={() => submit()}
          disabled={!value.trim()}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
            <path d="M7 12V2M7 2L3 6M7 2L11 6"
              stroke="currentColor" strokeWidth="1.5"
              strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}

// ---- Main component ------------------------------------------------

interface HomeScreenProps {
  onNavigate?: (screen: PanelScreen) => void;
  onAsk: (question?: string) => void;
  /** Spec 03: direct task click → Answer with task context */
  onOpenTask?: (task: Task) => void;
  /** Spec 04: allow external callers (Ask→answer) to force a tab */
  initialTab?: Tab;
  /** Notify parent whenever active Home tab changes (including initial read) */
  onTabChange?: (tab: Tab) => void;
  /** Shared task state from App so notch summary stays in sync */
  todayTasks?: TodayTasksResult;
  /** Frozen story clock when demo mode is active */
  frozenDate?: Date | null;
  /** Spec 13: open the new-task form */
  onAddTask?: () => void;
  /** Spec 13: open the edit form for a task */
  onEditTask?: (task: Task) => void;
  /** Spec 13: whether Google Calendar is connected */
  calendarConnected?: boolean;
  /** Spec 13: open the calendar connect screen */
  onConnectCalendar?: () => void;
  /** Spec 13: open the connected screen (or disconnect) */
  onDisconnectCalendar?: () => void;
  /**
   * Spec 16: open the nudge screen for the given task.
   * Called from the nudge card in the Today tab.
   */
  onNudge?: (taskLabel: string, timeLeft: string, task?: Task) => void;
}

export default function HomeScreen({
  onAsk,
  onOpenTask,
  initialTab,
  onTabChange,
  todayTasks,
  frozenDate = null,
  onAddTask,
  onEditTask,
  calendarConnected = false,
  onConnectCalendar,
  onDisconnectCalendar,
  onNudge,
}: HomeScreenProps) {
  const [tab, setTab] = useState<Tab>(() => initialTab ?? readTab());
  const fallbackTodayTasks = useTodayTasks(frozenDate);
  const { tasks, allTasks, doneCount, totalCount, dueTonightCount, toggleDone, deferToTomorrow } =
    todayTasks ?? fallbackTodayTasks;
  const now = frozenDate ?? new Date();

  // Keep tab in sync with external force (e.g. Answer screen switching to calendar)
  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
      saveTab(initialTab);
    }
  }, [initialTab]);

  // Keep parent (App notch context) in sync with active tab
  useEffect(() => {
    onTabChange?.(tab);
  }, [tab, onTabChange]);

  function switchTab(t: Tab) {
    setTab(t);
    saveTab(t);
  }

  function handleOpenTask(task: Task) {
    if (onOpenTask) {
      onOpenTask(task);
    } else {
      onAsk(`Tell me about ${task.course} · ${task.title}`);
    }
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
            <DateHeader dueTonightCount={dueTonightCount} now={now} />
            <SectionHeader dueCount={dueTonightCount} />
            <div className={styles.taskList}>
              {tasks.length === 0 ? (
                <p className={styles.emptyState}>Nothing due today — enjoy the quiet.</p>
              ) : (
                tasks.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    now={now}
                    onToggle={toggleDone}
                    onOpen={handleOpenTask}
                  />
                ))
              )}
            </div>
            {/* Spec 16: nudge card — shown when there's a task due tonight */}
            {dueTonightCount > 0 && onNudge && (() => {
              const dueTask = tasks.find((t) => t.due_at && /^\d{4}-\d{2}-\d{2}/.test(t.due_at) && isDueTonight(t, now));
              if (!dueTask) return null;
              const taskLabel = `${dueTask.course} · ${dueTask.title}`;
              return (
                <button
                  type="button"
                  className={styles.nudgeCard}
                  onClick={() => onNudge(taskLabel, "2 hours", dueTask)}
                  data-testid="nudge-card"
                  aria-label="Open deadline nudge"
                >
                  <span className={styles.nudgeTitle}>{taskLabel} is due in 2 hours</span>
                  <span className={styles.nudgeSub}>One session is enough to start.</span>
                </button>
              );
            })()}
          </>
        )}

        {tab === "calendar" && (
          <CalendarView
            now={now}
            connected={calendarConnected}
            onConnect={onConnectCalendar ?? (() => {})}
            onDisconnect={onDisconnectCalendar ?? (() => {})}
          />
        )}

        {tab === "tasks" && (
          <TasksView
            allTasks={allTasks}
            now={now}
            doneCount={doneCount}
            totalCount={totalCount}
            onToggle={toggleDone}
            onOpen={handleOpenTask}
            onDefer={deferToTomorrow}
            onAddTask={onAddTask ?? (() => {})}
            onEditTask={onEditTask ?? (() => {})}
          />
        )}
      </div>

      {/* Ask bar with suggestion pills — always visible */}
      <AskBar
        onSubmit={(q) => onAsk(q)}
        onFocus={() => onAsk()}
      />
    </div>
  );
}
