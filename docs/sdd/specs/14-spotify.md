# Spec 14 · Spotify (mock now-playing)

> Sumber: live design `lumi-reorg-live` — 15/15b compact detected, 16–19 player, 20–23 lyrics, 31 connect, 65 minimized.
> **Mock**: track & posisi statis; integrasi Spotify Web API di backlog.

## State & data

- `spotifyConnected` (persist `settings.spotify_connected`), `spotifyPlaying`, `spotifyTrackIndex` (0/1).
- Mock tracks (`packages/ui/src/lib/spotify.ts`):
  1. **Lagi-Lagi Tahun Baru** — Nadin Amizah · Chill Beats · Mix — 2:08 / 3:34 (art amber)
  2. **Midnight Study (Lo-Fi)** — Lumi Beats · Rain & Code · Mix — 1:12 / 3:05 (art blue)
- Lyrics statis 4 baris; baris ke-3 highlighted (`SPOTIFY_CURRENT_LINE`).

## Layar

| Screen | Isi |
|---|---|
| `spotify-connect` (31) | Title “Spotify”, sub “only what is playing”; CONNECT SPOTIFY (“Show what’s playing in the notch?” / “Lumi reads the track name and nothing else.”); WHAT LUMI SEES: track and artist · playing or paused · never your playlists · never your history; **Connect Spotify** / **Not now** |
| `spotify` (16–18) | Eyebrow SPOTIFY; sub “playing · Lumi is listening along” / “paused”; art; NOW PLAYING/PAUSED; title, artist · mix; progress (60%); times; controls prev / play-pause / next / **Lyrics**; UP NEXT (track lain); Disconnect |
| `spotify-lyrics` (20–23) | Eyebrow LYRICS; sub “track · artist”; estado PLAYING/PAUSED + posisi; 4 baris dengan satu highlight; kontrol sama + **Player** |

## Notch

- Compact (15/15b): saat `spotifyConnected`, title = judul track, sub = `artist · Spotify` (playing) atau `Paused · Spotify`.
- Minimized (65): mascot saja.
- Klik compact saat Spotify aktif membuka layar `spotify` (bukan Home).

## Settings

- YOUR DATA → **Spotify** row: “only what is playing” / “not connected” → buka player/connect.

## Acceptance criteria

- [x] Connect dari Settings/player: flag persist, player menampilkan track + toast.
- [x] Play/pause mengubah eyebrow + notch sub; Next/Prev mengganti track (UP NEXT ikut).
- [x] Lyrics menampilkan 4 baris dengan highlight; kembali ke Player.
- [x] Compact notch menampilkan track & status saat connected; klik membuka player.
- [x] Copy privasi sesuai desain (track name only, never playlists/history).
- [x] Verifikasi Playwright: connect → player, pause (PAUSED), next (Midnight Study), lyrics, compact “Paused · Spotify”.

## Out of scope (backlog)

- Spotify Web API nyata (OAuth PKCE), kontrol playback asli, sinkron lirik berbasis waktu, selain dua track mock.
