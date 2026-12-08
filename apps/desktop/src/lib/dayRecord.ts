/**
 * dayRecord — Spec 06 · local persistence for day close data
 *
 * Stores per-task notes and checkin answers in localStorage.
 * Data is local-only (spec 06: "Metrik lokal tercatat ke day_record").
 * felt_less_alone is optional and only stored if the user fills it in.
 */

const STORAGE_KEY = "lumi:day_records";

export interface DayRecord {
  taskId: string;
  date: string;              // YYYY-MM-DD
  note?: string;
  checkinAnswer?: "done" | "stuck" | "need_a_break" | "ignored";
  felt_less_alone?: 1 | 2 | 3 | 4 | 5;  // optional, only if user fills
  savedAt: string;           // ISO timestamp
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function load(): DayRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as DayRecord[];
  } catch {
    return [];
  }
}

function save(records: DayRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // quota exceeded or private browsing — silently ignore
  }
}

/** Save or update the note for a task on today's date */
export function saveDayRecord(
  taskId: string,
  note: string,
  date: string = todayISO()
): void {
  const records = load();
  const idx = records.findIndex((r) => r.taskId === taskId && r.date === date);
  const updated: DayRecord = {
    ...(idx >= 0 ? records[idx] : { taskId, date }),
    note,
    savedAt: new Date().toISOString(),
  };
  if (idx >= 0) {
    records[idx] = updated;
  } else {
    records.push(updated);
  }
  save(records);
}

/** Save checkin answer (done / stuck / need_a_break / ignored) */
export function saveCheckinAnswer(
  taskId: string,
  answer: DayRecord["checkinAnswer"],
  date: string = todayISO()
): void {
  const records = load();
  const idx = records.findIndex((r) => r.taskId === taskId && r.date === date);
  const updated: DayRecord = {
    ...(idx >= 0 ? records[idx] : { taskId, date }),
    checkinAnswer: answer,
    savedAt: new Date().toISOString(),
  };
  if (idx >= 0) {
    records[idx] = updated;
  } else {
    records.push(updated);
  }
  save(records);
}

/** Read all records for a given date */
export function getDayRecords(date: string = todayISO()): DayRecord[] {
  return load().filter((r) => r.date === date);
}
