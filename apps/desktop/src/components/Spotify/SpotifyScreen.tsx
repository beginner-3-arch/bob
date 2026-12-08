/**
 * SpotifyScreen — Spec 14 · Screens 16–18 (now-playing player)
 *
 * Eyebrow: SPOTIFY
 * Sub: "playing · Lumi is listening along" / "paused"
 * Album art, NOW PLAYING / NOW PAUSED, title, artist · mix
 * Progress bar + times
 * Controls: prev / play-pause / next / Lyrics button
 * UP NEXT section
 * Disconnect link
 */
import styles from "./SpotifyScreen.module.css";
import type { SpotifyTrack } from "../../lib/spotify";

interface SpotifyScreenProps {
  track: SpotifyTrack;
  nextTrack: SpotifyTrack;
  playing: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onLyrics: () => void;
  onDisconnect: () => void;
}

export default function SpotifyScreen({
  track,
  nextTrack,
  playing,
  onTogglePlay,
  onPrev,
  onNext,
  onLyrics,
  onDisconnect,
}: SpotifyScreenProps) {
  const statusLabel = playing ? "playing · Lumi is listening along" : "paused";
  const nowLabel = playing ? "NOW PLAYING" : "NOW PAUSED";

  return (
    <div className={styles.root}>
      {/* ---- Header eyebrow ---- */}
      <div className={styles.header}>
        <span className={styles.eyebrow}>SPOTIFY</span>
        <span className={styles.headerSub}>{statusLabel}</span>
      </div>

      <div className={styles.grid}>
        {/* ---- Left column: Art + Meta + Progress ---- */}
        <div className={styles.leftCol}>
          <div className={styles.trackBlock}>
            <div
              className={styles.art}
              style={{ background: track.artColor }}
              aria-hidden
            >
              <span className={styles.artNote}>♪</span>
            </div>
            <div className={styles.trackInfo}>
              <span className={styles.nowLabel}>{nowLabel}</span>
              <span className={styles.trackTitle}>{track.title}</span>
              <span className={styles.trackArtist}>{track.artist} · {track.mix}</span>
            </div>
          </div>

          <div className={styles.progressRow}>
            <span className={styles.timeLabel}>{track.position}</span>
            <div className={styles.progressBar} role="progressbar" aria-valuenow={Math.round(track.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className={styles.progressFill} style={{ width: `${track.progress * 100}%` }} />
            </div>
            <span className={styles.timeLabel}>{track.duration}</span>
          </div>
        </div>

        {/* ---- Right column: Controls + UP NEXT + Disconnect ---- */}
        <div className={styles.rightCol}>
          <div className={styles.controls}>
            <button
              type="button"
              className={styles.ctrlBtn}
              aria-label="Previous"
              onClick={onPrev}
              data-testid="spotify-prev"
            >
              ⏮
            </button>
            <button
              type="button"
              className={`${styles.ctrlBtn} ${styles.ctrlPlay}`}
              aria-label={playing ? "Pause" : "Play"}
              onClick={onTogglePlay}
              data-testid="spotify-play-pause"
            >
              {playing ? "⏸" : "▶"}
            </button>
            <button
              type="button"
              className={styles.ctrlBtn}
              aria-label="Next"
              onClick={onNext}
              data-testid="spotify-next"
            >
              ⏭
            </button>
            <button
              type="button"
              className={styles.lyricsBtn}
              onClick={onLyrics}
              data-testid="spotify-lyrics-btn"
            >
              Lyrics
            </button>
          </div>

          <div className={styles.upNextSection}>
            <span className={styles.sectionLabel}>UP NEXT</span>
            <div className={styles.upNextTrack}>
              <div
                className={styles.upNextArt}
                style={{ background: nextTrack.artColor }}
                aria-hidden
              />
              <div className={styles.upNextInfo}>
                <span className={styles.upNextTitle}>{nextTrack.title}</span>
                <span className={styles.upNextArtist}>{nextTrack.artist}</span>
              </div>
            </div>
          </div>

          <div className={styles.footer}>
            <button
              type="button"
              className={styles.disconnectBtn}
              onClick={onDisconnect}
              data-testid="spotify-disconnect"
            >
              Disconnect
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
