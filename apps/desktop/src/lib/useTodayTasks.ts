/**
 * useTodayTasks — Spec 03 · Today / Home data layer
 *
 * Returns up to 3 open tasks for today, one completed task for the "X of 3"
 * counter, and helpers to toggle done.
 *
 * Production path: query SQLite via tauri-plugin-sql.
 * Dev/web path: static seed matching the demo story (CS204 / Stats / Writing).
 */
import { useState, useCallback, useEffect, useRef } from "react";
import { loadTasksFromDb, saveTaskToDb, type DbTaskRow } from "./tauriBridge";

export type TaskState = "open" | "focus" | "done" | "deferred";
export type TaskWeight = "light" | "medium" | "heavy";

const TASKS_STORAGE_KEY = "lumi_tasks";

function normalizeWeight(w: string | undefined): TaskWeight {
  if (w === "light" || w === "heavy") return w;
  return "medium";
}

function normalizeState(s: string | undefined): TaskState {
  if (s === "focus" || s === "done" || s === "deferred") return s;
  return "open";
}

function loadTasksFromStorage(dayISO: string): Task[] {
  try {
    const raw = localStorage.getItem(TASKS_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map((item: Partial<Task>, idx: number) => ({
          id: String(item.id ?? `task-${idx}`),
          course: String(item.course ?? "Other"),
          title: String(item.title ?? ""),
          due_at: item.due_at ?? null,
          state: normalizeState(item.state),
          planned_day: String(item.planned_day ?? dayISO),
          sort: typeof item.sort === "number" ? item.sort : idx,
          weight: normalizeWeight(item.weight),
        }));
      }
    }
  } catch { /* ignore */ }
  return createSeedTasks(dayISO);
}

function persistTasksToStorage(tasks: Task[]) {
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
  } catch { /* ignore */ }
}

function toDbTask(t: Task): DbTaskRow {
  return {
    id: t.id,
    course: t.course,
    title: t.title,
    due_at: t.due_at,
    state: t.state,
    planned_day: t.planned_day,
    sort: t.sort,
    weight: t.weight,
  };
}

export interface Task {
  id: string;
  course: string;
  title: string;
  due_at: string | null;   // ISO date string or human label ("tomorrow", "Friday")
  state: TaskState;
  planned_day: string;     // YYYY-MM-DD
  sort: number;
  weight: TaskWeight;      // spec 13 migration 004
}

