# Spec 12 · Settings · Privacy · Delete Data · Profile

> Sumber: live design `lumi-reorg-live` — **24 Settings · privacy**, **24b Delete data**, **30 Profile · edit**.

## Entry points

- Gear **⚙** di header panel (`Settings`).
- Tray menu → **Settings** (`tray:settings` event).
- Profile & Delete dibuka dari section **YOUR DATA**.

## Settings (24)

| Section | Row | Sub | Kontrol |
|---|---|---|---|
| CONTROLS | Read my screen | only when you ask | toggle |
| CONTROLS | Quiet while I focus | no chat, no badge | toggle |
| CONTROLS | Deadline nudges | one, two hours before | toggle |
| YOUR DATA | Your profile | what matches see | → Profile |
| YOUR DATA | Delete data | tasks, chat and profile | → Delete (danger) |

Footer: *"Everything stays on this Mac. Nothing is posted."* Layar settings tanpa tab & tanpa composer.

## Delete data (24b)

- Copy: `ARE YOU SURE` · “Delete tasks, chat and profile from this Mac?” · “Booked sessions are cancelled. Andi is not told why.”
- `Keep my data` → Settings. `Delete everything` → hapus semua tabel lokal lalu **onboarding (00a)**.
- Tidak ada network call; menghapus device ini saja.

## Profile edit (30)

- FIRST NAME (disimpan di tabel `settings` — bukan bagian data server; hanya direveal saat match dua arah)
- COURSES (class code, uppercase)
- HOBBIES (chip 15 tags, 2–5)
- Note: *“Tags only decide who Lumi suggests. They never show a grade.”*
- VISIBLE TO MATCHES: first name / course / hobbies (ringkasan)
- `Save profile` → update `profile` + `settings`, kembali ke Settings. `Cancel` → Settings.

## Data

- Migration **003**: `settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)` — toggle values `"1"/"0"`, `first_name`.
- `clearAllData()` menghapus: `checkin`, `focus_session`, `task`, `day_record`, `hint_memory`, `settings`, `profile`.

## Acceptance criteria

- [x] Gear di panel + tray Settings membuka layar Settings; tanpa tab/composer.
- [x] 3 toggle persisten (`saveSetting`) dan bertahan setelah restart (Tauri).
- [x] Profile edit menyimpan name/course/hobbies; hobbies dipakai match request berikutnya.
- [x] Delete → konfirmasi → semua tabel lokal kosong → onboarding; `Keep my data` kembali tanpa perubahan.
- [x] Copy sesuai desain (tanpa nada menuduh, tanpa menyebut server).
- [x] Verifikasi Playwright: settings render, toggle off, profile save (toast “Profile updated”), delete reset ke onboarding.

## Out of scope

- Screen permission flow (25), calendar connect (32), Spotify connect (31), export data, akun/cloud.
