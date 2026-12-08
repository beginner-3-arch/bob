# Spec 13 · Planner Edge States (tasks & calendar)

> Sumber: live design `lumi-reorg-live` — **27 Task · add**, **27b Task · edit**, **27c Task · first**,
> **04e Calendar · empty**, **05e Tasks · empty**, **32 Calendar · connect**, **32b Calendar · connected**.

## Task form (new / edit)

| Field | Kontrol | Default |
|---|---|---|
| TASK | input satu baris (“What needs doing?”) | kosong |
| COURSE | chip `CS204 · Stats · Writing · Other` | CS204 |
| DUE | chip `Tonight · Tomorrow · Friday · Pick date` (+ date input) | Tonight |
| HOW HEAVY | chip `Light · Medium · Heavy` | Medium |

- Judul wajib; `Pick date` wajib memilih tanggal sebelum simpan.
- Title/sub layar: `NEW TASK · one line is enough` / `EDIT TASK · change it, then save`.
- Simpan: `Add task` / `Save task` → kembali ke **Tasks**, toast singkat; Cancel kembali tanpa perubahan.
- Persist: `saveTask` (INSERT … ON CONFLICT id DO UPDATE); `weight` di migration **004**.
- Entry: `+ Add task` di header Tasks; `Edit` pada baris task yang belum selesai.

## Tasks empty (05e)

- `ASSIGNMENTS · nothing yet`
- OPEN · 0 → “No tasks yet” / “Add one and Lumi plans your evening around it.” + CTA **Add your first task**
- DONE · 0 → “Finished tasks show up here.”
- THIS WEEK → “Your week fills in as you add tasks.”

## Calendar empty + connect (04e / 32 / 32b)

- Belum terhubung: `TUE 2 DEC · NOTHING CONNECTED`, copy “No classes imported yet.”, CTA **Connect calendar**.
- Connect screen: `CONNECT CALENDAR · read-only · class and exam times`; WHAT LUMI READS
  (classes/exam only · never edits · titles stay on Mac · disconnect in Settings); provider list
  (Google Calendar / Outlook / Apple Calendar) — MVP mock, pilih provider langsung “connected”.
- Connected screen: `CALENDAR CONNECTED · Google Calendar · read-only`; FOUND THIS WEEK
  (CS204 lab Tue 10:00 · STAT210 lecture Wed 14:00 · WRIT101 seminar Thu 09:00 · +2 more);
  “Lumi now plans around your classes.”; Done → Calendar, Disconnect → connect screen.
- Flag lokal: `settings.calendar_connected` (`"1"/"0"`); Calendar tab menampilkan badge
  “Google Calendar · read-only” + tombol Disconnect. Settings → YOUR DATA → Calendar row.

## Acceptance criteria

- [x] `+ Add task` membuka form; simpan menambah baris Tasks (persist SQLite); validasi judul/date.
- [x] `Edit` mengubah task (judul/course/due/weight) dan tersimpan.
- [x] Tasks kosong menampilkan empty state + CTA add.
- [x] Calendar belum connected menampilkan empty state + CTA; connect → connected → Calendar badge + Disconnect.
- [x] Toggle state kalender persist (`settings`) dan bertahan restart.
- [x] Layar form/connect tanpa tab & composer (fokus).
- [x] Verifikasi Playwright: add task (“Other · Read ch. 7”), edit → “Read ch. 8”, calendar connect → badge + toast.

## Out of scope

- OAuth/ICS nyata, recurring events, drag-drop reschedule, task delete (backlog).
