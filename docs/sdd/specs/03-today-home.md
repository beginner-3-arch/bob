# Spec 03 · Today / Home — "3 things, 1 due 23:59"

> Layar pertama setelah release/hold. Dasar pengalaman: bukan dashboard — **tiga hal untuk hari ini**, satu ask bar.

## Scope

- Header panel: tanggal, greeting singkat, satu kalimat kondisi hari ("One due at 23:59" / "Nothing due today" — F4 branch pertama, tanpa "you are behind").
- Daftar **max 3 task open hari ini** (`day_record`): baris = lingkaran status + course + judul + due. Baris ke-4? Tidak ada — overflow masuk saran defer.
- **Ask bar** di bawah: placeholder "Ask Lumi…" + 3 suggestion pill (dari prototype: "what's due tonight?", "check my assignments", "why is my queue empty?"). Submit (klik send / `Enter`) → spec 05 Ask.
- Klik baris task → spec 05 Answer (dengan context task).
- Tab Today / Calendar / Tasks (lihat spec 04).
- Notch summary saat collapse: `2 of 3 · 1 due 23:59` (satu baris, tidak pernah feed).

## Data

- Query: `task WHERE planned_day = today AND state != done ORDER BY sort` — plus 1 done hari ini untuk cerita "2 of 3".
- Seed demo (dari `src/lib/data.ts`, dipertahankan untuk demo mode):
  1. `CS204 · BFS lab 3 · due 23:59` (hint BFS line 40)
  2. `Stats · problem set 4 · tomorrow`
  3. `Writing · 200 words · Friday`
  (+ `Reading · ch. 6` sudah done)

## Interaksi (dari FigCraft)

- `S2.r0 onClick → 07 Focus` (task row bisa langsung mulai fokus), `S2.ask/send → 03 Ask`, `tab hit → 04 Calendar / 05 Tasks`.

## Acceptance criteria

- [ ] Max 3 baris task open; tanggal & due benar; jam demo mode beku sesuai state.
- [ ] Ask bar submit → layar Ask membawa pertanyaan; suggestion pill bekerja.
- [ ] Klik task → Answer task itu; klik lingkaran → toggle done (berhari efek ke `2 of 3`).
- [ ] Hari tanpa deadline: copy "nothing due" tanpa nada menuduh.
- [ ] Collapse ke notch menampilkan summary satu baris yang benar.

## Out of scope

Drag-reorder task, subtask, label/priority, widget lain di panel.
