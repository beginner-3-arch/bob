/**
 * ProfileEditScreen — Spec 12 §Profile edit (screen 30)
 *
 * Fields:
 *   FIRST NAME  — stored in settings table (not sent to server; revealed only on mutual match)
 *   COURSES     — class code, uppercase
 *   HOBBIES     — chip 15 tags, 2–5 required
 *
 * Note: "Tags only decide who Lumi suggests. They never show a grade."
 * VISIBLE TO MATCHES: first name / course / hobbies (summary)
 *
 * Save → update profile + settings, back to Settings.
 * Cancel → back to Settings.
 */
import { useState, useCallback } from "react";
import styles from "./ProfileEditScreen.module.css";
import type { Profile } from "../../lib/useProfile";

const TAGS = [
  "💻 Informatics", "🎨 Design", "✍️ Writing", "🚀 Startup",
  "🎵 Music", "📝 Research", "🧠 Neurodivergent", "🎓 First year",
  "🔬 Science", "📈 Business", "🏸 Badminton", "📊 Graphs",
  "⚖️ Law", "🩺 Health", "🌱 Volunteering",
];

const MIN_HOBBIES = 2;
const MAX_HOBBIES = 5;

/** first_name lives in settings table per spec; we pass it alongside profile */
export interface ProfileEditValues {
  firstName: string;
  courseCode: string;
  tags: string[];
}

interface ProfileEditScreenProps {
  profile: Profile;
  firstName: string;      // from settings table
  onSave: (values: ProfileEditValues) => void;
  onCancel: () => void;
}

export default function ProfileEditScreen({
  profile,
  firstName,
  onSave,
  onCancel,
}: ProfileEditScreenProps) {
  const [localFirstName, setLocalFirstName] = useState(firstName);
  const [localCourse, setLocalCourse]       = useState(profile.course_code);
  const [localTags, setLocalTags]           = useState<string[]>(profile.tags);

  const toggleTag = useCallback((tag: string) => {
    setLocalTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= MAX_HOBBIES) return prev; // cap at 5
      return [...prev, tag];
    });
  }, []);

  const canSave = localTags.length >= MIN_HOBBIES;

  function handleSave() {
    if (!canSave) return;
    onSave({
      firstName: localFirstName.trim(),
      courseCode: localCourse.trim().toUpperCase(),
      tags: localTags,
    });
  }

  // Visible-to-matches summary
  const visibleName   = localFirstName.trim() || "—";
  const visibleCourse = localCourse.trim().toUpperCase() || "—";
  const visibleTags   = localTags.length > 0 ? localTags.join(", ") : "none";

  return (
    <div className={styles.root}>
      <div className={styles.grid}>
        {/* ── Left column: Form ──────────────────────────────── */}
        <div className={styles.formCol}>
          <div className={styles.inlineFields}>
            <div className={styles.fieldGroup}>
              <div className={styles.fieldLabel}>First Name</div>
              <input
                type="text"
                className={styles.input}
                placeholder="Your first name"
                value={localFirstName}
                maxLength={40}
                onChange={(e) => setLocalFirstName(e.target.value)}
                aria-label="First name"
              />
            </div>

            <div className={styles.fieldGroup}>
              <div className={styles.fieldLabel}>Courses</div>
              <input
                type="text"
                className={styles.input}
                placeholder="Class code, e.g. CS204"
                value={localCourse}
                maxLength={20}
                onChange={(e) => setLocalCourse(e.target.value.toUpperCase())}
                aria-label="Course code"
              />
            </div>
          </div>

          <div className={styles.fieldLabel}>
            Hobbies <span className={styles.chipNudge}>· Pick {MIN_HOBBIES}–{MAX_HOBBIES} ({localTags.length})</span>
          </div>
          <div className={styles.chipGrid}>
            {TAGS.map((tag) => {
              const selected = localTags.includes(tag);
              const disabled = !selected && localTags.length >= MAX_HOBBIES;
              return (
                <button
                  key={tag}
                  type="button"
                  className={`${styles.chip} ${selected ? styles.chipSelected : ""}`}
                  onClick={() => toggleTag(tag)}
                  aria-pressed={selected}
                  disabled={disabled}
                >
                  {tag}
                  {selected && <span className={styles.chipCheck} aria-hidden>✓</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Right column: Visible to matches + actions ─────── */}
        <div className={styles.sideCol}>
          <div className={styles.visibleBox}>
            <div className={styles.visibleLabel}>Visible to matches</div>
            <div className={styles.visibleRow}>
              <strong>Name:</strong> {visibleName}
            </div>
            <div className={styles.visibleRow}>
              <strong>Course:</strong> {visibleCourse}
            </div>
            <div className={styles.visibleRow}>
              <strong>Hobbies:</strong> {visibleTags}
            </div>
          </div>

          <p className={styles.note}>
            Tags only decide who Lumi suggests. They never show a grade.
          </p>

          <div className={styles.footer}>
            <button type="button" className={styles.btnSecondary} onClick={onCancel}>
              Cancel
            </button>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={handleSave}
              disabled={!canSave}
            >
              Save profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
