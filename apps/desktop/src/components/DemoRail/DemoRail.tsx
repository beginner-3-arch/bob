import styles from "./DemoRail.module.css";

interface DemoRailProps {
  frozenDate: Date;
}

/**
 * DemoRail — shown inside the panel when demo mode is active (--seeded-day
 * or tray "Demo mode").  Displays the frozen story-clock date and a row of
 * seeded story cards so reviewers can see the full day narrative without
 * waiting for real events.
 */
export default function DemoRail({ frozenDate }: DemoRailProps) {
  const label = frozenDate.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const cards = [
    { time: "08:00", text: "Morning check-in · 3 tasks due" },
    { time: "10:30", text: "Focus session · CS101 — Linked Lists" },
    { time: "13:00", text: "Buddy match · Study session proposed" },
    { time: "15:45", text: "Async question answered by helper" },
    { time: "18:00", text: "Evening wrap-up · 2 tasks completed" },
  ];

  return (
    <div className={styles.rail}>
      <div className={styles.header}>
        <span className={styles.chip}>DEMO</span>
        <span className={styles.date}>{label}</span>
      </div>
      <div className={styles.cards}>
        {cards.map((c) => (
          <div key={c.time} className={styles.card}>
            <span className={styles.time}>{c.time}</span>
            <span className={styles.text}>{c.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
