# Spec 07 · Buddy — side door, only from a task

> Matching bukan produk (F5 keputusan #1). Layar ini hanya bisa dibuka **dari sebuah task/answer**, tidak pernah dari browse (Non-goal #3).

## Scope

- Entry: CTA `Find a buddy` di Answer (task dengan `topic`). Lumi membuat `match_request` ke server: `{course_code, topic, hobby_tag, mode}`.
- **Ladder pilihan** (urutan F2 — tawarkan yang paling lambat dulu):
  1. **Async tonight** — tinggalkan satu pertanyaan; dijawab helper biasanya besok pagi ("07:12"). Tanpa thread, tanpa read receipt.
  2. **Scheduled Thursday 19:00** — huddle 45 menit, 3 orang, kamera off. Kartu: `Andi · CS 2nd year · same course · 🏸 badminton` + `Book Thursday`.
  3. **Instant** — hanya jika ≥3 orang di task yang sama malam itu; jika tidak, opsi **tidak muncul sama sekali** ("and nobody is told").
- Setelah `Book Thursday` → layar **Thursday session** (spec 08) atau toast konfirmasi jika masih jauh.
- `Wrap up` di akhir session → Done + "Andi gets a little light; no leaderboard".
- Branch F4: buddy menolak/membatalkan → task tetap; async tetap jalan; room buka lagi minggu depan.
- **Anonimity**: sampai kedua pihak accept, kartu menampilkan inisial + fakta match (course, hobby) — nama depan baru muncul setelah `accepted_a && accepted_b` (server-side reveal).

## Data yang dikirim (privacy gate — review sebelum PR merge)

✅ `course_code`, `topic` (label pendek), `hobby_tag`, slot waktu, anon id.
❌ teks task, kode, nilai, nama lengkah, chat Lumi.

> Pertanyaan async adalah satu-satunya teks yang keluar — **ditulis user secara eksplisit untuk helper**, bukan isi task.

## Interaksi (dari FigCraft)

- `S6.b2 → 09 Buddy`; `S9.b1 → 10 Thursday`, `S9.b2 → 11 Done`, `S9.n.b → 10 Thursday`; `S10.b1 → 11 Done`.

## Acceptance criteria

- [ ] Layar buddy tidak bisa diakses kecuali dari task/answer; tidak ada nav global ke buddy.
- [ ] Kartu buddy menampilkan Andi (seed) dengan inisial + course + hobby; nama depan hanya setelah accept dua arah.
- [ ] `Book Thursday` → konfirmasi/session Thursday; `Leave a question` → async question terkirim & toast "answered by 07:12" di demo.
- [ ] Instant room tidak muncul bila <3 online (dengan seed terkontrol: demo mengatur 3 online).
- [ ] Tanpa koneksi/kosong: ladder async+scheduled tetap tampil — companion tetap jalan (keputusan F5 #1).

## Out of scope

Profil publik, browse mentor, leaderboard, DM, kamera video, rekomendasi "teman serupa".
