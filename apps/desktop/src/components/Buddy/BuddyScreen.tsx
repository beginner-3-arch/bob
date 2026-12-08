/**
 * BuddyScreen — Spec 07 · Buddy (side door, only from a task)
 *
 * Entry: `Find a buddy` CTA on AnswerScreen (spec 05) passes the active task.
 *
 * Layout (matches frame 09-buddy.png):
 *   Header chip "BUDDY · SIDE DOOR"
 *   Buddy card — initials avatar + year/course + hobby tag (firstName only after mutual accept)
 *   Slot pills — 45 min · cameras off · (N in when ≥3 online; hidden otherwise)
 *   Two primary CTAs: "Book Thursday" | "Leave a question"
 *   Tone sentence  + Lumi note
 *   Footer attribution "for · <task title>"
 *
 * Ladder (F2 — slowest first):
 *   1. Async tonight  → async-compose → send → toast "Answered by 07:12"
 *   2. Scheduled Thu  → scheduled-booked → Thursday session (spec 08) or toast
 *   3. Instant        → only if ≥3 online; hidden otherwise (no message shown)
 *
 * Anonymity (spec 07): initials + course + hobby until both accept.
 * Guard (AC): component refuses to render without a task prop (no nav global).
 */

import { useState, useRef, useEffect } from "react";
import styles from "./BuddyScreen.module.css";
import type { Task } from "../../lib/useTodayTasks";
import { useBuddy, SEED_BUDDY } from "../../lib/useBuddy";

// ── Sub-components ──────────────────────────────────────────────────────────

function BuddyAvatar({ initials }: { initials: string }) {
  return (
    <div className={styles.avatar} aria-hidden>
      {initials}
    </div>
  );
}

interface BuddyCardViewProps {
  initials: string;
  firstName: string | null;
  year: string;
  course: string;
  hobby: string;
  slot: string;
  instantCount: number;
  instantAvail: boolean;
  onBook: () => void;
  onAsync: () => void;
  onJoinInstant: () => void;
  taskTitle: string;
  posting: boolean;
}

function BuddyCardView({
  initials,
  firstName,
  year,
  course,
  hobby,
  slot,
  instantCount,
  instantAvail,
  onBook,
  onAsync,
  onJoinInstant,
  taskTitle,
  posting,
}: BuddyCardViewProps) {
  const identityLabel = firstName ? `${firstName} · ${year}` : `${year} · ${course}`;

  return (
    <div className={styles.cardBody}>
      {/* Buddy identity row */}
      <div className={styles.identityRow}>
        <BuddyAvatar initials={initials} />
        <div className={styles.identityInfo}>
          <span className={styles.identityName}>{identityLabel}</span>
          <span className={styles.identityMeta}>free {slot}</span>
        </div>
        <span className={styles.hobbyChip}>{hobby}</span>
      </div>

      {/* Description */}
      <p className={styles.description}>
        Same course ({course}), same hobby. Free {slot} — not tonight, and that is fine.
      </p>

      {/* Slot pills — instant only appears when ≥3 online; hidden completely otherwise */}
      <div className={styles.pillRow}>
        <span className={styles.pill}>45 min</span>
        <span className={styles.pill}>cameras off</span>
        {instantAvail && (
          <button
            type="button"
            className={styles.pillActive}
            onClick={onJoinInstant}
            disabled={posting}
            aria-label={`Join instant room (${instantCount} in)`}
            title="3+ online on this task — join instant room"
          >
            {instantCount} in · join now
          </button>
        )}
      </div>

      {/* CTA row */}
      <div className={styles.ctaRow}>
        <button
          className={styles.ctaPrimary}
          onClick={onBook}
          disabled={posting}
          aria-label="Book Thursday 19:00 huddle"
        >
          Book Thursday
        </button>
        <button
          className={styles.ctaSecondary}
          onClick={onAsync}
          disabled={posting}
          aria-label="Leave an async question"
        >
          Leave a question
        </button>
      </div>

      {/* Tone sentence */}
      <p className={styles.tone}>No feed, no browsing. One person, from this task.</p>

      {/* Lumi note */}
      <div className={styles.lumiNote}>
        <span className={styles.lumiNoteAvatar} aria-hidden>
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
            <circle cx="11" cy="11" r="11" fill="var(--accent-orange, #f5b84b)" />
            <circle cx="7.5" cy="10" r="1.6" fill="var(--bg-canvas)" />
            <circle cx="14.5" cy="10" r="1.6" fill="var(--bg-canvas)" />
            <path d="M7.5 15 Q11 17.5 14.5 15" stroke="var(--bg-canvas)" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          </svg>
        </span>
        <p className={styles.lumiNoteText}>
          One offer, not a feed. If you say no, it is not repeated — and you stay counted anonymously.
        </p>
      </div>

      {/* Footer attribution */}
      <p className={styles.attribution}>for "{taskTitle}"</p>
    </div>
  );
}

