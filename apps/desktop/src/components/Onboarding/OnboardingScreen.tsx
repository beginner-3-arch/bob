import { useState } from "react";
import styles from "./OnboardingScreen.module.css";
import type { Profile } from "../../lib/useProfile";

// ── Data ─────────────────────────────────────────────────────────────────────

const TAGS = [
  "💻 Informatics", "🎨 Design", "✍️ Writing", "🚀 Startup",
  "🎵 Music", "📝 Research", "🧠 Neurodivergent", "🎓 First year",
  "🔬 Science", "📈 Business", "🏸 Badminton", "📊 Graphs",
  "⚖️ Law", "🩺 Health", "🌱 Volunteering",
];

const PLANS = [
  "🛠 Planning", "📎 Assignments", "🖋 Writing", "🔬 Research",
  "📚 Reading", "📖 Exam prep", "🖥 Coding", "🧪 Lab reports",
  "🖼 Creative work", "📌 Admin", "🔍 Internship search", "🎹 Practice",
];

const TOTAL_STEPS = 7; // 00a 00b 00c 00d 00e 00e2 00f

const WELCOME_ORBIT_NODES = [
  { initials: "AN", top: "14%", left: "9%",  tone: "lilac" },
  { initials: "SA", top: "11%", left: "58%", tone: "lilac" },
  { initials: "DM", top: "30%", left: "30%", tone: "sage"  },
  { initials: "BG", top: "31%", left: "80%", tone: "sage"  },
  { initials: "NT", top: "61%", left: "15%", tone: "lilac" },
  { initials: "FR", top: "67%", left: "75%", tone: "sage"  },
  { initials: "LI", top: "86%", left: "23%", tone: "sage"  },
  { initials: "KY", top: "81%", left: "46%", tone: "lilac" },
  { initials: "PU", top: "88%", left: "85%", tone: "lilac" },
] as const;

// ── Shared Top Header ────────────────────────────────────────────────────────

function OnboardingHeader({ step, onClose }: { step: number; onClose: () => void }) {
  return (
    <header className={styles.topHeader}>
      <div className={styles.brand}>
        <span className={styles.brandAvatar} aria-hidden>
          <svg width="30" height="30" viewBox="0 0 30 30" fill="none">
            <circle cx="15" cy="15" r="15" fill="var(--accent-amber)" />
            <ellipse cx="11.2" cy="14.5" rx="1.8" ry="2.4" fill="var(--color-ink-950)" />
            <ellipse cx="18.8" cy="14.5" rx="1.8" ry="2.4" fill="var(--color-ink-950)" />
          </svg>
        </span>
        <div className={styles.brandText}>
          <span className={styles.brandTitle}>Lumi</span>
          <span className={styles.brandSub}>welcome checklist</span>
        </div>
      </div>

      <div className={styles.headerRight}>
        <div className={styles.dots} aria-label={`Step ${step + 1} of ${TOTAL_STEPS}`}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <span
              key={i}
              className={`${styles.dot} ${
                i < step ? styles.dotDone : i === step ? styles.dotActive : ""
              }`}
              aria-hidden
            />
          ))}
        </div>
        <button className={styles.closeBtn} aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </div>
    </header>
  );
}

// ── Chip ─────────────────────────────────────────────────────────────────────

function Chip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`${styles.chip} ${selected ? styles.chipSelected : ""}`}
      onClick={onClick}
      aria-pressed={selected}
    >
      {label}
      {selected && <span className={styles.chipCheck} aria-hidden>✓</span>}
    </button>
  );
}

// ── Step 00a — Welcome ────────────────────────────────────────────────────────

