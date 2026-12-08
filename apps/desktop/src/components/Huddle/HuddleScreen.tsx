/**
 * HuddleScreen — Spec 08 · Thursday Huddle (Rina's desktop side)
 *
 * Layout (fits 760×312 panel body):
 *   Header:  CS204 · BFS · 3 here · cameras off  |  room ID copy  |  3 avatars  |  45:00  |  Wrap up
 *   Body (2 columns):
 *     Left:  Highlight banner (when line is pointed) + Code pad (line numbers + textarea)
 *     Right: Lightweight chat log + input
 *
 * Live sync via SSE (<300 ms) with HTTP polling fallback.
 */

import { useState, useRef, useEffect, useCallback } from "react";
import styles from "./HuddleScreen.module.css";
import { useHuddle } from "../../lib/useHuddle";

// ── Utils ─────────────────────────────────────────────────────────────────────

function fmtTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function initials(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

// ── Sub-components ────────────────────────────────────────────────────────────

function AvatarChip({ name }: { name: string }) {
  return (
    <div className={styles.avatar} title={name} aria-label={name}>
      {initials(name)}
    </div>
  );
}

interface CodePadProps {
  value: string;
  highlightLine: number | null;
  onChange: (v: string) => void;
  readOnly?: boolean;
}

const PAD_LINE_HEIGHT_PX = 11 * 1.6; // matches 11px / 1.6 in CSS

function CodePad({ value, highlightLine, onChange, readOnly = false }: CodePadProps) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);

  const lineCount = value.split("\n").length;

  function syncScroll() {
    if (taRef.current && linesRef.current) {
      linesRef.current.scrollTop = taRef.current.scrollTop;
    }
  }

  // Auto-scroll to highlighted line
  useEffect(() => {
    if (highlightLine && taRef.current) {
      const targetScroll = Math.max(0, (highlightLine - 3) * PAD_LINE_HEIGHT_PX);
      const current = taRef.current.scrollTop;
      if (Math.abs(current - targetScroll) > PAD_LINE_HEIGHT_PX * 3) {
        taRef.current.scrollTop = targetScroll;
        syncScroll();
      }
    }
  }, [highlightLine]);

  return (
    <div className={styles.padWrap}>
      <div className={styles.padLines} ref={linesRef} aria-hidden>
        {Array.from({ length: lineCount }, (_, i) => (
          <div
            key={i + 1}
            className={
              highlightLine === i + 1
                ? `${styles.lineNum} ${styles.lineNumHighlight}`
                : styles.lineNum
            }
          >
            {i + 1}
          </div>
        ))}
      </div>
      <textarea
        ref={taRef}
        className={styles.padTextarea}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={syncScroll}
        spellCheck={false}
        readOnly={readOnly}
        aria-label="Shared code pad"
      />
    </div>
  );
}

// ── Joining / Creating overlay ────────────────────────────────────────────────

interface JoinOverlayProps {
  onCreateDemo: () => void;
  onJoin: (roomId: string) => void;
  error: string | null;
  joining: boolean;
}

function JoinOverlay({ onCreateDemo, onJoin, error, joining }: JoinOverlayProps) {
  const [roomIdInput, setRoomIdInput] = useState("");

  return (
    <div className={styles.joinOverlay}>
      <p className={styles.joinTitle}>Thursday Huddle</p>
      <p className={styles.joinSub}>CS204 · BFS · cameras off · 45 min</p>

      <div className={styles.joinGroup}>
        <input
          className={styles.joinInput}
          placeholder="Paste room ID…"
          value={roomIdInput}
          onChange={(e) => setRoomIdInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && roomIdInput.trim()) {
              onJoin(roomIdInput.trim());
            }
          }}
          aria-label="Room ID"
        />
        <button
          className={styles.ctaPrimary}
          onClick={() => onJoin(roomIdInput.trim())}
          disabled={joining || !roomIdInput.trim()}
        >
          {joining ? "Joining…" : "Join"}
        </button>
      </div>

      <div className={styles.joinOr}>or</div>

      <button
        className={styles.ctaSecondary}
        onClick={onCreateDemo}
        disabled={joining}
      >
        {joining ? "Creating…" : "Start demo room (CS204 · BFS)"}
      </button>

      {error && <p className={styles.joinError}>{error}</p>}
    </div>
  );
}

// ── Done overlay (shown when ended remotely) ──────────────────────────────────

function DoneOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className={styles.doneOverlay}>
      <span className={styles.doneIcon} aria-hidden>✓</span>
      <p className={styles.doneTitle}>Huddle wrapped up</p>
      <p className={styles.doneSub}>Andi gets a little light. See you next Thursday.</p>
      <button className={styles.ctaGhost} onClick={onClose}>
        Back to Lumi
      </button>
    </div>
  );
}

