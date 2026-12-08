# Lumi demo video: style rules

The single source for how the 3-minute demo film looks, moves and sounds. The build lives in [`../video/`](../video/); its `SPEC.md` points here. Change this file when a review changes the film.

## 1. The film

| | |
|---|---|
| Goal | After 3 minutes a judge can say: "Lumi is a study buddy that lives in the Mac notch, helps you ask, focus and find a friend, and keeps your data on your Mac." |
| Spine | One student (Rina), one night in the kos, one task (CS204 · BFS lab 3), from "deadline in 3 hours" to "not alone". |
| Sound | The song `video/assets/audio/lumi-song.m4a` ("Lumi, Teman Belajarmu", 179 s) is the voiceover and the only bed. Its timed lyrics are in `lumi-song.srt`. |
| Output | HyperFrames, 1920 × 1080, 30 fps, 179 s = 5370 frames. |
| Tempo | About 104 BPM (signal estimate, confirm in the Studio): beat 0.577 s = 17.3 frames, bar 2.31 s = 69 frames, first strong beat ≈ 0.52 s. |

## 2. Look: dark product glass on pastel paper

The film is two materials and nothing else.

1. **Paper (the ground).** One flat pastel field per chapter, never a gradient, with grain on top. The colour comes from the feature's own accent in the UI kit:

   | Ground | Hex | Used for | Accent (one focus per frame) |
   |---|---|---|---|
   | amber | `#FDEBC8` | Idle, Home, choruses, end card | `#F5B84B` |
   | lilac | `#E7E2F8` | Onboarding, Ask, Chat | `#B7AEE0` |
   | clay | `#F8D9D4` | Calendar, Tasks, Report | `#E5675A` |
   | peach | `#FADFCF` | Focus, Check-in, Break | `#E89E7A` |
   | blue | `#DCE8F6` | Buddy, sessions, rating | `#A6C1E3` |
   | sage | `#DDEDE3` | Privacy, data, Done, Spotify | `#A8C8B4` |

2. **Glass (the product).** The real Lumi notch, dark `#050608` with its own pastel accents, exactly as designed in FigCraft page `07 Prototype`.
   - It hangs from the top edge of the frame like the real notch: square top, rounded bottom.
   - Shadow under it: 24 px down, 40 px blur, ink at 18%.
   - It is the hero: at least 40% of the frame width, shown at 1.6–2× its designed size. Text inside stays at least 26 px after scaling.

3. **Grain.** The registry component `grain-overlay` (`npx hyperframes add grain-overlay`) over the whole frame at 6% opacity, monochrome. The notch keeps its own noise from the kit (0.1); add nothing extra to it. Never CSS filters on the screens (contract rule 11).

4. **Ink and type.**
   - Ink `#161917` for every word on the paper. Secondary text `#5B5F66`.
   - Plus Jakarta Sans only (`assets/fonts/PlusJakartaSans-var.woff2` via `@font-face`).
   - Hook type: weight 800, 96 px (8.9% of the height), tracking −2%, centred under the notch, baseline at y = 900–990.
   - Secondary type: 600, 64 px. Nothing smaller than 28 px.

## 3. Real UI only

- Every screen is a real frame from FigCraft page `07 Prototype`. No invented buttons, dashboards, numbers or chat messages.
- Export frames at 2× (2560 px wide) with FigCraft `export` for the build. The 1× screenshots in `video/assets/screens/` are for the storyboard only.
- Hide prototype-only layers before export: the `Offline` and `Deadline nudge` demo pills on `01 Idle`, and every `MI · hover ring`.
- Show state changes as real clicks between two real frames (`32` → `32b`, `09` → `09b`, `10c` → `10d`), never a camera move over one frozen screenshot.
- Never tilt the UI in 3D. Never show a small window floating in an empty field.
- The UI stays in English as designed. The song carries Indonesian.

## 4. Words on screen

- No subtitles and no karaoke lyrics.
- Only the hook lines appear as type, one per picture: `Tanya dulu!`, `Fokus terus!`, `Ada teman!` in the pre-choruses, and `Lumi · teman belajarmu`, `Tinggal di notch`, `Nggak ada timer`, `Belajar bareng, nggak sendirian!` in the choruses.
- Type lands on the sung word's downbeat and holds still until the next line. Nothing moves while it is read.
- `Lumi · teman belajarmu` appears in every chorus and on the end card. That is the recall line.

## 5. Motion

