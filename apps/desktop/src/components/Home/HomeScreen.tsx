import { useState, useEffect } from "react";
import styles from "./HomeScreen.module.css";
import { useTodayTasks, formatDue, isDueTonight, toLocalISO, type Task, type TodayTasksResult } from "../../lib/useTodayTasks";
import { getEventDays, getEventsForDay, type CalendarEvent } from "../../lib/useCalendarEvents";
import type { PanelScreen } from "../../lib/shellState";
// getEventsForDay is imported above — used directly in TodayWidgetGrid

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

// ---- Spec 18: Today 3-column widget grid ---------------------------

interface TodayWidgetGridProps {
  tasks: Task[];
  allTasks: Task[];
  now: Date;
  dueTonightCount: number;
  doneCount: number;
  totalCount: number;
  onToggle: (id: string) => void;
  onOpen: (task: Task) => void;
  onNudge?: (taskLabel: string, timeLeft: string, task?: Task) => void;
  calendarConnected: boolean;
  onConnectCalendar: () => void;
}

function TodayWidgetGrid({
  tasks,
  allTasks,
  now,
  dueTonightCount,
  doneCount,
  totalCount,
  onToggle,
  onOpen,
  onNudge,
  calendarConnected,
  onConnectCalendar,
}: TodayWidgetGridProps) {
  const todayISO = toLocalISO(now);
  // Today tasks = tasks planned for today (up to 3 when nudge bar is present, 4 otherwise)
  const nudgeTask = dueTonightCount > 0
    ? tasks.find((t) => t.due_at && isDueTonight(t, now))
    : undefined;
  const todayList = tasks.slice(0, nudgeTask && onNudge ? 3 : 4);
  const todayIds = new Set(tasks.map((t) => t.id));
  // "Next up" = open tasks NOT in today's list (upcoming, not today)
  // Shows tasks from future days or unscheduled tasks — no duplicates with Today column
  const nextUp = allTasks
    .filter((t) => t.state !== "done" && t.state !== "deferred" && !todayIds.has(t.id))
    .slice(0, 4);

  // Calendar mini: today's day/month + first event if connected
  const dayNum = now.getDate().toString();
  const monthStr = now.toLocaleDateString(undefined, { month: "short" }).toUpperCase();
  const todayEvents = calendarConnected ? getEventsForDay(todayISO, now) : [];
  const nextEvent = todayEvents[0];

  return (
    <div className={styles.widgetGrid} data-testid="today-widget-grid">
      {/* Column 1: Next up (240px) */}
      <div className={styles.widget} data-testid="widget-next-up">
        <div className={styles.widgetHeader}>
          <span className={styles.widgetTitle}>NEXT UP</span>
          <span className={styles.widgetTitle} style={{ opacity: 0.6 }}>
            {doneCount}/{totalCount}
          </span>
        </div>
        <div className={styles.widgetBody}>
          {nextUp.length === 0 ? (
            <p className={styles.wEmpty}>All done 🎉</p>
          ) : (
            nextUp.map((t) => {
              const due = formatDue(t, now);
              const tonight = isDueTonight(t, now);
              return (
                <div
                  key={t.id}
                  className={styles.wTaskRow}
                  role="button"
                  tabIndex={0}
                  aria-label={`${t.course} · ${t.title}${due ? `, ${due}` : ""}`}
                  onClick={() => onOpen(t)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onOpen(t); }}
                >
                  <button
                    className={styles.wCircle}
                    aria-label={`Mark ${t.title} done`}
                    onClick={(e) => { e.stopPropagation(); onToggle(t.id); }}
                  />
                  <span className={styles.wTaskLabel}>
                    <span className={styles.wTaskCourse}>{t.course}</span>
                    {" · "}{t.title}
                  </span>
                  {due && (
                    <span className={`${styles.wTaskDue} ${tonight ? styles.wTaskDueTonight : ""}`}>
                      {due}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Column 2: Today list (270px) */}
      <div className={styles.widget} data-testid="widget-today">
        <div className={styles.widgetHeader}>
          <span className={styles.widgetTitle}>TODAY</span>
          {dueTonightCount > 0 && (
            <span className={styles.widgetTitle} style={{ color: "var(--accent-lamp-text)" }}>
              {dueTonightCount} DUE TONIGHT
            </span>
          )}
        </div>
        <div className={styles.widgetBody}>
          {todayList.length === 0 ? (
            <p className={styles.wEmpty}>Nothing today — enjoy the quiet.</p>
          ) : (
            todayList.map((t) => {
              const due = formatDue(t, now);
              const tonight = isDueTonight(t, now);
              const done = t.state === "done";
              return (
                <div
                  key={t.id}
                  className={styles.wTaskRow}
                  style={{ opacity: done ? 0.45 : 1 }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${t.course} · ${t.title}${due ? `, ${due}` : ""}`}
                  onClick={() => onOpen(t)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onOpen(t); }}
                >
                  <button
                    className={`${styles.wCircle} ${done ? styles.wCircleDone : ""}`}
                    aria-label={done ? "Mark open" : "Mark done"}
                    onClick={(e) => { e.stopPropagation(); onToggle(t.id); }}
                  >
                    {done && (
                      <svg width="8" height="6" viewBox="0 0 8 6" fill="none" aria-hidden>
                        <path d="M1 3L3 5L7 1" stroke="currentColor" strokeWidth="1.5"
                          strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </button>
                  <span className={styles.wTaskLabel}>
                    <span className={styles.wTaskCourse}>{t.course}</span>
                    {" · "}{t.title}
                  </span>
                  {due && (
                    <span className={`${styles.wTaskDue} ${tonight ? styles.wTaskDueTonight : ""}`}>
                      {due}
                    </span>
                  )}
                </div>
              );
            })
          )}

          {/* Nudge bar — sits inside Today column so right widgets remain exact 87px */}
          {nudgeTask && onNudge && (
            <button
              type="button"
              className={styles.nudgeBar}
              onClick={() => onNudge(`${nudgeTask.course} · ${nudgeTask.title}`, "2 hours", nudgeTask)}
              data-testid="nudge-card"
              aria-label="Open deadline nudge"
            >
              <span className={styles.nudgeBarTitle}>
                {nudgeTask.course} · {nudgeTask.title} is due in 2 hours
              </span>
              <span className={styles.nudgeBarSub}>One session is enough to start.</span>
            </button>
          )}
        </div>
      </div>

      {/* Column 3: Calendar mini + Buddy (190px, 87px height each) */}
      <div className={styles.widgetStack}>
        {/* Calendar mini */}
        <div className={styles.widgetHalf} data-testid="widget-calendar">
          <div className={styles.widgetHeader}>
            <span className={styles.widgetTitle}>CALENDAR</span>
          </div>
          <div className={styles.widgetBody}>
            {calendarConnected ? (
              <>
                <div className={styles.calMiniDateRow}>
                  <span className={styles.calMiniDay}>{dayNum}</span>
                  <span className={styles.calMiniMonth}>{monthStr}</span>
                </div>
                {nextEvent ? (
                  <span className={styles.calMiniEvent}>{nextEvent.startTime} · {nextEvent.label}</span>
                ) : (
                  <span className={styles.calMiniEvent}>No events today</span>
                )}
              </>
            ) : (
              <button type="button" className={styles.buddyMiniCta} onClick={onConnectCalendar}>
                Connect
              </button>
            )}
          </div>
        </div>

        {/* Buddy mini */}
        <div className={styles.widgetHalf} data-testid="widget-buddy">
          <div className={styles.widgetHeader}>
            <span className={styles.widgetTitle}>BUDDY</span>
          </div>
          <div className={styles.widgetBody}>
            <span className={styles.buddyMiniStatus}>
              Find someone studying the same thing.
            </span>
          </div>
        </div>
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
      {tab === "today" ? (
        /* Spec 18: 3-column widget grid replaces flat list for Today tab */
        <TodayWidgetGrid
          tasks={tasks}
          allTasks={allTasks}
          now={now}
          dueTonightCount={dueTonightCount}
          doneCount={doneCount}
          totalCount={totalCount}
          onToggle={toggleDone}
          onOpen={handleOpenTask}
          onNudge={onNudge}
          calendarConnected={calendarConnected}
          onConnectCalendar={onConnectCalendar ?? (() => {})}
        />
      ) : (
        <div className={styles.body}>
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
      )}
    </div>
  );
}
