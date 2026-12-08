/**
 * useHuddle — Spec 08 · Thursday Huddle (Rina's desktop side)
 *
 * Real-time sync via SSE (GET /v1/rooms/:id/events, <300 ms) with HTTP polling
 * fallback (1.2 s) for environments without EventSource.
 * Endpoints: join, state, events, pad (debounce 80 ms), point, chat, end.
 */

import { useState, useEffect, useRef, useCallback } from "react";

export interface ChatMessage {
  name: string;
  body: string;
  ts: string;
}

export interface HuddleState {
  roomId: string | null;
  courseCode: string;
  topic: string;
  members: string[];
  pad: string;
  line: number | null;
  quote: string | null;
  messages: ChatMessage[];
  remainingSeconds: number;
  ended: boolean;
  joining: boolean;
  error: string | null;
  /** Name used for this user in the room */
  myName: string;
}

interface ServerRoomState {
  id?: string;
  members?: string[];
  pad?: string;
  pad_rev?: number;
  updated_by?: string | null;
  line?: number | null;
  quote?: string | null;
  messages?: ChatMessage[];
  remaining_seconds?: number;
  ended?: boolean;
  course_code?: string;
  topic?: string;
}

const SERVER_BASE = import.meta.env.VITE_SERVER_URL ?? "http://localhost:3001";
const POLL_INTERVAL_MS = 1200;
const PAD_DEBOUNCE_MS = 80;

interface UseHuddleOptions {
  /** Initial room id if already created (passed from BuddyScreen after match) */
  roomId?: string | null;
  /** Display name for this participant */
  name?: string;
  courseCode?: string;
  topic?: string;
}

