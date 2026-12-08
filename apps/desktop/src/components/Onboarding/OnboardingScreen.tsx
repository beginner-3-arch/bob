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

const TOTAL_STEPS = 6; // 00a 00b 00c 00d 00e 00f

// ── Progress dots ─────────────────────────────────────────────────────────────

function ProgressDots({ step }: { step: number }) {
  return (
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

function StepWelcome({ onNext, onClose }: { onNext: () => void; onClose: () => void }) {
  return (
    <div className={styles.stepRoot}>
      <button className={styles.closeBtn} aria-label="Close" onClick={onClose}>✕</button>
      <div className={styles.mascotLg} aria-hidden>
        <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
          <circle cx="28" cy="28" r="28" fill="var(--accent-orange)" />
          <circle cx="20" cy="25" r="4" fill="var(--bg-canvas)" />
          <circle cx="36" cy="25" r="4" fill="var(--bg-canvas)" />
          <path d="M18 36 Q28 42 38 36" stroke="var(--bg-canvas)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      </div>
      <div className={styles.welcomeLabel}>WELCOME CHECKLIST</div>
      <h1 className={styles.heading}>One minute to set up</h1>
      <p className={styles.sub}>
        Lumi helps you plan your day, focus without guilt, and find one buddy
        from your class — when you ask.
      </p>
      <p className={styles.sub} style={{ marginTop: 4 }}>
        No feed. No streak. Anonymous until you both say yes.
      </p>
      <div className={styles.spacer} />
      <div className={styles.btnRow}>
        <button className={styles.btnPrimary} onClick={onNext}>
          Start welcome checklist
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
      <button className={styles.closeBtn} aria-label="Close" onClick={onClose}>✕</button>
      <div className={styles.stepHeader}>
        <div className={styles.welcomeLabel}>WELCOME CHECKLIST</div>
        <ProgressDots step={1} />
      </div>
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
      <button className={styles.closeBtn} aria-label="Close" onClick={onClose}>✕</button>
      <div className={styles.stepHeader}>
        <div className={styles.welcomeLabel}>WELCOME CHECKLIST</div>
        <ProgressDots step={2} />
      </div>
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

function StepHowItWorks({ onNext, onClose }: { onNext: () => void; onClose: () => void }) {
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
      <button className={styles.closeBtn} aria-label="Close" onClick={onClose}>✕</button>
      <div className={styles.stepHeader}>
        <div className={styles.welcomeLabel}>WELCOME CHECKLIST</div>
        <ProgressDots step={3} />
      </div>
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
        <button className={styles.btnPrimary} onClick={onNext}>Got it!</button>
      </div>
    </div>
  );
}

// ── Step 00e — Guidelines ─────────────────────────────────────────────────────

function StepGuidelines({ onNext, onClose }: { onNext: () => void; onClose: () => void }) {
  return (
    <div className={styles.stepRoot}>
      <button className={styles.closeBtn} aria-label="Close" onClick={onClose}>✕</button>
      <div className={styles.stepHeader}>
        <div className={styles.welcomeLabel}>WELCOME CHECKLIST</div>
        <ProgressDots step={4} />
      </div>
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
        <button className={styles.btnSecondary} onClick={() => {}}>Full guidelines</button>
        <button className={styles.btnPrimary} onClick={onNext}>Agree</button>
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
  onClose,
}: {
  duration: 25 | 50 | 75;
  quietMode: boolean;
  onDuration: (d: 25 | 50 | 75) => void;
  onQuietMode: (v: boolean) => void;
  onFinish: () => void;
  onClose: () => void;
}) {
  const now = new Date();
  const nextSlot = `today at ${(now.getHours() + 1).toString().padStart(2, "0")}:00`;

  return (
    <div className={styles.stepRoot}>
      <button className={styles.closeBtn} aria-label="Close" onClick={onClose}>✕</button>
      <div className={styles.stepHeader}>
        <div className={styles.welcomeLabel}>WELCOME CHECKLIST</div>
        <ProgressDots step={5} />
      </div>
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
    <div className={styles.root}>
      {step === 0 && <StepWelcome onNext={next} onClose={onClose} />}
      {step === 1 && (
        <StepTags
          tags={tags}
          courseCode={courseCode}
          onTagToggle={toggleTag}
          onCourseChange={setCourseCode}
          onNext={next}
          onSkip={skip}
          onClose={onClose}
        />
      )}
      {step === 2 && (
        <StepPlans
          plans={plans}
          onToggle={togglePlan}
          onNext={next}
          onSkip={skip}
          onClose={onClose}
        />
      )}
      {step === 3 && <StepHowItWorks onNext={next} onClose={onClose} />}
      {step === 4 && <StepGuidelines onNext={next} onClose={onClose} />}
      {step === 5 && (
        <StepBook
          duration={duration}
          quietMode={quietMode}
          onDuration={setDuration}
          onQuietMode={setQuietMode}
          onFinish={finish}
          onClose={onClose}
        />
      )}
    </div>
  );
}
