/**
 * spotify.ts — Spec 14 · Spotify mock data
 *
 * Two static tracks; real Spotify Web API (OAuth PKCE) is backlog.
 * Art colours: amber for track 0, blue for track 1.
 */

export interface SpotifyTrack {
  id: string;
  title: string;
  artist: string;
  mix: string;
  /** Current position label, e.g. "2:08" */
  position: string;
  /** Total duration label, e.g. "3:34" */
  duration: string;
  /** Progress 0–1 */
  progress: number;
  /** CSS colour token for the album art */
  artColor: string;
  /** Lyrics lines (4 lines for mock) */
  lyrics: string[];
  /** 0-based index of the currently highlighted lyric line */
  currentLine: number;
}

export const SPOTIFY_TRACKS: SpotifyTrack[] = [
  {
    id: "lagi-lagi",
    title: "Lagi-Lagi Tahun Baru",
    artist: "Nadin Amizah",
    mix: "Chill Beats · Mix",
    position: "2:08",
    duration: "3:34",
    progress: 0.6,
    artColor: "var(--accent-amber, #f59e0b)",
    lyrics: [
      "Lagi-lagi tahun baru",
      "Masih di sini, masih begini",
      "Waktu terus berputar",
      "Tanpa aku sadari",
    ],
    currentLine: 2,
  },
  {
    id: "midnight-study",
    title: "Midnight Study (Lo-Fi)",
    artist: "Lumi Beats",
    mix: "Rain & Code · Mix",
    position: "1:12",
    duration: "3:05",
    progress: 0.39,
    artColor: "var(--accent-blue, #3b82f6)",
    lyrics: [
      "Rain on the window",
      "Coffee getting cold",
      "Pages turning softly",
      "Stories yet untold",
    ],
    currentLine: 2,
  },
];

/** Constant used for the highlighted lyrics line index */
export const SPOTIFY_CURRENT_LINE = 2;
