/**
 * Lumi Server — Hono (Node.js)
 * Spec 09: REST API — profiles, match-requests, matches, async questions, huddle
 *
 * Storage: in-memory Map (restart = reset; sufficient for demo/hackathon).
 * Production: swap to SQLite/Postgres with the same route signatures.
 */
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { v4 as uuidv4 } from "uuid";

const app = new Hono();

// ── Middleware ────────────────────────────────────────────────
app.use("*", logger());
app.use("*", cors({ origin: "*" }));

// ── In-memory storage ─────────────────────────────────────────
const profiles       = new Map(); // id → profile
const matchRequests  = new Map(); // id → request
const matches        = new Map(); // id → match
const questions      = new Map(); // id → question
const huddleRooms    = new Map(); // id → room
const presence       = new Map(); // roomId → Set<profileId>
const instantOnline  = new Map(); // `${course_code}::${topic}` → Map<profileId, lastSeenMs>

const INSTANT_WINDOW_MS = 30 * 60_000;
const INSTANT_THRESHOLD = 3;

function topicKey(courseCode, topic) {
  return `${courseCode ?? ""}::${topic ?? ""}`;
}

function getInstantCount(courseCode, topic) {
  const bucket = instantOnline.get(topicKey(courseCode, topic));
  if (!bucket) return 0;
  const cutoff = Date.now() - INSTANT_WINDOW_MS;
  for (const [pid, ts] of bucket) {
    if (ts < cutoff) bucket.delete(pid);
  }
  return bucket.size;
}

function touchInstantPresence(courseCode, topic, profileId) {
  if (!profileId) return;
  const key = topicKey(courseCode, topic);
  let bucket = instantOnline.get(key);
  if (!bucket) {
    bucket = new Map();
    instantOnline.set(key, bucket);
  }
  bucket.set(profileId, Date.now());
}

// ── Seed 30 anonymous students + Andi (spec 07/09) ────────────
function seedDemoData() {
  const hobbies = ["badminton", "coffee", "lo-fi", "running", "gaming"];
  for (let i = 1; i <= 30; i++) {
    const id = `seed-student-${i}`;
    profiles.set(id, {
      id,
      course_code: "CS204",
      hobby_tag: hobbies[(i - 1) % hobbies.length],
      first_name: null,
      availability_slot: "thursday-19:00",
      created_at: new Date().toISOString(),
    });
  }

  // Seed Andi — free Thursday 19:00, CS204 + badminton
  profiles.set("andi-seed", {
    id: "andi-seed",
    course_code: "CS204",
    hobby_tag: "badminton",
    first_name: "Andi",
    availability_slot: "thursday-19:00",
    created_at: new Date().toISOString(),
  });

  ensureAndiOpenRequest();
}

function ensureAndiOpenRequest() {
  const hasOpen = [...matchRequests.values()].some(
    (r) => r.profile_id === "andi-seed" && r.status === "open"
  );
  if (hasOpen) return;
  const id = `andi-req-${uuidv4().slice(0, 8)}`;
  matchRequests.set(id, {
    id,
    profile_id: "andi-seed",
    course_code: "CS204",
    topic: "BFS lab 3",
    hobby_tag: "badminton",
    mode: "scheduled",
    status: "open",
    created_at: new Date().toISOString(),
  });
}

seedDemoData();

// ── Health ────────────────────────────────────────────────────
app.get("/", (c) => c.json({ service: "lumi-server", status: "ok" }));
app.get("/health", (c) => c.json({ ok: true }));

// ── Profiles — POST /v1/profiles ──────────────────────────────
app.post("/v1/profiles", async (c) => {
  const body = await c.req.json();
  const id = body.anon_id ?? uuidv4();
  const existing = profiles.get(id);
  if (existing) {
    return c.json({ id: existing.id }, 200);
  }
  const profile = {
    id,
    course_code: body.course_code ?? "",
    hobby_tag:   body.hobby_tag   ?? "",
    first_name:  null,              // revealed only after mutual accept
    availability_slot: body.availability_slot ?? "thursday-19:00",
    created_at: new Date().toISOString(),
  };
  profiles.set(id, profile);
  return c.json({ id }, 201);
});

