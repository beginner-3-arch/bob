# Spec 18 · Design Parity (live shell 760×312)

> Tujuan: menyamakan prototype dengan live design `lumi-reorg-live`, yang mengubah panel dari
> 420×620 (desain lama) menjadi **760×312** dengan top bar + widget grid + bottom bar.

## Shell

- Panel: **760×312**, radius 20. Web stage center; overlay window `780×360`, panel top 16.
- Top bar 56px: avatar 27, title (15/600) + sub (11.5 muted), app icons kanan (Calendar · Tasks ·
  Buddy · Screen · Settings · Close), masing-masing 32px.
- Body 194px: widget grid per layar.
- Bottom bar 38px: dot + satu kalimat status + aksi kecil (Set 21:40 / Ask follow-up / Pause / Your profile).
- Tidak ada lagi tab bar & composer global; composer hanya di layar Ask (bottom bar).

## 1:1 aset (live export)

- Karakter = **dot-face oranye** (`avatar.svg`, 26.88) — bukan maskot bertanduk lama. Diekspor dari node `240518168668`.
- Ikon kit dari live design (36×36, circle bg): calendar · tasks · chat · buddy · screen · settings (+ close digambar) — node `489626272449…463`, close `279172874259`.
- Semua `<Mascot>` sekarang merender avatar 1:1; top bar memakai ikon asli via `<img>` (Vite asset).
- Top bar: settings → (Spotify mini pill bila connected) → calendar · tasks · chat · buddy · screen → close; title 14 SemiBold, sub 11 Regular.
- Compact notch: title tanpa prefix “Lumi ·”, chip glance (Due/Focus/Playing) + Open (node 502511173651).

## Status per layar

| Layar | Parity |
|---|---|
| Home · Today | ✅ 3 kolom widget (Next up 240 · Today 270 · kalender+buddy 190) + nudge bar |
| Answer | ✅ reading 290 + hint 420 + bottom bar |
| Focus | ✅ timer 440 + step 270 + bottom bar |
| Settings / Profile / Delete | ✅ dua kolom (controls · your data / form · visible) |
| Session / Done / Check-in | ✅ dua/tiga kolom widget |
| Spotify player / Lyrics | ✅ art+meta · controls/up next; lyrics · controls |
| Buddy | ✅ person card kiri · konten stage kanan (9 stage) |
| Ask | ✅ TRY (suggestions) · IN CONTEXT · composer bottom |
| Task form / Calendar connect / Permission / Offline / Failed / Nudge | ✅ widget dua kolom |

## Acceptance (phase 1)

- [x] Panel 760×312; top bar dengan judul/sub + ikon aplikasi; bottom bar fungsional.
- [x] Home Today = widget grid sesuai geometri design (240/270/190, widget tinggi 87 untuk kanan).
- [x] Answer = reading 290 + hint 420; line 40 highlight; CTA Start/Find buddy.
- [x] Focus = timer 440 + step 270; Done early/Pause/Give up.
- [x] Notch compact/minimized tetap 420×42 / 200×34; token notch dipakai.
- [x] Verifikasi Playwright: Home/Answer/Focus render di 760×312.

## Grain texture (updated live design)

- Live design memakai **noise effect** (mono, size 0.15, density 0.6, opacity 0.1) pada surface.
- Implementasi: pseudo-element `::after` di `.panel` dan `.notch` dengan fractalNoise SVG, opacity 0.08, pointer-events none, di bawah konten.

## Audit piksel (final)

- Judul widget 24px (frame 28 box), timer fokus 60px (frame 81 box), bottom bar 12px & margin 6.
- Baris settings dipadatkan agar 5 baris muat dalam widget 194px.
- Warna, radius, gap, padding, posisi widget mengikuti frame 02/06/07.

## Sisa

- Padding widget = 16px (sesuai frame), karakter punya breathing/pulse/hop + hover ring (reduced-motion dihormati).
- Sisa: chat/U7 belum dibangun; blink mata belum dianimasikan (avatar statis).
- Chat module (12–14) & U7 live call belum dibangun (di luar scope MVP).
