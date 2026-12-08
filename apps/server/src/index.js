/**
 * Lumi Server — Hono + SQLite (Node.js)
 * Spec 09: REST API + SSE + WebSocket — profiles, match-requests, matches, async questions, huddle
 *
 * Storage: single-file SQLite via better-sqlite3 (./db.js).
 */
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { v4 as uuidv4 } from "uuid";
import {
  openDatabase,
  seedDemoData,
  ensureAndiOpenRequest,
  setInstantPresenceCount,
} from "./db.js";
import { acceptWebSocket, sendWsText } from "./ws.js";

const app = new Hono();
const db = openDatabase();

// Seed demo data on startup if database is empty (also runnable via `npm run seed`)
const existingProfiles = db.prepare("SELECT COUNT(*) AS cnt FROM profiles").get().cnt;
if (existingProfiles === 0) {
  seedDemoData(db);
}

// ── Middleware ────────────────────────────────────────────────
app.use("*", logger());
app.use("*", cors({ origin: process.env.CORS_ORIGIN || "*" }));

const INSTANT_WINDOW_MS = 30 * 60_000;
const INSTANT_THRESHOLD = 3;

// Spec 15: in-memory peer blocklist per reporter profile_id
const blockedPeers = new Map(); // profile_id -> Set<peer_profile_id>

function isPeerBlocked(profileId, peerProfileId) {
  if (!profileId || !peerProfileId) return false;
  return blockedPeers.get(profileId)?.has(peerProfileId) || blockedPeers.get(peerProfileId)?.has(profileId) || false;
}

function blockPeer(profileId, peerProfileId) {
  if (!profileId || !peerProfileId) return;
  let set = blockedPeers.get(profileId);
  if (!set) {
    set = new Set();
    blockedPeers.set(profileId, set);
  }
  set.add(peerProfileId);
}

function getInstantCount(courseCode, topic) {
  const cutoff = Date.now() - INSTANT_WINDOW_MS;
  db.prepare("DELETE FROM instant_presence WHERE last_seen_ms < ?").run(cutoff);
  return db
    .prepare("SELECT COUNT(*) AS cnt FROM instant_presence WHERE course_code = ? AND topic = ?")
    .get(courseCode ?? "", topic ?? "").cnt;
}

function touchInstantPresence(courseCode, topic, profileId) {
  if (!profileId) return;
  db.prepare(`
    INSERT INTO instant_presence (course_code, topic, profile_id, last_seen_ms)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(course_code, topic, profile_id) DO UPDATE SET last_seen_ms = excluded.last_seen_ms
  `).run(courseCode ?? "", topic ?? "", profileId, Date.now());
}

function hasLiveMatchForProfile(anonId) {
  const row = db
    .prepare(`
      SELECT 1 FROM matches m
      JOIN match_requests ra ON ra.id = m.request_id_a
      JOIN match_requests rb ON rb.id = m.request_id_b
      WHERE m.status = 'live' AND (ra.profile_id = ? OR rb.profile_id = ?)
      LIMIT 1
    `)
    .get(anonId, anonId);
  return Boolean(row);
}

// ── Health ────────────────────────────────────────────────────
app.get("/", (c) => c.json({ service: "lumi-server", status: "ok" }));
app.get("/health", (c) => c.json({ ok: true }));