app.get("/v1/profiles/:id", (c) => {
  const p = profiles.get(c.req.param("id"));
  if (!p) return c.json({ error: "not found" }, 404);
  // Never expose first_name unless matched
  const { first_name: _, ...safe } = p;
  return c.json(safe);
});

// ── Instant availability — GET /v1/match-requests/instant ─────
app.get("/v1/match-requests/instant", (c) => {
  const courseCode = c.req.query("course_code") ?? "";
  const topic = c.req.query("topic") ?? "";
  const count = getInstantCount(courseCode, topic);
  return c.json({
    count,
    available: count >= INSTANT_THRESHOLD,
  });
});

// ── Match requests — POST /v1/match-requests ──────────────────
app.post("/v1/match-requests", async (c) => {
  const body = await c.req.json();
  const profileId = body.profile_id ?? body.anon_id;
  const mode = body.mode ?? "scheduled"; // scheduled | async | instant
  const courseCode = body.course_code ?? "";
  const topic = body.topic ?? "";
  const hobbyTag = body.hobby_tag ?? "";

  if (mode === "instant") {
    touchInstantPresence(courseCode, topic, profileId);
    const count = getInstantCount(courseCode, topic);
    if (count < INSTANT_THRESHOLD) {
      // Spec 09: <3 online -> empty offers, no error message
      return c.json({ id: null, match_id: null, offers: [], instant_count: count }, 200);
    }
  }

  const id = uuidv4();
  const req = {
    id,
    profile_id:  profileId,
    course_code: courseCode,
    topic,
    hobby_tag:   hobbyTag,
    mode,
    status:      "open",
    created_at:  new Date().toISOString(),
  };
  matchRequests.set(id, req);

  if (mode === "async") {
    return c.json({ id, match_id: null, offers: [] }, 201);
  }

  // Try to find a match immediately: same course + same hobby first, then fallback to same course
  let matchedEntry = null;
  for (const entry of matchRequests) {
    const [otherId, other] = entry;
    if (
      otherId !== id &&
      other.status === "open" &&
      other.profile_id !== req.profile_id &&
      other.course_code === req.course_code &&
      other.hobby_tag === req.hobby_tag
    ) {
      matchedEntry = entry;
      break;
    }
  }
  if (!matchedEntry) {
    for (const entry of matchRequests) {
      const [otherId, other] = entry;
      if (
        otherId !== id &&
        other.status === "open" &&
        other.profile_id !== req.profile_id &&
        other.course_code === req.course_code
      ) {
        matchedEntry = entry;
        break;
      }
    }
  }

  if (matchedEntry) {
    const [otherId, other] = matchedEntry;
    const matchId = uuidv4();
    const match = {
      id: matchId,
      request_id_a: id,
      request_id_b: otherId,
      slot: mode === "instant" ? "now" : nextThursday19(),
      status: "proposed",
      created_at: new Date().toISOString(),
    };
    matches.set(matchId, match);
    matchRequests.set(id, { ...req, status: "matched" });
    matchRequests.set(otherId, { ...other, status: "matched" });
    if (other.profile_id === "andi-seed") {
      ensureAndiOpenRequest();
    }
    return c.json({ id, match_id: matchId, offers: [match] }, 201);
  }

  return c.json({ id, match_id: null, offers: [] }, 201);
});

// ── Matches — GET/POST /v1/matches ────────────────────────────
app.get("/v1/matches", (c) => {
  const profileId = c.req.query("profile_id");
  const all = [...matches.values()].filter((m) => {
    if (!profileId) return true;
    const reqA = matchRequests.get(m.request_id_a);
    const reqB = matchRequests.get(m.request_id_b);
    return reqA?.profile_id === profileId || reqB?.profile_id === profileId;
  });
  return c.json(all);
});

app.get("/v1/matches/:id", (c) => {
  const match = matches.get(c.req.param("id"));
  if (!match) return c.json({ error: "not found" }, 404);
  return c.json(match);
});

