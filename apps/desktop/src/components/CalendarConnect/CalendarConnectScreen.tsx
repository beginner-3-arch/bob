/**
 * CalendarConnectScreen — Spec 13 · Calendar connect / connected
 *
 * Screen 32 (connect): provider list → mock connect → "connected"
 * Screen 32b (connected): shows found events, Done / Disconnect
 *
 * No tab bar, no composer — focus mode.
 * Flag: settings.calendar_connected ("1"/"0") persists across restarts.
 */
import { useState } from "react";
import styles from "./CalendarConnectScreen.module.css";

const PROVIDERS = ["Google Calendar", "Outlook", "Apple Calendar"] as const;
type Provider = typeof PROVIDERS[number];

const FOUND_THIS_WEEK = [
  "CS204 lab · Tue 10:00",
  "STAT210 lecture · Wed 14:00",
  "WRIT101 seminar · Thu 09:00",
  "+2 more",
] as const;

interface CalendarConnectScreenProps {
  /** true when already connected (screen 32b) */
  connected: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onDone: () => void;
}

export default function CalendarConnectScreen({
  connected,
  onConnect,
  onDisconnect,
  onDone,
}: CalendarConnectScreenProps) {
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [connecting, setConnecting] = useState(false);

  function handleProviderClick(p: Provider) {
    setSelectedProvider(p);
    setConnecting(true);
    // MVP mock — immediately "connected"
    setTimeout(() => {
      setConnecting(false);
      onConnect();
    }, 600);
  }

  // ---- Connected state (32b) -----------------------------------------
  if (connected) {
    return (
      <div className={styles.root}>
        <div className={styles.header}>
          <span className={styles.headerTitle}>CALENDAR CONNECTED</span>
          <span className={styles.headerBadge}>Google Calendar · read-only</span>
        </div>
        <div className={styles.grid}>
          <div className={styles.col}>
            <div className={styles.sectionLabel}>FOUND THIS WEEK</div>
            <div className={styles.eventList}>
              {FOUND_THIS_WEEK.map((item) => (
                <div key={item} className={styles.eventItem}>
                  <span className={styles.eventDot} aria-hidden />
                  <span className={styles.eventLabel}>{item}</span>
                </div>
              ))}
            </div>
          </div>
          <div className={styles.col}>
            <p className={styles.copyText}>Lumi now plans around your classes.</p>
            <div className={styles.actions}>
              <button type="button" className={styles.disconnectBtn} onClick={onDisconnect}>
                Disconnect
              </button>
              <button type="button" className={styles.doneBtn} onClick={onDone}>
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---- Connect state (32) -------------------------------------------
  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <span className={styles.headerTitle}>CONNECT CALENDAR</span>
        <span className={styles.headerSub}>read-only · class and exam times</span>
      </div>
      <div className={styles.grid}>
        <div className={styles.col}>
          <div className={styles.sectionLabel}>WHAT LUMI READS</div>
          <ul className={styles.readList}>
            <li>Classes &amp; exams only</li>
            <li>Never edits your calendar</li>
            <li>Titles stay on your Mac</li>
            <li>Disconnect any time in Settings</li>
          </ul>
          <div className={styles.actions}>
            <button type="button" className={styles.cancelBtn} onClick={onDone}>
              Cancel
            </button>
          </div>
        </div>

        <div className={styles.col}>
          <div className={styles.sectionLabel}>CHOOSE PROVIDER</div>
          <div className={styles.providerList}>
            {PROVIDERS.map((p) => (
              <button
                key={p}
                type="button"
                className={`${styles.providerBtn} ${connecting && selectedProvider === p ? styles.providerBtnLoading : ""}`}
                disabled={connecting}
                onClick={() => handleProviderClick(p)}
              >
                <span className={styles.providerIcon} aria-hidden>
                  {p === "Google Calendar" ? "🗓" :
                   p === "Outlook"         ? "📧" : "🍎"}
                </span>
                <span className={styles.providerName}>{p}</span>
                {connecting && selectedProvider === p && (
                  <span className={styles.spinner} aria-hidden />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
