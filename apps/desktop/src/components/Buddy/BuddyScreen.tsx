/**
 * BuddyScreen — Spec 07 · Buddy (side door) + Spec 15 · Buddy edge states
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
 * Layout (matches frame 09-buddy.png):
 *   Header chip "BUDDY · SIDE DOOR"
 *   Buddy card — initials avatar + year/course + hobby tag (firstName only after mutual accept)
 *   Slot pills — 45 min · cameras off · (N in when ≥3 online; hidden otherwise)
 *   Two primary CTAs: "Book Thursday" | "Leave a question"
 *   Tone sentence  + Lumi note
 *   Footer attribution "for · <task title>"
 */

import { useState, useRef, useEffect } from "react";
import styles from "./BuddyScreen.module.css";
import type { Task } from "../../lib/useTodayTasks";
import { useBuddy, SEED_BUDDY, type OutcomeChoice, type ReportReason } from "../../lib/useBuddy";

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

// ── Spec 15: Question-sent (09c) ────────────────────────────────────────────

interface QuestionSentProps {
  questionText: string | null;
  onBack: () => void;
}

function QuestionSentView({ questionText, onBack }: QuestionSentProps) {
  return (
    <div className={styles.edgeCard} data-testid="stage-question-sent">
      <span className={styles.edgeChip}>LEFT FOR ANDI</span>
      {questionText && (
        <blockquote className={styles.edgeQuote}>"{questionText}"</blockquote>
      )}
      <p className={styles.edgeSub}>No read receipt, no hurry.</p>
      <button className={styles.ctaGhost} onClick={onBack}>
        Back to today
      </button>
    </div>
  );
}

// ── Spec 15: Booked (09b) ───────────────────────────────────────────────────

interface BookedViewProps {
  firstName: string | null;
  initials: string;
  taskCourse: string;
  taskTitle: string;
  onOpenSession: () => void;
  onCancelBooking: () => void;
  posting: boolean;
}

function BookedView({
  firstName,
  initials,
  taskCourse,
  taskTitle,
  onOpenSession,
  onCancelBooking,
  posting,
}: BookedViewProps) {
  const title = firstName
    ? `Thursday 19:00 with ${firstName}`
    : "Thursday 19:00 · booked";
  const peerLine = firstName
    ? `${firstName} sees only your first name.`
    : `Peer ${initials} · Added to your calendar. Andi sees only your first name.`;

  return (
    <div className={styles.edgeCard} data-testid="stage-booked">
      <span className={styles.edgeChip}>BOOKED</span>
      <p className={styles.edgeTitle}>{title}</p>
      <p className={styles.edgeSub}>{peerLine}</p>
      <p className={styles.edgeMeta}>{taskCourse} · {taskTitle}</p>
      <div className={styles.edgeCtas}>
        <button
          className={styles.ctaPrimary}
          onClick={onOpenSession}
          disabled={posting}
          data-testid="btn-open-session"
        >
          Open session
        </button>
        <button
          className={styles.ctaDanger}
          onClick={onCancelBooking}
          disabled={posting}
          data-testid="btn-cancel-booking"
        >
          Cancel booking ›
        </button>
      </div>
    </div>
  );
}

// ── Spec 15: Cancel confirmation (29b) ─────────────────────────────────────

interface CancelViewProps {
  onKeep: () => void;
  onConfirm: () => void;
  posting: boolean;
}

function CancelView({ onKeep, onConfirm, posting }: CancelViewProps) {
  return (
    <div className={styles.edgeCard} data-testid="stage-cancel">
      <span className={styles.edgeChip}>CANCEL THURSDAY?</span>
      <p className={styles.edgeSub}>
        He gets a plain note: can't make it. No reason is shown.
      </p>
      <div className={styles.edgeCtas}>
        <button
          className={styles.ctaPrimary}
          onClick={onKeep}
          disabled={posting}
          data-testid="btn-keep-booking"
        >
          Keep booking
        </button>
        <button
          className={styles.ctaDanger}
          onClick={onConfirm}
          disabled={posting}
          data-testid="btn-confirm-cancel"
        >
          Cancel booking
        </button>
      </div>
    </div>
  );
}

// ── Spec 15: No-match (29) ──────────────────────────────────────────────────

interface NoMatchViewProps {
  taskCourse: string;
  onWiden: () => void;
  onClose: () => void;
}

function NoMatchView({ taskCourse, onWiden, onClose }: NoMatchViewProps) {
  return (
    <div className={styles.edgeCard} data-testid="stage-no-match">
      <span className={styles.edgeChip}>NO MATCH YET</span>
      <p className={styles.edgeSub}>
        Nobody from {taskCourse} is free this week. Lumi keeps looking…
      </p>
      <div className={styles.edgeCtas}>
        <button
          className={styles.ctaPrimary}
          onClick={onWiden}
          data-testid="btn-widen-search"
        >
          Widen the search
        </button>
        <button className={styles.ctaGhost} onClick={onClose}>
          Tell me later
        </button>
      </div>
    </div>
  );
}