app.post("/v1/matches/:id/accept", async (c) => {
  const match = matches.get(c.req.param("id"));
  if (!match) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  const profileId = body.profile_id ?? body.anon_id;

  const reqA = matchRequests.get(match.request_id_a);
  const reqB = matchRequests.get(match.request_id_b);
  const isA = reqA?.profile_id === profileId;
  const isB = reqB?.profile_id === profileId;

  if (!isA && !isB) return c.json({ error: "not a participant" }, 403);

  const newStatus =
    (isA && match.status === "accepted_b") ||
    (isB && match.status === "accepted_a")
      ? "live"
      : isA ? "accepted_a" : "accepted_b";

  const updated = { ...match, status: newStatus };

  // Reveal first names only on mutual accept
  if (newStatus === "live") {
    const profA = profiles.get(reqA?.profile_id);
    const profB = profiles.get(reqB?.profile_id);
    updated.name_a = profA?.first_name ?? "Study buddy";
    updated.name_b = profB?.first_name ?? "Study buddy";
  }

  matches.set(match.id, updated);

  // Bot auto-accept for demo peer (Andi) after a short delay so single-side accept stays unrevealed
  if (newStatus !== "live" && (reqB?.profile_id === "andi-seed" || reqA?.profile_id === "andi-seed")) {
    setTimeout(() => {
      const current = matches.get(match.id);
      if (!current || (current.status !== "accepted_a" && current.status !== "accepted_b")) return;
      const profA = profiles.get(reqA?.profile_id);
      const profB = profiles.get(reqB?.profile_id);
      matches.set(match.id, {
        ...current,
        status: "live",
        name_a: profA?.first_name ?? "You",
        name_b: profB?.first_name ?? "Andi",
      });
    }, 1000);
  }

  return c.json(updated);
});

app.post("/v1/matches/:id/decline", async (c) => {
  const match = matches.get(c.req.param("id"));
  if (!match) return c.json({ error: "not found" }, 404);
  matches.set(match.id, { ...match, status: "declined" });
  return c.json({ ok: true });
});

app.post("/v1/matches/:id/report", async (c) => {
  const match = matches.get(c.req.param("id"));
  if (!match) return c.json({ error: "not found" }, 404);
  matches.set(match.id, { ...match, status: "reported" });
  return c.json({ ok: true });
});

// ── Async questions — POST /v1/questions ──────────────────────
app.post("/v1/questions", async (c) => {
  const body = await c.req.json();
  const id = uuidv4();
  const q = {
    id,
    match_id:      body.match_id ?? null,
    profile_id:    body.profile_id,
    course_code:   body.course_code,
    topic:         body.topic ?? "",
    question_text: body.question_text,
    answer_text:   null,
    answered_at:   null,
    answered_by:   null,
    created_at:    new Date().toISOString(),
  };
  questions.set(id, q);
  return c.json({ id }, 201);
});

app.get("/v1/questions", (c) => {
  const helper    = c.req.query("helper");
  const profileId = c.req.query("profile_id");
  const all = [...questions.values()].filter((q) => {
    if (helper) return q.answer_text === null;
    if (profileId) return q.profile_id === profileId;
    return true;
  });
  return c.json(all);
});

app.post("/v1/questions/:id/answer", async (c) => {
  const q = questions.get(c.req.param("id"));
  if (!q) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  const updated = {
    ...q,
    answer_text: body.answer_text,
    answered_at: new Date().toISOString(),
    answered_by: body.helper_id,
  };
  questions.set(q.id, updated);
  return c.json(updated);
});

// ── Huddle rooms — POST /v1/rooms ─────────────────────────────
app.post("/v1/rooms", async (c) => {
  const body = await c.req.json();
  const id = uuidv4();
  const room = {
    id,
    slot:        body.slot ?? nextThursday19(),
    course_code: body.course_code,
    topic:       body.topic ?? "",
    max_n:       3,
    status:      "open",
    code_pad:    "",
    line_point:  null,
    timer_end:   null,
    created_at:  new Date().toISOString(),
  };
  huddleRooms.set(id, room);
  presence.set(id, new Set());
  return c.json({ id }, 201);
});

