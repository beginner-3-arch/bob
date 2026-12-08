# Spec 04 · Planner — Calendar & Tasks

> Dua tab pendamping Today (flow FigCraft "Lumi · 3 planner"). Fungsinya menjawab pertanyaan kalender/assignments, bukan menjadi task manager penuh (Non-goal #1).

## Scope — Tab Calendar

- View mingguan sederhana (7 kolom) atau harian scroll — pilih yang paling murah: **daftar hari berikutnya** (Sel–Kamis) dengan event kelas + blok fokus terjadwal + deadline.
- Sumber data: seed demo (2 kelas selesai, 45 menit bebas 19:00, deadline 23:59). MVP **tanpa import kalender OS** (Nice-to-have brief); entry manual / seed.
- Klik hari → filter list tugas hari itu.

## Scope — Tab Tasks

- Semua task terbuka lintas hari (bukan hanya today) + yang selesai hari ini.
- Baris sama seperti Today; lingkaran toggle; klik baris → Answer.
- Aksi per task: `Start focus`, `Defer to tomorrow` (roll diam-diam — F4: tanpa penalty, tanpa backlog view).

## Interaksi (dari FigCraft)

- `S3.c0 → 04 Calendar`, `S3.c1 → 05 Tasks`, `S3.c2 → 06 Answer`; tiga varian `tab hit` di tiap layar — tab harus konsisten di Home/Calendar/Tasks.
- Answer dari pertanyaan "what's my schedule today?" auto-switch ke tab Calendar; "check my assignments" → tab Tasks (mapping `ASK_ANSWERS[].tab`).

## Acceptance criteria

- [ ] Tab switch konsisten di 3 layar; state tab bertahan saat panel dibuka ulang.
- [ ] Calendar menampilkan seed demo dengan benar (kelas, blok 19:00, deadline 23:59).
- [ ] Tasks menampilkan 4 task seed; toggle done mengubah angka Done screen.
- [ ] Defer memindahkan task ke besok tanpa notifikasi "guilt"; hari ini tidak melebihi 3.
- [ ] Pertanyaan kalender/assignments dari Ask mendarat di tab yang tepat.

## Out of scope

Import Google Calendar/ICS, repeat rules, board/label/priority, pencarian.