// ── Profiles — POST /v1/profiles ──────────────────────────────
app.post("/v1/profiles", async (c) => {
  const body = await c.req.json();
  const id = body.anon_id ?? uuidv4();
  const existing = db.prepare("SELECT id FROM profiles WHERE id = ?").get(id);
  if (existing) {
    return c.json({ id: existing.id }, 200);
  }
  db.prepare(`
    INSERT INTO profiles (id, course_code, hobby_tag, first_name, availability_slot, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    id,
    body.course_code ?? "",
    body.hobby_tag ?? "",
    body.first_name ?? null, // stored privately; revealed only on mutual accept
    body.availability_slot ?? "thursday-19:00",
    new Date().toISOString()
  );
  return c.json({ id }, 201);
});

app.get("/v1/profiles/:id", (c) => {
  const p = db.prepare("SELECT * FROM profiles WHERE id = ?").get(c.req.param("id"));
  if (!p) return c.json({ error: "not found" }, 404);
  const { first_name: _, ...safe } = p;
  return c.json(safe);
});

// PATCH /v1/profiles/:anon_id — update availability or reveal first_name
// Reveal is only allowed when a live (mutually accepted) match exists for this profile.
app.patch("/v1/profiles/:anon_id", async (c) => {
  const anonId = c.req.param("anon_id");
  const p = db.prepare("SELECT * FROM profiles WHERE id = ?").get(anonId);
  if (!p) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();

  let availabilitySlot = p.availability_slot;
  let firstName = p.first_name;

  if (body.availability_slot !== undefined) {
    availabilitySlot = body.availability_slot;
  }

  if (body.first_name !== undefined) {
    if (!hasLiveMatchForProfile(anonId)) {
      return c.json({ error: "reveal not allowed: no live match" }, 403);
    }
    firstName = body.first_name;
  }

  db.prepare("UPDATE profiles SET availability_slot = ?, first_name = ? WHERE id = ?").run(
    availabilitySlot,
    firstName,
    anonId
  );

  const updated = db.prepare("SELECT * FROM profiles WHERE id = ?").get(anonId);
  const { first_name: _, ...safe } = updated;
  return c.json(safe);
});

// ── Instant availability & demo control ───────────────────────
app.get("/v1/match-requests/instant", (c) => {
  const courseCode = c.req.query("course_code") ?? "";
  const topic = c.req.query("topic") ?? "";
  const count = getInstantCount(courseCode, topic);
  return c.json({
    count,
    available: count >= INSTANT_THRESHOLD,
  });
});

app.post("/v1/match-requests/instant/seed", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const courseCode = body.course_code ?? "CS204";
  const topic = body.topic ?? "BFS lab 3";
  const count = setInstantPresenceCount(db, courseCode, topic, body.count ?? 3);
  return c.json({
    course_code: courseCode,
    topic,
    count,
    available: count >= INSTANT_THRESHOLD,
  });
});

// ── Match requests — POST /v1/match-requests ──────────────────
app.post("/v1/match-requests", async (c) => {
  const body = await c.req.json();
  const profileId = body.profile_id ?? body.anon_id ?? "";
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
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO match_requests (id, profile_id, course_code, topic, hobby_tag, mode, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
  `).run(id, profileId, courseCode, topic, hobbyTag, mode, createdAt);

  if (mode === "async") {
    return c.json({ id, match_id: null, offers: [] }, 201);
  }

  // Same course + same hobby first, then fallback to same course (excluding blocked peers)
  const sameHobbyCandidates = db
    .prepare(`
      SELECT * FROM match_requests
      WHERE id != ? AND status = 'open' AND profile_id != ? AND course_code = ? AND hobby_tag = ?
      ORDER BY created_at ASC
    `)
    .all(id, profileId, courseCode, hobbyTag);
  let other = sameHobbyCandidates.find((r) => !isPeerBlocked(profileId, r.profile_id));

  if (!other) {
    const sameCourseCandidates = db
      .prepare(`
        SELECT * FROM match_requests
        WHERE id != ? AND status = 'open' AND profile_id != ? AND course_code = ?
        ORDER BY created_at ASC
      `)
      .all(id, profileId, courseCode);
    other = sameCourseCandidates.find((r) => !isPeerBlocked(profileId, r.profile_id));
  }

  if (other) {
    const matchId = uuidv4();
    const slot = mode === "instant" ? "now" : nextThursday19();
    const matchCreatedAt = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO matches (id, request_id_a, request_id_b, slot, status, created_at)
        VALUES (?, ?, ?, ?, 'proposed', ?)
      `).run(matchId, id, other.id, slot, matchCreatedAt);
      db.prepare("UPDATE match_requests SET status = 'matched' WHERE id IN (?, ?)").run(id, other.id);
      if (other.profile_id === "andi-seed") {
        ensureAndiOpenRequest(db);
      }
    });
    tx();

    const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId);
    return c.json({ id, match_id: matchId, offers: [formatMatchResponse(match)] }, 201);
  }

  return c.json({ id, match_id: null, offers: [] }, 201);
});

function formatMatchResponse(match) {
  if (!match) return null;
  const out = {
    id: match.id,
    request_id_a: match.request_id_a,
    request_id_b: match.request_id_b,
    slot: match.slot,
    status: match.status,
    created_at: match.created_at,
  };
  if (match.status === "live") {
    if (match.name_a !== null && match.name_a !== undefined) out.name_a = match.name_a;
    if (match.name_b !== null && match.name_b !== undefined) out.name_b = match.name_b;
  }
  return out;
}

// ── Matches — GET/POST /v1/matches ────────────────────────────
app.get("/v1/matches", (c) => {
  const profileId = c.req.query("profile_id") ?? c.req.query("anon_id");
  const rows = profileId
    ? db
        .prepare(`
          SELECT m.* FROM matches m
          JOIN match_requests ra ON ra.id = m.request_id_a
          JOIN match_requests rb ON rb.id = m.request_id_b
          WHERE ra.profile_id = ? OR rb.profile_id = ?
          ORDER BY m.created_at ASC
        `)
        .all(profileId, profileId)
    : db.prepare("SELECT * FROM matches ORDER BY created_at ASC").all();
  return c.json(rows.map(formatMatchResponse));
});

app.get("/v1/matches/:id", (c) => {
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(c.req.param("id"));
  if (!match) return c.json({ error: "not found" }, 404);
  return c.json(formatMatchResponse(match));
});

app.post("/v1/matches/:id/accept", async (c) => {
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(c.req.param("id"));
  if (!match) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  const profileId = body.profile_id ?? body.anon_id;

  const reqA = db.prepare("SELECT * FROM match_requests WHERE id = ?").get(match.request_id_a);
  const reqB = db.prepare("SELECT * FROM match_requests WHERE id = ?").get(match.request_id_b);
  const isA = reqA?.profile_id === profileId;
  const isB = reqB?.profile_id === profileId;

  if (!isA && !isB) return c.json({ error: "not a participant" }, 403);

  const newStatus =
    (isA && match.status === "accepted_b") ||
    (isB && match.status === "accepted_a")
      ? "live"
      : isA ? "accepted_a" : "accepted_b";

  let nameA = null;
  let nameB = null;
  if (newStatus === "live") {
    const profA = db.prepare("SELECT first_name FROM profiles WHERE id = ?").get(reqA?.profile_id);
    const profB = db.prepare("SELECT first_name FROM profiles WHERE id = ?").get(reqB?.profile_id);
    nameA = profA?.first_name ?? "Study buddy";
    nameB = profB?.first_name ?? "Study buddy";
  }

  db.prepare("UPDATE matches SET status = ?, name_a = ?, name_b = ? WHERE id = ?").run(
    newStatus,
    nameA,
    nameB,
    match.id
  );

  // Bot auto-accept for demo peer (Andi) after a short delay so single-side accept stays unrevealed
  if (newStatus !== "live" && (reqB?.profile_id === "andi-seed" || reqA?.profile_id === "andi-seed")) {
    setTimeout(() => {
      const current = db.prepare("SELECT * FROM matches WHERE id = ?").get(match.id);
      if (!current || (current.status !== "accepted_a" && current.status !== "accepted_b")) return;
      const profA = db.prepare("SELECT first_name FROM profiles WHERE id = ?").get(reqA?.profile_id);
      const profB = db.prepare("SELECT first_name FROM profiles WHERE id = ?").get(reqB?.profile_id);
      db.prepare("UPDATE matches SET status = 'live', name_a = ?, name_b = ? WHERE id = ?").run(
        profA?.first_name ?? "You",
        profB?.first_name ?? "Andi",
        match.id
      );
    }, 1000);
  }

  const updated = db.prepare("SELECT * FROM matches WHERE id = ?").get(match.id);
  return c.json(formatMatchResponse(updated));
});

app.post("/v1/matches/:id/decline", async (c) => {
  const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(c.req.param("id"));
  if (!match) return c.json({ error: "not found" }, 404);
  db.prepare("UPDATE matches SET status = 'declined' WHERE id = ?").run(match.id);
  return c.json({ ok: true });
});

app.post("/v1/matches/:id/report", async (c) => {
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(c.req.param("id"));
  if (!match) return c.json({ error: "not found" }, 404);
  const body = await c.req.json().catch(() => ({}));
  const reporterId = body.profile_id ?? body.anon_id ?? null;
  const reqA = db.prepare("SELECT profile_id FROM match_requests WHERE id = ?").get(match.request_id_a);
  const reqB = db.prepare("SELECT profile_id FROM match_requests WHERE id = ?").get(match.request_id_b);

  if (reporterId && reqA && reqB) {
    const peerId = reqA.profile_id === reporterId ? reqB.profile_id : reqA.profile_id;
    blockPeer(reporterId, peerId);
  }

  db.prepare("UPDATE matches SET status = 'reported' WHERE id = ?").run(match.id);
  return c.json({ ok: true, blocked: true, reason: body.reason ?? null });
});

// ── Async questions — POST /v1/questions ──────────────────────
app.post("/v1/questions", async (c) => {
  const body = await c.req.json();
  const id = uuidv4();
  const profileId = body.profile_id ?? body.anon_id ?? null;
  db.prepare(`
    INSERT INTO async_questions (id, match_id, profile_id, course_code, topic, question_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    body.match_id ?? null,
    profileId,
    body.course_code ?? "",
    body.topic ?? "",
    body.question_text ?? "",
    new Date().toISOString()
  );
  return c.json({ id, question_id: id }, 201);
});

app.get("/v1/questions", (c) => {
  const helper = c.req.query("helper");
  const profileId = c.req.query("profile_id") ?? c.req.query("anon_id");
  const courseCode = c.req.query("course_code");

  const clauses = [];
  const params = [];
  if (courseCode) {
    clauses.push("course_code = ?");
    params.push(courseCode);
  }
  if (helper) {
    clauses.push("answer_text IS NULL");
  } else if (profileId) {
    clauses.push("profile_id = ?");
    params.push(profileId);
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db.prepare(`SELECT * FROM async_questions ${where} ORDER BY created_at ASC`).all(...params);
  return c.json(rows);
});

app.post("/v1/questions/:id/answer", async (c) => {
  const id = c.req.param("id");
  const q = db.prepare("SELECT * FROM async_questions WHERE id = ?").get(id);
  if (!q) return c.json({ error: "not found" }, 404);
  const body = await c.req.json();
  const answeredAt = new Date().toISOString();
  const answeredBy = body.helper_id ?? "Helper";
  db.prepare("UPDATE async_questions SET answer_text = ?, answered_at = ?, answered_by = ? WHERE id = ?").run(
    body.answer_text,
    answeredAt,
    answeredBy,
    id
  );
  return c.json(db.prepare("SELECT * FROM async_questions WHERE id = ?").get(id));
});

// ── Room real-time subscribers (SSE + WebSocket) ──────────────
const roomSseSubscribers = new Map(); // roomId → Set<ReadableStreamDefaultController>
const roomWsSubscribers = new Map();  // roomId → Set<net.Socket>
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

function getRoom(roomId) {
  return db.prepare("SELECT * FROM huddle_rooms WHERE id = ?").get(roomId);
}

function buildRoomState(room) {
  const members = db
    .prepare("SELECT profile_id FROM huddle_presence WHERE room_id = ? ORDER BY rowid ASC")
    .all(room.id)
    .map((r) => r.profile_id);
  const messages = db
    .prepare("SELECT name, body, ts FROM huddle_messages WHERE room_id = ? ORDER BY id ASC")
    .all(room.id);

  const remaining = room.timer_end
    ? Math.max(0, Math.round((new Date(room.timer_end).getTime() - Date.now()) / 1000))
    : 45 * 60;
  const ended = Boolean(room.ended) || remaining === 0;
  if (!room.ended && remaining === 0) {
    db.prepare("UPDATE huddle_rooms SET ended = 1 WHERE id = ?").run(room.id);
  }
  return {
    id: room.id,
    course_code: room.course_code,
    topic: room.topic,
    members,
    pad: room.code_pad,
    pad_rev: room.pad_rev ?? 0,
    updated_by: room.updated_by ?? null,
    line: room.line_point ?? null,
    quote: room.line_quote ?? null,
    messages,
    remaining_seconds: remaining,
    ended,
  };
}

function broadcastRoomState(roomId) {
  const room = getRoom(roomId);
  if (!room) return;
  const state = buildRoomState(room);
  const jsonState = JSON.stringify(state);

  const sseSubs = roomSseSubscribers.get(roomId);
  if (sseSubs && sseSubs.size > 0) {
    const payload = sseEncoder.encode(`data: ${jsonState}\n\n`);
    for (const ctrl of [...sseSubs]) {
      try {
        ctrl.enqueue(payload);
      } catch {
        sseSubs.delete(ctrl);
      }
    }
  }

  const wsSubs = roomWsSubscribers.get(roomId);
  if (wsSubs && wsSubs.size > 0) {
    const wsPayload = JSON.stringify({ type: "state", ...state });
    for (const sock of [...wsSubs]) {
      if (!sendWsText(sock, wsPayload)) {
        wsSubs.delete(sock);
      }
    }
  }
}

function joinRoomMember(roomId, rawNameInput) {
  const room = getRoom(roomId);
  if (!room) return null;
  const rawName = String(rawNameInput || "You").trim() || "You";
  const existingMembers = db
    .prepare("SELECT profile_id FROM huddle_presence WHERE room_id = ? ORDER BY rowid ASC")
    .all(roomId)
    .map((r) => r.profile_id);

  const existingKey = existingMembers.find((k) => k.toLowerCase() === rawName.toLowerCase());
  if (!existingKey) {
    if (existingMembers.length >= 3 && existingMembers.includes("Maya")) {
      db.prepare("DELETE FROM huddle_presence WHERE room_id = ? AND profile_id = 'Maya'").run(roomId);
    }
    db.prepare(`
      INSERT OR IGNORE INTO huddle_presence (room_id, profile_id, joined_at)
      VALUES (?, ?, ?)
    `).run(roomId, rawName, new Date().toISOString());
  }

  if (!room.timer_end) {
    const end = new Date(Date.now() + 45 * 60_000).toISOString();
    db.prepare("UPDATE huddle_rooms SET timer_end = ? WHERE id = ?").run(end, roomId);
  }
  broadcastRoomState(roomId);
  return buildRoomState(getRoom(roomId));
}

function updateRoomPad(roomId, content, updatedBy) {
  const room = getRoom(roomId);
  if (!room) return null;
  const nextRev = (room.pad_rev ?? 0) + 1;
  db.prepare("UPDATE huddle_rooms SET code_pad = ?, pad_rev = ?, updated_by = ? WHERE id = ?").run(
    content ?? "",
    nextRev,
    updatedBy ?? null,
    roomId
  );
  broadcastRoomState(roomId);
  return nextRev;
}

function pointRoomLine(roomId, line, name) {
  const room = getRoom(roomId);
  if (!room) return false;
  const quote = `${name ?? "Helper"}: line ${line}`;
  db.prepare("UPDATE huddle_rooms SET line_point = ?, line_quote = ? WHERE id = ?").run(line, quote, roomId);
  broadcastRoomState(roomId);
  return true;
}

function addRoomChat(roomId, name, body) {
  const room = getRoom(roomId);
  if (!room) return false;
  db.prepare("INSERT INTO huddle_messages (room_id, name, body, ts) VALUES (?, ?, ?, ?)").run(
    roomId,
    name ?? "Anon",
    body ?? "",
    new Date().toISOString()
  );
  broadcastRoomState(roomId);
  return true;
}

function endRoom(roomId) {
  const room = getRoom(roomId);
  if (!room) return false;
  db.prepare("UPDATE huddle_rooms SET ended = 1, status = 'done' WHERE id = ?").run(roomId);
  broadcastRoomState(roomId);
  return true;
}

// ── Huddle rooms — GET/POST /v1/rooms ─────────────────────────
app.get("/v1/rooms", (c) => {
  const rows = db.prepare("SELECT * FROM huddle_rooms WHERE ended = 0 ORDER BY created_at ASC").all();
  const openRooms = rows.map((r) => {
    const members = db
      .prepare("SELECT profile_id FROM huddle_presence WHERE room_id = ? ORDER BY rowid ASC")
      .all(r.id)
      .map((m) => m.profile_id);
    return {
      id: r.id,
      course_code: r.course_code,
      topic: r.topic,
      members,
      created_at: r.created_at,
    };
  });
  return c.json(openRooms);
});

app.post("/v1/rooms", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  let courseCode = body.course_code;
  let topic = body.topic;
  let slot = body.slot;

  if (body.match_id && (!courseCode || !topic)) {
    const matchInfo = db
      .prepare(`
        SELECT m.slot, r.course_code, r.topic
        FROM matches m
        JOIN match_requests r ON r.id = m.request_id_a
        WHERE m.id = ?
      `)
      .get(body.match_id);
    if (matchInfo) {
      courseCode = courseCode ?? matchInfo.course_code;
      topic = topic ?? matchInfo.topic;
      slot = slot ?? matchInfo.slot;
    }
  }

  const id = uuidv4();
  const now = new Date().toISOString();
  const timerEnd = new Date(Date.now() + 45 * 60_000).toISOString();

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO huddle_rooms (
        id, match_id, slot, course_code, topic, max_n, status,
        code_pad, pad_rev, updated_by, line_point, line_quote, timer_end, ended, created_at
      ) VALUES (?, ?, ?, ?, ?, 3, 'open', ?, 0, NULL, NULL, NULL, ?, 0, ?)
    `).run(
      id,
      body.match_id ?? null,
      slot ?? nextThursday19(),
      courseCode ?? "CS204",
      topic ?? "BFS lab 3",
      DEFAULT_BFS_PAD,
      timerEnd,
      now
    );

    const insPresence = db.prepare(
      "INSERT INTO huddle_presence (room_id, profile_id, joined_at) VALUES (?, ?, ?)"
    );
    for (const name of ["Rina", "Andi", "Maya"]) {
      insPresence.run(id, name, now);
    }
  });
  tx();

  setTimeout(() => {
    const r = getRoom(id);
    if (!r || r.ended) return;
    db.prepare("UPDATE huddle_rooms SET line_point = 40, line_quote = 'Andi: line 40' WHERE id = ?").run(id);
    db.prepare("INSERT INTO huddle_messages (room_id, name, body, ts) VALUES (?, 'Andi', ?, ?)").run(
      id,
      "Look at line 40 — that's where BFS skips D!",
      new Date().toISOString()
    );
    broadcastRoomState(id);
  }, 2500);

  return c.json({ id }, 201);
});

app.get("/v1/rooms/:id", (c) => {
  const room = getRoom(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  const state = buildRoomState(room);
  return c.json({ ...room, ...state });
});

// GET /v1/rooms/:id/state — full state for polling
app.get("/v1/rooms/:id/state", (c) => {
  const room = getRoom(c.req.param("id"));
  if (!room) return c.json({ error: "not found" }, 404);
  return c.json(buildRoomState(room));
});

// GET /v1/rooms/:id/events — SSE stream for <300 ms real-time sync
app.get("/v1/rooms/:id/events", (c) => {
  const roomId = c.req.param("id");
  const room = getRoom(roomId);
  if (!room) return c.json({ error: "not found" }, 404);

  let controllerRef = null;
  let keepAlive = null;

  const stream = new ReadableStream({
    start(controller) {
      controllerRef = controller;
      let subs = roomSseSubscribers.get(roomId);
      if (!subs) {
        subs = new Set();
        roomSseSubscribers.set(roomId, subs);
      }
      subs.add(controller);

      const current = getRoom(roomId);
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
      const subs = roomSseSubscribers.get(roomId);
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
  const roomId = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const state = joinRoomMember(roomId, body.name ?? body.profile_id ?? body.anon_id);
  if (!state) return c.json({ error: "not found" }, 404);
  return c.json(state);
});

app.post("/v1/rooms/:id/pad", async (c) => {
  const roomId = c.req.param("id");
  const body = await c.req.json();
  const rev = updateRoomPad(roomId, body.content, body.name ?? body.profile_id ?? body.anon_id ?? null);
  if (rev === null) return c.json({ error: "not found" }, 404);
  return c.json({ ok: true, pad_rev: rev });
});

app.post("/v1/rooms/:id/point", async (c) => {
  const roomId = c.req.param("id");
  const body = await c.req.json();
  const ok = pointRoomLine(roomId, body.line, body.name ?? "Helper");
  if (!ok) return c.json({ error: "not found" }, 404);
  return c.json({ ok: true });
});

app.post("/v1/rooms/:id/chat", async (c) => {
  const roomId = c.req.param("id");
  const body = await c.req.json();
  const ok = addRoomChat(roomId, body.name ?? "Anon", body.body ?? body.message ?? "");
  if (!ok) return c.json({ error: "not found" }, 404);
  return c.json({ ok: true });
});

app.post("/v1/rooms/:id/end", async (c) => {
  const ok = endRoom(c.req.param("id"));
  if (!ok) return c.json({ error: "not found" }, 404);
  return c.json({ ok: true });
});

// ── Hint endpoint — optional demo fallback (spec 09 / spec 10) ───────────────
// Server does NOT hold an LLM. This endpoint returns a static canned hint
// so the demo never hard-fails when the local Hermes agent is unavailable.
app.post("/v1/hint", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const topic = body.topic ?? "BFS";
  const hints = {
    "BFS": "BFS marks nodes visited **on enqueue**, not on dequeue. If you mark visited on pop, the same node can be queued multiple times — causing duplicates and O(V²) in dense graphs.",
    "DFS": "DFS marks visited before the recursive call. Use an explicit stack to avoid stack-overflow on deep graphs.",
    "default": `For ${topic}: check whether you mark nodes visited before or after adding them to the queue/stack. That single decision changes correctness.`,
  };
  const hint = hints[topic] ?? hints["default"];
  return c.json({ hint, source: "server-fallback", topic });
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

// ── Start server + WebSocket upgrade ──────────────────────────
const PORT = parseInt(process.env.PORT ?? "3001", 10);
const server = serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`lumi-server listening on http://localhost:${info.port}`);
});

server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host || "localhost"}`);
  const match = url.pathname.match(/^\/v1\/rooms\/([^/]+)\/ws$/);
  if (!match) {
    socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
    socket.destroy();
    return;
  }

  const roomId = decodeURIComponent(match[1]);
  const room = getRoom(roomId);
  if (!room) {
    socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
    socket.destroy();
    return;
  }

  let subs = roomWsSubscribers.get(roomId);
  if (!subs) {
    subs = new Set();
    roomWsSubscribers.set(roomId, subs);
  }

  let clientName = url.searchParams.get("name") || url.searchParams.get("anon_id") || null;

  const wsSocket = acceptWebSocket(req, socket, head, {
    onMessage(raw) {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (msg.name || msg.anon_id) clientName = msg.name ?? msg.anon_id;
      const type = msg.type;
      if (type === "join") {
        joinRoomMember(roomId, msg.name ?? msg.profile_id ?? msg.anon_id);
      } else if (type === "pad") {
        updateRoomPad(roomId, msg.content, msg.name ?? clientName);
      } else if (type === "point" || type === "line:point") {
        if (msg.line !== undefined && msg.line !== null) {
          pointRoomLine(roomId, Number(msg.line), msg.name ?? clientName ?? "Helper");
        }
      } else if (type === "chat") {
        addRoomChat(roomId, msg.name ?? clientName ?? "Anon", msg.body ?? msg.message ?? "");
      } else if (type === "end") {
        endRoom(roomId);
      }
    },
    onClose() {
      subs.delete(socket);
    },
  });

  if (!wsSocket) return;
  subs.add(wsSocket);

  if (clientName) {
    joinRoomMember(roomId, clientName);
  } else {
    sendWsText(wsSocket, JSON.stringify({ type: "state", ...buildRoomState(getRoom(roomId)) }));
  }
});