app.get("/v1/rooms/:id", (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  const members = [...(presence.get(room.id) ?? [])];
  return c.json({ ...room, members });
});

app.post("/v1/rooms/:id/join", async (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  const p = presence.get(room.id) ?? new Set();
  p.add(body.profile_id);
  presence.set(room.id, p);
  if (!room.timer_end) {
    const end = new Date(Date.now() + 45 * 60_000).toISOString();
    huddleRooms.set(room.id, { ...room, timer_end: end });
  }
  return c.json({ members: [...p] });
});

app.post("/v1/rooms/:id/pad", async (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  const updated = { ...room, code_pad: body.content, updated_by: body.profile_id };
  huddleRooms.set(room.id, updated);
  return c.json({ ok: true });
});

app.post("/v1/rooms/:id/point", async (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  huddleRooms.set(room.id, { ...room, line_point: body.line });
  return c.json({ ok: true });
});

app.post("/v1/rooms/:id/end", async (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  huddleRooms.set(room.id, { ...room, status: "done" });
  return c.json({ ok: true });
});

// ── Helper web UI (spec 08) ───────────────────────────────────
app.get("/helper", (c) => {
  return c.html(HELPER_HTML);
});

// ── Util ──────────────────────────────────────────────────────
function nextThursday19() {
  const now = new Date();
  const day = now.getDay(); // 0=Sun … 6=Sat; 4=Thu
  const daysUntilThursday = (4 - day + 7) % 7 || 7;
  const thu = new Date(now);
  thu.setDate(now.getDate() + daysUntilThursday);
  thu.setHours(19, 0, 0, 0);
  return thu.toISOString();
}

// ── Helper HTML (single-page, no build) ───────────────────────
const HELPER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lumi — Helper</title>
<style>
  body { font-family: system-ui; background:#0f1114; color:#f6f1e7; padding:24px; max-width:600px; margin:auto; }
  h1 { font-size:20px; margin-bottom:16px; }
  .card { background:#1c1f24; border-radius:12px; padding:16px; margin-bottom:12px; }
  .q { font-size:14px; margin-bottom:8px; color:#a7adb8; }
  textarea { width:100%; background:#262a31; border:none; border-radius:8px; color:#f6f1e7; padding:8px; font-size:14px; resize:vertical; min-height:80px; }
  button { margin-top:8px; background:#f5b84b; color:#0f1114; font-weight:700; border:none; border-radius:8px; padding:8px 16px; cursor:pointer; }
  button:hover { background:#f9cf7e; }
  #status { font-size:12px; color:#9dbf9e; margin-top:4px; }
</style>
</head>
<body>
<h1>🪔 Lumi — Helper inbox</h1>
<div id="questions"><p style="color:#6b717c">Loading…</p></div>
<script>
async function load() {
  const r = await fetch('/v1/questions?helper=1');
  const qs = await r.json();
  const el = document.getElementById('questions');
  if (!qs.length) { el.innerHTML='<p style="color:#6b717c">No pending questions.</p>'; return; }
  el.innerHTML = qs.map(q => \`
    <div class="card" id="q-\${q.id}">
      <div class="q">\${q.course_code} · \${q.topic}</div>
      <div style="font-size:15px;margin-bottom:8px">\${q.question_text}</div>
      <textarea placeholder="Your answer…" id="ans-\${q.id}"></textarea>
      <button onclick="answer('\${q.id}')">Send answer</button>
      <div id="status-\${q.id}"></div>
    </div>
  \`).join('');
}
async function answer(id) {
  const text = document.getElementById('ans-'+id).value.trim();
  if (!text) return;
  await fetch('/v1/questions/'+id+'/answer', {
    method:'POST', headers:{'content-type':'application/json'},
    body: JSON.stringify({ answer_text: text, helper_id: 'helper-web' })
  });
  document.getElementById('status-'+id).textContent = '✓ Sent';
  setTimeout(load, 800);
}
load();
setInterval(load, 10000);
</script>
</body>
</html>`;

// ── Start server ──────────────────────────────────────────────
const PORT = parseInt(process.env.PORT ?? "3001", 10);
serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`lumi-server listening on http://localhost:${info.port}`);
});
