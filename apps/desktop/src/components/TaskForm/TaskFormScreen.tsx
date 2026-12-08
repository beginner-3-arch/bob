/**
 * TaskFormScreen — Spec 13 · Task form (new / edit)
 *
 * Screens 27 (add), 27b (edit), 27c (first task)
 * No tab bar, no composer — focus mode.
 *
 * Fields:
 *   TASK       — single-line input ("What needs doing?")
 *   COURSE     — chip CS204 · Stats · Writing · Other  (default CS204)
 *   DUE        — chip Tonight · Tomorrow · Friday · Pick date  (default Tonight)
 *   HOW HEAVY  — chip Light · Medium · Heavy  (default Medium)
 */
import { useState } from "react";
import styles from "./TaskFormScreen.module.css";
import type { Task, TaskWeight } from "../../lib/useTodayTasks";

const COURSES = ["CS204", "Stats", "Writing", "Other"] as const;
type Course = typeof COURSES[number];

const DUE_CHIPS = ["Tonight", "Tomorrow", "Friday", "Pick date"] as const;
type DueChip = typeof DUE_CHIPS[number];

const WEIGHTS: { label: string; value: TaskWeight }[] = [
  { label: "Light",  value: "light"  },
  { label: "Medium", value: "medium" },
  { label: "Heavy",  value: "heavy"  },
];

interface TaskFormScreenProps {
  /** null = new task, non-null = edit task */
  task: Task | null;
  /** Today ISO string — used to set planned_day for new tasks */
  todayISO: string;
  onSave: (task: Task) => void;
  onCancel: () => void;
}

function dueLabelFromTask(task: Task, todayISO: string): DueChip {
  if (!task.due_at) return "Tonight";
  if (task.due_at === "tomorrow") return "Tomorrow";
  if (task.due_at === "Friday") return "Friday";
  if (task.due_at.startsWith(todayISO) && task.due_at.includes("T23:59")) return "Tonight";
  if (/^\d{4}-\d{2}-\d{2}/.test(task.due_at)) return "Pick date";
  return "Tonight";
}

function pickDateFromTask(task: Task): string {
  if (!task.due_at) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(task.due_at)) return task.due_at.slice(0, 10);
  return "";
}

function courseFromTask(task: Task): Course {
  if ((COURSES as readonly string[]).includes(task.course)) return task.course as Course;
  return "Other";
}

export default function TaskFormScreen({ task, todayISO, onSave, onCancel }: TaskFormScreenProps) {
  const isNew = task === null;

  const [title, setTitle] = useState(task?.title ?? "");
  const [course, setCourse] = useState<Course>(task ? courseFromTask(task) : "CS204");
  const [dueChip, setDueChip] = useState<DueChip>(task ? dueLabelFromTask(task, todayISO) : "Tonight");
  const [pickDate, setPickDate] = useState<string>(task ? pickDateFromTask(task) : "");
  const [weight, setWeight] = useState<TaskWeight>(task?.weight ?? "medium");
  const [titleError, setTitleError] = useState(false);
  const [dateError, setDateError] = useState(false);

  function buildDueAt(): string | null {
    switch (dueChip) {
      case "Tonight":   return `${todayISO}T23:59:00`;
      case "Tomorrow":  return "tomorrow";
      case "Friday":    return "Friday";
      case "Pick date": return pickDate ? `${pickDate}T23:59:00` : null;
    }
  }

  function handleSave() {
    const trimmed = title.trim();
    if (!trimmed) {
      setTitleError(true);
      return;
    }
    setTitleError(false);
    if (dueChip === "Pick date" && !pickDate) {
      setDateError(true);
      return;
    }
    setDateError(false);
    const due_at = buildDueAt();
    const saved: Task = {
      id:          task?.id ?? `task-${Date.now()}`,
      course:      course,
      title:       trimmed,
      due_at,
      state:       task?.state ?? "open",
      planned_day: task?.planned_day ?? todayISO,
      sort:        task?.sort ?? Date.now(),
      weight,
    };
    onSave(saved);
  }

  const titleValid = title.trim().length > 0;
  const canSave = titleValid && (dueChip !== "Pick date" || !!pickDate);

  const screenTitle = isNew ? "NEW TASK" : "EDIT TASK";
  const screenSub   = isNew ? "one line is enough" : "change it, then save";
  const saveLabel   = isNew ? "Add task" : "Save task";

  return (
    <div className={styles.root}>
      {/* Header */}
      <div className={styles.header}>
        <span className={styles.headerTitle}>{screenTitle}</span>
        <span className={styles.headerSub}>{screenSub}</span>
      </div>

      <div className={styles.grid}>
        {/* Left column: TASK + COURSE */}
        <div className={styles.col}>
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="task-title">TASK</label>
            <input
              id="task-title"
              className={`${styles.textInput} ${titleError ? styles.datePickerError : ""}`}
              type="text"
              placeholder="What needs doing?"
              value={title}
              onChange={(e) => { setTitle(e.target.value); if (titleError) setTitleError(false); }}
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") handleSave(); }}
            />
            {titleError && (
              <span className={styles.errorMsg}>Title is required.</span>
            )}
          </div>

          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>COURSE</span>
            <div className={styles.chipRow}>
              {COURSES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`${styles.chip} ${course === c ? styles.chipActive : ""}`}
                  onClick={() => setCourse(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: DUE + HOW HEAVY + Actions */}
        <div className={styles.col}>
          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>DUE</span>
            <div className={styles.chipRow}>
              {DUE_CHIPS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`${styles.chip} ${dueChip === d ? styles.chipActive : ""}`}
                  onClick={() => { setDueChip(d); setDateError(false); }}
                >
                  {d}
                </button>
              ))}
            </div>
            {dueChip === "Pick date" && (
              <input
                type="date"
                className={`${styles.datePicker} ${dateError ? styles.datePickerError : ""}`}
                value={pickDate}
                min={todayISO}
                onChange={(e) => { setPickDate(e.target.value); setDateError(false); }}
              />
            )}
            {dateError && (
              <span className={styles.errorMsg}>Pick a date before saving.</span>
            )}
          </div>

          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>HOW HEAVY</span>
            <div className={styles.chipRow}>
              {WEIGHTS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  className={`${styles.chip} ${weight === w.value ? styles.chipActive : ""}`}
                  onClick={() => setWeight(w.value)}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.actions}>
            <button type="button" className={styles.cancelBtn} onClick={onCancel}>
              Cancel
            </button>
            <button
              type="button"
              className={`${styles.saveBtn} ${canSave ? styles.saveBtnActive : ""}`}
              disabled={!canSave}
              onClick={handleSave}
            >
              {saveLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
