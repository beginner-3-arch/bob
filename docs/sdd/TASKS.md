# TASKS — Eksekusi bertahap (Hackathon MVP)

> Satu task = satu PR/commit kecil. Task selesai ⇔ acceptance criteria spec terkait terpenuhi. Estimasi dalam "iterasi" (~½ hari fokus).

## P0 · Fondasi (iterasi 1) — ✅ selesai 7 Des 2026

- [x] T0.1 Restrukturisasi repo: `apps/desktop` (Tauri init, port `src/` prototype), `apps/server`, `packages/ui` (pindahkan src/components + styles.css). Build Vite tetap hijau.
- [x] T0.2 Port design tokens (`03-design-tokens.md`) ke `packages/tokens` — hapes semua warna hardcode di komponen.
- [x] T0.3 `.env.example` server (backend matching/async/huddle — **tanpa key LLM**) + config Hermes lokal terpisah (host-owned, `apps/hermes-skill/README.md`) + script `dev` paralel (concurrently).

## P1 · Shell overlay (spec 01) (iterasi 2) — ✅ implementasi 7 Des 2026

> Smoke test: `cargo check` + `tauri dev` clean (app launch, tanpa panic). Verifikasi interaktif penuh (tray, hotkey, resize) di P6 rehearsal.

- [x] T1.1 Tauri window transparan top-center, frameless, always-on-top, skip-taskbar; macOS notch geometry + Windows pill offset.
- [x] T1.2 `set_click_through` + `setPanelSize` command; resize per state (idle 200×32 / listening 420×120 / panel 460×740 / onboard 640×760).
- [x] T1.3 State machine `idle→listening→panel→idle`: hold Space (saat fokus)/hold mascot, klik singkat, `Esc`; global `Ctrl+Shift+Space` toggle.
- [x] T1.4 Tray icon + menu (Open, Finish setup, Demo mode, Quit). Demo mode `--seeded-day` beku waktu + demo rail.

## P2 · Onboarding + local store (spec 02) (iterasi 2–3) — ✅ 7 Des 2026

- [x] T2.1 SQLite lokal (`tauri-plugin-sql`) + migrasi skema (`02-data-model.md`).
- [x] T2.2 Flow 6 layar onboarding (00a–00f): chips 15 tags + 12 plans, Continue ≥2 tags, durasi 25/50/75, Book.
- [x] T2.3 Persist `profile`; menu tray "Finish setup"; seed task demo dimuat saat demo mode.

> Catatan implementasi: `sql:default` hanya read-only — capabilities perlu `sql:allow-execute` eksplisit untuk INSERT/UPDATE. Placeholder sqlx-SQLite pakai `?` (bukan `$n`). Seed demo idempoten (`INSERT OR IGNORE`, aman untuk StrictMode/dua instance).

## P3 · Today / Planner / Focus (spec 03, 04, 06) (iterasi 3–4) — ✅ 7 Des 2026

- [x] T3.1 Today: max 3 baris (filter deferred), due, ask bar + suggestion pills, tab 3-layar.
- [x] T3.2 Calendar & Tasks (seed events + defer quiet-roll: `planned_day` besok, task hilang dari Today tanpa penalti).
- [x] T3.3 Focus engine: timer timestamp-based (akurat saat throttled), pause/resume dari notch, End gently, check-in 3 jawaban, ignore 60 dtk → `ignored` tanpa ping.
- [x] T3.4 Done screen: lingkaran tap-to-change, `2 of 3` live, copy tone, `day_record` upsert; toggle & checkin mem-persist task + session + checkin.

> Verifikasi: SQL path (focus_session/checkin/day_record/defer) diuji terhadap skema nyata; boot app bersih tanpa error.

## P4 · Ask/Answer + Hermes lokal (spec 05, 10) (iterasi 4–5) — ✅ implementasi 7 Des 2026

> Verifikasi pipeline: mock Hermes (`scripts/mock-hermes.mjs`) → `HINT_SELFTEST source=llm intent=technical line=40`, persona `{tags, plans}` diterima endpoint. Runtime Hermes asli **belum terpasang** di mesin demo — install manual lalu isi `llm.json` (README). Tanpa config → seed.

