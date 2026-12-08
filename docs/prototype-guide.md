> **ARCHIVED (production).** Demo rail/beats dan demo mode sudah dihapus. Dokumen ini disimpan sebagai catatan sejarah rehearsal hackathon.

# Lumi — 90-second demo script (current build)

This supersedes the older flow notes. The current build follows the **live FigCraft file `lumi-reorg-live`**
(`design/lumi-reorg-live.figcraft`): 7-step checklist, notch modes, permissions, settings, Spotify, buddy edges,
offline/error states.

> Seeded story: **CS204 BFS lab 3 due 23:59.** Andi (same course, badminton) is free **Thursday 19:00**, not tonight.
> Lumi plans three things and never opens a feed.

---

## Before you start (off stage)

- `npm run demo` → server `:8787` + Tauri app (demo mode, story clock frozen).
- First run only: the 7-step Welcome Checklist (tags ≥2 → plans → how → guidelines → **what Lumi can see** → book).
- Helper web (Andi side): `http://127.0.0.1:8787/helper`.
- If the screen state is dirty: quit and relaunch `npm run demo`; demo mode reseeds tasks.

---

## The run — 8 beats (~90 s)

| T | Do | Screen | Say |
|---|---|---|---|
| 0:00 | Point at the island. Hover it. | minimized → **compact** | “This is what the student sees all evening: nothing. Until they come near it.” |
| 0:08 | Hold the mascot for a second. Release. | Listening → Home | “No new app, no chat. It heard the day and already planned three things — one due at 23:59.” |
| 0:18 | Click **CS204 · BFS lab 3**. | **Permission** | “Before it reads anything: can I read lab3.py? Only this window, only now.” |
| 0:26 | **Allow once**. | Answer (line 40) | “One hint at the line — mark on pop, not on enqueue. Never the solution.” |
| 0:36 | Click **Start 25 min**. | Focus | “Twenty-five quiet minutes. One task, one tab. No chat, no badge, no streak.” |
| 0:44 | Click **Pause** in the notch, then **Resume**. | Focus | “The notch is the only control. Quiet is the default.” |
| 0:52 | Click **Done early**, answer **Done**. | Done | “Three answers, no essay. It closes the day instead of asking for a rating.” |
| 1:04 | On Done, tick **Stats**; click **Back to Lumi**. | Done → Idle | “Two of three. Tap a circle to change the record. No streak. And it goes back to nothing.” |

**Total ≈ 90 seconds.** Leave 30 seconds for one question.

---

## Optional tours (if a judge asks)

### Buddy (side door)
Answer → **Find a buddy** → offer (Andi) → **Book Thursday** → BOOKED screen → **Open session** → **Wrap up** →
“How was it?” → Helpful/Okay/Not for me → (Not for me → report → blocked).
Also: **Cancel booking** asks first (“He gets a plain note: can’t make it.”).

### Settings · privacy
Gear ⚙ → Settings → toggles (Read my screen · Quiet while I focus · Deadline nudges) → **Your profile** (name/course/hobbies)
→ **Delete data** (confirm → onboarding). Everything local.

### Spotify (mock)
Settings → Spotify → **Connect Spotify** → player (Lagi-Lagi Tahun Baru) → pause/next → **Lyrics** → close panel →
compact notch shows the track (“Paused · Spotify”).

### Calendar connect
Calendar tab (not connected) → **Connect calendar** → Google (read-only) → connected list → Calendar shows
“Google Calendar · read-only” + Disconnect.

### Resilience
- **Nudge**: Today shows “BFS lab 3 is due in 2 hours” card → Start 25 / Open task / Later.
- **Offline**: Settings/no network → NO CONNECTION screen (still works vs needs internet).
- **Answer failed**: dev only — open with `?hintfail=1` in the web preview to see “Something failed”.

---

## Controls

| Key / gesture | Action |
|---|---|
| Hover island | minimized ↔ compact notch |
| Hold mascot or `Space` (focused) | Listen; release to open |
| Click mascot | Open the last screen (Spotify when connected) |
| `Esc` | Collapse to the notch |
| `g` / `→` / `←` | Guide rail (demo mode), next/prev beat |
| `Ctrl+Shift+Space` | Global toggle panel |
| Tray | Open · Finish setup · Settings · Demo mode · Clear memory · Quit |

---

## What is deliberately not shown

- Chat screens (12–14) — positioning still undecided (brief says “not a chatbot you prompt”).
- Live study call U7 (RTC) — post-hackathon.
- Real Spotify Web API, real calendar OAuth, persistent blocklist.

Those are in the backlog (`docs/sdd/TASKS.md`), not in the 90 seconds.
