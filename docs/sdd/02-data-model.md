# 02 · Data Model

> Dua dunia: **lokal (device-only)** dan **server (minimum)**. Garis batasnya adalah privacy brief: task text & chat tidak pernah keluar device.

## LOKAL (SQLite / device-only)

### `profile`
| Field | Tipe | Catatan |
|---|---|---|
| id | uuid | dibuat saat onboarding, **anon** |
| course_code | text | mis. `CS204` — satu-satunya identitas akademik yang keluar device |
| tags | text[] | 0–2 dari 15 chip kecamatan (`🏸 Badminton`, `📊 Graphs`, …) |
| plans | text[] | chip tipe karya (`🖥 Coding`, `🧪 Lab reports`, …) |
| quiet_start / quiet_end | text | default 21:00–23:00 |
| onboarded_at | datetime | setelah step 00f Book |

### `task`
| Field | Tipe | Catatan |
|---|---|---|
| id | uuid | pengganti union `"cs204"\|"stats"\|…` di prototype |
| course | text | |
| title | text | **device-only** |
| due_at | datetime? | null = tidak ada deadline |
| state | `open \| focus \| done \| deferred` | `deferred` roll diam-diam ke besok (F4) |
| planned_day | date | tanggal rencana; max **3 open per hari** |
| topic | text | label pendek yang *boleh* keluar (mis. `BFS`) — untuk match & hint |
| sort | int | urutan Today |

Bisnis rule: `planned_day = today AND state = open` maksimal 3. Overflow → saran defer, bukan backlog.

### `focus_session`
| Field | Tipe |
|---|---|
| id, task_id | uuid |
| duration_min | int (25 / 50 / 75 — sesuai `setVariable` FigCraft) |
| started_at, ended_at | datetime |
| status | `running \| paused \| finished \| aborted_gently` |

### `checkin`
| Field | Tipe |
|---|---|
| session_id | uuid |
| answer | `done \| stuck \| break \| ignored` |
| hint_taken | bool | true jika memakai hint LLM |
| asked_buddy | bool | |

### `day_record`
| Field | Tipe |
|---|---|
| date | date |
| closed_count, open_count | int — untuk layar Done "2 of 3", **bisa diubah manual** (tap circle) |
| felt_less_alone | 1–5? | dikirim hanya jika user isi (metrik brief) |

## SERVER (backend, minimum data)

### `profiles`
| Field | Tipe |
|---|---|
| id (anon uuid), course_code, hobby_tag, first_name?, availability_slot | |

`first_name` NULL sampai match di-accept kedua pihak.

### `match_requests`
| Field | Tipe |
|---|---|
| id, profile_id, course_code, topic, hobby_tag | |
| mode | `scheduled \| async \| instant` | instant hanya aktif jika ≥3 orang di task sama malam itu (F2) |
| status | `open \| matched \| expired` | |

### `matches`
| Field | Tipe |
|---|---|
| id, request_id_a, request_id_b | |
| slot | datetime | default Kamis 19:00 (scheduled) |
| status | `proposed \| accepted_a \| accepted_b \| live \| done \| declined` | nama depan baru terungkap saat `accepted_a && accepted_b` |

### `async_questions`
| Field | Tipe |
|---|---|
| id, match_id?, profile_id, course_code, topic, question_text | teks pertanyaan **boleh** keluar — ditulis user untuk helper, bukan teks tugas |
| answer_text?, answered_at?, answered_by | |

### `huddle_rooms` / `huddle_presence`
| Field | Tipe |
|---|---|
| room: id, slot, course_code, topic, max_n=3, status | |
| presence: room_id, profile_id, joined_at | |
| messages: room_id, profile_id, body, at | |
| code_pad: room_id, content, updated_by, updated_at | satu buffer teks bersama |

## Relasi kunci

```
task (lokal) 1─n focus_session 1─1 checkin
task (lokal) ──topic──▶ match_request (server) ──▶ match ──▶ huddle_room
async_question ◀── dijawab oleh ── helper (profiles)
day_record: agregat harian lokal, tanpa relasi chat
```

## Perubahan dari prototype

| Prototype (`src/lib/`) | SDD |
|---|---|
| `TaskId` union literal | `uuid` + seed memetakan `cs204→uuid` agar demo tetap koheren |
| `SCREEN_CLOCK` hardcode | jam nyata; **demo mode** (`--seeded-day`) membekukan cerita Selasa 21:40 |
| `ASK_ANSWERS` map statis | keluaran `hint-engine` (spec 10) |
| `BUDDY` singleton | hasil query `GET /matches` |
| `BEATS` demo rail | tetap ada sebagai dev overlay (`g`), tidak ikut build produksi |