// ── Main HuddleScreen ─────────────────────────────────────────────────────────

export interface HuddleScreenProps {
  /** Room id to join immediately (from BuddyScreen after match) */
  roomId?: string | null;
  /** Display name for Rina */
  myName?: string;
  onWrapUp?: () => void;
  onClose?: () => void;
}

export default function HuddleScreen({
  roomId: propRoomId = null,
  myName = "Rina",
  onWrapUp,
  onClose,
}: HuddleScreenProps) {
  const huddle = useHuddle({
    roomId: propRoomId,
    name: myName,
  });

  const [chatInput, setChatInput] = useState("");
  const [copied, setCopied] = useState(false);
  const chatLogRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat
  useEffect(() => {
    if (chatLogRef.current) {
      chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
    }
  }, [huddle.messages]);

  const handleWrapUp = useCallback(async () => {
    await huddle.endRoom();
    onWrapUp?.();
  }, [huddle, onWrapUp]);

  const handleSendChat = useCallback(async () => {
    const msg = chatInput.trim();
    if (!msg) return;
    setChatInput("");
    await huddle.sendChat(msg);
  }, [chatInput, huddle]);

  const handleCopyRoomId = useCallback(() => {
    if (!huddle.roomId) return;
    navigator.clipboard?.writeText(huddle.roomId).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [huddle.roomId]);

  // ── No room yet — show join/create overlay ────────────────────────────────
  if (!huddle.roomId || (huddle.joining && huddle.members.length === 0)) {
    return (
      <div className={styles.root}>
        <div className={styles.sectionHeader}>
          <span className={styles.chip}>THURSDAY · CS204</span>
        </div>
        <JoinOverlay
          onCreateDemo={() => void huddle.createRoom()}
          onJoin={(id) => void huddle.joinRoom(id)}
          error={huddle.error}
          joining={huddle.joining}
        />
      </div>
    );
  }

  // ── Ended ─────────────────────────────────────────────────────────────────
  if (huddle.ended) {
    return (
      <div className={styles.root}>
        <DoneOverlay onClose={onWrapUp ?? onClose ?? (() => {})} />
      </div>
    );
  }

  // ── Active room ───────────────────────────────────────────────────────────
  return (
    <div className={styles.root}>
      {/* Room header */}
      <header className={styles.roomHeader}>
        <div className={styles.roomInfo}>
          <span className={styles.roomTitle}>
            {huddle.courseCode} · {huddle.topic || "BFS"}
          </span>
          <span className={styles.roomMeta}>
            {huddle.members.length} here · cameras off
          </span>
        </div>
        <div className={styles.roomRight}>
          <button
            type="button"
            className={styles.roomIdBtn}
            onClick={handleCopyRoomId}
            title={`Copy room ID: ${huddle.roomId}`}
            aria-label={`Copy room ID ${huddle.roomId}`}
          >
            {copied ? "Copied!" : `ID ${huddle.roomId.slice(0, 8)}`}
          </button>
          <div className={styles.avatarRow} aria-label="Participants">
            {huddle.members.map((m) => (
              <AvatarChip key={m} name={m} />
            ))}
          </div>
          <span className={styles.timer} aria-label="Time remaining">
            {fmtTime(huddle.remainingSeconds)}
          </span>
          <button
            className={styles.wrapUp}
            onClick={() => void handleWrapUp()}
            aria-label="Wrap up the huddle"
          >
            Wrap up
          </button>
        </div>
      </header>

      {/* Two-column workspace: Pad left, Chat right */}
      <div className={styles.workspace}>
        <div className={styles.padColumn}>
          {huddle.line !== null && (
            <div className={styles.highlightBanner} role="status" aria-live="polite">
              <span className={styles.hlLineNum}>{huddle.line}</span>
              <span className={styles.hlQuote}>{huddle.quote ?? `line ${huddle.line}`}</span>
            </div>
          )}
          <CodePad
            value={huddle.pad}
            highlightLine={huddle.line}
            onChange={huddle.updatePad}
          />
        </div>

        <aside className={styles.chatSection}>
          <div className={styles.chatLog} ref={chatLogRef}>
            {huddle.messages.length === 0 ? (
              <span className={styles.chatEmpty}>No messages yet.</span>
            ) : (
              huddle.messages.map((m, i) => (
                <div key={i} className={styles.chatMsg}>
                  <span className={styles.chatWho}>{m.name}</span>
                  <span className={styles.chatBody}>{m.body}</span>
                </div>
              ))
            )}
          </div>
          <div className={styles.chatRow}>
            <input
              className={styles.chatInput}
              placeholder="Say something…"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleSendChat();
              }}
              aria-label="Chat message"
            />
            <button
              className={styles.chatSend}
              onClick={() => void handleSendChat()}
              disabled={!chatInput.trim()}
            >
              Send
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
