# Spec 11 · Notch Modes (minimized / compact)

> Sumber: live design `lumi-reorg-live` — frame **50–55 (Compact)** dan **60–65 (Minimized)**.
> Menggantikan asumsi lama "closed 200×32". Dipakai saat panel tertutup.

## State & ukuran

| State | Ukuran | Isi |
|---|---|---|
| **minimized** (default saat panel tertutup) | **200 × 34** | mascot saja + due dot bila ada deadline malam ini |
| **compact** (hover pada minimized) | **420 × 42** | mascot + satu baris konteks (title + sub) + aksi opsional |
| listening (hold) | 420 × 120 | press & hold → waveform (spec 01) |
| panel terbuka | 460 × 740 | panel penuh (spec 03–08) |

Interaksi (dari FigCraft: `mouseEnter → setVariable`, `mouseDown → Listening`, `onClick → screen`):

```
minimized ──hover──▶ compact
compact   ──leave──▶ minimized
minimized/compact ──click──▶ buka panel (layar konteks terakhir)
minimized/compact ──hold──▶ listening ──release──▶ panel
```

## Isi compact per konteks

| Screen | title | sub | aksi |
|---|---|---|---|
| home · today | `Lumi · Tue 2 Dec` | `3 things · 1 due 23:59` | — |
| home · tasks | `Lumi · assignments` | `N open · 1 due tonight` | — |
| home · calendar | `Lumi · calendar` | `Tuesday, 2 December` | — |
| ask | `Lumi · ask anything` | `about the day, or what's on screen` | — |
| answer | `Lumi · screen` | `CS204 · lab3.py · line 40` | — |
| focus | `Focus · 25:00 left` | `CS204 · BFS lab 3` | Pause |
| buddy | `Andi · same course, same hobby` | `Thursday 19:00 · 45 min` | Book |
| session | `Thursday 19:00 · 3 in` | task | — |
| done | `N of 3 done` | `M left for tomorrow` | — |

Due dot muncul di compact (inline) dan minimized selama masih ada task due malam itu.

## Tokens

Dari collection **Notch** di live design:

```css
--notch-bg: #050608;      --notch-text: #f5f6f8;
--notch-muted: #9aa0ab;   --notch-ink: #161917;  --notch-cover: #15171b;
--accent-amber: #f5b84b;  --accent-orange: #e89e7a; --accent-lilac: #b7aee0;
--accent-sage: #a8c8b4;   --accent-blue: #a6c1e3;   --accent-clay: #e5675a;
```

## Acceptance criteria

- [x] Panel tertutup → notch minimized 200×34 (mascot + due dot).
- [x] Hover minimized → compact 420×42 dengan title/sub sesuai konteks; leave → minimized.
- [x] Klik membuka panel; hold tetap masuk listening; aksi Pause/Book tidak memicu hold.
- [x] Token notch/* + accent/* terpasang (bukan hardcode).
- [x] Window overlay ikut resize (idle 200×34 ↔ compact 420×42) — `PANEL_SIZES`.
- [x] Verifikasi browser: hover/leave mengubah lebar 200 ↔ 420 tanpa reload.

## Out of scope

- Compact/minimized untuk Spotify, Chat, Calendar-connect (modul belum dibangun — backlog).
- Varian minimized per konteks (desain 60–65 identik: mascot saja).
