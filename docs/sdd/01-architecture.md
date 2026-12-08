# 01 · Arsitektur Sistem

> Hackathon MVP · Tauri 2 + React · satu repo monorepo-lite.

## Peta sistem

```
┌─────────────────────────────────────────────────────────────┐
│  DESKTOP APP (Tauri 2, per-student)                          │
│                                                             │
│  ┌──────────────────────────┐   ┌────────────────────────┐  │
│  │ Overlay Window           │   │ Rust core              │  │
│  │ transparent, always-on-  │   │ · window placement     │  │
│  │ top, top-center          │   │   (notch / pill)       │  │
│  │                          │   │ · global shortcut      │  │
│  │ React UI                 │   │   (hold Space)         │  │
│  │ (reuse src/components)   │   │ · local SQLite          │  │
│  │ notch → panel → screens  │   │ · focus timer tick      │  │
│  └──────────────────────────┘   └────────────────────────┘  │
│                                                             │
│  SQLite (device-only): profile · tasks · sessions · checkins│
│                                                             │
│  HERMES AGENT (lokal, per device) ← spec 10                  │
│  · AI hint engine + persona memory — DEVICE-ONLY            │
│  · LLM host-owned via plugin access (chat_completions)      │
│  · skill tunggal "Lumi hint"; code-exec & tools lain OFF    │
│  · isolasi antar user by construction (1 device = 1 memory)  │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTPS + WSS (minimum data keluar)
┌──────────────────────▼──────────────────────────────────────┐
│  BACKEND (Node/Hono, satu deployment)                        │
│  · POST /profiles  (anon id, course, 1 hobby tag)           │
│  · match requests → matches (subject+hobby, scheduled)      │
│  · async questions → jawaban helper                         │
│  · huddle rooms (WSS): presence + shared code pad           │
│  Storage: SQLite/Postgres. Seed: 1 course CS204, ~30 siswa. │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│  HELPER WEB APP (browser, tanpa install)                     │
│  view Andi: daftar async question → jawab; huddle room join  │
└─────────────────────────────────────────────────────────────┘

> AI hint TIDAK ada di server — Hermes lokal per device menangani
> hint + persona (spec 10). Server hanya matching/async/huddle.
```

## Keputusan teknis

| Area | Keputusan | Alasan |
|---|---|---|
| Desktop shell | **Tauri 2** (Rust) | Bundle kecil (~10 MB), overlay transparan native, window positioning per-OS; React reuse 100% dari prototype web |
| Overlay | Satu window transparan *frameless*, top-center, always-on-top, ignore-cursor-events saat idle. macOS = geometry notch (200×32), Windows = pill 200×32 top-center | Riset platform: ~85% desktop Indonesia Windows → pill adalah produk, notch hanya look Mac |
| State machine UI | Sama seperti `src/App.tsx` prototype: `idle → listening → home/today/ask/answer/focus/checkin/buddy/session/done` | Prototype sudah terbukti; tinggal dipindah ke Tauri |
| Local store | **SQLite** via `tauri-plugin-sql` (atau file JSON dulu di P2, SQLite di P3) | Tasks/chat **tidak keluar device** (privacy brief) |
| Focus timer | Frontend tick + Rust keep-alive (window tetap sinkron saat panel kecil) | Timer harus jalan saat overlay mengecil ke notch |
| AI | **Hermes Agent lokal per device** (plugin LLM access, host-owned credentials, mode `chat_completions`); persona = CORE fixed + adaptive layer; server tanpa LLM | Isolasi antar user by construction; chat/persona tidak keluar device (privacy brief); ganti provider tanpa rebuild app |
| Screen reading | **MVP**: editor ter-seed (BFS lab3) + file picker/clipboard sebagai "screen context". **Stretch**: macOS Accessibility API / Windows UIA untuk baca jendela aktif | Demo story butuh "line 40"; aksesibility penuh di luar jangkauan hackathon |
| Hold-to-talk | Global shortcut (hold `Space`) + hold mascot; tidak ada ASR di MVP — hold = gesture "dengarkan hari", release = buka Today | Prototype memakai pola yang sama; ASR = nice-to-have |
| Backend | Node + Hono + SQLite (hackathon) | Satu file deploy, seed 30 siswa mudah |
| Huddle | WSS room: presence, shared code pad (sinkron teks), timer 45 menit. **Tanpa kamera, tanpa WebRTC** di MVP; screenshare = stretch | Brief: "cameras off, one shared screen" — code pad memenuhi demo |
| Helper view | Web (sudah keputusan FigCraft constraints) | Andi tidak perlu install apa pun |

## Alur data & privacy boundary

- **Device-only**: teks tugas, kode, chat Lumi, hasil check-in, riwayat fokus, **memory persona Hermes** (pola stuck/defer, TTL 14 hari, clear dari tray).
- **Keluar device (minimum)**: `course code`, `1 hobby tag`, `topic label` (mis. "BFS"), ketersediaan waktu. Tidak ada teks tugas, tidak ada nama lengkap, tidak ada nilai.
- **Nama depan** hanya dipertukarkan setelah **kedua pihak accept match** (F3: "anonymous until you both say yes").
- Match request **selalu dari sebuah task** (`taskId` lokal → topik), tidak pernah dari halaman browse.

## Repo layout (target)

```
lumi/
  apps/
    desktop/          # Tauri: src-tauri/ + reuse src/ prototype
    server/           # Hono: REST + WSS + seed (tanpa LLM)
    helper-web/       # view Andi (Vite, tanpa Tauri)
    hermes-skill/     # skill "Lumi hint" untuk Hermes Agent lokal (spec 10)
  packages/
    ui/               # komponen React bersama (Panel, Notch, Mascot, ui.tsx…)
    tokens/           # design tokens (03-design-tokens.md)
  docs/sdd/
```

> Fase P0 boleh tetap single-app (`src/` sekarang) — restrukturisasi ke monorepo saat P2 agar momentum UI tidak hilang.
