/**
 * SpotifyConnectScreen — Spec 14 · Screen 31
 *
 * Title "Spotify", sub "only what is playing"
 * CONNECT SPOTIFY CTA + privacy copy
 * Buttons: Connect Spotify / Not now
 */
import styles from "./SpotifyConnectScreen.module.css";

interface SpotifyConnectScreenProps {
  onConnect: () => void;
  onNotNow: () => void;
}

export default function SpotifyConnectScreen({
  onConnect,
  onNotNow,
}: SpotifyConnectScreenProps) {
  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <span className={styles.headerTitle}>Spotify</span>
        <span className={styles.headerSub}>only what is playing</span>
      </div>

      <div className={styles.grid}>
        <div className={styles.cta}>
          <span className={styles.ctaIcon} aria-hidden>🎵</span>
          <p className={styles.ctaHeadline}>Show what's playing in the notch?</p>
          <p className={styles.ctaBody}>Lumi reads the track name and nothing else.</p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.notNowBtn}
              onClick={onNotNow}
            >
              Not now
            </button>
            <button
              type="button"
              className={styles.connectBtn}
              onClick={onConnect}
              data-testid="spotify-connect-btn"
            >
              Connect Spotify
            </button>
          </div>
        </div>

        <div className={styles.infoBox}>
          <div className={styles.sectionLabel}>WHAT LUMI SEES</div>
          <ul className={styles.list}>
            <li>Track and artist</li>
            <li>Playing or paused</li>
            <li>Never your playlists</li>
            <li>Never your history</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
