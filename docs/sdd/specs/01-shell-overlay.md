# Spec 01 · Shell Overlay (Notch / Pill)

> Modul Tauri: window, placement, gesture, dan state dasar island. Dasar bagi semua spec UI lain.

## Scope

- Satu window **frameless, transparent, always-on-top**, skip-taskbar, positioned top-center.
- **macOS**: geometry menyatu dengan notch — collapsed 200×32, top edge square (U1).
- **Windows**: pill 200×32 top-center + 8px offset dari tepi atas (riset platform: pill adalah produk sebenarnya).
- **Klik-through**: window tepat seukuran island, jadi tidak ada dead-space untuk di-klik-tembus; command `set_click_through` tersedia (`ignore_cursor_events`) untuk state yang punya margin transparan (demo stage).
- **Hold `Space`** saat island fokus = `listening`; release = buka Today. Klik singkat mascot = buka layar terakhir. `Esc` = collapse.
- **Shortcut global** `Ctrl+Shift+Space` = toggle panel (Alt+Space bentrok dengan system menu Windows).
- Tray icon (lamp Lumi): klik = toggle panel; menu Open, Finish setup, Demo mode, Quit.
- Tidak ada demo mode: waktu, tanggal, dan data mengikuti device nyata. Demo rail/beats dihapus pada fase produksi (P16).

## State machine

```
idle ──hold──▶ listening ──release──▶ panel(home)
idle ──click──▶ panel(last screen)
panel ──Esc──▶ idle
panel: home|ask|answer|focus|checkin|buddy|session|done   (lihat spec 03–08)
```

Notch summaries (teks satu baris di island, dari prototype):
- idle: `—` (karakter saja; "nothing until you hold")
- focus running: `12:34 · ▶ CS204` + tombol pause di notch
- focus paused: `12:34 · ❚❚`
- book proposed: `Book · Kamis 19:00`
- approval (stretch): `Bob · Approve? OK / No` (U5)

## Referensi FigCraft

- Interaksi: `S1.n mouseDown→01b Listening`, `mouseUp→02 Home`, `01b afterDelay→02`, `S2..S6/S11 onClick→01 Idle`, `close→01 Idle`.
- U1 (island 3 ukuran), U5 (compact states), frame `01 Idle`, `01b Listening`.

## Kontrak

- `setPanelSize(w,h)` Rust command — resize window + re-center top; dipanggil React pada perubahan state.

| State | Ukuran window |
|---|---|
| idle (collapsed) | 200 × 32 |
| listening | 420 × 120 |
| panel (full view) | 760 × 312, menempel di atas (sudut atas kotak, bawah rounded) — window 780×344 |
| onboarding | 640 × 760 |

- `set_click_through(enabled)` disediakan untuk state dengan margin transparan.
- `is_demo_mode()` membaca argumen `--seeded-day`.
- Demo rail (prototipe `Guide.tsx`) hanya dirender/ditampilkan pada demo mode (`data-demo="1"`).

## Acceptance criteria

- [ ] Window muncul top-center tanpa taskbar entry, di macOS dan Windows.
- [ ] Hold `Space` (saat fokus) atau hold mascot → listening; release → Today. Klik singkat → layar terakhir. `Esc` → collapse.
- [ ] Tray klik = toggle panel; menu Open / Finish setup / Demo mode / Quit bekerja.
- [ ] `Ctrl+Shift+Space` global = toggle panel (tanpa merebut Space saat mengetik di app lain).
- [ ] Ukuran window mengikuti tabel state tanpa flicker; onboarding & panel muat penuh.
- [ ] `--seeded-day` membekukan jam cerita dan memunculkan demo rail.

## Out of scope (MVP)

- Multi-display positioning logic, autostart login, notifikasi OS native (stretch), ASR / microphone input.
