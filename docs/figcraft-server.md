# FigCraft collaboration server (Lumi)

This is the **real FigCraft WSS server** for editing `design/bob.figcraft` together. It is separate from the interactive web prototype in `src/`.

FigCraft has no macOS build of `figcraft-server` in its releases, so this repo builds the server from the current source and exposes it through a Cloudflare quick tunnel (clean `wss://` URL, no account, no warning page).

## Live server on alhadad.dev

A permanent server is already deployed on the `alhadad.dev` VPS:

- WSS: **`wss://alhadad.dev/figcraft/`**
- Service: `systemctl status figcraft-server` (`/usr/local/bin/figcraft-server`, data in `/var/lib/figcraft-server`)
- Caddy: `handle_path /figcraft/*` → `127.0.0.1:47900`
- Current file: **lumi-reorg-live** (`f139b77f24f85796`); join link is in `.run/figcraft-alhadad-links-v2.txt`

The local scripts below are the dev/fallback path; the permanent server is the one to share.

## Start it

```bash
scripts/figcraft-server-online.sh
```

First run clones and builds `figcraft-server` (Rust; takes a few minutes). Then it:

1. opens a WSS tunnel,
2. starts `figcraft-server` with `public_url` set to that tunnel,
3. publishes `design/bob.figcraft` as **Lumi**,
4. prints the WSS address, the edit link and the view link.

## Join from FigCraft

1. Open FigCraft.
2. **File ▸ Join live session…** — or press **⌘K**, type `Join live session`, press Enter.
3. Paste the edit link — either the `figcraft://join?...` link or the `wss://...?file=...&token=...` URL from `.run/figcraft-publish.txt`.

The `wss://` form is the reliable one to paste: macOS sometimes does not hand a `figcraft://` URL to an already-running FigCraft, but the Join dialog accepts the raw WSS link. This was verified end-to-end with the app showing **Lumi – FigCraft** and the server listing **PEOPLE 1**.

Everyone with the **edit link** edits together. The **view link** is read-only. There are no accounts: the link is the access.

## Commands

```bash
scripts/figcraft-server-online.sh   # start, publish, print links
scripts/figcraft-server-url.sh      # print current WSS + links
scripts/figcraft-server-stop.sh     # stop server + tunnel
```

## Files

- data: `.run/figcraft-server-data` (snapshots + logs; survives restarts)
- server key: `.run/figcraft-key.txt` — **keep private**, it can publish and manage every file
- edit link: `.run/figcraft-edit-link.txt`
- view link: `.run/figcraft-view-link.txt`
- logs: `.run/figcraft-server.log`, `.run/figcraft-tunnel.log`
- liveness: `https://<tunnel-host>/healthz`

On a restart the quick-tunnel URL changes, so the script creates new edit/view links. The file itself stays in the data directory.

## Important

- This is a **temporary tunnel**, not a permanent deployment. The Mac must stay awake.
- The server has no accounts and no end-to-end encryption. Anyone with the edit link can edit; the operator (this Mac) can read the files.
- For a permanent URL, deploy the Linux `figcraft-server` binary behind Caddy/nginx on a VPS with a domain. The scripts here are only for the local + tunnel case.
- The server is published as the operator (key), not with an owner token, so it is managed with `figcraft-server` commands rather than the app's **Home ▸ Online** list.
