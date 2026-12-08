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

// ── In-memory chat & SSE per room ─────────────────────────────
const roomChats = new Map();       // roomId → Array<{name,body,ts}>
const roomSubscribers = new Map(); // roomId → Set<ReadableStreamDefaultController>
const sseEncoder = new TextEncoder();

const DEFAULT_BFS_PAD = [
  "// CS204 · BFS Lab 3",
  "// Shared code pad — edit freely",
  "",
  "function buildGraph() {",
  "  return {",
  "    A: ['B', 'C'],",
  "    B: ['A', 'D', 'E'],",
  "    C: ['A', 'F'],",
  "    D: ['B'],",
  "    E: ['B', 'F'],",
  "    F: ['C', 'E'],",
  "  };",
  "}",
  "",
  "function bfs(graph, start) {",
  "  if (!graph[start]) return [];",
  "  const visited = new Set([start]);",
  "  const queue = [start];",
  "  const order = [];",
  "",
  "  while (queue.length > 0) {",
  "    const node = queue.shift();",
  "    order.push(node);",
  "    console.log('Visit:', node);",
  "",
  "    const neighbors = graph[node] || [];",
  "    for (const neighbor of neighbors) {",
  "      // Check whether neighbor is already visited",
  "      if (visited.has(neighbor)) {",
  "        continue;",
  "      }",
  "      visited.add(neighbor);",
  "      queue.push(neighbor);",
  "    }",
  "  }",
  "  return order;",
  "}",
  "",
  "const graph = buildGraph();",
  "const result = bfs(graph, 'A'); // line 40: mark visited on pop vs enqueue",
  "console.log('BFS order:', result);",
  "// Expected: A, B, C, D, E, F",
  "// Check line 40 if D appears out of order",
].join("\n");

function buildRoomState(room) {
  const pMap = presence.get(room.id) ?? new Map();
  const members = [...pMap.keys()];
  const messages = roomChats.get(room.id) ?? [];
  const remaining = room.timer_end
    ? Math.max(0, Math.round((new Date(room.timer_end).getTime() - Date.now()) / 1000))
    : 45 * 60;
  const ended = room.ended || remaining === 0;
  if (!room.ended && remaining === 0) {
    huddleRooms.set(room.id, { ...room, ended: true });
  }
  return {
    id: room.id,
    course_code: room.course_code,
    topic: room.topic,
    members,
    pad: room.code_pad,
    pad_rev: room.pad_rev ?? 0,
    updated_by: room.updated_by ?? null,
    line: room.line_point,
    quote: room.line_quote,
    messages,
    remaining_seconds: remaining,
    ended,
  };
}

function broadcastRoomState(roomId) {
  const subs = roomSubscribers.get(roomId);
  if (!subs || subs.size === 0) return;
  const room = huddleRooms.get(roomId);
  if (!room) return;
  const payload = sseEncoder.encode(`data: ${JSON.stringify(buildRoomState(room))}\n\n`);
  for (const ctrl of [...subs]) {
    try {
      ctrl.enqueue(payload);
    } catch {
      subs.delete(ctrl);
    }
  }
}

// ── Huddle rooms — GET/POST /v1/rooms ─────────────────────────
app.get("/v1/rooms", (c) => {
  const openRooms = [...huddleRooms.values()]
    .filter((r) => !r.ended)
    .map((r) => {
      const pMap = presence.get(r.id) ?? new Map();
      return {
        id: r.id,
        course_code: r.course_code,
        topic: r.topic,
        members: [...pMap.keys()],
        created_at: r.created_at,
      };
    });
  return c.json(openRooms);
});