function StepWelcome({
  onNext,
  onSkip,
  onClose,
}: {
  onNext: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  return (
    <div className={styles.stepRoot}>
      <OnboardingHeader step={0} onClose={onClose} />

      <h1 className={styles.welcomeHeading}>Welcome!</h1>

      <div className={styles.orbitBox} aria-hidden>
        {WELCOME_ORBIT_NODES.map((node) => (
          <span
            key={node.initials}
            className={`${styles.orbitNode} ${
              node.tone === "lilac" ? styles.orbitNodeLilac : styles.orbitNodeSage
            }`}
            style={{ top: node.top, left: node.left }}
          >
            {node.initials}
          </span>
        ))}
        <div className={styles.orbitMascot}>
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <circle cx="32" cy="32" r="32" fill="var(--accent-amber)" />
            <ellipse cx="24" cy="31" rx="3.4" ry="4.5" fill="var(--color-ink-950)" />
            <ellipse cx="40" cy="31" rx="3.4" ry="4.5" fill="var(--color-ink-950)" />
          </svg>
        </div>
      </div>

      <p className={styles.welcomeCopy}>
        Lumi plans your day, stays quiet while you work, and finds one classmate
        only when you ask.
      </p>
      <p className={styles.welcomeCopySub}>
        Seven quick steps, under a minute.
      </p>

      <div className={styles.welcomeFooter}>
        <button className={styles.btnSecondary} onClick={onSkip}>Skip</button>
        <button className={styles.btnPillPrimary} onClick={onNext}>
          Set up Lumi →
        </button>
      </div>
    </div>
  );
}

// ── Step 00b — Tags + class code ──────────────────────────────────────────────

function StepTags({
  tags,
  courseCode,
  onTagToggle,
  onCourseChange,
  onNext,
  onSkip,
  onClose,
}: {
  tags: string[];
  courseCode: string;
  onTagToggle: (t: string) => void;
  onCourseChange: (v: string) => void;
  onNext: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const canContinue = tags.length >= 2;

  return (
    <div className={styles.stepRoot}>
      <OnboardingHeader step={1} onClose={onClose} />
      <h1 className={styles.heading}>Let's set up your profile</h1>
      <p className={styles.sub}>
        Which tags best represent you?{" "}
        <span className={styles.nudge}>
          {canContinue
            ? `${tags.length} selected · choose up to five`
            : "pick two to continue"}
        </span>
      </p>

      <div className={styles.chipGrid}>
        {TAGS.map((t) => (
          <Chip key={t} label={t} selected={tags.includes(t)} onClick={() => onTagToggle(t)} />
        ))}
      </div>

      <div className={styles.classCodeRow}>
        <label className={styles.classCodeLabel} htmlFor="cc">
          Class code <span className={styles.optional}>· optional</span>
        </label>
        <div className={styles.classCodeWrap}>
          <input
            id="cc"
            className={styles.classCodeInput}
            type="text"
            placeholder="e.g. CS204"
            value={courseCode}
            onChange={(e) => onCourseChange(e.target.value.toUpperCase())}
            maxLength={16}
            autoCapitalize="characters"
          />
          {courseCode.length >= 2 && (
            <span className={styles.classCodeJoined} aria-live="polite">✓ joined</span>
          )}
        </div>
        <p className={styles.classCodeNote}>
          Lumi uses this to plan your day and, when you ask, to find one buddy.
          Never grades, never your chat.
        </p>
      </div>

      <div className={styles.btnRow}>
        <button className={styles.btnSecondary} onClick={onSkip}>Skip</button>
        <button className={styles.btnPrimary} onClick={onNext} disabled={!canContinue}>
          Continue
        </button>
      </div>
    </div>
  );
}

// ── Step 00c — Plans ──────────────────────────────────────────────────────────

function StepPlans({
  plans,
  onToggle,
  onNext,
  onSkip,
  onClose,
}: {
  plans: string[];
  onToggle: (p: string) => void;
  onNext: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  return (
    <div className={styles.stepRoot}>
      <OnboardingHeader step={2} onClose={onClose} />
      <h1 className={styles.heading}>What do you want Lumi to help with?</h1>
      <p className={styles.sub}>
        Choose 1–5{" "}
        <span className={styles.nudge}>{plans.length}/5</span>
      </p>

      <div className={styles.chipGrid}>
        {PLANS.map((p) => (
          <Chip key={p} label={p} selected={plans.includes(p)} onClick={() => onToggle(p)} />
        ))}
      </div>

      <div className={styles.spacer} />
      <div className={styles.btnRow}>
        <button className={styles.btnSecondary} onClick={onSkip}>Skip</button>
        <button className={styles.btnPrimary} onClick={onNext}>
          Set up first session
        </button>
      </div>
    </div>
  );
}

// ── Step 00d — How it works ───────────────────────────────────────────────────

function StepHowItWorks({
  onNext,
  onSkip,
  onClose,
}: {
  onNext: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const points = [
    {
      icon: "🤌",
      title: "Hold the notch",
      body: "Ask without leaving the file you are in. Lumi answers, then goes quiet again.",
    },
    {
      icon: "💡",
      title: "A hint, not the answer",
      body: "Lumi reads the line you are on and points at it. It never writes the solution for you.",
    },
    {
      icon: "👤",
      title: "One buddy, when asked",
      body: "Same course, same hobby. One offer from this task — never a feed.",
    },
  ];

  return (
    <div className={styles.stepRoot}>
      <OnboardingHeader step={3} onClose={onClose} />
      <h1 className={styles.heading}>How Lumi works</h1>
      <p className={styles.sub}>Three quiet rules for the way Lumi works.</p>

      <div className={styles.cardList}>
        {points.map((pt) => (
          <div key={pt.title} className={styles.howCard}>
            <span className={styles.howIcon} aria-hidden>{pt.icon}</span>
            <div>
              <div className={styles.howTitle}>{pt.title}</div>
              <div className={styles.howBody}>{pt.body}</div>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.spacer} />
      <div className={styles.btnRow}>
        <button className={styles.btnSecondary} onClick={onSkip}>Skip</button>
        <button className={styles.btnPrimary} onClick={onNext}>Got it!</button>
      </div>
    </div>
  );
}

// ── Step 00e — Guidelines ─────────────────────────────────────────────────────

function StepGuidelines({
  onNext,
  onSkip,
  onClose,
}: {
  onNext: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  return (
    <div className={styles.stepRoot}>
      <OnboardingHeader step={4} onClose={onClose} />
      <h1 className={styles.heading}>Community guidelines</h1>
      <p className={styles.sub}>The short version. Be kind, keep it quiet.</p>

      <div className={styles.guideBox}>
        <div className={styles.guideTitle} style={{ color: "var(--accent-help)" }}>Okay</div>
        <ul className={styles.guideList}>
          <li>Be on time (or early) for a focus block.</li>
          <li>Say what you are working on at the start.</li>
          <li>Cameras optional; one shared screen is enough.</li>
          <li>Be kind. Leave quietly if you need to.</li>
        </ul>
      </div>

      <div className={styles.guideBox}>
        <div className={styles.guideTitle} style={{ color: "var(--danger)" }}>Not okay</div>
        <ul className={styles.guideList}>
          <li>Sharing solutions or writing someone else's answer.</li>
          <li>Recording or screenshotting without consent.</li>
          <li>Personal details, flirting, or prying.</li>
          <li>Promotion, spam, leaderboards, or streak pressure.</li>
        </ul>
      </div>

      <div className={styles.spacer} />
      <div className={styles.btnRow}>
        <button className={styles.btnSecondary} onClick={onSkip}>Skip</button>
        <button className={styles.btnSecondary} onClick={() => {}}>Full guidelines</button>
        <button className={styles.btnPrimary} onClick={onNext}>Agree</button>
      </div>
    </div>
  );
}


// ── Step 00e2 — Permissions ───────────────────────────────────────────────────

function StepPermissions({
  onNext,
  onSkip,
  onClose,
}: {
  onNext: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const items = [
    {
      icon: "📅",
      title: "Calendar",
      body: "Class times only, read-only.",
    },
    {
      icon: "🔔",
      title: "Notifications",
      body: "One quiet nudge when a deadline is close.",
    },
    {
      icon: "🖥",
      title: "Screen",
      body: "Only when you tap Get a hint.",
    },
  ];

  return (
    <div className={styles.stepRoot}>
      <OnboardingHeader step={5} onClose={onClose} />
      <h1 className={styles.heading}>What Lumi can see</h1>
      <p className={styles.sub}>Three things. All under your control.</p>

      <div className={styles.cardList}>
        {items.map((it) => (
          <div key={it.title} className={styles.howCard}>
            <span className={styles.howIcon} aria-hidden>{it.icon}</span>
            <div>
              <div className={styles.howTitle}>{it.title}</div>
              <div className={styles.howBody}>{it.body}</div>
            </div>
          </div>
        ))}
      </div>

      <p className={styles.permNote}>
        Lumi never shares any of it. You can turn each off in Settings · Privacy.
      </p>

      <div className={styles.spacer} />
      <div className={styles.btnRow}>
        <button className={styles.btnSecondary} onClick={onSkip}>Skip</button>
        <button className={styles.btnPrimary} onClick={onNext}>Continue</button>
      </div>
    </div>
  );
}


// ── Step 00f — Book ───────────────────────────────────────────────────────────

function StepBook({
  duration,
  quietMode,
  onDuration,
  onQuietMode,
  onFinish,
  onSkip,
  onClose,
}: {
  duration: 25 | 50 | 75;
  quietMode: boolean;
  onDuration: (d: 25 | 50 | 75) => void;
  onQuietMode: (v: boolean) => void;
  onFinish: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const now = new Date();
  const nextSlot = `today at ${(now.getHours() + 1).toString().padStart(2, "0")}:00`;

  return (
    <div className={styles.stepRoot}>
      <OnboardingHeader step={6} onClose={onClose} />
      <h1 className={styles.heading}>Book your first quiet block</h1>
      <p className={styles.sub}>
        Your first block is yours. Pick a length, and Lumi keeps the room quiet.
      </p>

      <p className={styles.slotNote}>
        The next slot is <strong>{nextSlot}</strong>.
      </p>

      <div className={styles.durationRow}>
        <span className={styles.durationLabel}>Duration</span>
        <div className={styles.durationPicker}>
          {([25, 50, 75] as const).map((d) => (
            <button
              key={d}
              className={`${styles.durationBtn} ${duration === d ? styles.durationBtnActive : ""}`}
              onClick={() => onDuration(d)}
              aria-pressed={duration === d}
            >
              {d} <span className={styles.durationUnit}>min</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.quietRow}>
        <div>
          <div className={styles.quietTitle}>Quiet mode</div>
          <div className={styles.quietBody}>
            Choose quiet mode if you prefer text for greeting and sign-off.
            Your buddy can still choose voice.
          </div>
        </div>
        <button
          className={`${styles.toggle} ${quietMode ? styles.toggleOn : ""}`}
          role="switch"
          aria-checked={quietMode}
          onClick={() => onQuietMode(!quietMode)}
        >
          <span className={styles.toggleThumb} />
        </button>
      </div>

      <p className={styles.noStreak}>You can change this later. Lumi will not keep a streak.</p>

      <div className={styles.spacer} />
      <div className={styles.btnRow}>
        <button className={styles.btnSecondary} onClick={onSkip}>Skip</button>
        <button className={styles.btnPrimary} onClick={onFinish}>Set up my day</button>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

interface OnboardingScreenProps {
  initialStep?: number;
  onComplete: (profile: Partial<Profile>) => void;
  onClose: () => void;
}

export default function OnboardingScreen({
  initialStep = 0,
  onComplete,
  onClose,
}: OnboardingScreenProps) {
  const [step, setStep] = useState(initialStep);
  const [tags, setTags] = useState<string[]>([]);
  const [courseCode, setCourseCode] = useState("");
  const [plans, setPlans] = useState<string[]>([]);
  const [duration, setDuration] = useState<25 | 50 | 75>(25);
  const [quietMode, setQuietMode] = useState(false);
  const [closing, setClosing] = useState(false);

  function handleClose() {
    if (closing) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      onClose();
      return;
    }
    setClosing(true);
    setTimeout(onClose, 210);
  }

  function toggleTag(t: string) {
    setTags((prev) =>
      prev.includes(t)
        ? prev.filter((x) => x !== t)
        : prev.length < 5 ? [...prev, t] : prev
    );
  }

  function togglePlan(p: string) {
    setPlans((prev) =>
      prev.includes(p)
        ? prev.filter((x) => x !== p)
        : prev.length < 5 ? [...prev, p] : prev
    );
  }

  function next() { setStep((s) => s + 1); }
  function skip() { setStep((s) => s + 1); }

  function finish() {
    onComplete({
      course_code: courseCode,
      tags,
      plans,
      duration,
      quiet_mode: quietMode,
      onboarded_at: new Date().toISOString(),
      setup_step: 6,
    });
  }

  return (
    <div className={styles.viewport}>
      <div className={`${styles.root} ${closing ? styles.rootClosing : ""}`}>
        {step === 0 && <StepWelcome onNext={next} onSkip={skip} onClose={handleClose} />}
        {step === 1 && (
          <StepTags
            tags={tags}
            courseCode={courseCode}
            onTagToggle={toggleTag}
            onCourseChange={setCourseCode}
            onNext={next}
            onSkip={skip}
            onClose={handleClose}
          />
        )}
        {step === 2 && (
          <StepPlans
            plans={plans}
            onToggle={togglePlan}
            onNext={next}
            onSkip={skip}
            onClose={handleClose}
          />
        )}
        {step === 3 && <StepHowItWorks onNext={next} onSkip={skip} onClose={handleClose} />}
        {step === 4 && <StepGuidelines onNext={next} onSkip={skip} onClose={handleClose} />}
        {step === 5 && <StepPermissions onNext={next} onSkip={skip} onClose={handleClose} />}
        {step === 6 && (
          <StepBook
            duration={duration}
            quietMode={quietMode}
            onDuration={setDuration}
            onQuietMode={setQuietMode}
            onFinish={finish}
            onSkip={finish}
            onClose={handleClose}
          />
        )}
      </div>
    </div>
  );
}
