# Lumi — demo script · 90 detik, 10 beat

> **Catatan:** Dokumen ini adalah flow lama (“stuck → matched → clear”). Prototype yang sekarang memakai flow **“a day with three tasks”** — lihat [`prototype-guide.md`](prototype-guide.md) untuk script 90 detik yang sesuai dengan build saat ini.

Flow di prototype: **“Lumi · stuck → matched → clear”** (page 07).
Lawan bicara: juri hackathon. Satu cerita, satu mahasiswa, satu malam.

---

## Sebelum mulai (10 detik, jangan di panggung)

- Buka `design/bob.figcraft` → page **07 Prototype**.
- Prototype panel `⌥9` → flow **Lumi · stuck → matched → clear** → **Present** `⌥⌘↵`.
- Pastikan layar pertama `01 Idle` (notch kecil di tengah atas).
- Seeded data yang diceritakan: **CS204, 12 orang stuck di BFS visited set**, Andi (teman sekelas) baru lewat bug yang sama **30 menit lalu**, Dimas senior opt-in.

Kalau presentasi ulang dari awal: `Esc`/`Done` sampai kembali ke `01 Idle`.

---

## Beat

| T | Aksi | Layar | Kalimat |
|---|---|---|---|
| 0:00 | Diam. Tunjuk notch. | 01 Idle | “Ini yang dilihat mahasiswa hampir sepanjang malam: tidak ada apa-apa.” |
| 0:05 | Hover notch, lalu `Space`. | 01 → 02 | “Dia tanya tanpa pindah aplikasi — dan tanpa buka chat.” |
| 0:12 | `Enter`. Tunggu 1,4 detik. | 02 → 03b → 03 | “AI jawab duluan. Selalu. Bukan tombol ‘cari teman’.” |
| 0:20 | Baca sebentar, klik **I’m stuck too**. | 03 → 04 | “Jawabannya benar, tapi dia masih ragu. Di titik itu orang dibutuhkan.” |
| 0:30 | Tunjuk rung 1–4. | 04 | “Empat cara, terdekat dulu. Huddle kebuka karena 12 orang stuck di baris yang sama.” |
| 0:40 | Klik **Ask** (rung 2). | 04 → 05 | “Andi, teman sekelas, baru lewat bug yang sama. Satu tawaran — bukan feed.” |
| 0:48 | Klik **Join huddle**. Toast muncul. | 05 → 07 | “4 orang, kamera mati, 10 menit. Andi jelasin barisnya, bukan jawabannya.” |
| 1:02 | Klik **simulate → Andi has to go**. | 07 → 08 | “Kalau helper keluar? AI lanjut kasih hint. Huddle tidak mati.” |
| 1:12 | Klik **Clear now?** | 08 → 10 | “3 dari 3 bilang jelas. Topik solved, Andi dapat cahaya, angkatan berikut dapat jejaknya.” |
| 1:22 | Klik **Done**. | 10 → 01 | “Dan semuanya kembali diam.” |

Total 90 detik. Sisakan 30 detik untuk satu pertanyaan.

---

## Kalau ditanya

| Pertanyaan | Jawab dengan | Layar |
|---|---|---|
| “Kalau cuma dia yang stuck?” | Topik disembunyikan sampai 3 orang; ladder mulai dari rung 2. | **04b** |
| “Kalau dia tolak tawarannya?” | Tawaran hilang, tidak diulang, dia tetap dihitung anonim. | **05** → Not tonight |
| “Kalau butuh senior?” | Rung 3: sesi 25 menit dengan yang sudah lulus. | **06** |
| “Kalau topiknya berulang?” | Rung 4: komunitas/event dari tag minat. | **09** |
| “Helper-nya dapat apa?” | Cahaya (karma) + catatan untuk SKPI; tanpa leaderboard. | **11** (flow 2) |
| “Kalau dia keluar di tengah?” | Layar “Left gently”: topik tetap dihitung, bisa rejoin. | **07c** |
| “Kalau kelasnya masih sepi / belum ada yang online?” | Rung 0 tetap jalan tanpa user. Kalau tidak ada yang online: tinggalkan satu pertanyaan (dijawab async besok pagi) atau huddle di-batch ke Kamis 19:00. Huddle instan itu bonus saat kelas padat, bukan syarat. | **05b → 05c / 05d** |

---

## Aturan bicara

1. **Jangan mendikte UI.** Sebut satu hal per beat, bukan “di sini ada tombol, di sini ada chip”.
2. **Angka konkret** lebih meyakinkan daripada kata sifat: 12 orang, 30 menit, 10 menit, 25 menit, 3 dari 3.
3. **Selalu akhiri dengan diam.** Beat terakhir sengaja “semuanya kembali diam” — itu janji produknya.
4. Kalau jaringan/mouse macet: `Space` / `Enter` / `Esc` sudah dipetakan, jadi tetap bisa jalan tanpa klik.

---

## Yang tidak didemokan (tapi ada di deck)

- Onboarding & tag minat (`00`) — cukup disebut, jangan diklik saat demo 90 detik.
- Rung 1 huddle langsung (`04` tombol Join) dan rung 4 (`09`) — hanya kalau ditanya.
- Sisi helper (`11`) — flow kedua, buka hanya kalau juri minta.