app.post("/v1/rooms", async (c) => {
  const body = await c.req.json();
  const id = uuidv4();
  const room = {
    id,
    slot:        body.slot ?? nextThursday19(),
    course_code: body.course_code ?? "CS204",
    topic:       body.topic ?? "BFS lab 3",
    max_n:       3,
    status:      "open",
    code_pad:    DEFAULT_BFS_PAD,
    pad_rev:     0,
    updated_by:  null,
    line_point:  null,
    line_quote:  null,
    timer_end:   new Date(Date.now() + 45 * 60_000).toISOString(),
    ended:       false,
    created_at:  new Date().toISOString(),
  };
  huddleRooms.set(id, room);
  presence.set(id, new Map()); // name → joined_at
  roomChats.set(id, []);

  // Demo: 3 participants (Rina, Andi, Maya) so 3 initials render synchronously
  const pMap = presence.get(id);
  for (const name of ["Rina", "Andi", "Maya"]) {
    pMap.set(name, new Date().toISOString());
  }

  setTimeout(() => {
    const r = huddleRooms.get(id);
    if (!r || r.ended) return;
    huddleRooms.set(id, {
      ...r,
      line_point: 40,
      line_quote: "Andi: line 40",
    });
    const chat = roomChats.get(id) ?? [];
    chat.push({ name: "Andi", body: "Look at line 40 — that's where BFS skips D!", ts: new Date().toISOString() });
    roomChats.set(id, chat);
    broadcastRoomState(id);
  }, 2500);

  return c.json({ id }, 201);
});

app.get("/v1/rooms/:id", (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  const state = buildRoomState(room);
  return c.json({ ...room, ...state });
});

// GET /v1/rooms/:id/state — full state for polling
app.get("/v1/rooms/:id/state", (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  return c.json(buildRoomState(room));
});

// GET /v1/rooms/:id/events — SSE stream for <300 ms real-time sync
app.get("/v1/rooms/:id/events", (c) => {
  const roomId = c.req.param("id");
  const room = huddleRooms.get(roomId);
  if (!room) return c.json({ error: "not found" }, 404);

  let controllerRef = null;
  let keepAlive = null;

  const stream = new ReadableStream({
    start(controller) {
      controllerRef = controller;
      let subs = roomSubscribers.get(roomId);
      if (!subs) {
        subs = new Set();
        roomSubscribers.set(roomId, subs);
      }
      subs.add(controller);

      // Push initial state immediately
      const current = huddleRooms.get(roomId);
      if (current) {
        controller.enqueue(sseEncoder.encode(`data: ${JSON.stringify(buildRoomState(current))}\n\n`));
      }

      keepAlive = setInterval(() => {
        try {
          controller.enqueue(sseEncoder.encode(": ping\n\n"));
        } catch {
          clearInterval(keepAlive);
          subs.delete(controller);
        }
      }, 15000);
    },
    cancel() {
      if (keepAlive) clearInterval(keepAlive);
      const subs = roomSubscribers.get(roomId);
      if (subs && controllerRef) subs.delete(controllerRef);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "Access-Control-Allow-Origin": "*",
    },
  });
});

app.post("/v1/rooms/:id/join", async (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  const rawName = String(body.name ?? body.profile_id ?? "You").trim() || "You";
  const pMap = presence.get(room.id) ?? new Map();

  // Case-insensitive dedupe against existing / bot names
  const existingKey = [...pMap.keys()].find(
    (k) => k.toLowerCase() === rawName.toLowerCase()
  );
  if (!existingKey) {
    // If a custom 3rd name joins while placeholder seed "Maya" is present, replace "Maya" to keep 3 participants
    if (pMap.size >= 3 && pMap.has("Maya")) {
      pMap.delete("Maya");
    }
    pMap.set(rawName, new Date().toISOString());
  }
  presence.set(room.id, pMap);

  if (!room.timer_end) {
    const end = new Date(Date.now() + 45 * 60_000).toISOString();
    huddleRooms.set(room.id, { ...room, timer_end: end });
  }
  broadcastRoomState(room.id);
  const latest = huddleRooms.get(room.id);
  return c.json(buildRoomState(latest));
});