// ── Async compose view ──────────────────────────────────────────────────────

interface AsyncComposeProps {
  taskTitle: string;
  courseCode: string;
  posting: boolean;
  onSend: (text: string) => void;
  onBack: () => void;
}

function AsyncCompose({ taskTitle, courseCode, posting, onSend, onBack }: AsyncComposeProps) {
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  return (
    <div className={styles.asyncCompose}>
      <div className={styles.asyncHeader}>
        <span className={styles.sectionChip}>ASYNC TONIGHT</span>
      </div>
      <p className={styles.asyncHint}>
        Leave one question for {courseCode} · {taskTitle}. A helper will answer by 07:12.
      </p>
      <textarea
        ref={textareaRef}
        className={styles.asyncTextarea}
        placeholder="What specifically are you stuck on?"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={280}
        rows={4}
        aria-label="Async question text"
      />
      <p className={styles.asyncCharCount}>{text.length}/280</p>
      <div className={styles.asyncActions}>
        <button
          className={styles.ctaGhost}
          onClick={onBack}
          disabled={posting}
        >
          Back
        </button>
        <button
          className={styles.ctaPrimary}
          onClick={() => onSend(text)}
          disabled={posting || text.trim().length === 0}
        >
          {posting ? "Sending…" : "Send question"}
        </button>
      </div>
    </div>
  );
}

// ── Sent confirmation ───────────────────────────────────────────────────────

function AsyncSent({ onClose }: { onClose: () => void }) {
  return (
    <div className={styles.confirmation}>
      <span className={styles.confirmIcon} aria-hidden>✓</span>
      <p className={styles.confirmTitle}>Question sent</p>
      <p className={styles.confirmSub}>Answered by 07:12. You'll see it here tomorrow.</p>
      <button className={styles.ctaGhost} onClick={onClose}>
        Back to task
      </button>
    </div>
  );
}

// ── Scheduled booked confirmation ───────────────────────────────────────────

interface ScheduledBookedProps {
  taskCourse: string;
  taskTitle: string;
  initials: string;
  firstName: string | null;
  onClose: () => void;
  onOpenSession: () => void;
}

function ScheduledBooked({
  taskCourse,
  taskTitle,
  initials,
  firstName,
  onClose,
  onOpenSession,
}: ScheduledBookedProps) {
  const title = firstName
    ? `Thursday 19:00 with ${firstName}`
    : "Thursday 19:00 · booked";
  const peerLine = firstName
    ? `${firstName} sees only your first name.`
    : `Peer ${initials} · first name reveals after both accept.`;

  return (
    <div className={styles.confirmation}>
      <span className={styles.confirmIcon} aria-hidden>📅</span>
      <p className={styles.confirmTitle}>{title}</p>
      <p className={styles.confirmSub}>
        45 min · cameras off · 3 people · {taskCourse} {taskTitle}
      </p>
      <p className={styles.confirmSub}>{peerLine}</p>
      <div className={styles.asyncActions}>
        <button className={styles.ctaGhost} onClick={onClose}>
          Back to task
        </button>
        <button className={styles.ctaPrimary} onClick={onOpenSession}>
          Open session
        </button>
      </div>
    </div>
  );
}

