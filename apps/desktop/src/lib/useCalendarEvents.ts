/**
 * useCalendarEvents — Spec 04 · Planner / Calendar tab
 *
 * Provides seed calendar events: classes, free blocks, and deadlines.
 * Future: replace with real OS calendar / ICS import (backlog T9.3).
 */

import { toLocalISO } from "./useTodayTasks";

export type CalendarEventKind = "class" | "free" | "deadline";

export interface CalendarEvent {
  id: string;
  date: string;        // YYYY-MM-DD
  startTime: string;   // HH:MM 24h
  endTime: string;     // HH:MM 24h (or same as start for deadline)
  kind: CalendarEventKind;
  label: string;
  course?: string;
}

// ---- Seed data ---------------------------------------------------------
// Builds dates relative to "today" (today, +1, +2) for a live-feeling demo.

function dateRelative(offset: number, baseDate: Date = new Date()): string {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + offset);
  return toLocalISO(d);
}

function buildSeed(baseDate: Date = new Date()): CalendarEvent[] {
  const today = dateRelative(0, baseDate);
  const tomorrow = dateRelative(1, baseDate);
  const dayAfter = dateRelative(2, baseDate);

  return [
    // --- Today ---
    {
      id: "ev-1",
      date: today,
      startTime: "08:00",
      endTime: "09:30",
      kind: "class",
      label: "CS204 Lecture",
      course: "CS204",
    },
    {
      id: "ev-2",
      date: today,
      startTime: "13:00",
      endTime: "14:30",
      kind: "class",
      label: "Stats Discussion",
      course: "Stats",
    },
    {
      id: "ev-3",
      date: today,
      startTime: "19:00",
      endTime: "20:00",
      kind: "free",
      label: "Free · 45 min study block",
    },
    {
      id: "ev-4",
      date: today,
      startTime: "23:59",
      endTime: "23:59",
      kind: "deadline",
      label: "CS204 BFS lab 3 — due",
      course: "CS204",
    },
    // --- Tomorrow ---
    {
      id: "ev-5",
      date: tomorrow,
      startTime: "09:00",
      endTime: "10:30",
      kind: "class",
      label: "CS204 Lab",
      course: "CS204",
    },
    {
      id: "ev-6",
      date: tomorrow,
      startTime: "14:00",
      endTime: "15:00",
      kind: "class",
      label: "Writing Workshop",
      course: "Writing",
    },
    {
      id: "ev-7",
      date: tomorrow,
      startTime: "23:59",
      endTime: "23:59",
      kind: "deadline",
      label: "Stats problem set 4 — due",
      course: "Stats",
    },
    // --- Day after tomorrow ---
    {
      id: "ev-8",
      date: dayAfter,
      startTime: "11:00",
      endTime: "12:30",
      kind: "class",
      label: "Reading Seminar",
      course: "Reading",
    },
  ];
}

const SEED_EVENTS = buildSeed();

/** Returns distinct YYYY-MM-DD dates that have events, sorted ascending. */
export function getEventDays(baseDate?: Date): string[] {
  const events = baseDate ? buildSeed(baseDate) : SEED_EVENTS;
  const days = [...new Set(events.map((e) => e.date))].sort();
  return days;
}

/** Returns events for a given YYYY-MM-DD date, sorted by start time. */
export function getEventsForDay(date: string, baseDate?: Date): CalendarEvent[] {
  const events = baseDate ? buildSeed(baseDate) : SEED_EVENTS;
  return events.filter((e) => e.date === date).sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );
}

/** All seed events */
export function getAllEvents(baseDate?: Date): CalendarEvent[] {
  return baseDate ? buildSeed(baseDate) : SEED_EVENTS;
}
