# Lumi — Hackathon MVP

> Study companion app · Tauri 2 + React · AI: local LLM via Hermes/Ollama · Backend: matching + async + huddle

## Monorepo layout

```
lumi/
  apps/
    desktop/          # Tauri 2 app (React frontend + Rust backend)
    server/           # Hono REST API (profiles, matching, huddle)
    hermes-skill/     # Local LLM skill config (host-owned, not committed)
  packages/
    tokens/           # Design tokens (CSS variables + TS constants)
    ui/               # Shared React components
  docs/
    sdd/              # Spec-Driven Development docs
```

## Quick start

### Prerequisites

- **Node.js** ≥ 20
- **Rust** + **Cargo** (install from <https://rustup.rs>)
- `npm install -g @tauri-apps/cli@2`

### Install

```bash
npm install
```

### Dev

```bash
# Start both desktop (Tauri dev) and server in parallel
npm run dev

# Or separately:
npm run dev:desktop   # Vite dev server on :1420 + Tauri window
npm run dev:server    # Hono server on :3001
```

### Build

```bash
npm run build
```

## Spec 01 — Shell Overlay (implemented)

The overlay window is:
- **Transparent, frameless, always-on-top**, skip-taskbar, top-center
- **macOS**: square top edge mates with the notch (200×34 collapsed)
- **Windows**: 8px offset from top (pill style)

State machine:
```
minimized ──hover──▶ compact
minimized/compact ──hold──▶ listening ──release──▶ panel
minimized/compact ──click──▶ panel
panel ──Esc──▶ minimized
Ctrl+Shift+Space  →  toggle panel (global shortcut)
```

Window sizes:

| State       | Width | Height |
|-------------|------:|-------:|
| minimized   |   200 |     34 |
| compact     |   420 |     42 |
| listening   |   420 |    120 |
| panel       |   780 |    344 |
| onboarding  |   640 |    760 |

## LLM / Hermes

See [`apps/hermes-skill/README.md`](apps/hermes-skill/README.md).
No LLM keys in this repo. Configure locally via `llm.json` or env vars.

## SDD docs

See [`docs/sdd/README.md`](docs/sdd/README.md) for the full spec-driven development index.
