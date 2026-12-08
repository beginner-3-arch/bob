/**
 * AnswerScreen — Spec 05 · Ask → Answer + Spec 17 (screen access guard)
 *
 * Layout:
 *   - Behind panel: Editor ambient (BFS_CODE seed, line 40 highlighted)
 *   - Overlay: header "READING · <context>", typewriter hint reveal
 *   - Bottom: CTA row — "Start 25 min" (→ focus) + "Find a buddy" (→ buddy)
 *
 * Typewriter reveal respects prefers-reduced-motion (teks langsung tampil).
 *
 * Spec 17: `screenAccess` controls whether screen context is forwarded to the
 * hint engine. When "none", no screen context is sent; "once"/"always" = send.
 */

import { useEffect, useRef, useState } from "react";
import styles from "./AnswerScreen.module.css";
import type { Task } from "../../lib/useTodayTasks";
import { useHintEngine } from "../../lib/useHintEngine";
import type { HintResponse, HintPersona, HintScreen } from "../../lib/useHintEngine";

// ---- BFS seed code (spec 05 AC: editor ambient for CS204 line 40) --------

const BFS_CODE = `"""
CS204 — Data Structures & Algorithms
Lab 3: Breadth-First Search (BFS) traversal
Author: student
"""

from collections import deque


def build_graph():
    """Return an undirected adjacency-list sample graph."""
    return {
        "A": ["B", "C"],
        "B": ["A", "D", "E"],
        "C": ["A", "F"],
        "D": ["B"],
        "E": ["B", "F"],
        "F": ["C", "E"],
    }


def bfs(graph, start):
    """Traverse graph in breadth-first order from start."""
    if start not in graph:
        return []

    visited = set()
    queue = deque([start])
    result = []

    while queue:
        node = queue.popleft()
        if node in visited:
            continue

        result.append(node)

        for neighbor in graph[node]:
            if neighbor not in visited:
                visited.add(neighbor)  # marked before enqueue!
                queue.append(neighbor)

    return result


if __name__ == "__main__":
    g = build_graph()
    path = bfs(g, "A")
    print("BFS order:", path)
`.trimStart();

const BFS_LINES = BFS_CODE.split("\n");
const HIGHLIGHT_LINE = 40; // 1-based
const SCREEN_START_LINE = 30;
const SCREEN_END_LINE = 50;

function buildSeedScreen(question: string, task: Task | null): HintScreen | undefined {
  const isCodeQuestion = /\b(bfs|queue|antrian|lab3|line\s*40|baris\s*40|code|kode)\b/i.test(question);
  if (task?.course !== "CS204" && !isCodeQuestion) return undefined;
  return {
    source: "seed-editor",
    file_name: "lab3.py",
    language: "python",
    start_line: SCREEN_START_LINE,
    end_line: Math.min(SCREEN_END_LINE, BFS_LINES.length),
    text: BFS_LINES.slice(SCREEN_START_LINE - 1, SCREEN_END_LINE).join("\n"),
  };
}

// ---- Ambient editor --------------------------------------------------

interface EditorAmbientProps {
  highlightLine: number | null;
  fileName?: string;
}