| Role | Curve | Duration |
|---|---|---|
| Enter | `power3.out` | 12 frames |
| Move / camera | `power2.inOut` | 14–18 frames |
| Exit | `power3.in` | 10 frames |
| Notch size change (Minimized → Compact → Full) | spring, damping 0.55, on size and scale only | settles in ≤ 20 frames |
| Hook type landing | spring, damping 0.5, 8% overshoot on scale | 10 frames |
| Stagger (rows, stacked bars, pips) | — | 3 frames |

- One hero move per shot. Secondary moves travel 50–70% as far and start 3–6 frames later. Everything else holds.
- Cuts land on beats. Verses: one picture per sung line (2–4 s). Pre-choruses: one punch-in per chant word, on the clap. Choruses: one picture per line, and each chorus starts from the same home framing.
- The choruses escalate: chorus 1 shows one screen per line, chorus 2 stacks every menu, the final chorus starts on a wall of real screens.
- Cursor: oversized macOS cursor at 5% of the frame height (≈ 54 px), enters from off-screen, and its click changes the UI on the same frame (`/oversized-cursor`).

## 6. Transitions (motion-doctrine budget: three kinds, repeated)

The film's current is **LEFT**: every ordinary seam moves left. Other directions are spent only on meaning.

1. **Cut-the-curve, LEFT** (`/cut-the-curve`): the default seam between frames. Exit `power4.in`, entry `power4.out`, same distance, cut mid-motion on both sides.
2. **Dot roll wipe** at chapter boundaries: the Dot rolls LEFT across the frame and the next paper colour is painted in behind it. The Dot is the carrier.
3. **Inverse zoom (arrival)** on each chorus downbeat (39.7, 90.4, 140.7 s): the camera pulls back and the hook lands.