app.post("/v1/rooms/:id/pad", async (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  const updated = {
    ...room,
    code_pad: body.content,
    pad_rev: (room.pad_rev ?? 0) + 1,
    updated_by: body.name ?? body.profile_id ?? null,
  };
  huddleRooms.set(room.id, updated);
  broadcastRoomState(room.id);
  return c.json({ ok: true, pad_rev: updated.pad_rev });
});

app.post("/v1/rooms/:id/point", async (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  const quote = `${body.name ?? "Helper"}: line ${body.line}`;
  huddleRooms.set(room.id, { ...room, line_point: body.line, line_quote: quote });
  broadcastRoomState(room.id);
  return c.json({ ok: true });
});

app.post("/v1/rooms/:id/chat", async (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  const chat = roomChats.get(room.id) ?? [];
  chat.push({ name: body.name ?? "Anon", body: body.body ?? body.message ?? "", ts: new Date().toISOString() });
  roomChats.set(room.id, chat);
  broadcastRoomState(room.id);
  return c.json({ ok: true });
});

app.post("/v1/rooms/:id/end", async (c) => {
  const room = huddleRooms.get(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  huddleRooms.set(room.id, { ...room, ended: true, status: "done" });
  broadcastRoomState(room.id);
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

// ── Helper HTML (single-page, no build step — spec 08) ────────
const HELPER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lumi — Helper</title>
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;background:#0f1114;color:#f6f1e7;min-height:100vh}
.app{max-width:680px;margin:0 auto;padding:20px 16px 48px}
h1{font-size:18px;font-weight:700;margin-bottom:4px;display:flex;align-items:center;gap:8px}
.sub{font-size:12px;color:#6b717c;margin-bottom:20px}
.tabs{display:flex;gap:8px;margin-bottom:20px;border-bottom:1px solid #2a2d33;padding-bottom:0}
.tab{background:none;border:none;color:#6b717c;font-size:13px;font-weight:600;padding:8px 14px 10px;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}
.tab.active{color:#f5b84b;border-bottom-color:#f5b84b}
.card{background:#1c1f24;border-radius:12px;padding:16px;margin-bottom:10px}
.card-meta{font-size:11px;color:#6b717c;margin-bottom:6px;text-transform:uppercase;letter-spacing:.04em}
.card-q{font-size:14px;line-height:1.5;margin-bottom:10px}
textarea{width:100%;background:#262a31;border:1px solid #2a2d33;border-radius:8px;color:#f6f1e7;padding:8px 10px;font-size:13px;resize:vertical;min-height:70px;font-family:inherit}
textarea:focus{outline:none;border-color:#f5b84b}
.btn{display:inline-block;margin-top:8px;background:#f5b84b;color:#0f1114;font-weight:700;border:none;border-radius:8px;padding:7px 14px;cursor:pointer;font-size:13px}
.btn:hover{background:#f9cf7e}
.btn-ghost{background:none;color:#a7adb8;border:1px solid #2a2d33;margin-left:6px}
.btn-ghost:hover{background:#1c1f24;color:#f6f1e7}
.btn-red{background:#e05c5c;color:#fff}
.btn-red:hover{background:#f07070}
.sent{font-size:12px;color:#9dbf9e;margin-top:6px}
.empty{color:#6b717c;font-size:13px;padding:20px 0}

/* room UI */
.room-header{background:#1c1f24;border-radius:12px;padding:12px 16px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}
.room-title{font-size:14px;font-weight:700}
.room-meta{font-size:12px;color:#a7adb8}
.presence{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.avatar{width:30px;height:30px;border-radius:50%;background:#2e3240;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#f5b84b}
.timer{font-size:13px;color:#f5b84b;font-weight:700;font-variant-numeric:tabular-nums}

/* code pad */
.pad-wrap{position:relative;border-radius:10px;overflow:hidden;margin-bottom:12px;border:1px solid #2a2d33}
.pad-lines{position:absolute;left:0;top:0;bottom:0;width:38px;background:#151820;color:#3a4056;font-size:12px;font-family:'Fira Code',monospace;padding:8px 0;text-align:right;line-height:1.6;pointer-events:none;user-select:none;overflow:hidden}
.pad-line-num{padding-right:8px}
.pad-line-num.hl{background:#f5b84b30;color:#f5b84b;font-weight:700}
.pad-textarea{width:100%;min-height:260px;background:#1a1d24;border:none;color:#f6f1e7;font-family:'Fira Code',monospace;font-size:12px;line-height:1.6;padding:8px 10px 8px 46px;resize:vertical;white-space:pre;overflow-wrap:normal;overflow-x:auto;tab-size:2}
.pad-textarea:focus{outline:none}
.highlight-banner{background:#2a2000;border:1px solid #f5b84b44;border-radius:8px;padding:8px 12px;font-size:13px;color:#f5b84b;margin-bottom:10px;display:flex;align-items:center;gap:8px}
.highlight-banner .hl-line{font-weight:700;font-size:15px}

/* active rooms list */
.active-rooms{margin-bottom:14px}
.active-room-row{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#1c1f24;border:1px solid #2a2d33;border-radius:10px;padding:10px 14px;margin-bottom:8px}
.active-room-info{font-size:13px}
.active-room-sub{font-size:11px;color:#a7adb8;margin-top:2px}

/* chat */
.chat-log{background:#151820;border-radius:8px;padding:10px;min-height:80px;max-height:140px;overflow-y:auto;margin-bottom:8px}
.chat-msg{font-size:12px;line-height:1.5;margin-bottom:4px}
.chat-msg .who{font-weight:700;color:#f5b84b;margin-right:4px}
.chat-row{display:flex;gap:6px}
.chat-input{flex:1;background:#262a31;border:1px solid #2a2d33;border-radius:8px;color:#f6f1e7;padding:6px 10px;font-size:13px;font-family:inherit}
.chat-input:focus{outline:none;border-color:#f5b84b}

/* point row */
.point-row{display:flex;gap:8px;align-items:center;margin-bottom:12px;flex-wrap:wrap}
.point-label{font-size:12px;color:#a7adb8}
.point-input{width:60px;background:#262a31;border:1px solid #2a2d33;border-radius:6px;color:#f6f1e7;padding:5px 8px;font-size:13px;text-align:center}
.point-input:focus{outline:none;border-color:#f5b84b}

/* join form */
.join-form{background:#1c1f24;border-radius:12px;padding:20px;margin-bottom:16px}
.join-form h2{font-size:15px;margin-bottom:12px}
.field{margin-bottom:10px}
.field label{display:block;font-size:12px;color:#a7adb8;margin-bottom:4px}
.field input{width:100%;background:#262a31;border:1px solid #2a2d33;border-radius:8px;color:#f6f1e7;padding:7px 10px;font-size:13px;font-family:inherit}
.field input:focus{outline:none;border-color:#f5b84b}
</style>
</head>
<body>
<div class="app">
<h1>🪔 Lumi <span style="font-weight:400;color:#6b717c">Helper</span></h1>
<p class="sub">Answer questions · Join huddle rooms</p>

<div class="tabs">
  <button class="tab active" id="tab-inbox" onclick="switchTab('inbox')">Async Inbox</button>
  <button class="tab" id="tab-room" onclick="switchTab('room')">Huddle Room</button>
</div>

<!-- ── INBOX TAB ───────────────────────── -->
<div id="pane-inbox">
  <div id="questions"><p class="empty">Loading…</p></div>
</div>

<!-- ── ROOM TAB ───────────────────────── -->
<div id="pane-room" style="display:none">

  <!-- Login / join form shown until in room -->
  <div id="join-section">
    <div id="active-rooms" class="active-rooms"></div>
    <div class="join-form">
      <h2>Join a huddle room</h2>
      <div class="field">
        <label>Your name (shown to others)</label>
        <input id="join-name" placeholder="Andi" value="Andi">
      </div>
      <div class="field">
        <label>Room ID</label>
        <input id="join-room-id" placeholder="paste room id…">
      </div>
      <button class="btn" onclick="joinRoom()">Join room</button>
      <div id="join-err" style="color:#e05c5c;font-size:12px;margin-top:6px"></div>
    </div>
    <p style="font-size:12px;color:#6b717c">No sign-up needed. Click an active room above, enter the Room ID from the desktop app, or create a new demo room below.</p>
    <button class="btn btn-ghost" style="margin-top:8px" onclick="createDemoRoom()">Create demo room (CS204 · BFS)</button>
  </div>

  <!-- Active room (shown after join) -->
  <div id="room-section" style="display:none">
    <!-- Header -->
    <div class="room-header">
      <div>
        <div class="room-title" id="room-title">CS204 · BFS</div>
        <div class="room-meta" id="room-meta">connecting…</div>
      </div>
      <div style="display:flex;align-items:center;gap:12px">
        <div class="presence" id="presence-row"></div>
        <div class="timer" id="room-timer">45:00</div>
        <button class="btn btn-red" onclick="wrapUp()">Wrap up</button>
      </div>
    </div>

    <!-- Highlight banner (shown when line_point is set) -->
    <div class="highlight-banner" id="highlight-banner" style="display:none">
      <span class="hl-line" id="hl-line-num">40</span>
      <span id="hl-quote">Andi: line 40</span>
    </div>

    <!-- Point control -->
    <div class="point-row">
      <span class="point-label">Highlight line:</span>
      <input class="point-input" id="point-line" type="number" min="1" max="999" value="40">
      <button class="btn" onclick="pointLine()">Mark it</button>
    </div>

    <!-- Code pad -->
    <div class="pad-wrap">
      <div class="pad-lines" id="pad-lines"></div>
      <textarea class="pad-textarea" id="pad-textarea" spellcheck="false" oninput="onPadInput()" onscroll="syncScroll()"></textarea>
    </div>

    <!-- Chat -->
    <div class="card-meta" style="margin-bottom:6px">Chat</div>
    <div class="chat-log" id="chat-log"></div>
    <div class="chat-row">
      <input class="chat-input" id="chat-input" placeholder="Say something…" onkeydown="if(event.key==='Enter')sendChat()">
      <button class="btn" style="margin-top:0" onclick="sendChat()">Send</button>
    </div>
  </div>
</div>

</div><!-- /.app -->

<script>
// ── State ─────────────────────────────────────────
var helperName = 'Andi';
var roomId = null;
var padDebounce = null;
var pollInterval = null;
var roomEvents = null;
var timerInterval = null;
var lastPad = '';
var lastPadRev = -1;
var pendingLocalPad = false;
var currentHighlightLine = null;
var remainingSecs = 45 * 60;

// ── Tab switching ─────────────────────────────────
function switchTab(tab) {
  document.getElementById('pane-inbox').style.display = tab==='inbox' ? '' : 'none';
  document.getElementById('pane-room').style.display  = tab==='room'  ? '' : 'none';
  document.getElementById('tab-inbox').classList.toggle('active', tab==='inbox');
  document.getElementById('tab-room').classList.toggle('active', tab==='room');
  if (tab==='inbox') loadInbox();
  if (tab==='room' && !roomId) loadActiveRooms();
}

// ── INBOX ─────────────────────────────────────────
async function loadInbox() {
  try {
    const r = await fetch('/v1/questions?helper=1');
    const qs = await r.json();
    const el = document.getElementById('questions');
    if (!Array.isArray(qs) || !qs.length) {
      el.innerHTML = '<p class="empty">No pending questions.</p>';
      return;
    }
    el.innerHTML = qs.map(q => \`
      <div class="card" id="q-\${q.id}">
        <div class="card-meta">\${esc(q.course_code)} · \${esc(q.topic)}</div>
        <div class="card-q">\${esc(q.question_text)}</div>
        <textarea placeholder="Your answer…" id="ans-\${q.id}"></textarea>
        <button class="btn" onclick="answerQ('\${q.id}')">Send answer</button>
        <div class="sent" id="sent-\${q.id}"></div>
      </div>
    \`).join('');
  } catch(e) {
    document.getElementById('questions').innerHTML='<p class="empty">Could not load questions.</p>';
  }
}

async function answerQ(id) {
  const text = document.getElementById('ans-'+id).value.trim();
  if (!text) return;
  await fetch('/v1/questions/'+id+'/answer', {
    method:'POST', headers:{'content-type':'application/json'},
    body: JSON.stringify({ answer_text: text, helper_id: helperName })
  });
  document.getElementById('sent-'+id).textContent = '✓ Sent — penanya menerima notifikasi besok 07:12';
  setTimeout(loadInbox, 1000);
}

loadInbox();
setInterval(() => {
  if(document.getElementById('pane-inbox').style.display !== 'none') loadInbox();
  if(document.getElementById('pane-room').style.display !== 'none' && !roomId) loadActiveRooms();
}, 3000);

// ── Active rooms list ─────────────────────────────
async function loadActiveRooms() {
  try {
    const r = await fetch('/v1/rooms');
    const rooms = await r.json();
    const el = document.getElementById('active-rooms');
    if (!Array.isArray(rooms) || !rooms.length) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML = '<div class="card-meta" style="margin-bottom:6px">Active huddle rooms</div>' +
      rooms.map(rm => \`
        <div class="active-room-row">
          <div class="active-room-info">
            <strong>\${esc(rm.course_code)} · \${esc(rm.topic || 'BFS')}</strong>
            <div class="active-room-sub">\${(rm.members||[]).length} here (\${esc((rm.members||[]).join(', '))}) · \${esc(rm.id.slice(0,8))}</div>
          </div>
          <button class="btn" style="margin-top:0" onclick="joinRoomById('\${rm.id}')">Join</button>
        </div>
      \`).join('');
  } catch(e) {}
}

// ── ROOM ──────────────────────────────────────────
function joinRoomById(rid) {
  document.getElementById('join-room-id').value = rid;
  return joinRoom();
}

async function joinRoom() {
  const name = document.getElementById('join-name').value.trim() || 'Andi';
  const rid = document.getElementById('join-room-id').value.trim();
  if (!rid) { document.getElementById('join-err').textContent='Room ID required'; return; }
  helperName = name;
  roomId = rid;
  try {
    const r = await fetch('/v1/rooms/'+rid+'/join', {
      method:'POST', headers:{'content-type':'application/json'},
      body: JSON.stringify({ name: name })
    });
    if (!r.ok) throw new Error('not found');
    const data = await r.json();
    enterRoom(rid, data);
  } catch(e) {
    roomId = null;
    document.getElementById('join-err').textContent = 'Room not found. Check the ID.';
  }
}

async function createDemoRoom() {
  const name = document.getElementById('join-name').value.trim() || 'Andi';
  helperName = name;
  const r = await fetch('/v1/rooms', {
    method:'POST', headers:{'content-type':'application/json'},
    body: JSON.stringify({ course_code:'CS204', topic:'BFS lab 3' })
  });
  const data = await r.json();
  roomId = data.id;
  document.getElementById('join-room-id').value = roomId;
  const jr = await fetch('/v1/rooms/'+roomId+'/join', {
    method:'POST', headers:{'content-type':'application/json'},
    body: JSON.stringify({ name: name })
  });
  const jdata = await jr.json();
  enterRoom(roomId, jdata);
}

function stopRoomStreams() {
  if (roomEvents) { roomEvents.close(); roomEvents = null; }
  if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
}

function enterRoom(rid, initialState) {
  document.getElementById('join-section').style.display='none';
  document.getElementById('room-section').style.display='';
  if (initialState) applyState(initialState);

  stopRoomStreams();

  // Primary: SSE for <300 ms live sync
  if (typeof EventSource !== 'undefined') {
    roomEvents = new EventSource('/v1/rooms/' + rid + '/events');
    roomEvents.onmessage = function(ev) {
      try {
        const s = JSON.parse(ev.data);
        applyState(s);
      } catch(e){}
    };
    roomEvents.onerror = function() {
      // Ensure fallback polling is active if SSE drops
      if (!pollInterval) {
        pollInterval = setInterval(pollRoom, 1200);
      }
    };
  } else {
    pollInterval = setInterval(pollRoom, 1200);
  }

  // Local 1s countdown tick
  timerInterval = setInterval(function() {
    if (remainingSecs > 0) {
      remainingSecs -= 1;
      var el = document.getElementById('room-timer');
      if (el) el.textContent = fmtTime(remainingSecs);
    }
  }, 1000);
}

async function pollRoom() {
  if (!roomId) return;
  try {
    const r = await fetch('/v1/rooms/'+roomId+'/state');
    if (!r.ok) return;
    const s = await r.json();
    applyState(s);
  } catch(e){}
}

function applyState(s) {
  // ended → show done state (check before updating DOM)
  if (s.ended) {
    stopRoomStreams();
    document.getElementById('room-section').innerHTML = \`
      <div class="card" style="text-align:center;padding:32px">
        <div style="font-size:36px;margin-bottom:12px">✓</div>
        <p style="font-size:16px;font-weight:700;margin-bottom:8px">Huddle wrapped up</p>
        <p style="color:#a7adb8;font-size:13px">Nice work, \${esc(helperName)}. The student will see a little light.</p>
        <button class="btn btn-ghost" style="margin-top:16px" onclick="location.reload()">Back to inbox</button>
      </div>\`;
    return;
  }

  // header
  document.getElementById('room-title').textContent = (s.course_code||'CS204') + ' · ' + (s.topic||'BFS');
  document.getElementById('room-meta').textContent = (s.members||[]).length + ' here · cameras off';

  // presence avatars
  const pr = document.getElementById('presence-row');
  pr.innerHTML = (s.members||[]).map(m => \`<div class="avatar" title="\${esc(m)}">\${esc(m.charAt(0).toUpperCase())}</div>\`).join('');

  // timer
  if (typeof s.remaining_seconds === 'number') {
    remainingSecs = s.remaining_seconds;
    document.getElementById('room-timer').textContent = fmtTime(remainingSecs);
  }

  // pad — update on remote changes without clobbering active local typing
  const rev = typeof s.pad_rev === 'number' ? s.pad_rev : 0;
  if (s.pad !== undefined && !pendingLocalPad && (rev > lastPadRev || (s.pad !== lastPad && s.updated_by !== helperName))) {
    const ta = document.getElementById('pad-textarea');
    const sel = [ta.selectionStart, ta.selectionEnd];
    ta.value = s.pad;
    lastPad = s.pad;
    lastPadRev = rev;
    ta.setSelectionRange(Math.min(sel[0], s.pad.length), Math.min(sel[1], s.pad.length));
  }

  // highlight
  currentHighlightLine = s.line || null;
  if (s.line) {
    document.getElementById('highlight-banner').style.display='';
    document.getElementById('hl-line-num').textContent = s.line;
    document.getElementById('hl-quote').textContent = s.quote || ('line ' + s.line);
    document.getElementById('point-line').value = s.line;
    scrollPadToLine(s.line);
  } else {
    document.getElementById('highlight-banner').style.display='none';
  }
  updateLineNumbers();

  // chat
  const log = document.getElementById('chat-log');
  if (s.messages && s.messages.length) {
    log.innerHTML = s.messages.map(m => \`<div class="chat-msg"><span class="who">\${esc(m.name)}:</span>\${esc(m.body)}</div>\`).join('');
    log.scrollTop = log.scrollHeight;
  }
}

// ── Pad ───────────────────────────────────────────
function onPadInput() {
  pendingLocalPad = true;
  updateLineNumbers();
  if (padDebounce) clearTimeout(padDebounce);
  padDebounce = setTimeout(flushPad, 80);
}

async function flushPad() {
  if (!roomId) return;
  const content = document.getElementById('pad-textarea').value;
  lastPad = content;
  try {
    const r = await fetch('/v1/rooms/'+roomId+'/pad', {
      method:'POST', headers:{'content-type':'application/json'},
      body: JSON.stringify({ content: content, name: helperName })
    });
    if (r.ok) {
      const res = await r.json();
      if (typeof res.pad_rev === 'number') lastPadRev = res.pad_rev;
    }
  } catch(e){}
  pendingLocalPad = false;
}

function updateLineNumbers() {
  const ta = document.getElementById('pad-textarea');
  if (!ta) return;
  const lines = ta.value.split('\\n').length;
  const linesEl = document.getElementById('pad-lines');
  let html = '';
  for (var i = 1; i <= lines; i++) {
    html += '<div class="pad-line-num' + (currentHighlightLine === i ? ' hl' : '') + '">' + i + '</div>';
  }
  linesEl.innerHTML = html;
  linesEl.scrollTop = ta.scrollTop;
}

function syncScroll() {
  const ta = document.getElementById('pad-textarea');
  document.getElementById('pad-lines').scrollTop = ta.scrollTop;
}

function scrollPadToLine(lineNum) {
  const ta = document.getElementById('pad-textarea');
  const lineH = 12 * 1.6;
  const targetScroll = (lineNum - 3) * lineH;
  if (Math.abs(ta.scrollTop - targetScroll) > lineH * 5) {
    ta.scrollTop = Math.max(0, targetScroll);
    syncScroll();
  }
}

// ── Point (highlight line) ────────────────────────
async function pointLine() {
  if (!roomId) return;
  const line = parseInt(document.getElementById('point-line').value, 10);
  if (!line) return;
  await fetch('/v1/rooms/'+roomId+'/point', {
    method:'POST', headers:{'content-type':'application/json'},
    body: JSON.stringify({ line: line, name: helperName })
  }).catch(()=>{});
}

// ── Chat ──────────────────────────────────────────
async function sendChat() {
  if (!roomId) return;
  const inp = document.getElementById('chat-input');
  const msg = inp.value.trim();
  if (!msg) return;
  inp.value = '';
  await fetch('/v1/rooms/'+roomId+'/chat', {
    method:'POST', headers:{'content-type':'application/json'},
    body: JSON.stringify({ name: helperName, body: msg })
  }).catch(()=>{});
}

// ── Wrap up ───────────────────────────────────────
async function wrapUp() {
  if (!roomId) return;
  await fetch('/v1/rooms/'+roomId+'/end', { method:'POST' }).catch(()=>{});
  stopRoomStreams();
  document.getElementById('room-section').innerHTML = \`
    <div class="card" style="text-align:center;padding:32px">
      <div style="font-size:36px;margin-bottom:12px">✓</div>
      <p style="font-size:16px;font-weight:700;margin-bottom:8px">Huddle wrapped up</p>
      <p style="color:#a7adb8;font-size:13px">Nice work, \${esc(helperName)}. The student will see a little light.</p>
      <button class="btn btn-ghost" style="margin-top:16px" onclick="location.reload()">Back to inbox</button>
    </div>\`;
}

// ── Utils ─────────────────────────────────────────
function fmtTime(secs) {
  const m = Math.floor(secs / 60), s = secs % 60;
  return String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
}

function esc(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
</script>
</body>
</html>`;

// ── Start server ──────────────────────────────────────────────
const PORT = parseInt(process.env.PORT ?? "3001", 10);
serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`lumi-server listening on http://localhost:${info.port}`);
});