// ── Spec 15: None / empty (09e) ─────────────────────────────────────────────

interface NoneViewProps {
  onClose: () => void;
  onAddTask: () => void;
}

function NoneView({ onClose, onAddTask }: NoneViewProps) {
  return (
    <div className={styles.edgeCard} data-testid="stage-none">
      <span className={styles.edgeChip}>THE SESSION</span>
      <p className={styles.edgeSub}>
        45 min · cameras off · 3 in · first names only
      </p>
      <p className={styles.edgeMeta}>Opens with a task. Add one to get a buddy match.</p>
      <div className={styles.edgeCtas}>
        <button className={styles.ctaPrimary} onClick={onAddTask} data-testid="btn-add-task">
          Add a task
        </button>
        <button className={styles.ctaGhost} onClick={onClose}>
          Back
        </button>
      </div>
    </div>
  );
}

// ── Spec 15: Outcome (10b) ──────────────────────────────────────────────────

interface OutcomeViewProps {
  onSelect: (choice: OutcomeChoice) => void;
}

function OutcomeView({ onSelect }: OutcomeViewProps) {
  return (
    <div className={styles.edgeCard} data-testid="stage-outcome">
      <span className={styles.edgeChip}>WAS THIS A GOOD MATCH?</span>
      <div className={styles.outcomeBtns}>
        <button
          className={styles.outcomeBtn}
          onClick={() => onSelect("helpful")}
          data-testid="btn-outcome-helpful"
        >
          Helpful
        </button>
        <button
          className={styles.outcomeBtn}
          onClick={() => onSelect("okay")}
          data-testid="btn-outcome-okay"
        >
          Okay
        </button>
        <button
          className={`${styles.outcomeBtn} ${styles.outcomeBtnDanger}`}
          onClick={() => onSelect("not-for-me")}
          data-testid="btn-outcome-not-for-me"
        >
          Not for me
        </button>
      </div>
    </div>
  );
}

// ── Spec 15: Report (10c) ───────────────────────────────────────────────────

interface ReportViewProps {
  onSubmit: (reason: ReportReason) => void;
  onJustRematch: () => void;
  posting: boolean;
}

const REPORT_REASONS: Array<{ value: ReportReason; label: string; testId: string }> = [
  { value: "no-show", label: "No-show", testId: "btn-report-no-show" },
  { value: "off-topic", label: "Off-topic", testId: "btn-report-off-topic" },
  { value: "unkind", label: "Unkind", testId: "btn-report-unkind" },
];

function ReportView({ onSubmit, onJustRematch, posting }: ReportViewProps) {
  const [selected, setSelected] = useState<ReportReason | null>(null);

  return (
    <div className={styles.edgeCard} data-testid="stage-report">
      <span className={styles.edgeChip}>PICK THE CLOSEST ONE</span>
      <div className={styles.reportBtns}>
        {REPORT_REASONS.map((r) => {
          const isSelected = selected === r.value;
          return (
            <button
              key={r.value}
              type="button"
              className={`${styles.reportBtn} ${isSelected ? styles.reportBtnSelected : ""}`}
              onClick={() => setSelected(r.value)}
              disabled={posting}
              aria-pressed={isSelected}
              data-testid={r.testId}
            >
              {r.label}
            </button>
          );
        })}
      </div>
      <div className={styles.edgeCtas}>
        <button
          type="button"
          className={styles.ctaPrimary}
          onClick={() => { if (selected) onSubmit(selected); }}
          disabled={posting || !selected}
          data-testid="btn-report-done"
        >
          Done
        </button>
        <button
          type="button"
          className={styles.ctaGhost}
          onClick={onJustRematch}
          disabled={posting}
          data-testid="btn-just-rematch"
        >
          Just rematch me
        </button>
      </div>
    </div>
  );
}

// ── Spec 15: Report-sent / blocked (10d) ───────────────────────────────────

interface ReportSentViewProps {
  peerName: string | null;
  onDone: () => void;
}