// ── Main BuddyScreen ────────────────────────────────────────────────────────

export interface BuddyScreenProps {
  /** Must be provided — buddy is unreachable without a task (spec 07 AC #1) */
  task: Task | null;
  anonId: string;
  hobbyTag: string;
  demo?: boolean;
  onClose: () => void;
  onOpenSession: (roomId?: string | null) => void;
  onAsyncQuestionSent?: (questionId: string) => void;
}

export default function BuddyScreen({
  task,
  anonId,
  hobbyTag,
  demo = false,
  onClose,
  onOpenSession,
  onAsyncQuestionSent,
}: BuddyScreenProps) {
  const buddy = useBuddy({ task, anonId, hobbyTag, demo, onAsyncQuestionSent });

  async function handleJoinInstant() {
    const res = await buddy.joinInstant();
    if (res.ok) onOpenSession(res.roomId);
  }

  async function handleOpenScheduledSession() {
    const roomId = await buddy.createSessionRoom();
    onOpenSession(roomId);
  }

  const toastEl = buddy.answerToast ? (
    <div className={styles.toast} role="status" aria-live="polite">
      <span className={styles.toastText}>{buddy.answerToast}</span>
      <button
        type="button"
        className={styles.toastClose}
        onClick={buddy.dismissToast}
        aria-label="Dismiss notification"
      >
        ✕
      </button>
    </div>
  ) : null;

  // ── Guard: no task = no buddy ──────────────────────────────────────────
  if (!task) {
    return (
      <div className={styles.root}>
        <div className={styles.guard}>
          <p className={styles.guardText}>Buddy is only available from a task.</p>
          <button className={styles.ctaGhost} onClick={onClose}>
            Back
          </button>
        </div>
      </div>
    );
  }

  // ── Booked confirmation ────────────────────────────────────────────────
  if (buddy.step === "scheduled-booked") {
    const card = buddy.buddy ?? SEED_BUDDY;
    return (
      <div className={styles.root}>
        <ScheduledBooked
          taskCourse={task.course}
          taskTitle={task.title}
          initials={card.initials}
          firstName={card.firstName}
          onClose={onClose}
          onOpenSession={() => void handleOpenScheduledSession()}
        />
        {toastEl}
      </div>
    );
  }

  // ── Async sent ─────────────────────────────────────────────────────────
  if (buddy.step === "async-sent") {
    return (
      <div className={styles.root}>
        <AsyncSent onClose={onClose} />
        {toastEl}
      </div>
    );
  }

  // ── Async compose ──────────────────────────────────────────────────────
  if (buddy.step === "async-compose") {
    return (
      <div className={styles.root}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionChip}>BUDDY · SIDE DOOR</span>
        </div>
        <AsyncCompose
          taskTitle={task.title}
          courseCode={task.course}
          posting={buddy.posting}
          onSend={buddy.sendAsyncQuestion}
          onBack={buddy.reset}
        />
        {toastEl}
      </div>
    );
  }

  // ── Ladder (default) ───────────────────────────────────────────────────
  const card = buddy.buddy ?? SEED_BUDDY;

  return (
    <div className={styles.root}>
      {/* Section header */}
      <div className={styles.sectionHeader}>
        <span className={styles.sectionChip}>BUDDY · SIDE DOOR</span>
      </div>

      <BuddyCardView
        initials={card.initials}
        firstName={card.firstName}
        year={card.year}
        course={card.course}
        hobby={card.hobby}
        slot={card.slot}
        instantCount={buddy.ladder.instantCount}
        instantAvail={buddy.ladder.instantAvail}
        onBook={buddy.bookThursday}
        onAsync={buddy.startAsync}
        onJoinInstant={handleJoinInstant}
        taskTitle={task.title}
        posting={buddy.posting}
      />
      {toastEl}
    </div>
  );
}
