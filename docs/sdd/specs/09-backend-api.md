# Spec 09 · Backend API

> Node + Hono + SQLite (file tunggal, mudah deploy). Seed: 1 course `CS204`, ~30 siswa anon, Andi, 3 online pada jendela demo.

## Base

- `POST /v1/profiles` — daftar anon id: `{anon_id, course_code, hobby_tag, availability_slot}` → `profile`. Idempotent per `anon_id`.
- `PATCH /v1/profiles/:anon_id` — update availability / reveal first name (hanya setelah match accept dua arah — server menolak reveal lain).

## Matching

- `POST /v1/match-requests` — `{anon_id, course_code, topic, hobby_tag, mode: "scheduled"|"async"|"instant"}` → `{request_id, offers[]}`.
  - `scheduled`: match oleh `course_code` + `hobby_tag` sama (fallback: course sama) → `match` dengan `slot = Thursday 19:00`.
  - `async`: hanya membuat `async_question` slot.
  - `instant`: hanya jika ≥3 profile aktif di `(course, topic)` dalam 30 menit terakhir; kalau tidak → `offers` kosong, **tanpa pesan error apa pun**.
- `POST /v1/matches/:id/accept` — `{anon_id}` → status `accepted_a|accepted_b`; saat dua-duanya → response berisi `first_name` kedua pihak (reveal).
- `POST /v1/matches/:id/decline` — task penanya tidak berubah apa pun (F4).

## Async questions

- `POST /v1/questions` — `{anon_id, course_code, topic, question_text}` → `{question_id}`.
- `GET /v1/questions?course_code=&helper=1` — inbox helper (auth token ringan MVP).
- `POST /v1/questions/:id/answer` — `{answer_text}` → notifikasi ke penanya (poll/toast).
- **Tanpa read receipt**, tanpa thread — satu pertanyaan, satu jawaban (F2).

## Huddle (HTTP polling — MVP)

- `POST /v1/rooms` — dari match accepted: `{match_id}` → room state (bot Andi + Rina ikut, demo `line:point` ±2.5 dtk).
- `POST /v1/rooms/:id/join` — `{anon_id, name}` → state (dedupe nama bot).
- `GET /v1/rooms/:id/state` — members, pad, line, quote, messages, `remaining_seconds`, `ended`.
- `POST /v1/rooms/:id/pad` — `{content}` (teks penuh; debounce 150 ms client).
- `POST /v1/rooms/:id/point` — `{line, name}` → quote "name: line N".
- `POST /v1/rooms/:id/chat` — `{name, body}`.
- `POST /v1/rooms/:id/end` — wrap up; state `ended=true`.
- Timer 45 menit dihitung server (`remaining_seconds`), state auto-`ended` saat habis.
- **Deviasi:** WSS ditunda → polling 1.2 dtk. Alasan: 3 peserta, hindari ATS/mixed-content WKWebView, tanpa dependency `ws`. Upgrade tanpa ubah kontrak UI.

## AI

- Hint jalan di **Hermes Agent lokal per device** (spec 10) — server **tidak memegang LLM**.
- `POST /v1/hint` — **opsional**, hanya fallback demo jika Hermes tidak tersedia; tidak wajib untuk MVP.

## Privacy & aturan server

1. Server **tidak pernah menerima** teks task / kode / nilai — hanya `course_code`, `topic`, `hobby_tag`, `question_text` eksplisit.
2. `first_name` disimpan terpisah & hanya direveal via endpoint accept dua arah.
3. Tidak ada endpoint browse: daftar user, daftar mentor, search — **tidak ada** (Non-goal).
4. Log: tanpa IP retention di demo; pertanyaan async dihapus setelah 7 hari (rule dicatat, implementasi post-hackathon).

## Acceptance criteria

- [ ] Semua endpoint di atas bekerja via satu `npm run seed && npm run dev` di server.
- [ ] Seed 30 siswa + Andi + kontrol "3 online di task BFS malam Selasa" untuk demo instant.
- [ ] Instant dengan <3 online: `offers: []` tanpa pesan.
- [ ] Reveal nama depan hanya terjadi setelah accept dua arah (uji dengan curl kedua sisi).
- [ ] WSS room 3 klien: presence + pad sync + line:point <300 ms LAN.

## Out of scope

Auth penuh (OAuth), rate limiting production, multi-course scaling, E2E encryption.