export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Format a due label for display ("due 23:59", "tomorrow", "Friday") */
export function formatDue(task: Task, now: Date = new Date()): string {
  if (!task.due_at) return "";
  // If it's already a human label (seed), return as-is
  if (!/^\d{4}-\d{2}-\d{2}/.test(task.due_at)) return task.due_at;
  // Otherwise parse and format
  const d = new Date(task.due_at);
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isToday) {
    return `due ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow =
    d.getFullYear() === tomorrow.getFullYear() &&
    d.getMonth() === tomorrow.getMonth() &&
    d.getDate() === tomorrow.getDate();
  if (isTomorrow) return "tomorrow";
  return d.toLocaleDateString(undefined, { weekday: "long" });
}

/** True when the task is due today (i.e., due label starts with "due") */
export function isDueTonight(task: Task, now: Date = new Date()): boolean {
  if (!task.due_at) return false;
  if (!/^\d{4}-\d{2}-\d{2}/.test(task.due_at)) return false;
  const d = new Date(task.due_at);
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

// ---- Seed tasks (dev / demo — no SQLite needed) ----------------
function tomorrowISOFrom(base: Date): string {
  const d = new Date(base);
  d.setDate(d.getDate() + 1);
  return toLocalISO(d);
}

function createSeedTasks(dayISO: string): Task[] {
  return [
    {
      id: "seed-1",
      course: "CS204",
      title: "BFS lab 3",
      due_at: `${dayISO}T23:59:00`,
      state: "open",
      planned_day: dayISO,
      sort: 0,
      weight: "heavy",
    },
    {
      id: "seed-2",
      course: "Stats",
      title: "problem set 4",
      due_at: "tomorrow",
      state: "open",
      planned_day: dayISO,
      sort: 1,
      weight: "medium",
    },
    {
      id: "seed-3",
      course: "Writing",
      title: "200 words",
      due_at: "Friday",
      state: "open",
      planned_day: dayISO,
      sort: 2,
      weight: "light",
    },
    {
      id: "seed-4",
      course: "Reading",
      title: "ch. 6",
      due_at: null,
      state: "done",
      planned_day: dayISO,
      sort: 3,
      weight: "medium",
    },
  ];
}

export interface TodayTasksResult {
  /** Up to 3 open tasks for today (excludes deferred) */
  tasks: Task[];
  /** All tasks across all days (for the Tasks tab) */
  allTasks: Task[];
  /** Count of tasks done today (for "X of 3" display) */
  doneCount: number;
  /** Total planned today (open + done) */
  totalCount: number;
  /** Count due tonight */
  dueTonightCount: number;
  /** Toggle a task between open ↔ done */
  toggleDone: (id: string) => void;
  /** Mark a task as done (idempotent) */
  markDone: (id: string) => void;
  /** Defer a task to tomorrow (quiet-roll, no guilt) */
  deferToTomorrow: (id: string) => void;
  /** Store the task as the active context for Answer screen */
  openTaskContext: (task: Task) => void;
  /** The last task opened as context (for Answer screen) */
  activeTask: Task | null;
  /** Reset tasks & active task back to fresh initial state */
  resetTasks: () => void;
  /** Spec 13: insert or update a task (INSERT … ON CONFLICT id DO UPDATE) */
  saveTask: (task: Task) => void;
  /** Spec 13: the task being edited (passed to task-edit screen) */
  editingTask: Task | null;
  /** Spec 13: set task to edit (or null to clear) */
  setEditingTask: (task: Task | null) => void;
}

export function useTodayTasks(frozenDate: Date | null = null): TodayTasksResult {
  const effectiveNow = frozenDate ?? new Date();
  const todayISO = toLocalISO(effectiveNow);
  const prevTodayISORef = useRef(todayISO);

  const [taskList, setTaskList] = useState<Task[]>(() => loadTasksFromStorage(todayISO));
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Hydrate from SQLite task table when running inside Tauri
  useEffect(() => {
    let cancelled = false;
    void loadTasksFromDb().then((rows) => {
      if (cancelled || !rows || rows.length === 0) return;
      const hydrated: Task[] = rows.map((r) => ({
        id: r.id,
        course: r.course,
        title: r.title,
        due_at: r.due_at,
        state: normalizeState(r.state),
        planned_day: r.planned_day,
        sort: r.sort,
        weight: normalizeWeight(r.weight),
      }));
      persistTasksToStorage(hydrated);
      setTaskList(hydrated);
    });
    return () => { cancelled = true; };
  }, []);

  // Re-anchor seed tasks when demo mode updates frozenDate after initial mount
  useEffect(() => {
    const prevISO = prevTodayISORef.current;
    if (prevISO === todayISO) return;
    prevTodayISORef.current = todayISO;
    setTaskList((prev) => {
      const next = prev.map((t) => {
        if (!t.id.startsWith("seed-")) return t;
        const planned_day = t.planned_day === prevISO ? todayISO : t.planned_day;
        const due_at =
          t.due_at && t.due_at.startsWith(prevISO)
            ? `${todayISO}${t.due_at.slice(prevISO.length)}`
            : t.due_at;
        return { ...t, planned_day, due_at };
      });
      return next;
    });
  }, [todayISO]);

  const openTaskContext = useCallback((task: Task) => {
    setActiveTask(task);
  }, []);

  const toggleDone = useCallback((id: string) => {
    setTaskList((prev) => {
      let updated: Task | undefined;
      const next = prev.map((t) => {
        if (t.id !== id) return t;
        updated = { ...t, state: t.state === "done" ? ("open" as TaskState) : ("done" as TaskState) };
        return updated;
      });
      persistTasksToStorage(next);
      if (updated) void saveTaskToDb(toDbTask(updated));
      return next;
    });
  }, []);

  const markDone = useCallback((id: string) => {
    setTaskList((prev) => {
      let updated: Task | undefined;
      const next = prev.map((t) => {
        if (t.id !== id || t.state === "done") return t;
        updated = { ...t, state: "done" as TaskState };
        return updated;
      });
      if (updated) {
        persistTasksToStorage(next);
        void saveTaskToDb(toDbTask(updated));
      }
      return next;
    });
  }, []);

  /** Defer: move planned_day to tomorrow, state back to open (F4: no penalty) */
  const deferToTomorrow = useCallback((id: string) => {
    const nextDay = tomorrowISOFrom(frozenDate ?? new Date());
    setTaskList((prev) => {
      let updated: Task | undefined;
      const next = prev.map((t) => {
        if (t.id !== id) return t;
        updated = { ...t, planned_day: nextDay, state: "open" as TaskState };
        return updated;
      });
      persistTasksToStorage(next);
      if (updated) void saveTaskToDb(toDbTask(updated));
      return next;
    });
  }, [frozenDate]);

  const open = taskList.filter(
    (t) => t.planned_day === todayISO && t.state !== "done" && t.state !== "deferred"
  ).slice(0, 3);

  const doneCount = taskList.filter(
    (t) => t.planned_day === todayISO && t.state === "done"
  ).length;

  const totalCount = taskList.filter(
    (t) => t.planned_day === todayISO && t.state !== "deferred"
  ).length;

  const dueTonightCount = open.filter((t) => isDueTonight(t, effectiveNow)).length;

  const resetTasks = useCallback(() => {
    try { localStorage.removeItem(TASKS_STORAGE_KEY); } catch { /* ignore */ }
    setTaskList(createSeedTasks(todayISO));
    setActiveTask(null);
    setEditingTask(null);
  }, [todayISO]);

  /** INSERT … ON CONFLICT id DO UPDATE — upsert by id */
  const saveTask = useCallback((task: Task) => {
    void saveTaskToDb(toDbTask(task));
    setTaskList((prev) => {
      const idx = prev.findIndex((t) => t.id === task.id);
      const next = idx === -1
        ? [...prev, task]
        : prev.map((t, i) => (i === idx ? task : t));
      persistTasksToStorage(next);
      return next;
    });
  }, []);

  return {
    tasks: open,
    allTasks: taskList,
    doneCount,
    totalCount,
    dueTonightCount,
    toggleDone,
    markDone,
    deferToTomorrow,
    openTaskContext,
    activeTask,
    resetTasks,
    saveTask,
    editingTask,
    setEditingTask,
  };
}
