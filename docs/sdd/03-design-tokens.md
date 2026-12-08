# 03 · Design Tokens

> Sumber kebenaran: variable collection di `design/bob.figcraft`. Token di sini adalah pemetaan 1:1 ke CSS custom properties. **Jangan hardcode warna di komponen.**

## Primitives (Collection 1) → CSS variables

```css
:root {
  /* ink — permukaan gelap */
  --color-ink-950: #0f1114;   /* canvas paling gelap */
  --color-ink-900: #14161a;   /* canvas utama */
  --color-ink-800: #1c1f24;   /* surface panel */
  --color-ink-700: #262a31;   /* raised / chip aktif (dipakai setVariable durasi!) */
  --color-ink-600: #3a3f48;   /* border kuat */
  --color-ink-400: #6b717c;   /* text muted */
  --color-mist-300: #a7adb8;  /* text secondary */
  --color-mist-200: #c9cdd4;
  --color-paper-50:  #fbf8f2;
  --color-paper-100: #f6f1e7;  /* paper — panel konten terang */
  --color-paper-200: #ece5d6;
  --color-paper-300: #ddd4c1;
  --color-lamp-300: #f9cf7e;
  --color-lamp-500: #f5b84b;   /* lamp — aksen utama Lumi */
  --color-lamp-700: #b87a12;
  --color-sage-300: #c3d8c3;   /* sage — sukses/done */
  --color-sage-500: #9dbf9e;
  --color-sage-700: #4f7a52;
  --color-clay-500: #e9a07a;
  --color-red-500:  #e5675a;   /* danger, dipakai hemat */

  --space-1: 4px;  --space-2: 8px;   --space-3: 12px; --space-4: 16px;
  --space-6: 24px; --space-8: 32px;  --space-12: 48px;

  --radius-sm: 8px; --radius-md: 12px; --radius-lg: 20px; --radius-pill: 999px;
}
```

## Semantic (Collection "Theme", 2 modes) → dark / light

Collection Theme punya **mode1 (dark)** dan **mode2 (light)** — alias map:

| Token | Dark (mode1) | Light (mode2) |
|---|---|---|
| `--bg-canvas` | ink-900 `#14161a` | paper-50 `#fbf8f2` |
| `--bg-surface` | ink-800 `#1c1f24` | paper-100 `#f6f1e7` |
| `--bg-raised` | ink-700 `#262a31` | white `#ffffff` |
| `--border-subtle` | ink-700 | paper-300 `#ddd4c1` |
| `--border-strong` | ink-600 | paper-200 `#ece5d6` |
| `--text-primary` | paper-100 | ink-900 |
| `--text-secondary` | mist-300 | ink-600 |
| `--text-muted` | ink-400 | ink-400 |
| `--accent-lamp` | lamp-500 | lamp-500 (tetap) |
| `--accent-lamp-text` | lamp-300 | lamp-700 |
| `--accent-help` | sage-500 | sage-700 |
| `--on-accent` | ink-950 | ink-950 |
| `--danger` | red-500 | red-500 |

```css
:root            { /* mode dark (default) */ }
[data-theme=light] { /* override semantic tokens ke kolom mode2 */ }
```

> MVP hackathon mengirim **dark saja**; struktur di atas sudah siap light.

## Typography (Styles S:1–S:9, Plus Jakarta Sans)

| Token | Nilai |
|---|---|
| `--font-display` | Bold 40 / 120% / ls −2% |
| `--font-title` | Bold 28 / 128% / ls −1% |
| `--font-heading` | SemiBold 20 / 140% / ls −0.5% |
| `--font-body` | Regular 16 / 150% |
| `--font-label` | SemiBold 13–14 / 120% (tab, chip) |
| `--font-caption` | Regular 12 / 130% (timestamp, "READING · …") |

Font di-bundle lokal (Fontsource) — app harus jalan offline.

## Geometry island (U1)

| State | Ukuran | Isi |
|---|---|---|
| collapsed | 200 × 32 | karakter saja; top edge **square** (menempel layar, bukan kartu bulat) |
| listening | 420 × 120 | press & hold karakter + waveform |
| expanded | 640 × 200 | header + kartu konten |
| focus | takeover island | satu angka besar + pause + end gently (U6) |

## Motion

- Spring (Framer Motion) untuk expand/collapse notch↔panel: smart-animate 200–340 ms, easing "gentle" (angka dari FigCraft transitions).
- CSS loop ambient: breathing mascot, waveform, blink, focus aura.
- Semua animasi menghormati `prefers-reduced-motion` (sudah ada di prototype — pertahankan).

## Onboard state (Collection 3 — 114 variables)

Ini **state machine UI onboarding** di FigCraft (chip aktif = `bg #30353d`, teks `#a7adb8`, dst.). Di React, jangan replikasi 114 var — implement sebagai state `selectedTags: string[]`, token warnanya sudah tercakup di atas.
