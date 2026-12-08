# Lumi — SDD (Spec-Driven Development)

> Target: **Hackathon MVP** · Stack: **Tauri 2 + React** · AI: **LLM real** · Backend: **matching + async + huddle**
> Disusun dari analisis `design/bob.figcraft` (21 layar, 113 interaction edges, 164 variables) dan prototype web yang sudah jalan di `src/`.

---

## Cara pakai

1. Baca `01-architecture.md` → peta sistem.
2. Implementasi per **spec** di `specs/`. Setiap spec punya: scope, referensi frame FigCraft, kontrak data, acceptance criteria, dan *out of scope*.
3. `TASKS.md` = urutan eksekusi bertahap (P0–P6). Satu task = satu commit, selesai task dicentang hanya jika acceptance criteria spec terkait terpenuhi.
4. Kalau ada perubahan keputusan, catat di bagian **Decisions** bawah file ini (jangan edit spec secara diam-diam).

## Isi folder

| File | Isi |
|---|---|
| `01-architecture.md` | Arsitektur sistem: Tauri overlay, local store, backend, alur data |
| `02-data-model.md` | Entitas lokal + server, relasi, privacy boundary |
| `03-design-tokens.md` | Pemetaan variable FigCraft → CSS tokens (dark + light) |
| `specs/01-shell-overlay.md` | Notch (macOS) / pill (Windows), hold-to-talk, notch states |
| `specs/02-onboarding.md` | Welcome checklist 5 langkah (tags → plans → how → guidelines → book) |
| `specs/03-today-home.md` | Home "3 things today" + ask bar |
| `specs/04-planner.md` | Tab Calendar & Tasks |
| `specs/05-ask-answer.md` | Ask → Answer (UI client) |
| `specs/06-focus-checkin.md` | Focus session, check-in, day close |
| `specs/07-buddy.md` | Buddy matching (client + kontrak) |
| `specs/08-huddle-helper.md` | Thursday huddle + helper web view |
| `specs/09-backend-api.md` | REST + WSS API backend |
| `specs/10-ai-hint-engine.md` | Hermes Agent lokal per user: persona assembly, memory policy, guardrail |
| `specs/11-notch-modes.md` | Minimized 200×34 ↔ compact 420×42 (hover), isi per konteks, token notch |
| `specs/12-settings-privacy.md` | Settings (3 toggles), delete data, profile edit — local-only |
| `specs/13-planner-edges.md` | Task add/edit, empty states, calendar connect (read-only flag) |
| `specs/14-spotify.md` | Spotify mock now-playing: player, lyrics, compact notch, connect |
| `specs/15-buddy-edges.md` | Buddy stages: booked, cancel, no-match, question sent, outcome, report |
| `specs/16-resilience.md` | Offline, answer failed, deadline nudge |
| `specs/17-permissions.md` | Screen-reading consent (onboarding 00e2 + screen 25 + Settings) |
| `specs/18-design-parity.md` | Shell 760×312 + widget grid; status parity per layar |
| `TASKS.md` | Backlog bertahap P0–P6 |

## Prinsip produk (dari FigCraft F5 — tidak boleh dilanggar spec manapun)

1. **Companion first, matching second** — produk jalan di hari-1 tanpa user lain.
2. **One task at a time** — max 3 tugas/hari, satu blok 25 menit. Tanpa backlog/boards/labels.
3. **No streaks, no guilt** — check-in diabaikan tidak dihukum; tugas defer diam-diam.
4. **Subject + hobby, never grades** — matching tidak pernah kirim teks tugas, nilai, atau chat.

## Decisions log

| Tanggal | Keputusan |
|---|---|
| 2 Des 2026 (FigCraft) | Companion jadi hero, buddy side door; satu tugas/blok; tanpa streak; match pakai subject+hobby; cold start = batch, bukan match |
| 7 Des 2026 (SDD) | Target build: Hackathon MVP. Stack: Tauri 2 + React (reuse komponen prototype). Backend penuh: matching, async question, huddle room. Helper view: web. Format SDD: spec-driven folder ini. |
| 7 Des 2026 (SDD, amend) | **AI runtime = Hermes Agent lokal per device** — isolasi user by construction, chat/persona device-only (privacy brief). Persona dua lapis: CORE Lumi fixed + adaptive layer (tags/plans/bahasa/memory, TTL 14 hari). Guardrail divalidasi in-app; server tanpa LLM (`/v1/hint` jadi opsional). Hermes dipakai sejak hackathon (P4). |
| 7 Des 2026 (produksi) | **Demo dihapus**: Guide/beats, demo mode (`--seeded-day`/`LUMI_DEMO`), seed tasks, bot matching, auto-answer, scripted hint fallback. Waktu & data nyata; hint tanpa provider → state “Couldn’t answer”. |
| 7 Des 2026 (sumber desain) | **Source of truth FigCraft = live file `lumi-reorg-live` (`f139b77f24f85796`)**, bukan `design/bob.figcraft` (stale). Disinkronkan lewat `figcraft-cli mcp` → snapshot `.run/remote-f139b77f24f85796.figcraft`. 20 flows / 76 frame prototype / 9 variable collections. Modul di luar scope MVP dicatat sebagai backlog pasca-hackathon (lihat TASKS.md). |
| 7 Des 2026 (SDD, evaluasi runtime) | Alternatif dievaluasi sebelum final: **Ollama lokal** (structured output JSON schema, one-line install), **cloud API via AI SDK** (latensi terbaik, tapi konteks keluar device), **Letta/LangGraph/Mastra** (overkill single-step). Dipertahankan **Hermes** — tim sudah familiar & demo di Mac kuat; Ollama dicatat sebagai fallback lokal alternatif jika integrasi Hermes macet di P4 (bukan redesign, hanya ganti provider layer). |
| 7 Des 2026 (persona) | Personal assistant = **persona layer server-side per-request** (base persona + fakta user + konteks hari), bukan model per-user / fine-tune per-user. Isolasi: bobot shared, konteks per-user terpisah, memori device-only. Demo pakai hosted API; jalur pasca-hackathon: **Hermes 4 self-hosted via vLLM** (OpenAI-compatible, persona adherence + structured JSON) — swap hanya lewat `LLM_BASE_URL`. Lumi tetap bukan chatbot umum (Non-goal #2): persona melayani hint/answer, bukan percakapan bebas. |
| 7 Des 2026 (model lane) | Riset ulang lanskap: self-host utama diganti ke **Qwen3.8** (multilingual Indonesia + structured output native + MoE 35B-A3B murah); Hermes 4 jadi alternatif bila persona jadi karakter penuh; **on-device Qwen 4B via llama.cpp di Tauri** dicatat sebagai stretch eksperimen (pitch privasi terkuat). Demo hackathon tetap hosted API. Semua lewat adapter `LLM_BASE_URL` — arsitektur spec 10 tidak berubah. |
