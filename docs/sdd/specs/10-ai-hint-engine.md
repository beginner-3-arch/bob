# Spec 10 · AI Hint Engine — Hermes Agent lokal per user

> "Hint only — Lumi never writes the solution for you." (seed `data.ts`)
> Runtime: **Hermes Agent berjalan di device tiap user** → isolasi antar user *by construction*, dan chat/persona memory tidak pernah keluar device (privacy brief: *"tasks and chat stay on the device"*).

## Runtime & isolation

- **Hermes Agent = service lokal** (Mac/Windows). Satu instance + satu memory store per device → tidak ada shared state antar user, tidak mungkin cross-leak. Isolasi yang tadinya jadi kerjaan server menjadi gratis.
- **LLM host-owned**: kredensial provider masuk lewat plugin LLM access Hermes — user bisa ganti provider/model (OpenAI-compatible, `chat_completions` mode) tanpa rebuild app. App dan server Lumi **tidak memegang API key LLM**.
- Desktop app memanggil Hermes per-call dengan context terakit (request di bawah).
- **MVP mematikan** fitur Hermes lain (code execution, tools eksternal, self-improving loop) — hanya skill tunggal `Lumi hint` aktif. Latensi rendah, permukaan risiko kecil saat demo.
- Server **tanpa LLM**. `POST /v1/hint` di spec 09 diturunkan jadi fallback opsional.

## Persona assembly — dua lapis

**CORE (fixed — tidak pernah dioverride oleh memory atau adaptive layer):**

> You are Lumi, a quiet study companion for university students. You give ONE hint pointing at the specific line or concept — never the full solution, never corrected code, never grades. Short, warm, specific; never nags, never guilt. Max 60 words.

**ADAPTIVE (per user, dari data lokal device):**

| Sumber | Efek ke jawaban |
|---|---|
| `profile.tags` (hobby) | analogi & contoh memakai dunia user — queue dijelaskan lewat gilir main double 🏸, BFS lewat 📊 |
| `profile.plans` | framing jenis karya (lab report ≠ essay ≠ coding) |
| bahasa pertanyaan | reply ikut bahasa (id → id, en → en) |
| memory Hermes (pola) | kalimat pembuka spesifik ala "Two of three. The third one is the ugly one." |

> Invariant review: **CORE tidak drift**. Yang boleh berbeda per user hanya *cara menjelaskan* — bukan *siapa Luminya* (tone 21 frame FigCraft harus tetap satu karakter).

## Memory policy (tanpa forgetting = bloat)

- Masuk memory Hermes: **pola ringkas** — topik yang sering stuck, waktu defer biasa, preferensi bahasa, jam fokus produktif. Bukan transcript penuh.
- **Tidak pernah masuk**: teks tugas utuh, kode user, nilai, chat Lumi.
- TTL **14 hari** + menu tray **"Clear Lumi memory"**.

## Request (desktop → Hermes, per call)

```json
{
  "question": "why is my queue empty?",
  "task": { "course": "CS204", "title": "BFS lab 3", "topic": "BFS", "due": "23:59" },
  "screen": {
    "source": "seed-editor | file | clipboard",
    "file_name": "lab3.py",
    "language": "python",
    "content_range": { "start_line": 30, "end_line": 50, "text": "…" }
  },
  "day": { "open_count": 3, "due_tonight": 1 },
  "persona": { "tags": ["🏸 Badminton"], "plans": ["🧪 Lab reports"], "lang": "id" }
}
```

`screen.content_range`: maksimal ~40 baris di sekitar kursor. MVP: editor seed / file picker. Stretch: accessibility API.

## Response

```json
{
  "intent": "schedule | assignments | technical | fallback",
  "read": "READING · CS204 · lab3.py · line 40",
  "hint": "You mark the node visited before enqueuing it — by the time it reaches the front, its neighbours are already skipped. Mark it on pop, line 40.",
  "line": 40,
  "actions": ["focus", "buddy"],
  "switch_tab": "calendar | tasks | null"
}
```

`hint` ≤ 60 kata, reveal typewriter di client; `intent` menentukan rute (spec 05).

## Guardrail — validasi di desktop, sebelum render

(Diambil dari kontrak lama; berpindah dari server ke app karena trust boundary tetap sama: kode kita yang berjalan.)

1. Output tidak boleh berisi blok kode > 3 baris → retry ×1.
2. Tidak boleh berisi "solution:", "here's the fix", atau jawaban lengkap assignment → retry ×1.
3. Pertanyaan teknis + `screen` ada → `hint` wajib menyebut `line`.
4. Bahasa reply = bahasa pertanyaan.

## Fallback chain (produksi)

1. Hermes lokal (primary).
2. Guardrail retry ×1.
3. **Couldn't answer** (`providerError`): pertanyaan disimpan, user bisa Try again / Ask differently. Tidak ada jawaban karangan.

## Metrik

Log per-call lokal (device): `intent`, `latency`, `retry_count`, `hint_taken` (dikirim saat user start fokus dari answer). Tidak ada konten yang keluar.

## Acceptance criteria

- [ ] Hint BFS line 40 dari Hermes lokal; ≤60 kata; tanpa blok kode >3 baris (guardrail aktif di app).
- [ ] **Persona adaptive terlihat**: bahasa ikut pertanyaan; user dengan tag 🏸 Badminton mendapat analogi badminton di hint — beda dari user tag 📊 Graphs.
- [ ] **CORE tidak drift**: persona check — output tidak pernah bernada guilt/streak meski memory sudah penuh pola.
- [ ] **Isolasi dua user**: dua profile/device tidak saling melihat context/memory (uji manual dua config).
- [ ] Memory: "Clear Lumi memory" dari tray bekerja; TTL 14 hari; spot check store Hermes tidak berisi teks tugas utuh.
- [ ] Hermes tidak jalan / gagal → fallback seed; demo `--scripted` mengembalikan copy seed persis prototype.
- [ ] API key LLM hanya di config Hermes lokal; app Lumi & server tidak memegang kredensial.

## Catatan implementasi P4 (7 Des 2026)

- **HTTP di Rust** (`llm_chat` via reqwest), bukan fetch webview: WKWebView/ATS memblokir HTTP ke `127.0.0.1`; key tidak menyeberang ke JS.
- **Memory MVP = app SQLite** (`hint_memory`, migration 002, TTL 14 hari, cap 50, tray "Clear Lumi memory"). Alasan: hint tetap jalan tanpa runtime Hermes; saat Hermes tersedia, layer memory dapat dipindah ke runtime-nya tanpa mengubah kontrak request.
- **Config host-owned**: `llm.json` di app config dir atau env `LLM_BASE_URL/LLM_MODEL/LLM_API_KEY/LLM_SCRIPTED`; `scripted:true` memaksa seed.
- **Verifikasi dev**: `scripts/mock-hermes.mjs` (OpenAI-compatible mock) + probe boot; jalur provider sudah terbukti (guardrail → source=llm) sebelum runtime Hermes asli dipasang.
- Guardrail dieksekusi di app: ≤60 kata, kode ≤3 baris, larangan "solution/fix", hint teknis wajib menyebut `line`, retry ×1 lalu seed.

## Out of scope

ASR/voice, multi-turn chat panjang, skills self-improving Hermes lain (OFF di MVP), RAG materi kuliah, fine-tuning.
