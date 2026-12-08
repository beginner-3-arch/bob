import { useEffect, useState } from "react";
import styles from "./DoneScreen.module.css";
import type { Task } from "../../lib/useTodayTasks";
import { getDayRecords } from "../../lib/dayRecord";

/** Spec 06 — Done / Day-close screen
 *
 * Shows one circle per task.
 * - Tap a circle to toggle the completion record (N of M updates live) and edit its note.
 * - Tap the note trigger under a task to edit its manual note without toggling completion.
 * - Shows a warm, non-gamified one-sentence summary.
 * - "Back to Lumi" collapses to notch idle.
 */
interface DoneScreenProps {
  tasks: Task[];
  doneCount: number;
  totalCount: number;
  dateISO?: string;
  onBackToLumi: () => void;
  /** Toggle a task between open ↔ done so N of M updates live */
  onToggleDone?: (taskId: string) => void;
  /** Notify parent when a note is edited */
  onNoteChange?: (taskId: string, note: string) => void;
}

/** Produce a warm, specific, non-judgy tone sentence — no 🎉, no streak. */
function toneSentence(doneCount: number, totalCount: number): string {
  if (totalCount === 0) return "No tasks planned today — a quiet one.";
  if (doneCount === 0) return "Nothing checked off today. Tomorrow is fresh.";
  if (doneCount === totalCount) {
    if (totalCount === 1) return "One thing, done. That was the whole job.";
    return `All ${totalCount}. That's a solid day.`;
  }
  const remaining = totalCount - doneCount;
  if (doneCount === 1) {
    return `One of ${totalCount}. The other ${remaining === 1 ? "one" : `${remaining}`} will keep.`;
  }
  if (doneCount === 2 && totalCount === 3) {
    return "Two of three. The third one is the ugly one.";
  }
  return `${doneCount} of ${totalCount}. The rest roll forward quietly.`;
}

interface NoteEditorState {
  taskId: string;
  value: string;
}

function loadNotesMap(dateISO?: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const r of getDayRecords(dateISO)) {
    if (r.note !== undefined) {
      map[r.taskId] = r.note;
    }
  }
  return map;
}

export default function DoneScreen({
  tasks,
  doneCount,
  totalCount,
  dateISO,
  onBackToLumi,
  onToggleDone,
  onNoteChange,
}: DoneScreenProps) {
  const [notesByTaskId, setNotesByTaskId] = useState<Record<string, string>>(() =>
    loadNotesMap(dateISO)
  );
  const [editing, setEditing] = useState<NoteEditorState | null>(null);

  useEffect(() => {
    setNotesByTaskId(loadNotesMap(dateISO));
  }, [dateISO]);

  function openNoteEditor(taskId: string) {
    setEditing({ taskId, value: notesByTaskId[taskId] ?? "" });
  }

  function handleCircleClick(task: Task) {
    onToggleDone?.(task.id);
    if (editing?.taskId === task.id) {
      setEditing(null);
    } else {
      openNoteEditor(task.id);
    }
  }

  function handleNoteSubmit(taskId: string) {
    if (editing && editing.taskId === taskId) {
      const nextNote = editing.value.trim();
      setNotesByTaskId((prev) => ({ ...prev, [taskId]: nextNote }));
      onNoteChange?.(taskId, nextNote);
      setEditing(null);
    }
  }

  const tone = toneSentence(doneCount, totalCount);

  return (
    <div className={styles.root}>
      {/* Task circles row */}
      <div className={styles.circlesRow} aria-label="Task circles — tap to update record or note">
        {tasks.map((task) => {
          const isDone = task.state === "done";
          const isEditing = editing?.taskId === task.id;
          const savedNote = notesByTaskId[task.id];
          return (
            <div key={task.id} className={styles.circleWrapper}>
              <button
                className={`${styles.circle} ${isDone ? styles.circleDone : styles.circleOpen}`}
                aria-label={`${task.course} · ${task.title}${isDone ? " — done" : " — open"} · tap to toggle and edit note`}
                aria-pressed={isDone}
                onClick={() => handleCircleClick(task)}
                title={`Tap to change the record for ${task.title}`}
              >
                {isDone
                  ? <svg width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden>
                      <path d="M1 4 L4 7 L9 1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  : null}
              </button>
              <span className={styles.circleLabel}>
                <span className={styles.circleCourse}>{task.course}</span>
                <span className={styles.circleTitle}>{task.title}</span>
              </span>
              <button
                type="button"
                className={styles.noteTrigger}
                onClick={() => (isEditing ? setEditing(null) : openNoteEditor(task.id))}
                title={savedNote ? `Edit note: ${savedNote}` : "Add a note"}
              >
                {savedNote || "add note"}
              </button>
              {isEditing && (
                <div className={styles.noteEditor}>
                  <input
                    className={styles.noteInput}
                    autoFocus
                    placeholder="Add a note…"
                    value={editing.value}
                    onChange={(e) => setEditing({ taskId: task.id, value: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleNoteSubmit(task.id);
                      if (e.key === "Escape") setEditing(null);
                    }}
                  />
                  <button
                    className={styles.noteSave}
                    onClick={() => handleNoteSubmit(task.id)}
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Live counter */}
      <div className={styles.counter} aria-live="polite">
        {doneCount} of {totalCount}
      </div>

      {/* Tone sentence */}
      <div className={styles.tone}>{tone}</div>

      {/* Back to Lumi */}
      <button className={styles.backBtn} onClick={onBackToLumi}>
        Back to Lumi
      </button>
    </div>
  );
}