Free, because they are shared-element morphs: the notch container morph (Minimized → Compact → Full, or two states of one screen) and the final match cut (the Dot becomes the wordmark's dot). The final chorus may spend one zoom-through forward into the menu-bar notch (144.5 s).

Run the Seam Gate before calling any seam done (`ledger.json`, `seam-stamp.mjs`, `seam-gate.mjs`).

## 7. Sound

- The song plays once, from 0 s, at 0 dB. Nothing else is a bed.
- UI sounds (click, tick, pop, chime) sit at −18 dB under the song, only on actions you can see.
- The bridge (112.6–129.5 s) keeps only clicks. The instrumental break (129.5–140.7 s) has no added sound.

## 8. End card

- At 163.3 s the notch shrinks to the Minimized Dot. The Dot becomes the wordmark's dot at 166 s.
- Wordmark "Lumi" at weight 800, 220 px, centred. Under it, "teman belajarmu" at 600, 64 px.
- From 174 s: "IBM Bob Hackathon 2026" at 30 px, `#5B5F66`. Hold to 179 s.

## 8b. Motion-graphics kit (the fun layer)

A third material sits on the paper, in front of the UI's shadow: **cut-paper stickers and ink doodles**, with the Dot as the film's character. Every piece moves because something caused it (a beat, a sung word, a click). Nothing loops idly.

| Piece | How it looks | How it moves |
|---|---|---|
| **The Dot** (character) | The Lumi avatar from the kit: amber sphere, 5 px ink outline, eyes `wide`, `half`, `shut` or `happy`, peach cheeks, soft contact shadow. 140–240 px. Buddy Dots are blue with initials (`AN`, `RI`). | Squash 1.2/0.8 on every landing, back to 1 with `back.out(1.6)` in 10 frames. Hops 40–60 px on sung accents. Eyes change on the word that causes it. It rolls LEFT to carry chapter wipes. Never bobs or breathes between causes. |
| **Hook stickers** | Plus Jakarta Sans 800, white outline 1/7 of the size, hard offset shadow 6 px right, 9 px down, ink 27%, a 10 px accent bar under the word, rotated ±3–6°. | Slap on: scale 1.25 → 1 in 8 frames with a 2-frame squash, on the sung word's downbeat. Multi-word lines land word by word (waterfall, 3-frame stagger). Hold still while read. |
| **Doodles** | Ink `#161917`, 6–8 px round-cap strokes: rings, arrows, squiggle underlines, `z z z`, a dashed paper-plane trail, an X in clay. | Draw on by stroke-dashoffset in 10–12 frames, starting on the causing frame. Leave with the frame's exit. |
| **Icon stickers** | Flat pastel fills with ink outline: clock, stopwatch, moon, lightbulb, camera-off, water glass, paper plane, shield, laptop and lock, wifi-off, headphones, music notes, check marks. Only for things the lyric or UI says. | Stamp in like the hook stickers. A stopwatch gets crossed out on "Nggak ada timer". Notes pop on kick drums and leave within 8 frames. |
| **Sparkle bursts** | 3–5 four-point stars, pastel fills, ink outline. | Burst out from the causing point (a click, "yey", "hehe", a match) in 12 frames, then scale to 0. Never left on screen. |
| **Confetti** | Pastel paper rectangles 14–26 px with a 2 px ink outline. | Only on chorus downbeats: bursts from behind the notch, falls out of frame within 20 frames. Bigger each chorus. |
| **Paper blobs** | Two big circles per frame in neighbouring accents at 53% opacity, hard paper shadow, partly off-frame. A 4 px dot grid at 8% ink on the paper. | Slide in with the frame's entry (LEFT) and leave with its exit. No drifting while held. |
| **Speech bubbles** | White, 6 px ink outline, round 40 px, tail toward the speaker, 46 px text. | Pop from the notch or the Dot on the line that says it, scale 0.6 → 1 with `back.out(1.5)` in 8 frames. |
| **Camera punch-in** | — | On each pre-chorus clap: 1.0 → 1.08 in 6 frames, back on the next beat. |

Density: at most one sticker, one doodle and one burst at a time beside the Dot. The notch stays the hero.

## 9. Banned

The HyperFrames defaults (`spec.md` BANNED list), plus these for this film:

- A dark or black ground. The UI is dark; the paper must stay pastel.
- Gradients, mesh gradients, glass cards, glow, bloom, particles.
- Subtitles, karaoke lyrics, waveforms or spectrum bars.
- Invented screens, data or chat lines. Product UI tilted in 3D.
- The logo docked in a corner. Everything fading in at once.
- One treatment held for more than 6 s.
- Idle wobble: anything that breathes, floats, bobs or pulses without a cause. Use `bounce.out` or `elastic.out` nowhere.
- Sparkles, notes or confetti that stay on screen after their burst.
- Prototype-only pills and hover rings in frame.

## 10. QA frames

| Time | Must show |
|---|---|
| 1.9 s | Idle notch on amber paper, the Dot opening its eyes |
| 20.5 s | Calendar connect, cursor on Google Calendar |
| 41.0 s | `Lumi · teman belajarmu` held under the Home notch |
| 45.5 s | Notch mid-morph from Compact to Full |
| 92.0 s | Five compact bars stacked, hook type steady |
| 117.2 s | Privacy settings on the song's peak |
| 142.0 s | Wall of real screens on amber |
| 170.0 s | Wordmark and "teman belajarmu", no other element moving |

## 11. Claude video skills available

| Skill | Role in this film |
|---|---|
| `hyperframes` | Builds the film: HTML to video, the contract, the work loop. **Use.** |
| `hyperframes-cli` | `init`, `check`, `audio`, `snapshot`, `preview`, `render`. **Use.** |
| `hyperframes-registry` | Ready blocks: `grain-overlay`, transitions, kinetic type. **Use.** |
| `motion-doctrine` | Motion law: one continuous move, vector law, Seam Gate. Load first when animating. **Use.** |
| `cut-the-curve` | Velocity-matched seams, zoom-through, waterfall entries. **Use** for transitions 4 and the chorus stacks. |
| `seam-craft` | Render-correct scene-to-scene seams on the master timeline. **Use** when assembling. |
| `oversized-cursor` | Big macOS cursor, click ignites the next beat. **Use.** |
| `media-use` | Music, SFX, voice, grades, cutouts, transcripts. **Use** for UI SFX and loudness. |
| `figma` | Brings Figma frames in as app states. Not used: the design is in FigCraft, exported directly. |
| `captions-overlay` | Caption models over a film. Not used: no subtitles. |
| `motionmaxxing` | Direction for senior-level motion-graphics promos. Optional review pass. |
| `video-shotcraft` | Cinematic product videos with Remotion and page captures. Not used (HyperFrames instead). |
| `style-sampling` | Episodes in fixed explainer styles. Not used. |
| `reverse-any-video` | Rebuilds an existing video. Not used. |
| `changelog-video` | Weekly changelog videos. Not used. |
| `slideshow` | Live decks in HyperFrames. Not used for the film; could serve the pitch deck. |
| `remotion-*` (best-practices, create, captions, docs, interactivity, maps, markup, multimedia, render, saas, studio, upgrade, license) | The Remotion framework family. Not used. |
| `remotion-to-hyperframes` | Ports Remotion or other animation code into HyperFrames. Not used. |
| `ffmpeg-usage` | Convert, compress, trim. **Use** for the final upload file. |
| `3dviz-pro-max`, `anatomy` | 3D scenes and isometric figures. Not used. |