function EditorAmbient({ highlightLine, fileName = "lab3.py" }: EditorAmbientProps) {
  const lineRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const containerRef = useRef<HTMLDivElement>(null);

  // Scroll the highlighted line into view (centered)
  useEffect(() => {
    if (!highlightLine) return;
    const el = lineRefs.current[highlightLine];
    if (el && containerRef.current) {
      const lineTop = el.offsetTop;
      const lineH = el.offsetHeight;
      const contH = containerRef.current.clientHeight;
      containerRef.current.scrollTop = lineTop - contH / 2 + lineH / 2;
    }
  }, [highlightLine]);

  return (
    <div className={styles.editorAmbient} aria-hidden="true">
      {/* File tab */}
      <div className={styles.editorTab}>
        <span className={styles.editorTabDot} />
        {fileName}
      </div>
      {/* Code area */}
      <div className={styles.editorScroll} ref={containerRef}>
        <div className={styles.editorCode}>
          {BFS_LINES.map((line, i) => {
            const lineNum = i + 1;
            const isHL = highlightLine !== null && lineNum === highlightLine;
            return (
              <div
                key={lineNum}
                className={`${styles.codeLine} ${isHL ? styles.codeLineHL : ""}`}
                ref={(el) => { lineRefs.current[lineNum] = el; }}
              >
                <span className={styles.lineNo}>{lineNum}</span>
                <span className={styles.lineText}>{line || " "}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---- Reading bar animation (600–900 ms) ------------------------------

function ReadingBar() {
  return (
    <div className={styles.readingBarWrap} role="status" aria-label="Reading the screen…">
      <div className={styles.readingBarTrack}>
        <div className={styles.readingBarFill} />
      </div>
      <span className={styles.readingLabel}>reading the screen…</span>
    </div>
  );
}

// ---- Typewriter reveal -----------------------------------------------

const CHAR_DELAY_MS = 18; // ~55 wpm feel

function useTypewriter(text: string, active: boolean) {
  const [displayed, setDisplayed] = useState("");
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (!active) {
      setDisplayed("");
      return;
    }
    if (prefersReducedMotion) {
      setDisplayed(text);
      return;
    }
    setDisplayed("");
    let i = 0;
    const id = setInterval(() => {
      i++;
      setDisplayed(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, CHAR_DELAY_MS);
    return () => clearInterval(id);
  }, [text, active, prefersReducedMotion]);

  return displayed;
}

// ---- Answer panel overlay --------------------------------------------

interface AnswerPanelProps {
  response: HintResponse;
  taskLabel: string;
  onStartFocus: () => void;
  onFindBuddy: () => void;
  onSwitchTab?: (tab: "calendar" | "tasks") => void;
}

function AnswerPanel({ response, taskLabel, onStartFocus, onFindBuddy, onSwitchTab }: AnswerPanelProps) {
  const [revealed, setRevealed] = useState(false);
  const displayedHint = useTypewriter(response.hint, revealed);

  useEffect(() => {
    // Start typewriter shortly after mount so reading bar has shown
    const id = setTimeout(() => setRevealed(true), 120);
    return () => clearTimeout(id);
  }, []);

  const showBuddy = response.actions.includes("buddy");
  const showFocus = response.actions.includes("focus");
  const switchTab = response.switch_tab;

  return (
    <div className={styles.answerOverlay}>
      {/* Header */}
      <div className={styles.answerHeader}>
        <span className={styles.readingChip}>{response.read}</span>
        {taskLabel && <span className={styles.taskChip}>{taskLabel}</span>}
      </div>

      {/* Hint text */}
      <div className={styles.hintBody}>
        <p className={styles.hintText} aria-live="polite">
          {displayedHint}
          {displayedHint.length < response.hint.length && (
            <span className={styles.cursor} aria-hidden>▌</span>
          )}
        </p>
      </div>

      {/* CTA row */}
      {(showFocus || showBuddy || (switchTab && onSwitchTab)) && (
        <div className={styles.ctaRow}>
          {showFocus && (
            <button className={styles.ctaPrimary} onClick={onStartFocus}>
              Start 25 min
            </button>
          )}
          {showBuddy && (
            <button className={styles.ctaSecondary} onClick={onFindBuddy}>
              Find a buddy
            </button>
          )}
          {switchTab && onSwitchTab && (
            <button className={styles.ctaSecondary} onClick={() => onSwitchTab(switchTab)}>
              {switchTab === "calendar" ? "Open Calendar" : "Open Tasks"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---- Main component --------------------------------------------------

interface AnswerScreenProps {
  question: string;
  task: Task | null;
  scripted?: boolean;
  persona?: HintPersona;
  /** Count of open tasks today — forwarded to llm_hint for context */
  dayOpenCount?: number;
  /** Count of tasks due tonight — forwarded to llm_hint for context */
  dayDueTonight?: number;
  onStartFocus: () => void;
  onFindBuddy: () => void;
  onSwitchTab?: (tab: "calendar" | "tasks") => void;
  /**
   * Spec 16: called when provider fails (providerError) or ?hintfail=1 is set.
   * Parent (Panel) navigates to "answer-failed".
   */
  onProviderError?: (savedQuestion: string) => void;
  /** Spec 16: skip simulated ?hintfail=1 failure when retrying from AnswerFailed */
  bypassHintFail?: boolean;
  /**
   * Spec 17: effective screen access level.
   * "none" → screen context NOT sent to engine; "once"/"always" → sent.
   * Defaults to "none" for safety.
   */
  screenAccess?: "none" | "once" | "always";
}

export default function AnswerScreen({
  question,
  task,
  scripted = false,
  persona,
  dayOpenCount,
  dayDueTonight,
  onStartFocus,
  onFindBuddy,
  onSwitchTab,
  onProviderError,
  bypassHintFail = false,
  screenAccess = "none",
}: AnswerScreenProps) {
  const { status, response, ask } = useHintEngine();
  const [minDelayDone, setMinDelayDone] = useState(false);

  // Dev aid: ?hintfail=1 forces answer-failed immediately (unless bypassed by Try again)
  const hintFailMode =
    !bypassHintFail &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("hintfail") === "1";

  // Fire on mount (new question replaces old — anti-feed, spec 05)
  const questionRef = useRef<string | null>(null);
  useEffect(() => {
    if (questionRef.current === question) return;
    questionRef.current = question;
    setMinDelayDone(false);

    // Dev aid: immediately signal answer-failed without calling the engine
    if (hintFailMode) {
      onProviderError?.(question);
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const readingDelayMs = prefersReducedMotion ? 0 : 700;

    const timer = setTimeout(() => setMinDelayDone(true), readingDelayMs);
    // Spec 17: only build/send screen context when access is "once" or "always"
    const screen = screenAccess !== "none" ? buildSeedScreen(question, task) : undefined;
    void ask({ question, task, scripted, persona, screen, dayOpenCount, dayDueTonight });
    return () => {
      clearTimeout(timer);
      questionRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question, task, scripted, persona, screenAccess, dayOpenCount, dayDueTonight, ask, hintFailMode, onProviderError]);

  // Spec 16: when hint engine returns providerError, hand off to parent
  useEffect(() => {
    if (status === "providerError") {
      onProviderError?.(question);
    }
  }, [status, question, onProviderError]);

  const hasScreenAccess = screenAccess !== "none";
  const highlightLine = hasScreenAccess
    ? (response?.line ?? (task?.course === "CS204" ? HIGHLIGHT_LINE : null))
    : null;
  const showEditor = hasScreenAccess && (task?.course === "CS204" || response?.line != null);
  const taskLabel = task ? `${task.course} · ${task.title}` : "";
  const isReady = status === "done" && minDelayDone && response;

  return (
    <div className={styles.root}>
      {/* Ambient editor — behind panel */}
      {showEditor && (
        <EditorAmbient
          highlightLine={highlightLine}
          fileName="lab3.py"
        />
      )}

      {/* Loading state */}
      {(status === "loading" || !minDelayDone) && <ReadingBar />}

      {/* Answer panel */}
      {isReady && (
        <AnswerPanel
          response={response}
          taskLabel={taskLabel}
          onStartFocus={onStartFocus}
          onFindBuddy={onFindBuddy}
          onSwitchTab={onSwitchTab}
        />
      )}
    </div>
  );
}