function ReportSentView({ peerName, onDone }: ReportSentViewProps) {
  const name = peerName ?? "Andi";
  return (
    <div className={styles.edgeCard} data-testid="stage-report-sent">
      <span className={styles.edgeChip}>{name.toUpperCase()} IS BLOCKED FOR YOU</span>
      <div className={styles.reportSentPills}>
        <span className={styles.pill}>Blocked</span>
        <span className={styles.pill}>Reported</span>
      </div>
      <button
        className={styles.ctaPrimary}
        onClick={onDone}
        data-testid="btn-report-sent-done"
      >
        Done
      </button>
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
  /** Spec 15: triggered when HuddleScreen "Wrap up" fires — sets step=outcome */
  triggerOutcome?: boolean;
  /** Spec 15: preserved match info across Buddy → Session → Buddy navigation */
  initialMatchId?: string | null;
  initialPeerName?: string | null;
  onMatchChange?: (info: { matchId: string | null; peerName: string | null }) => void;
  /** Spec 15: navigate to DoneScreen after outcome/report-sent Done */
  onOutcomeDone?: () => void;
  /** Spec 15: navigate to Today home screen from question-sent */
  onBackToToday?: () => void;
  /** Spec 15: clear outcome-pending flag on rematch */
  onClearOutcomePending?: () => void;
  /** Spec 13: navigate to task-new screen */
  onAddTask?: () => void;
}

export default function BuddyScreen({
  task,
  anonId,
  hobbyTag,
  demo = false,
  onClose,
  onOpenSession,
  onAsyncQuestionSent,
  triggerOutcome = false,
  initialMatchId = null,
  initialPeerName = null,
  onMatchChange,
  onOutcomeDone,
  onBackToToday,
  onClearOutcomePending,
  onAddTask,
}: BuddyScreenProps) {
  const buddy = useBuddy({
    task,
    anonId,
    hobbyTag,
    demo,
    initialMatchId,
    initialPeerName,
    onMatchChange,
    onOutcomeDone,
    onAsyncQuestionSent,
  });

  // When Panel signals "wrap up happened" (session ended), move to outcome
  useEffect(() => {
    if (triggerOutcome && buddy.step !== "outcome" && buddy.step !== "report" && buddy.step !== "report-sent") {
      buddy.wrapUpToOutcome();
    }
    // Only run when triggerOutcome toggles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerOutcome]);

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

  // ── Guard: no task = none stage ────────────────────────────────────────
  if (!task || buddy.step === "none") {
    return (
      <div className={styles.root}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionChip}>BUDDY · SIDE DOOR</span>
        </div>
        <NoneView
          onClose={onClose}
          onAddTask={onAddTask ?? onClose}
        />
        {toastEl}
      </div>
    );
  }

  const card = buddy.buddy ?? SEED_BUDDY;

  // ── Spec 15: booked (09b) ────────────────────────────────────────────
  if (buddy.step === "booked" || buddy.step === "scheduled-booked") {
    return (
      <div className={styles.root}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionChip}>BUDDY · SIDE DOOR</span>
        </div>
        <BookedView
          firstName={card.firstName}
          initials={card.initials}
          taskCourse={task.course}
          taskTitle={task.title}
          onOpenSession={() => void handleOpenScheduledSession()}
          onCancelBooking={buddy.startCancelBooking}
          posting={buddy.posting}
        />
        {toastEl}
      </div>
    );
  }

  // ── Spec 15: cancel confirmation (29b) ───────────────────────────────
  if (buddy.step === "cancel") {
    return (
      <div className={styles.root}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionChip}>BUDDY · SIDE DOOR</span>
        </div>
        <CancelView
          onKeep={buddy.keepBooking}
          onConfirm={() => void buddy.confirmCancelBooking()}
          posting={buddy.posting}
        />
        {toastEl}
      </div>
    );
  }

  // ── Spec 15: no-match (29) ───────────────────────────────────────────
  if (buddy.step === "no-match") {
    return (
      <div className={styles.root}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionChip}>BUDDY · SIDE DOOR</span>
        </div>
        <NoMatchView
          taskCourse={task.course}
          onWiden={buddy.widenSearch}
          onClose={onClose}
        />
        {toastEl}
      </div>
    );
  }

  // ── Spec 15: question-sent (09c) ─────────────────────────────────────
  if (buddy.step === "question-sent" || buddy.step === "async-sent") {
    return (
      <div className={styles.root}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionChip}>BUDDY · SIDE DOOR</span>
        </div>
        <QuestionSentView
          questionText={buddy.asyncQuestionText}
          onBack={onBackToToday ?? onClose}
        />
        {toastEl}
      </div>
    );
  }

  // ── Spec 15: outcome (10b) ───────────────────────────────────────────
  if (buddy.step === "outcome") {
    return (
      <div className={styles.root}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionChip}>BUDDY · SIDE DOOR</span>
        </div>
        <OutcomeView onSelect={buddy.selectOutcome} />
        {toastEl}
      </div>
    );
  }

  // ── Spec 15: report (10c) ────────────────────────────────────────────
  if (buddy.step === "report") {
    return (
      <div className={styles.root}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionChip}>BUDDY · SIDE DOOR</span>
        </div>
        <ReportView
          onSubmit={(r) => void buddy.pickReportReason(r)}
          onJustRematch={() => {
            onClearOutcomePending?.();
            void buddy.justRematch();
          }}
          posting={buddy.posting}
        />
        {toastEl}
      </div>
    );
  }

  // ── Spec 15: report-sent / blocked (10d) ────────────────────────────
  if (buddy.step === "report-sent") {
    return (
      <div className={styles.root}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionChip}>BUDDY · SIDE DOOR</span>
        </div>
        <ReportSentView
          peerName={buddy.blockedPeerName}
          onDone={onOutcomeDone ?? onClose}
        />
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

  // ── Ladder (default offer view) ────────────────────────────────────────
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
        onBook={() => void buddy.bookThursday()}
        onAsync={buddy.startAsync}
        onJoinInstant={handleJoinInstant}
        taskTitle={task.title}
        posting={buddy.posting}
      />
      {toastEl}
    </div>
  );
}