- [x] T4.1 Provider adapter ke `chat_completions` (Hermes/OpenAI-compatible); HTTP via Rust `reqwest` (`llm_chat`), config host-owned `llm.json` / env; skill tunggal (tanpa code-exec).
- [x] T4.2 Persona assembly: CORE prompt fixed + adaptive (tags/plans/bahasa) + memory policy (`hint_memory`, TTL 14 hari, cap 50, tray "Clear Lumi memory").
- [x] T4.3 Guardrail in-app: ≤60 kata, kode ≤3 baris, larangan solution/fix, hint teknis wajib `line`; retry ×1; fallback seed; demo/scripted.
- [x] T4.4 Client Ask→Answer via engine: reading state, typewriter, rute `switch_tab`, CTA focus/buddy.
- [ ] T4.5 Uji isolasi & persona dua profile/device — **ditunda ke P6 rehearsal** (butuh device kedua; app single-device by design).

## P5 · Buddy + backend (spec 07, 09) (iterasi 6) — ✅ 7 Des 2026

> Verifikasi curl + probe: scheduled offer → accept reveal `Andi`; async question terjawab ±3 dtk; instant ≥3 online → offer, topik lain → `offers: []`. Client→Rust→server: `offers=1 peer=A slot=Thursday 19:00`.

- [x] T5.1 Server: profiles, match-requests, matches (accept dua arah + reveal nama; bot auto-accept demo), instant rule ≥3 online/30 mnt, seed 30 siswa + Andi.
- [x] T5.2 Client: buddy ladder (scheduled offer dari API, fallback copy bila offline), Book Thursday → accept, privacy gate (anon id, tanpa teks tugas).
- [x] T5.3 Async question: kirim → polling → toast jawaban helper; inbox helper endpoint (`GET /v1/questions?helper=1`) siap untuk UI P6.

> Catatan: storage in-memory (restart = reset, cukup untuk demo); helper web UI = P6.

## P6 · Huddle + helper web + polish (spec 08) (iterasi 6–7) — ✅ implementasi 7 Des 2026

> Verifikasi: room flow via curl + probe client (`members=2`, `line=40` ±3.5 dtk, pad sync, helper dedupe, end). Helper page HTTP 200.

- [x] T6.1 Helper web (satu halaman `GET /helper`, tanpa build): async inbox + jawab, join room, pad, point, end.
- [x] T6.2 Room state (polling): presence, pad sync, `line:point`, timer 45 m, `room:end`; bot Andi menunjuk line 40 untuk demo. *(WSS → polling, catatan di spec 08/09.)*
- [x] T6.3 Thursday session desktop: members & quote dinamis dari room state, peek line mengikuti `line:point`.
- [ ] T6.4 Rehearsal 90 detik penuh + fix copy — **siap direkam**; rehearsal akhir manual oleh tim (tidak bisa diverifikasi headless).
- [ ] T4.5 Uji isolasi dua device — **waived untuk MVP** (single-device by design; dua instance berbagi anon id).

## Definition of Done (demo)

