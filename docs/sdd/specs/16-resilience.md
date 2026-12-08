# Spec 16 · Resilience (offline · answer failed · deadline nudge)

> Sumber: live design `lumi-reorg-live` — **28 Offline**, **28b Answer failed**, **26 Nudge · deadline**.

## Offline (28)

- Trigger: `navigator.onLine === false` (event `offline`) setelah onboarding — panel terbuka pada layar Offline.
- Copy: `NO CONNECTION` · “Can’t reach the internet.” · “Your plan and tasks still work on this Mac.”
- STILL WORKS: Calendar · Tasks · Focus session. NEEDS INTERNET: Chat answers · Buddy · Spotify.
- Aksi: **Try again** (online → Home + toast “Back online.”; offline → toast “Still offline.”) ·
  **Work offline** (Home → Tasks).
- Event `online` → kembali ke Home + toast.

## Answer failed (28b)

- Trigger: hint engine `providerError` (provider gagal setelah retry/guardrail) **atau** dev aid
  `?hintfail=1` (web preview, untuk uji UI).
- Copy: `SOMETHING FAILED` · “That one didn’t go through.” · “ANSWER TIMED OUT · Your question is saved. Nothing was lost.”
- TRY THIS: wait a few seconds · shorten the question · name the line number.
- Aksi: **Try again** (kirim ulang pertanyaan tersimpan) · **Ask differently** (kembali ke Ask dengan draft).
- Notch: “Couldn’t answer / the answer timed out”.

## Nudge deadline (26)

- Kartu di Today (muncul saat ada task due): “{task} is due in 2 hours” / “One session is enough to start.”
- Klik → layar Nudge: title/sub sama; **Start 25 min** (focus) · **Open task** (Answer) · **Later** (tutup panel, toast satu nudge).
- Notch saat nudge terbuka: title “{task} is due in 2 hours”, sub “One session is enough to start.”

## Acceptance criteria

- [x] Offline event → layar Offline; online → Home + toast; kedua aksi bekerja.
- [x] Answer failed menggantikan Answer saat provider error / `?hintfail=1`; pertanyaan tersimpan.
- [x] Try again mengirim ulang; Ask differently membuka Ask dengan draft.
- [x] Nudge card di Today → layar Nudge; Start/Open/Later bekerja; notch mengikuti.
- [x] Layar resilience tanpa tab/composer.
- [x] Verifikasi Playwright: nudge screen, offline (dispatch event), answer-failed (`?hintfail=1`).

## Out of scope

- Retry backoff otomatis, antrean offline untuk chat/buddy, notifikasi OS native, nudge berbasis waktu nyata.