export function useHuddle({
  roomId: initialRoomId = null,
  name = "Rina",
  courseCode = "CS204",
  topic = "BFS lab 3",
}: UseHuddleOptions = {}) {
  const [state, setState] = useState<HuddleState>(() => ({
    roomId: initialRoomId,
    courseCode,
    topic,
    members: [],
    pad: "",
    line: null,
    quote: null,
    messages: [],
    remainingSeconds: 45 * 60,
    ended: false,
    joining: Boolean(initialRoomId),
    error: null,
    myName: name,
  }));

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const padDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPadRef = useRef<string>("");
  const lastPadRevRef = useRef<number>(-1);
  const pendingLocalPadRef = useRef<boolean>(false);
  const roomIdRef = useRef<string | null>(initialRoomId);
  const joinedRoomRef = useRef<string | null>(null);
  const myNameRef = useRef<string>(name);

  useEffect(() => {
    myNameRef.current = name;
  }, [name]);

  // ── Stop streams / timers ─────────────────────────────────────────────────

  const stopStreams = useCallback(() => {
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    stopStreams();
    if (padDebounceRef.current) clearTimeout(padDebounceRef.current);
  }, [stopStreams]);

  // ── Apply incoming room state ─────────────────────────────────────────────

  const applyServerState = useCallback((s: ServerRoomState) => {
    const rev = typeof s.pad_rev === "number" ? s.pad_rev : 0;
    const shouldApplyPad =
      s.pad !== undefined &&
      !pendingLocalPadRef.current &&
      (rev > lastPadRevRef.current ||
        (s.pad !== lastPadRef.current && s.updated_by !== myNameRef.current));

    if (shouldApplyPad && s.pad !== undefined) {
      lastPadRef.current = s.pad;
      lastPadRevRef.current = rev;
    }

    setState((prev) => ({
      ...prev,
      members: s.members ?? prev.members,
      pad: shouldApplyPad && s.pad !== undefined ? s.pad : prev.pad,
      line: s.line !== undefined ? s.line : prev.line,
      quote: s.quote !== undefined ? s.quote : prev.quote,
      messages: s.messages ?? prev.messages,
      remainingSeconds: s.remaining_seconds ?? prev.remainingSeconds,
      ended: s.ended ?? prev.ended,
      courseCode: s.course_code ?? prev.courseCode,
      topic: s.topic ?? prev.topic,
    }));

    if (s.ended) stopStreams();
  }, [stopStreams]);

  // ── Poll room state (fallback) ────────────────────────────────────────────

  const pollState = useCallback(async (rid: string) => {
    try {
      const res = await fetch(`${SERVER_BASE}/v1/rooms/${rid}/state`);
      if (!res.ok) return;
      const s = (await res.json()) as ServerRoomState;
      applyServerState(s);
    } catch {
      // transient — keep polling
    }
  }, [applyServerState]);

  // ── Start live SSE + local timer ──────────────────────────────────────────

  const startLiveSync = useCallback((rid: string) => {
    stopStreams();

    if (typeof EventSource !== "undefined") {
      const es = new EventSource(`${SERVER_BASE}/v1/rooms/${rid}/events`);
      sseRef.current = es;
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as ServerRoomState;
          applyServerState(parsed);
        } catch {
          // ignore malformed event
        }
      };
      es.onerror = () => {
        if (!pollRef.current) {
          pollRef.current = setInterval(() => { void pollState(rid); }, POLL_INTERVAL_MS);
        }
      };
    } else {
      pollRef.current = setInterval(() => { void pollState(rid); }, POLL_INTERVAL_MS);
    }

    timerRef.current = setInterval(() => {
      setState((prev) =>
        prev.ended || prev.remainingSeconds <= 0
          ? prev
          : { ...prev, remainingSeconds: prev.remainingSeconds - 1 }
      );
    }, 1000);
  }, [stopStreams, applyServerState, pollState]);

  // ── Join room ─────────────────────────────────────────────────────────────

  const joinRoom = useCallback(async (rid: string) => {
    roomIdRef.current = rid;
    joinedRoomRef.current = rid;
    setState((s) => ({ ...s, joining: true, error: null, roomId: rid }));
    try {
      const res = await fetch(`${SERVER_BASE}/v1/rooms/${rid}/join`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: myNameRef.current }),
      });
      if (!res.ok) throw new Error("room not found");
      const data = (await res.json()) as ServerRoomState;
      lastPadRef.current = data.pad ?? "";
      lastPadRevRef.current = typeof data.pad_rev === "number" ? data.pad_rev : 0;
      setState((s) => ({
        ...s,
        joining: false,
        ended: Boolean(data.ended),
        courseCode: data.course_code ?? s.courseCode,
        topic: data.topic ?? s.topic,
        members: data.members ?? [],
        pad: data.pad ?? "",
        remainingSeconds: data.remaining_seconds ?? 45 * 60,
        line: data.line ?? null,
        quote: data.quote ?? null,
        messages: data.messages ?? [],
      }));
    } catch (err) {
      roomIdRef.current = null;
      joinedRoomRef.current = null;
      setState((s) => ({ ...s, roomId: null, joining: false, error: (err as Error).message }));
    }
  }, []);

  // Auto-join when initialRoomId is provided
  useEffect(() => {
    if (initialRoomId && joinedRoomRef.current !== initialRoomId) {
      void joinRoom(initialRoomId);
    }
  }, [initialRoomId, joinRoom]);

  // Keep SSE + timer active for the current room (StrictMode-safe)
  useEffect(() => {
    if (!state.roomId || state.ended || state.joining) return;
    startLiveSync(state.roomId);
    return () => {
      stopStreams();
    };
  }, [state.roomId, state.ended, state.joining, startLiveSync, stopStreams]);

  // ── Create room (then auto-join) ──────────────────────────────────────────

  const createRoom = useCallback(async (opts?: { courseCode?: string; topic?: string }): Promise<string | null> => {
    setState((s) => ({ ...s, joining: true, error: null }));
    try {
      const res = await fetch(`${SERVER_BASE}/v1/rooms`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          course_code: opts?.courseCode ?? courseCode,
          topic: opts?.topic ?? topic,
        }),
      });
      if (!res.ok) throw new Error("failed to create room");
      const { id } = (await res.json()) as { id: string };
      await joinRoom(id);
      return id;
    } catch (err) {
      setState((s) => ({ ...s, joining: false, error: (err as Error).message }));
      return null;
    }
  }, [courseCode, topic, joinRoom]);

  // ── Update pad (debounced 80 ms) ──────────────────────────────────────────

  const updatePad = useCallback((content: string) => {
    pendingLocalPadRef.current = true;
    setState((s) => ({ ...s, pad: content }));
    if (padDebounceRef.current) clearTimeout(padDebounceRef.current);
    padDebounceRef.current = setTimeout(async () => {
      const rid = roomIdRef.current;
      if (!rid) {
        pendingLocalPadRef.current = false;
        return;
      }
      lastPadRef.current = content;
      try {
        const res = await fetch(`${SERVER_BASE}/v1/rooms/${rid}/pad`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ content, name: myNameRef.current }),
        });
        if (res.ok) {
          const body = (await res.json()) as { pad_rev?: number };
          if (typeof body.pad_rev === "number") {
            lastPadRevRef.current = body.pad_rev;
          }
        }
      } catch {
        // ignore transient pad sync errors
      } finally {
        pendingLocalPadRef.current = false;
      }
    }, PAD_DEBOUNCE_MS);
  }, []);

  // ── Point a line ──────────────────────────────────────────────────────────

  const pointLine = useCallback(async (line: number) => {
    const rid = roomIdRef.current;
    if (!rid) return;
    await fetch(`${SERVER_BASE}/v1/rooms/${rid}/point`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ line, name: myNameRef.current }),
    }).catch(() => {});
  }, []);

  // ── Chat ──────────────────────────────────────────────────────────────────

  const sendChat = useCallback(async (body: string) => {
    const rid = roomIdRef.current;
    if (!rid || !body.trim()) return;
    await fetch(`${SERVER_BASE}/v1/rooms/${rid}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: myNameRef.current, body }),
    }).catch(() => {});
  }, []);

  // ── End room (Wrap up) ────────────────────────────────────────────────────

  const endRoom = useCallback(async () => {
    const rid = roomIdRef.current;
    if (!rid) return;
    stopStreams();
    await fetch(`${SERVER_BASE}/v1/rooms/${rid}/end`, { method: "POST" }).catch(() => {});
    setState((s) => ({ ...s, ended: true }));
  }, [stopStreams]);

  return {
    ...state,
    createRoom,
    joinRoom,
    updatePad,
    pointLine,
    sendChat,
    endRoom,
  };
}
