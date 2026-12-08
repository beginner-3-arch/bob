/**
 * useHintEngine — Spec 05 + Spec 10
 *
 * Calls the local Hermes LLM (via Tauri `llm_hint` command) with the
 * assembled context. Falls back to seed answer when Hermes is unavailable
 * or `--scripted` / demo mode is active.
 *
 * Guardrails (spec 10, executed in-app):
 *   1. hint ≤ 60 words
 *   2. No code block > 3 lines
 *   3. No "solution:" / "here's the fix" / full assignment text
 *   4. Technical question + screen → hint must mention "line"
 *   → retry ×1 on violation, then fall back to seed
 */

import { useState, useCallback } from "react";
import type { Task } from "./useTodayTasks";

// ---- Types (match spec 10 contract) ------------------------------------

export type HintIntent = "schedule" | "assignments" | "technical" | "fallback";

export interface HintRequest {
  question: string;
  task: Task | null;
  /** Whether demo/scripted mode is active — forces seed answer */
  scripted?: boolean;
  persona?: { tags: string[]; plans: string[]; lang: string };
}

export interface HintResponse {
  intent: HintIntent;
  read: string;            // "READING · CS204 · lab3.py · line 40"
  hint: string;            // ≤ 60 words
  line: number | null;
  actions: Array<"focus" | "buddy">;
  switch_tab: "calendar" | "tasks" | null;
}

// ---- Seed answers (prototype copy — spec 05 AC: "identical with copy seed prototype") ---

const SEED_BFS: HintResponse = {
  intent: "technical",
  read: "READING · CS204 · lab3.py · line 40",
  hint: "You mark the node visited before enqueuing it — by the time it reaches the front, its neighbours are already skipped. Mark it on pop, line 40.",
  line: 40,
  actions: ["focus", "buddy"],
  switch_tab: null,
};

const SEED_SCHEDULE: HintResponse = {
  intent: "schedule",
  read: "READING · today",
  hint: "You have CS204 lab 3 due at 23:59, plus Stats and Writing open. One tight deadline tonight.",
  line: null,
  actions: ["focus"],
  switch_tab: "calendar",
};

const SEED_ASSIGNMENTS: HintResponse = {
  intent: "assignments",
  read: "READING · today",
  hint: "Three things open: BFS lab 3 (due tonight), Stats problem set, and Writing 200 words. BFS is the urgent one.",
  line: null,
  actions: ["focus"],
  switch_tab: "tasks",
};

const SEED_FALLBACK: HintResponse = {
  intent: "fallback",
  read: "READING · today",
  hint: "I can see the day and the line you are on — ask me about your tasks or the code you're working on.",
  line: null,
  actions: [],
  switch_tab: null,
};

// ---- Intent routing (client-side, mirrors spec 10 for seed path) --------

function routeIntent(question: string): HintIntent {
  const q = question.toLowerCase();
  if (q.includes("schedule") || q.includes("calendar") || q.includes("today")) return "schedule";
  if (q.includes("assignment") || q.includes("task") || q.includes("due") || q.includes("homework")) return "assignments";
  if (q.includes("why") || q.includes("how") || q.includes("error") || q.includes("line") ||
      q.includes("code") || q.includes("bug") || q.includes("bfs") || q.includes("queue")) return "technical";
  return "fallback";
}

function pickSeed(intent: HintIntent, task: Task | null): HintResponse {
  if (intent === "schedule") return SEED_SCHEDULE;
  if (intent === "assignments") return SEED_ASSIGNMENTS;
  if (intent === "technical" && (!task || task.course === "CS204")) return SEED_BFS;
  return SEED_FALLBACK;
}

// ---- Guardrails (spec 10) ------------------------------------------------

function countWords(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

function hasLongCodeBlock(hint: string): boolean {
  // Match ```...``` or indented blocks with > 3 lines
  const fenced = hint.match(/```[\s\S]*?```/g);
  if (fenced) {
    for (const block of fenced) {
      const lines = block.split("\n").length - 2; // subtract fence lines
      if (lines > 3) return true;
    }
  }
  return false;
}

function hasForbiddenPhrases(hint: string): boolean {
  const lower = hint.toLowerCase();
  return lower.includes("solution:") ||
    lower.includes("here's the fix") ||
    lower.includes("here is the fix") ||
    lower.includes("full solution");
}

function passesGuardrails(resp: HintResponse, intent: HintIntent): boolean {
  if (countWords(resp.hint) > 60) return false;
  if (hasLongCodeBlock(resp.hint)) return false;
  if (hasForbiddenPhrases(resp.hint)) return false;
  if (intent === "technical" && !resp.hint.toLowerCase().includes("line")) return false;
  return true;
}

// ---- Hook ---------------------------------------------------------------

export type HintStatus = "idle" | "loading" | "done" | "error";

export interface HintState {
  status: HintStatus;
  response: HintResponse | null;
  error: string | null;
}

export function useHintEngine() {
  const [state, setState] = useState<HintState>({ status: "idle", response: null, error: null });

  const ask = useCallback(async (req: HintRequest) => {
    setState({ status: "loading", response: null, error: null });

    const intent = routeIntent(req.question);

    // Demo / scripted mode — always return seed
    if (req.scripted) {
      const seed = pickSeed(intent, req.task);
      setState({ status: "done", response: seed, error: null });
      return;
    }

    // Try Tauri llm_hint command (Hermes local)
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const raw = await invoke<HintResponse>("llm_hint", {
        question: req.question,
        task: req.task,
        persona: req.persona ?? null,
      });

      // Guardrail pass 1
      if (passesGuardrails(raw, intent)) {
        setState({ status: "done", response: raw, error: null });
        return;
      }

      // Retry ×1
      const retry = await invoke<HintResponse>("llm_hint", {
        question: req.question,
        task: req.task,
        persona: req.persona ?? null,
      });
      if (passesGuardrails(retry, intent)) {
        setState({ status: "done", response: retry, error: null });
        return;
      }

      // Guardrail failed twice — seed fallback
      setState({ status: "done", response: pickSeed(intent, req.task), error: null });
    } catch {
      // Hermes unavailable — seed fallback
      setState({ status: "done", response: pickSeed(intent, req.task), error: null });
    }
  }, []);

  const reset = useCallback(() => {
    setState({ status: "idle", response: null, error: null });
  }, []);

  return { ...state, ask, reset };
}
