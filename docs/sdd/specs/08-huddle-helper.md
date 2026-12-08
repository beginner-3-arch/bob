# Spec 08 · Thursday Huddle + Helper Web View

> Dua sisi dari session Kamis 19:00 (frame `10 Thursday`): sisi Rina (desktop) dan sisi Andi (web helper — constraint FigCraft: "Helper view can be web").

## Sisi Rina (desktop app)

- Join huddle room via **HTTP polling** (`spec 09`; WSS ditunda — lihat catatan implementasi).
- UI (dari frame 10 Thursday): header room `CS204 · BFS · 3 here · cameras off`, **shared code pad** (editor sinkron — angka baris tetap ada sehingga "line 40" bisa ditunjuk), presence 3 avatar (inisial), timer 45 menit, satu tombol `Wrap up`.
- Tanpa video, tanpa audio di MVP — kehadiran = presence list + code pad + chat ringan. (Brief: "cameras off, one shared screen" — MVP memenuhinya dengan code pad; screenshare WebRTC = stretch.)
- `Wrap up` → layar Done + feedback helper ("Andi gets a little light").

## Sisi Andi (helper web app — browser, tanpa install)

- Login ringan: masuk dengan anon id + course (atau link undangan). Tidak ada sign-up email di MVP.
- **Async inbox**: daftar async question per course/topic → jawab dengan editor teks → terkirim ke penanya sebagai notifikasi/toast besok pagi ("07:12").
- **Huddle join**: room terjadwal → code pad sama + presence. Peran helper: bisa menghighlight baris (kursor bersama pada code pad).
- Tanpa akses ke task text penanya — hanya topic & pertanyaan eksplisit.

## Sinkronisasi code pad (MVP)

- Server menyimpan satu buffer teks per room; update = teks penuh + `updated_by` (debounce 150 ms client). Polling 1.2 dtk menarik `pad`, `line`, `quote`.
- Highlight line: `POST /v1/rooms/:id/point {line}` → semua client melihat quote "Andi: line N". Ini momen kunci demo ("mark it on pop — line 40").

## Catatan implementasi (7 Des 2026)

- **WSS → HTTP polling** untuk MVP: demo hanya 3 peserta; polling menghindari isu ATS/mixed-content WKWebView dan tidak butuh `ws`/CRDT. Endpoint: `join`, `state`, `pad`, `point`, `chat`, `end`. Upgrade ke WSS pasca-hackathon tanpa mengubah kontrak UI.
- Room demo menyertakan bot Andi + Rina; Andi "menunjuk line 40" ±2.5 dtk setelah room dibuat.
- Helper web: satu halaman di `GET /helper` (tanpa build step): async inbox + join room + pad + point + end.

## Acceptance criteria

- [ ] Desktop & helper web join room yang sama; presence 3 inisial tampil sinkron.
- [ ] Edit code pad dari satu sisi muncul di sisi lain <300 ms.
- [ ] Helper highlight line 40 → highlight muncul di sisi Rina (momen demo).
- [ ] Async question dari spec 07 terjawab dari helper web → penanya menerima toast/jawaban.
- [ ] `Wrap up` menutup room; kedua pihak mendarat di done/thank-you state; tanpa rating bintang.

## Out of scope

WebRTC screenshare & audio, recording, moderasi, >3 peserta, kalender reminder.
