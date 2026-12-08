/**
 * useTodayTasks — Spec 03 · Today / Home data layer
 *
 * Returns up to 3 open tasks for today, one completed task for the "X of 3"
 * counter, and helpers to toggle done.
 *
 * Production path: query SQLite via tauri-plugin-sql.
 * Dev/web path: static seed matching the demo story (CS204 / Stats / Writing).
 */
import { useState, useCallback } from "react";

export type TaskState = "open" | "focus" | "done" | "deferred";

export interface Task {
  id: string;
  course: string;
  title: string;
  due_at: string | null;   // ISO date string or human label ("tomorrow", "Friday")
  state: TaskState;
  planned_day: string;     // YYYY-MM-DD
  sort: number;
}

/** Format a due label for display ("due 23:59", "tomorrow", "Friday") */
export function formatDue(task: Task): string {
  if (!task.due_at) return "";
  // If it's already a human label (seed), return as-is
  if (!/^\d{4}-\d{2}-\d{2}/.test(task.due_at)) return task.due_at;
  // Otherwise parse and format
  const d = new Date(task.due_at);
  const now = new Date();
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
export function isDueTonight(task: Task): boolean {
  if (!task.due_at) return false;
  if (!/^\d{4}-\d{2}-\d{2}/.test(task.due_at)) return false;
  const d = new Date(task.due_at);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

// ---- Seed tasks (dev / demo — no SQLite needed) ----------------
const today = new Date();
const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

function tomorrowISO(): string {
  const d = new Date(today);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const SEED_TASKS: Task[] = [
  {
    id: "seed-1",
    course: "CS204",
    title: "BFS lab 3",
    due_at: `${todayISO}T23:59:00`,
    state: "open",
    planned_day: todayISO,
    sort: 0,
  },
  {
    id: "seed-2",
    course: "Stats",
    title: "problem set 4",
    due_at: "tomorrow",
    state: "open",
    planned_day: todayISO,
    sort: 1,
  },
  {
    id: "seed-3",
    course: "Writing",
    title: "200 words",
    due_at: "Friday",
    state: "open",
    planned_day: todayISO,
    sort: 2,
  },
  {
    id: "seed-4",
    course: "Reading",
    title: "ch. 6",
    due_at: null,
    state: "done",
    planned_day: todayISO,
    sort: 3,
  },
];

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
  /** Defer a task to tomorrow (quiet-roll, no guilt) */
  deferToTomorrow: (id: string) => void;
}

export function useTodayTasks(): TodayTasksResult {
  const [taskList, setTaskList] = useState<Task[]>(SEED_TASKS);

  const toggleDone = useCallback((id: string) => {
    setTaskList((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, state: t.state === "done" ? "open" : "done" }
          : t
      )
    );
  }, []);

  /** Defer: move planned_day to tomorrow, state back to open (F4: no penalty) */
  const deferToTomorrow = useCallback((id: string) => {
    const nextDay = tomorrowISO();
    setTaskList((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, planned_day: nextDay, state: "open" as TaskState }
          : t
      )
    );
  }, []);

  const open = taskList.filter(
    (t) => t.planned_day === todayISO && t.state !== "done" && t.state !== "deferred"
  ).slice(0, 3);

  const doneCount = taskList.filter(
    (t) => t.planned_day === todayISO && t.state === "done"
  ).length;

  const totalCount = taskList.filter(
    (t) => t.planned_day === todayISO && t.state !== "deferred"
  ).length;

  const dueTonightCount = open.filter(isDueTonight).length;

  return { tasks: open, allTasks: taskList, doneCount, totalCount, dueTonightCount, toggleDone, deferToTomorrow };
}
