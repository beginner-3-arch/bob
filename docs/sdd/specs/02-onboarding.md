# Spec 02 · Onboarding — Welcome Checklist

> 7 langkah (frame 00a–00f + 00e2 di FigCraft flow "Lumi · 1 onboarding"). Jalan sekali per device; `Continue` di tags tidak aktif sampai minimal 2 tag dipilih. Langkah **00e2 Permissions** ditambahkan di P13 (lihat spec 17).

## Flow

| Step | Frame | Isi | Keluar |
|---|---|---|---|
| 00a Welcome | 7922 | judul + copy pembuka | `btn Start welcome checklist` / keyPress |
| 00b Profile · tags | 8021 | **15 chip kecamatan**: 💻 Informatics, 🎨 Design, ✍️ Writing, 🚀 Startup, 🎵 Music, 📝 Research, 🧠 Neurodivergent, 🎓 First year, 🔬 Science, 📈 Business, 🏸 Badminton, 📊 Graphs, ⚖️ Law, 🩺 Health, 🌱 Volunteering | `btn Continue` (aktif ≥2 tag) / `btn Skip` |
| 00c Profile · plans | 8122 | **12 chip tipe karya**: 🛠 Planning, 📎 Assignments, 🖋 Writing, 🔬 Research, 📚 Reading, 📖 Exam prep, 🖥 Coding, 🧪 Lab reports, 🖼 Creative work, 📌 Admin, 🔍 Internship search, 🎹 Practice | `btn Set up first session` / Skip |
| 00d How it works | 8217 | 3 poin cara kerja Lumi | `btn Got it!` |
| 00e Guidelines | 8296 | aturan privasi + quiet (no feed, no streak, anonymous-until-accept) | `btn Agree` |
| 00e2 Permissions | — | What Lumi can see: Calendar · Notifications · Screen + note privasi | `Continue` → Book |
| 00f Book | 8377 | pilih durasi blok pertama: **25 / 50 / 75** (setVariable bg aktif) + toggle + `btn Book session for 21:45` | → `01 Idle` |

`close` di tiap langkah → `01 Idle` (bisa lanjut nanti; profile belum lengkap → chip step tetap "pending" di tray menu).

## Data

Menulis ke `profile` (02-data-model): `course_code` (input manual, default demo `CS204`), `tags[]`, `plans[]`, `onboarded_at`. Semua device-only; `course_code` + 1 `hobby_tag` baru dikirim ke server saat match pertama (spec 07).

## Referensi FigCraft

- 114 variable "Onboard state" = mesin state chip (aktif: bg `#30353d`).
- Durasi: `setVariable VariableID:159/160/161` untuk 25/50/75 — mapping: durasi terpilih = chip bg `ink-700`.
- Interaksi `keyPress` antar step dipertahankan (`Enter`).

## Acceptance criteria

- [ ] 6 layar sesuai flow; `Continue` di 00b nonaktif sampai ≥2 tag (copy nudge dari prototype: "pick two").
- [ ] Durasi 25/50/75 tersimpan dan menjadi default timer fokus (spec 06).
- [ ] Semua langkah bisa di-skip; menu tray punya "Finish setup" bila belum selesai.
- [ ] Tidak ada field nama lengkap / email — hanya class code. Anon id dibuat otomatis.
- [ ] Re-onboarding: reset dari tray menu (dev only).

## Out of scope

Import kalender, deteksi course dari LMS, upload foto profil, halaman settings penuh (setelah hackathon).
