# Spec 17 · Permissions (screen reading)

> Sumber: live design `lumi-reorg-live` — **25 Screen · permission** dan langkah onboarding **00e2 Permissions**.

## Onboarding · “What Lumi can see” (00e2)

- Langkah baru sebelum Book (onboarding kini **7 langkah**): Calendar (class times only, read-only) ·
  Notifications (one quiet nudge) · Screen (only when you tap Get a hint).
- Note: “Lumi never shares any of it. You can turn each off in Settings · Privacy.”
- Tombol: Continue → Book.

## Permission screen (25)

- Trigger: task pertama dengan konteks layar (CS204) dibuka saat `screenAccess === "none"`.
- Copy: `LUMI ASKS FIRST` · “Can I read lab3.py to give one hint?” · “Only this window, only now.”
- WHAT HAPPENS: reads the open file · nothing is saved · hint only, no solution · change it in Settings.
- Aksi:
  - **Allow once** → akses sesi ini saja (`once`), lanjut ke Answer, toast “Read once. Nothing saved.”
  - **Always allow** → persist `settings.screen_access = "always"`, lanjut ke Answer.
  - **Not now** → Home, toast “No problem. Lumi can still plan your day.”
  - **Turn off screen access** (bila sudah pernah allow) → `none`.

## Settings

- YOUR DATA → **Screen access**: status `always allowed` / `allowed once` / `not allowed` → buka layar izin.

## Perilaku hint engine

- `screen` context hanya dikirim ke engine jika `screenAccess !== "none"`; tanpa izin, engine menjawab
  dari pertanyaan + hari saja (tetap hint-only).
- `once` hanya berlaku selama sesi (tidak dipersist); `always` bertahan restart.

## Acceptance criteria

- [x] Onboarding 7 langkah dengan halaman “What Lumi can see” (Calendar/Notifications/Screen).
- [x] Klik task CS204 pertama kali → layar izin; Allow once/Always allow → Answer; Not now → Home.
- [x] Status izin tampil di Settings; Turn off mengembalikan ke `none`.
- [x] `always` tersimpan (`screen_access`), `once` sesi saja.
- [x] Tanpa izin, request hint tidak membawa konteks layar.
- [x] Verifikasi Playwright: onboarding 7 langkah, permission screen, Allow once → Answer, settings “allowed once”.

## Out of scope

- Dialog izin OS (macOS Screen Recording/TCC), per-window picker, audit log akses.
