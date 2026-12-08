/**
 * useBuddy — Spec 07 · Buddy side door + Spec 15 · Buddy edge states
 *
 * State machine (Spec 15):
 *   offer ──Book──▶ booked ──Open session──▶ session ──Wrap up──▶ outcome
 *     │                └─Cancel booking──▶ cancel ──Keep──▶ booked
 *     │                                      └─Cancel──▶ offer (rematch)
 *     ├─Leave a question──▶ question-sent
 *     ├─(no tasks)──▶ none
 *     ├─(API kosong)──▶ no-match ──Widen search──▶ offer
 *     └─outcome: Helpful/Okay ──▶ Done · Not for me ──▶ report ──Done──▶ report-sent
 *
 * Privacy gate (spec 07): only sends course_code, topic, hobby_tag, slot,
 * anon_id — never task text, code, grades, full name.
 *
 * Anonymity: buddy card shows initials + course + hobby until both sides
 * accept (server-side reveal → `name_a` / `name_b` populated).
 */

import { useState, useCallback, useEffect, useRef } from "react";
import type { Task } from "./useTodayTasks";

// ---- Seed buddy (demo / no-network) ------------------------------------

export interface BuddyCard {
  initials: string;
  year: string;
  course: string;
  hobby: string;
  slot: string; // e.g. "Thursday 19:00"
  /** First name — only populated after mutual accept (accepted_a && accepted_b) */
  firstName: string | null;
}

export const SEED_BUDDY: BuddyCard = {
  initials: "A",
  year: "CS 2nd year",
  course: "same course",
  hobby: "badminton",
  slot: "Thursday 19:00",
  firstName: null,
};

// ── Ladder options ────────────────────────────────────────────────────────

/** Spec 15: full stage set */
export type BuddyStep =
  | "ladder"           // initial view: offer card (all options shown)
  | "async-compose"    // typing the async question
  | "async-sent"       // question sent — toast "answered by 07:12"
  | "scheduled-booked" // legacy: same as "booked" — Thursday confirmed
  | "booked"           // spec 15: booked stage (09b)
  | "cancel"           // spec 15: cancel confirmation (29b)
  | "question-sent"    // spec 15: left-for-andi (09c)
  | "none"             // spec 15: no tasks (09e)
  | "no-match"         // spec 15: no match yet (29)
  | "outcome"          // spec 15: post-session rating (10b)
  | "report"           // spec 15: pick report reason (10c)
  | "report-sent";     // spec 15: andi blocked (10d)

export type OutcomeChoice = "helpful" | "okay" | "not-for-me";
export type ReportReason = "no-show" | "off-topic" | "unkind";

export type MatchAcceptStatus =
  | "idle"
  | "proposed"
  | "accepted_self"
  | "live";

/** Rung availability for the current session */
export interface BuddyLadder {
  asyncAvail: true;              // always available (spec: "tawarkan paling lambat dulu")
  scheduledAvail: true;          // always available
  instantAvail: boolean;         // only if ≥3 on same task
  instantCount: number;          // current online count (seed or polled)
}

// ── State ──────────────────────────────────────────────────────────────────

export interface BuddyState {
  step: BuddyStep;
  ladder: BuddyLadder;
  buddy: BuddyCard;
  matchId: string | null;
  matchStatus: MatchAcceptStatus;
  bookedRoomId: string | null;
  asyncQuestionId: string | null;
  asyncQuestionText: string | null;  // spec 15: shown in question-sent stage
  answerToast: string | null;
  /** Error from server (non-fatal — ladder still shows) */
  serverError: string | null;
  /** While posting to server */
  posting: boolean;
  /** spec 15: blocked peer first name (for report-sent) */
  blockedPeerName: string | null;
}

// ── Hook ────────────────────────────────────────────────────────────────────

const SERVER_BASE = import.meta.env.VITE_SERVER_URL ?? "http://localhost:3001";

interface MatchRecord {
  id: string;
  status: string;
  name_a?: string;
  name_b?: string;
}

interface QuestionRecord {
  id: string;
  answer_text: string | null;
  answered_by?: string | null;
}

interface UseBuddyOptions {
  task: Task | null;
  anonId: string;
  hobbyTag: string;
  /** Demo mode: forces seed data and sets instantCount=3 */
  demo?: boolean;
  /** Preserved match info across Buddy → Session → Buddy navigation */
  initialMatchId?: string | null;
  initialPeerName?: string | null;
  onMatchChange?: (info: { matchId: string | null; peerName: string | null }) => void;
  /** Called when outcome Helpful/Okay finishes → navigate to Done */
  onOutcomeDone?: () => void;
  /** Notify parent (Panel) so answer polling persists across screen changes */
  onAsyncQuestionSent?: (questionId: string) => void;
}

