/**
 * SpotifyLyricsScreen — Spec 14 · Screens 20–23
 *
 * Eyebrow: LYRICS
 * Sub: "track · artist"
 * Estado: PLAYING/PAUSED + position
 * 4 lyric lines; line at currentLine highlighted
 * Controls: same as player + "Player" button instead of "Lyrics"
 */
import styles from "./SpotifyLyricsScreen.module.css";
import type { SpotifyTrack } from "../../lib/spotify";

interface SpotifyLyricsScreenProps {
  track: SpotifyTrack;
  playing: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onPlayer: () => void;
}

export default function SpotifyLyricsScreen({
  track,
  playing,
  onTogglePlay,
  onPrev,
  onNext,
  onPlayer,
}: SpotifyLyricsScreenProps) {
  const statusLabel = playing ? "PLAYING" : "PAUSED";

  return (
    <div className={styles.root}>
      {/* ---- Header eyebrow ---- */}
      <div className={styles.header}>
        <span className={styles.eyebrow}>LYRICS</span>
        <span className={styles.headerSub}>{track.title} · {track.artist}</span>
      </div>

      <div className={styles.grid}>
        {/* ---- Left column: Estado + Lyrics lines ---- */}
        <div className={styles.leftCol}>
          <div className={styles.estado}>
            <span className={`${styles.estadoTag} ${playing ? styles.estadoPlaying : styles.estadoPaused}`}>
              {statusLabel}
            </span>
            <span className={styles.position}>{track.position}</span>
          </div>

          <div className={styles.lyricsBlock}>
            {track.lyrics.map((line, i) => (
              <p
                key={i}
                className={`${styles.lyricLine} ${i === track.currentLine ? styles.lyricHighlight : ""}`}
                data-testid={i === track.currentLine ? "spotify-lyrics-highlighted" : undefined}
              >
                {line}
              </p>
            ))}
          </div>
        </div>

        {/* ---- Right column: Controls + Player ---- */}
        <div className={styles.controls}>
          <div className={styles.ctrlTransport}>
            <button
              type="button"
              className={styles.ctrlBtn}
              aria-label="Previous"
              onClick={onPrev}
            >
              ⏮
            </button>
            <button
              type="button"
              className={`${styles.ctrlBtn} ${styles.ctrlPlay}`}
              aria-label={playing ? "Pause" : "Play"}
              onClick={onTogglePlay}
            >
              {playing ? "⏸" : "▶"}
            </button>
            <button
              type="button"
              className={styles.ctrlBtn}
              aria-label="Next"
              onClick={onNext}
            >
              ⏭
            </button>
          </div>
          <button
            type="button"
            className={styles.playerBtn}
            onClick={onPlayer}
            data-testid="spotify-player-btn"
          >
            Player
          </button>
        </div>
      </div>
    </div>
  );
}
