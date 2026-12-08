# Spec 05 · Ask → Answer (client)

> Satu-satunya "conversation surface": ask bar + jawaban dengan reveal typewriter. Bukan chatbot yang harus di-prompt (Non-goal #2) — jawaban selalu kontekstual: hari ini, task itu, atau layar.

## Scope — Ask

- Composer: teks pertanyaan + suggestion pills (context-aware: di Answer task BFS → pills "explain line 40", "find a buddy").
- Saat submit, tampilkan state "reading the screen…" (bar animasi 600–900 ms, meniru prototype) → panggil **hint-engine** (spec 10, **Hermes lokal**).

## Scope — Answer

- Panel: header `READING · <context>` (contoh `READING · CS204 · lab3.py · line 40`), lalu jawaban **typewriter reveal**.
- Di belakang panel: **Editor ambient** dengan highlight line 40 (reuse `src/components/Editor.tsx` + `BFS_CODE` seed).
- Dua CTA di bawah jawaban: `Start 25 min` (→ spec 06) dan `Find a buddy` (→ spec 07). CTA buddy muncul jika task punya `topic` dan mode match tersedia.
- Riwayat: **tidak ada chat history pane** — satu jawaban aktif; pertanyaan baru menggantikan (anti-feed).

## Rute pertanyaan (dari mapping `ASK_ANSWERS` prototype — sekarang keputusan hint-engine)

| Intent | Rute | Rujukan |
|---|---|---|
| jadwal hari ini | jawaban ringkas + auto-switch tab Calendar | `schedule` |
| daftar tugas | jawaban + tab Tasks | `assignments` |
| pertanyaan teknis tentang kode/teori | hint line-specific + CTA focus/buddy | `queue` |
| lainnya | fallback "I can see the day and the line you are on…" | `default` |

Routing intent = tanggung jawab **hint-engine lokal** (spec 10), client hanya menampilkan.

## Interaksi (dari FigCraft)

- `S2/S4/S5/S6/S11 .ask/.send → 03 Ask`; `S3.send → 06 Answer`; `S6.b1 → 07 Focus`, `S6.b2 → 09 Buddy`; `S8.b2 → 06 Answer` (dari check-in "stuck" kembali ke answer).

## Acceptance criteria

- [ ] Submit dari ask bar → 03 Ask → 06 Answer dengan reveal typewriter; `prefers-reduced-motion` → teks langsung tampil.
- [ ] Highlight line 40 di editor ambient untuk task CS204.
- [ ] `Start 25 min` memulai focus session task tsb; `Find a buddy` membuka layar buddy dengan match request task tsb.
- [ ] Tiga rute intent bekerja; jawaban ≤60 kata; tidak pernah menampilkan solusi penuh kode.
- [ ] Demo mode: jawaban BFS line 40 identik dengan copy seed prototype.

## Out of scope

Chat multi-turn, attachment, voice input, riwayat percakapan.