export function useBuddy({
  task,
  anonId,
  hobbyTag,
  demo = false,
  initialMatchId = null,
  initialPeerName = null,
  onMatchChange,
  onOutcomeDone,
  onAsyncQuestionSent,
}: UseBuddyOptions) {
  const [state, setState] = useState<BuddyState>(() => ({
    step: task ? "ladder" : "none",
    ladder: {
      asyncAvail: true,
      scheduledAvail: true,
      instantAvail: demo,
      instantCount: demo ? 3 : 0,
    },
    buddy: {
      ...SEED_BUDDY,
      firstName: initialPeerName,
    },
    matchId: initialMatchId,
    matchStatus: initialMatchId ? "accepted_self" : "idle",
    bookedRoomId: null,
    asyncQuestionId: null,
    asyncQuestionText: null,
    answerToast: null,
    serverError: null,
    posting: false,
    blockedPeerName: null,
  }));

  const matchPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const questionPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const demoToastRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (matchPollRef.current) {
      clearInterval(matchPollRef.current);
      matchPollRef.current = null;
    }
    if (questionPollRef.current) {
      clearInterval(questionPollRef.current);
      questionPollRef.current = null;
    }
    if (demoToastRef.current) {
      clearTimeout(demoToastRef.current);
      demoToastRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  // Sync instant availability with demo mode or server presence check
  useEffect(() => {
    if (demo) {
      setState((s) => ({
        ...s,
        ladder: { ...s.ladder, instantAvail: true, instantCount: 3 },
      }));
      return;
    }
    if (!task) {
      setState((s) => ({
        ...s,
        step: "none",
        ladder: { ...s.ladder, instantAvail: false, instantCount: 0 },
      }));
      return;
    }

    let cancelled = false;
    const url = `${SERVER_BASE}/v1/match-requests/instant?course_code=${encodeURIComponent(task.course)}&topic=${encodeURIComponent(task.title)}`;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { count: number; available: boolean } | null) => {
        if (cancelled || !data) return;
        const avail = Boolean(data.available && data.count >= 3);
        setState((s) => ({
          ...s,
          ladder: {
            ...s.ladder,
            instantAvail: avail,
            instantCount: avail ? data.count : 0,
          },
        }));
      })
      .catch(() => {
        // Offline / unreachable — keep instant hidden (<3), async+scheduled stay available
      });

    return () => {
      cancelled = true;
    };
  }, [demo, task]);

  // Poll match until mutual accept reveals firstName
  const startMatchPoll = useCallback((matchId: string) => {
    if (matchPollRef.current) clearInterval(matchPollRef.current);
    let attempts = 0;
    matchPollRef.current = setInterval(async () => {
      attempts += 1;
      if (attempts > 10) {
        if (matchPollRef.current) clearInterval(matchPollRef.current);
        matchPollRef.current = null;
        return;
      }
      try {
        const res = await fetch(`${SERVER_BASE}/v1/matches/${matchId}`);
        if (!res.ok) return;
        const match = (await res.json()) as MatchRecord;
        if (match.status === "live") {
          if (matchPollRef.current) clearInterval(matchPollRef.current);
          matchPollRef.current = null;
          const revealedName = match.name_b ?? match.name_a ?? "Andi";
          onMatchChange?.({ matchId, peerName: revealedName });
          setState((s) => ({
            ...s,
            matchStatus: "live",
            buddy: {
              ...s.buddy,
              firstName: revealedName,
            },
          }));
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 800);
  }, [onMatchChange]);

  // ── Create session room helper ───────────────────────────────────────────

  const createRoomForMatch = useCallback(async (matchId: string | null): Promise<string | null> => {
    if (!task) return null;
    try {
      const res = await fetch(`${SERVER_BASE}/v1/rooms`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          course_code: task.course,
          topic: task.title,
          match_id: matchId,
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { id?: string };
      return data.id ?? null;
    } catch {
      return null;
    }
  }, [task]);

  // ── Book Thursday ────────────────────────────────────────────────────────

  const bookThursday = useCallback(async () => {
    if (!task) return;
    setState((s) => ({ ...s, posting: true }));

    try {
      const res = await fetch(`${SERVER_BASE}/v1/match-requests`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: anonId,
          course_code: task.course,
          topic: task.title,
          hobby_tag: hobbyTag,
          mode: "scheduled",
        }),
      });

      if (!res.ok) {
        setState((s) => ({
          ...s,
          step: "booked",
          matchStatus: "proposed",
          bookedRoomId: null,
          posting: false,
          serverError: "Could not reach the class server",
        }));
        return;
      }

      const data = (await res.json()) as { id: string; match_id: string | null };

      if (!data.match_id) {
        // No match found yet — go to no-match stage
        setState((s) => ({
          ...s,
          step: "no-match",
          matchId: null,
          matchStatus: "proposed",
          bookedRoomId: null,
          posting: false,
          serverError: null,
        }));
        return;
      }

      // Spec 15: Book Thursday → acceptMatch + createRoom, stop at booked stage
      const acceptRes = await fetch(`${SERVER_BASE}/v1/matches/${data.match_id}/accept`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ profile_id: anonId }),
      });

      const roomId = await createRoomForMatch(data.match_id);

      if (acceptRes.ok) {
        const match = (await acceptRes.json()) as MatchRecord;
        const isLive = match.status === "live";
        const revealedName = isLive ? (match.name_b ?? match.name_a ?? "Andi") : null;
        onMatchChange?.({ matchId: data.match_id, peerName: revealedName });
        setState((s) => ({
          ...s,
          step: "booked",
          matchId: data.match_id,
          matchStatus: isLive ? "live" : "accepted_self",
          bookedRoomId: roomId,
          buddy: {
            ...s.buddy,
            firstName: revealedName,
          },
          posting: false,
          serverError: null,
        }));
        if (!isLive) {
          startMatchPoll(data.match_id);
        }
      } else {
        onMatchChange?.({ matchId: data.match_id, peerName: null });
        setState((s) => ({
          ...s,
          step: "booked",
          matchId: data.match_id,
          matchStatus: "proposed",
          bookedRoomId: roomId,
          posting: false,
        }));
      }
    } catch {
      // Network unavailable — confirm locally, keep firstName hidden
      setState((s) => ({
        ...s,
        step: "booked",
        matchStatus: "proposed",
        bookedRoomId: null,
        posting: false,
        serverError: "Could not reach the class server",
      }));
    }
  }, [task, anonId, hobbyTag, startMatchPoll, createRoomForMatch, onMatchChange]);

  // ── Cancel booking (step 1: show cancel confirmation) ───────────────────

  const startCancelBooking = useCallback(() => {
    setState((s) => ({ ...s, step: "cancel" }));
  }, []);

  // ── Keep booking (cancel → booked) ──────────────────────────────────────

  const keepBooking = useCallback(() => {
    setState((s) => ({ ...s, step: "booked" }));
  }, []);

  // ── Confirm cancel (cancel → offer rematch) ──────────────────────────────

  const confirmCancelBooking = useCallback(async () => {
    setState((s) => ({ ...s, posting: true }));
    if (state.matchId) {
      try {
        await fetch(`${SERVER_BASE}/v1/matches/${state.matchId}/decline`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ profile_id: anonId }),
        });
      } catch {
        // offline — still reset locally
      }
    }
    onMatchChange?.({ matchId: null, peerName: null });
    setState((s) => ({
      ...s,
      step: "ladder",
      matchId: null,
      matchStatus: "idle",
      bookedRoomId: null,
      posting: false,
      serverError: null,
    }));
  }, [state.matchId, anonId, onMatchChange]);

  // ── Open / create huddle room ────────────────────────────────────────────

  const createSessionRoom = useCallback(async (): Promise<string | null> => {
    if (state.bookedRoomId) return state.bookedRoomId;
    return createRoomForMatch(state.matchId);
  }, [state.bookedRoomId, state.matchId, createRoomForMatch]);

  // ── Join instant room (only available when ≥3 online) ────────────────────

  const joinInstant = useCallback(async (): Promise<{ ok: boolean; roomId: string | null }> => {
    if (!task || !state.ladder.instantAvail) return { ok: false, roomId: null };
    setState((s) => ({ ...s, posting: true }));
    let roomId: string | null = null;
    try {
      await fetch(`${SERVER_BASE}/v1/match-requests`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: anonId,
          course_code: task.course,
          topic: task.title,
          hobby_tag: hobbyTag,
          mode: "instant",
        }),
      });
      roomId = await createSessionRoom();
    } catch {
      // Demo / offline resilience: still allow opening instant room when seeded
    } finally {
      setState((s) => ({ ...s, posting: false }));
    }
    return { ok: true, roomId };
  }, [task, state.ladder.instantAvail, anonId, hobbyTag, createSessionRoom]);

  // ── Wrap up session → outcome ────────────────────────────────────────────

  const wrapUpToOutcome = useCallback(() => {
    setState((s) => ({ ...s, step: "outcome" }));
  }, []);

  // ── Select outcome (Helpful / Okay → done; Not for me → report) ─────────

  const selectOutcome = useCallback((choice: OutcomeChoice) => {
    if (choice === "not-for-me") {
      setState((s) => ({ ...s, step: "report" }));
    } else {
      // Helpful or Okay — done, navigate to DoneScreen
      onMatchChange?.({ matchId: null, peerName: null });
      setState((s) => ({
        ...s,
        step: "ladder",
        matchId: null,
        matchStatus: "idle",
        bookedRoomId: null,
      }));
      onOutcomeDone?.();
    }
  }, [onMatchChange, onOutcomeDone]);

  // ── Pick report reason → report-sent ────────────────────────────────────

  const pickReportReason = useCallback(async (reason: ReportReason) => {
    setState((s) => ({ ...s, posting: true }));
    const peerName = state.buddy.firstName || "Andi";

    if (state.matchId) {
      try {
        await fetch(`${SERVER_BASE}/v1/matches/${state.matchId}/report`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ profile_id: anonId, reason }),
        });
      } catch {
        // offline — still show report-sent locally
      }
    }

    onMatchChange?.({ matchId: null, peerName: null });
    setState((s) => ({
      ...s,
      step: "report-sent",
      blockedPeerName: peerName,
      matchId: null,
      bookedRoomId: null,
      posting: false,
    }));
  }, [state.matchId, state.buddy.firstName, anonId, onMatchChange]);

  // ── Just rematch me (from report screen) ────────────────────────────────

  const justRematch = useCallback(async () => {
    setState((s) => ({ ...s, posting: true }));
    if (state.matchId) {
      try {
        await fetch(`${SERVER_BASE}/v1/matches/${state.matchId}/decline`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ profile_id: anonId }),
        });
      } catch {
        // offline
      }
    }
    onMatchChange?.({ matchId: null, peerName: null });
    setState((s) => ({
      ...s,
      step: "ladder",
      matchId: null,
      matchStatus: "idle",
      bookedRoomId: null,
      posting: false,
    }));
  }, [state.matchId, anonId, onMatchChange]);

  // ── Widen search (no-match → back to offer) ──────────────────────────────

  const widenSearch = useCallback(() => {
    setState((s) => ({ ...s, step: "ladder" }));
  }, []);

  // ── Send async question ──────────────────────────────────────────────────

  const pollQuestionAnswer = useCallback((questionId: string) => {
    if (questionPollRef.current) clearInterval(questionPollRef.current);
    questionPollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${SERVER_BASE}/v1/questions?profile_id=${encodeURIComponent(anonId)}`);
        if (!res.ok) return;
        const list = (await res.json()) as QuestionRecord[];
        const found = list.find((q) => q.id === questionId);
        if (found?.answer_text) {
          if (questionPollRef.current) clearInterval(questionPollRef.current);
          questionPollRef.current = null;
          const by = found.answered_by ? `${found.answered_by} · ` : "";
          setState((s) => ({ ...s, answerToast: `${by}Answered by 07:12: ${found.answer_text}` }));
        }
      } catch {
        // Ignore transient poll error
      }
    }, 1500);
  }, [anonId]);

  const sendAsyncQuestion = useCallback(async (questionText: string) => {
    if (!task || !questionText.trim()) return;
    setState((s) => ({ ...s, posting: true, answerToast: null }));

    let questionId: string | null = null;
    try {
      const res = await fetch(`${SERVER_BASE}/v1/questions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: anonId,
          course_code: task.course,
          topic: task.title,
          question_text: questionText.trim(),
          match_id: state.matchId,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { id: string };
        questionId = data.id;
      }
    } catch {
      // Network unavailable — still confirm locally
    }

    setState((s) => ({
      ...s,
      step: "question-sent",
      asyncQuestionId: questionId,
      asyncQuestionText: questionText.trim(),
      posting: false,
      serverError: null,
    }));

    if (questionId) {
      onAsyncQuestionSent?.(questionId);
      pollQuestionAnswer(questionId);
    } else if (demo) {
      if (demoToastRef.current) clearTimeout(demoToastRef.current);
      demoToastRef.current = setTimeout(() => {
        setState((s) => ({ ...s, answerToast: "Answered by 07:12" }));
      }, 600);
    }
  }, [task, anonId, state.matchId, demo, pollQuestionAnswer, onAsyncQuestionSent]);

  // ── Navigate to async compose ────────────────────────────────────────────

  const startAsync = useCallback(() => {
    setState((s) => ({ ...s, step: "async-compose" }));
  }, []);

  const dismissToast = useCallback(() => {
    setState((s) => ({ ...s, answerToast: null }));
  }, []);

  // ── Decline / cancel (F4: task stays, async still runs) ──────────────────

  const reset = useCallback(() => {
    clearTimers();
    setState((s) => ({
      ...s,
      step: "ladder",
      answerToast: null,
      serverError: null,
    }));
  }, [clearTimers]);

  return {
    ...state,
    bookThursday,
    startCancelBooking,
    keepBooking,
    confirmCancelBooking,
    createSessionRoom,
    joinInstant,
    wrapUpToOutcome,
    selectOutcome,
    pickReportReason,
    justRematch,
    widenSearch,
    sendAsyncQuestion,
    startAsync,
    dismissToast,
    reset,
  };
}
