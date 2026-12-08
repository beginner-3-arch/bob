# Spec 06 · Focus Session, Check-in, Day Close

> "Satu angka, satu task, satu pause. Tidak ada yang lain bisa diklik." (U6). Satu-satunya state full-takeover island.

## Scope — Focus

- Timer nyata: durasi dari onboarding (25/50/75) atau dari CTA Answer (`Start 25 min`).
- Layar: angka besar `24:59`, label `CS204 · BFS lab 3 · deep work`, dua kontrol: `Pause` dan `End gently` (tanpa konfirmasi dramatis, tanpa penalti).
- **Notch tetap jadi satu-satunya kontrol**: saat panel collapse saat fokus, notch menampilkan `12:34 · ❚❚` + klik = pause/resume (U5).
- Timer harus tetap akurat saat window mengecil — tick di Rust atau `requestAnimationFrame` + timestamp, bukan `setInterval` naif.
- Branch F4 "Focus broken at 8 min": satu tap "still there?" → restart atau pindah ke besok. Tanpa sad-face.

## Scope — Check-in (setelah timer selesai atau End gently)

- Pertanyaan tunggal: "Bagaimana blok itu?" — **3 jawaban, tanpa esai**:
  - `Done` → tandai task done → layar Done.
  - `Stuck` → kembali ke Answer (hint berikutnya / tawaran buddy). `S8.b2 → 06 Answer`.
  - `Need a break` → tutup panel, task tetap open, tanpa nada menyalahkan.
- **Mengabaikan check-in diizinkan**: tidak ada ping ulang; `checkin.answer = ignored` setelah 60 detik; besok mulai dengan tiga hal yang sama, bukan backlog.

## Scope — Done (day close)

- Ringkasan hari: lingkaran per task — tap untuk mengubah catatan (prototipe: "Tap any circle to change the record. `2 of 3` updates live").
- Satu kalimat tone: "Two of three. The third one is the ugly one." — hangat, spesifik, tidak menilai.
- `Back to Lumi` → collapse ke notch idle. Besok: 3 hal baru/roll.
- Metrik lokal tercatat ke `day_record` (+ `felt_less_alone` 1–5 opsional, hanya jika user isi).

## Interaksi (dari FigCraft)

- `S7.b1/b2 → 08 Check-in` (pause & end dari focus), `S8.b1 → 11 Done`, `S8.b3 → 02 Home`, `S11.b1 → 02 Home`.

## Acceptance criteria

- [ ] Timer akurat ±1 s selama 25 menit; pause/resume dari notch dan dari panel.
- [ ] `End gently` → check-in (bukan abort); abaikan check-in → tanpa ping.
- [ ] `Done` menandai task + angka `2 of 3` update live di layar Done dan di notch summary.
- [ ] Tap lingkaran di Done mengubah catatan secara manual.
- [ ] Tidak ada satupun copy bernada guilt/streak/emoji 🎉 gamification; PR yang menambahkan itu ditolak review.

## Out of scope

Statistik mingguan, streak, suara alarm keras, integrasi Spotify/Forest.
