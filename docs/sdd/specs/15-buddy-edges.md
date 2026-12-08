# Spec 15 · Buddy Edge States

> Sumber: live design `lumi-reorg-live` — 09b booked, 09c question sent, 09e empty, 29 no match,
> 29b cancel booking, 10b how was it, 10c report, 10d report sent (flows 12/19).

## State machine (stage di layar Buddy)

```
offer ──Book──▶ booked ──Open session──▶ session ──Wrap up──▶ outcome
  │                └─Cancel booking──▶ cancel ──Keep──▶ booked
  │                                      └─Cancel──▶ offer (rematch)
  ├─Leave a question──▶ question-sent
  ├─(no tasks)──▶ none
  ├─(API kosong)──▶ no-match ──Widen search──▶ offer
  └─outcome: Helpful/Okay ──▶ Done · Not for me ──▶ report ──Done──▶ report-sent
```

## Copy & aksi

| Stage | Isi | Aksi |
|---|---|---|
| offer | kartu Andi (course/hobby/Thursday 19:00) | Book Thursday · Leave a question |
| none (09e) | THE SESSION: 45m · cameras off · 3 in · first names only; OPENS WITH A TASK | Add a task |
| no-match (29) | NO MATCH YET · “Nobody from CS204 is free this week.” · “Lumi keeps looking…” | Widen the search · Tell me later |
| booked (09b) | BOOKED · “Thursday 19:00 with Andi” · “Added to your calendar. Andi sees only your first name.” | Open session · Cancel booking › |
| cancel (29b) | CANCEL THURSDAY? · “He gets a plain note: can't make it. No reason is shown.” | Keep booking · Cancel booking |
| question-sent (09c) | LEFT FOR ANDI · kutipan pertanyaan · “No read receipt, no hurry” | Back to today |
| outcome (10b) | “Was this a good match?” Helpful / Okay / Not for me | pilih → done atau report |
| report (10c) | PICK THE CLOSEST ONE: No-show · Off-topic · Unkind | Done · Just rematch me |
| report-sent (10d) | “ANDI IS BLOCKED FOR YOU” · Blocked · Reported | Done |

## Perilaku & API

- `Book Thursday` → `acceptMatch` + `createRoom`, tetapi **berhenti di layar booked** (bukan langsung session).
- `Cancel booking` dua langkah (konfirmasi dulu); final → `declineMatch` lalu minta match baru (offer).
- `Leave a question` → `askAsync`, stage **question-sent**; polling jawaban tetap berjalan (toast).
- `Wrap up` (session) → stage **outcome** (bukan langsung Done); task ditandai selesai.
- `Not for me` → report; `Done` → `reportMatch(reason)` → server menandai peer diblokir (in-memory demo) → **report-sent**.
- Web preview tanpa backend: aksi API fallback ke toast (“Could not reach the class server”) — jalur nyata diuji di app Tauri.

## Acceptance criteria

- [x] Book → booked; Open session → session; Wrap up → outcome.
- [x] Cancel booking dua langkah; Keep booking kembali ke booked; Cancel final → offer/rematch.
- [x] Outcome 3 pilihan; “Not for me” → report; pilih alasan → Done → report-sent (blocked).
- [x] Empty (tanpa task) dan no-match stage punya copy + CTA sesuai desain.
- [x] Question-sent stage menampilkan pertanyaan + copy tanpa read receipt (via API/Tauri).
- [x] Verifikasi Playwright: booked → cancel → keep; outcome → report → “Andi is blocked for you”.

## Out of scope

- Blocklist persisten lintas restart (server in-memory), agregasi rating helper, notifikasi “Lumi keeps looking”.