1. Skrip 90 detik `docs/prototype-guide.md` jalan mulus di Mac demo (notch) **dan** pill Windows (screen record cadangan).
2. Momento kunci terlihat: hold→listening→3 tasks; hint line 40; 25 min real; check-in; 2 of 3; buddy Andi Thursday; huddle line-point.
3. Tanpa koneksi pun: companion tetap jalan (offline-first check — F5 #1).
4. Pitch materials sinkron dengan SDD ini (Brief + F1–F5 FigCraft).

## P7 · Notch modes (live design 50–65) — ✅ 7 Des 2026

- [x] T7.1 Token `notch/*` + `accent/*` dari live design (CSS + colors.ts).
- [x] T7.2 Layout compact (mascot + title/sub + due dot + aksi Pause/Book) dan hover minimized↔compact.
- [x] T7.3 Ukuran window overlay: idle 200×34, compact 420×42 (`PANEL_SIZES`), tanpa flicker.
- [x] T7.4 Verifikasi Playwright: hover 200→420 (compact "3 things · 1 due 23:59"), leave 420→200, klik buka panel.
- [ ] T7.5 Varian compact untuk modul baru (Spotify/Chat) — menunggu modul tersebut (backlog).

## P8 · Settings · privacy · delete data · profile (live design 24/24b/30) — ✅ 7 Des 2026

- [x] T8.1 Migration 003 `settings` + `loadSettings/saveSetting/clearAllData`.
- [x] T8.2 Layar Settings (3 toggle + Your data), entry gear panel + tray Settings, tanpa tab/composer.
- [x] T8.3 Delete data: konfirmasi → `clearAllData()` → onboarding; Keep my data kembali.
- [x] T8.4 Profile edit: first name/course/hobbies → `saveProfile` + `saveSetting`, ringkasan visible-to-matches.
- [x] T8.5 Verifikasi Playwright (render, toggle, save toast, delete reset).

## P9 · Planner edges (live design 27/27b/27c, 04e/05e, 32/32b) — ✅ 7 Des 2026

- [x] T9.1 Task form (new/edit): title, course, due, weight; migration 004 `weight`; `saveTask` upsert.
- [x] T9.2 Entry `+ Add task` + aksi `Edit` per baris; empty state Tasks (05e) + CTA.
- [x] T9.3 Calendar empty state (04e) + connect flow (32/32b) + flag `settings.calendar_connected` + Settings row + Disconnect.
- [x] T9.4 Verifikasi Playwright: add “Other · Read ch. 7”, edit → “Read ch. 8”, connect → badge + toast.
- [ ] T9.5 Integrasi kalender nyata (OAuth/ICS) — backlog.

## P10 · Spotify (mock now-playing, live design 15–23/31/65) — ✅ 7 Des 2026

- [x] T10.1 Mock tracks + lyrics (`lib/spotify.ts`), state connected/playing/track.
- [x] T10.2 Player (16–18): art, NOW PLAYING/PAUSED, progress, prev/play/next/Lyrics, UP NEXT, Disconnect.
- [x] T10.3 Lyrics (20–23): 4 baris + highlight + kontrol; kembali ke Player.
- [x] T10.4 Notch compact menampilkan track/status saat connected; klik membuka player; Settings row Spotify + flag persist.
- [x] T10.5 Verifikasi Playwright: connect, pause, next, lyrics, compact “Paused · Spotify”.
- [ ] T10.6 Spotify Web API nyata (OAuth + playback) — backlog.

## P11 · Buddy edges (live design 09b/09c/09e/29/29b/10b–10d) — ✅ 7 Des 2026

- [x] T11.1 Stage machine Buddy: none · no-match · offer · booked · cancel · question-sent · outcome · report · report-sent.
- [x] T11.2 Book → booked (Open session terpisah); cancel dua langkah + keep; cancel final → rematch.
- [x] T11.3 Wrap up → outcome; Helpful/Okay → Done; Not for me → report → sendReport → blocked.
- [x] T11.4 API: declineMatch + reportMatch (server mencatat report & blokir demo); question-sent via askAsync.
- [x] T11.5 Verifikasi Playwright: booked/cancel/keep, outcome/report/blocked. Async API diverifikasi di Tauri (P5).
- [ ] T11.6 Blocklist persisten + agregasi rating — backlog.

## P12 · Resilience (live design 28/28b/26) — ✅ 7 Des 2026

- [x] T12.1 Offline screen + deteksi `online/offline`, aksi Try again / Work offline; notch summary.
- [x] T12.2 Answer failed: `providerError` dari engine + dev aid `?hintfail=1`; question tersimpan; Try again / Ask differently.
- [x] T12.3 Nudge: kartu di Today + layar Nudge (Start 25 min · Open task · Later) + notch.
- [x] T12.4 Verifikasi Playwright: nudge, offline (event dispatch), answer-failed.
- [ ] T12.5 Retry backoff/antrean offline/notifikasi OS — backlog.

## P13 · Permissions (live design 25/00e2) — ✅ 7 Des 2026

- [x] T13.1 Onboarding 7 langkah: “What Lumi can see” (Calendar/Notifications/Screen) sebelum Book.
- [x] T13.2 Layar izin (25): Allow once / Always allow / Not now / Turn off; copy sesuai desain.
- [x] T13.3 Settings row Screen access + status; persist `screen_access=always`, `once` sesi.
- [x] T13.4 Hint engine hanya mengirim `screen` jika izin aktif.
- [x] T13.5 Verifikasi Playwright: onboarding 7 langkah, izin, Allow once → Answer, settings “allowed once”.
- [ ] T13.6 Dialog izin OS (TCC)/per-window picker — backlog.

## P14 · Rehearsal & polish (90 detik) — ✅ 7 Des 2026

- [x] T14.1 `docs/prototype-guide.md` ditulis ulang untuk build sekarang (7 langkah, izin, settings, Spotify, buddy edges, resilience, kontrol baru).
- [x] T14.2 README tabel interaktif diperbarui (notch modes, permissions, settings, Spotify, buddy edges).
- [x] T14.3 Smoke 90 detik via Playwright: onboarding → consent → Answer → Focus → Day closed (1 of 3).
- [ ] T14.4 Rehearsal lisan + timing penonton (manual) — sisa untuk tim.

## P15 · Design parity 760×312 (live shell) — 🟡 phase 1

- [x] T15.1 Shell 760×312: top bar (title/sub + app icons), body 194, bottom bar 38; overlay 780×360.
- [x] T15.2 Home Today: widget grid 240/270/190 + nudge bar (playwright screenshot).
- [x] T15.3 Answer: reading 290 + hint 420 + bottom bar; Focus: timer 440 + step 270.
- [x] T15.4 Settings/Profile/Delete two-column widgets.
- [x] T15.5a Session/Done/Check-in wide grid.
- [x] T15.5b Buddy person card + stage content (fase 3).
- [x] T15.6 Spotify player/Lyrics wide layout.
- [x] T15.7 Ask/suggestions/context + forms/consent/offline/failed/nudge layouts (fase 3).
- [x] T15.8 Grain texture (noise effect) + posisi ikon/button/margin final.
- [x] T15.9 Ikon top bar absolute per frame: settings 232, spotify 280, calendar/tasks/chat/buddy/screen 464/512/560/608/656, close 712.

## P16 · Production cleanup (no demo) — ✅ 7 Des 2026

- [x] Hapus demo rail/beats (`Guide`, `BEATS`, arrow/g shortcuts, tray Demo mode, CSS `data-demo`).
- [x] Hapus demo mode & seed: `--seeded-day`, `LUMI_DEMO`, `seedDemoTasks`, scripted hint fallback.
- [x] Jam/tanggal nyata (tanpa `SCREEN_CLOCK`); tasks mulai kosong sampai user menambah.
- [x] Server: tanpa seed 30 siswa, tanpa bot Andi, tanpa auto-accept/auto-answer; matching antar profil nyata.
- [x] Copy demo dihapus: `2 H 18 MIN`, nudge 22:10, booking 21:40, nama Andi statis, “prototype”.
- [x] Artefak dev demo dihapus (`scripts/mock-hermes.mjs`), README & spec 01/10 disesuaikan.

## Backlog pasca-hackathon (dari live design `lumi-reorg-live`)

Scope MVP tetap 5 flow inti (onboarding, home & ask, planner, focus, buddy). Live design sudah memuat 15 flow tambahan — jangan dikerjakan sebelum demo:

- **Notch modes**: ✅ minimized/compact untuk konteks yang sudah ada; Spotify/Chat menunggu modulnya
- **Spotify**: ✅ mock player/lyrics/compact/connect; tersisa Web API nyata
- **Chat**: new/replying/thread (12–14) — di luar prinsip "no chat box" MVP; perlu review positioning
- **Nudge & deadline** (26), **offline** (28), **answer failed** (28b): ✅ P12; **screen permission** (25) tersisa
- **Settings**: ✅ privacy/delete/profile (P8) + permissions (P13) + calendar (P9) + Spotify (P10); tersisa dialog TCC OS
- **Planner edge**: ✅ empty states + task add/edit + calendar connect (mock); tersisa integrasi OAuth/ICS nyata
- **Buddy edge**: ✅ booked/cancel/no-match/question-sent/outcome/report; tersisa blocklist persisten
- **Live study call** (U7): voice/video with match — post-hackathon, needs RTC

## Risiko & mitigasi

| Risiko | Mitigasi |
|---|---|
| Overlay Windows sulit | Pill fungsional sederhana dulu; notch-look hanya Mac; screen record cadangan |
| **Hermes runtime gagal/berat saat live** | Fallback chain: guardrail retry → seed copy; mode `--scripted`; skill tunggal tanpa code-exec; **Ollama lokal sebagai ganti provider-layer** (lihat decisions log) — bukan redesign, hanya ganti `LLM_BASE_URL` |
| Persona drift (adaptive menimpa CORE) | CORE hardcoded di skill; guardrail menolak tone guilt; uji T4.5 dua profile |
| Accessibility API makan waktu | MVP: editor seed + file picker; line 40 tetap terceritakan |
| WSS sync bug saat demo | Pad update penuh (bukan diff) + debounce; max 3 peserta |
| LLM latency saat live | Mode `--scripted` copy seed; guardrail retry ×1 lalu seed |
| Scope creep fitur social | Non-goals brief sebagai checklist review PR |
