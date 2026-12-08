/**
 * Lumi Server — SQLite persistence (Spec 02 & Spec 09)
 * Single-file database using better-sqlite3.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { v4 as uuidv4 } from "uuid";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DB_PATH = path.resolve(__dirname, "..", "lumi.db");

/**
 * Open (or create) the SQLite database and initialize the schema.
 */
export function openDatabase(dbPath = process.env.LUMI_DB_PATH || DEFAULT_DB_PATH) {
  const db = new Database(dbPath);
  db.pragma("busy_timeout = 5000");
  db.pragma("foreign_keys = ON");
  initSchema(db);
  return db;
}

/**
 * Create tables if they do not exist.
 */
export function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      course_code TEXT NOT NULL DEFAULT '',
      hobby_tag TEXT NOT NULL DEFAULT '',
      first_name TEXT,
      availability_slot TEXT NOT NULL DEFAULT 'thursday-19:00',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS match_requests (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      course_code TEXT NOT NULL DEFAULT '',
      topic TEXT NOT NULL DEFAULT '',
      hobby_tag TEXT NOT NULL DEFAULT '',
      mode TEXT NOT NULL DEFAULT 'scheduled',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      request_id_a TEXT NOT NULL,
      request_id_b TEXT NOT NULL,
      slot TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'proposed',
      name_a TEXT,
      name_b TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS async_questions (
      id TEXT PRIMARY KEY,
      match_id TEXT,
      profile_id TEXT,
      course_code TEXT NOT NULL DEFAULT '',
      topic TEXT NOT NULL DEFAULT '',
      question_text TEXT NOT NULL,
      answer_text TEXT,
      answered_at TEXT,
      answered_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS huddle_rooms (
      id TEXT PRIMARY KEY,
      match_id TEXT,
      slot TEXT NOT NULL,
      course_code TEXT NOT NULL DEFAULT 'CS204',
      topic TEXT NOT NULL DEFAULT 'BFS lab 3',
      max_n INTEGER NOT NULL DEFAULT 3,
      status TEXT NOT NULL DEFAULT 'open',
      code_pad TEXT NOT NULL,
      pad_rev INTEGER NOT NULL DEFAULT 0,
      updated_by TEXT,
      line_point INTEGER,
      line_quote TEXT,
      timer_end TEXT,
      ended INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS huddle_presence (
      room_id TEXT NOT NULL,
      profile_id TEXT NOT NULL,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (room_id, profile_id)
    );

    CREATE TABLE IF NOT EXISTS huddle_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id TEXT NOT NULL,
      name TEXT NOT NULL,
      body TEXT NOT NULL,
      ts TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS instant_presence (
      course_code TEXT NOT NULL,
      topic TEXT NOT NULL,
      profile_id TEXT NOT NULL,
      last_seen_ms INTEGER NOT NULL,
      PRIMARY KEY (course_code, topic, profile_id)
    );
  `);
}

/**
 * Ensure Andi has an open match request in CS204 · BFS lab 3.
 */
export function ensureAndiOpenRequest(db) {
  const existing = db
    .prepare("SELECT id FROM match_requests WHERE profile_id = 'andi-seed' AND status = 'open' LIMIT 1")
    .get();
  if (existing) return existing.id;

  const id = `andi-req-${uuidv4().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO match_requests (id, profile_id, course_code, topic, hobby_tag, mode, status, created_at)
    VALUES (?, 'andi-seed', 'CS204', 'BFS lab 3', 'badminton', 'scheduled', 'open', ?)
  `).run(id, new Date().toISOString());
  return id;
}

/**
 * Set N online instant-presence entries for a given (courseCode, topic).
 * Used both by initial seed and the demo control endpoint.
 */
export function setInstantPresenceCount(db, courseCode, topic, count) {
  const clamped = Math.max(0, Math.min(30, Number(count) || 0));
  const nowMs = Date.now();
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM instant_presence WHERE course_code = ? AND topic = ?").run(courseCode, topic);
    if (clamped === 0) return;
    const pool = ["andi-seed"];
    for (let i = 1; i <= 29; i++) pool.push(`seed-student-${i}`);
    const insert = db.prepare(`
      INSERT INTO instant_presence (course_code, topic, profile_id, last_seen_ms)
      VALUES (?, ?, ?, ?)
    `);
    for (let i = 0; i < clamped; i++) {
      insert.run(courseCode, topic, pool[i], nowMs);
    }
  });
  tx();
  return clamped;
}

/**
 * Seed 30 anonymous students + Andi + Andi's open request + 3 instant-BFS online entries.
 * Idempotent: safe to run repeatedly on `npm run seed` or server startup.
 */
export function seedDemoData(db) {
  const hobbies = ["badminton", "coffee", "lo-fi", "running", "gaming"];
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    const upsertProfile = db.prepare(`
      INSERT INTO profiles (id, course_code, hobby_tag, first_name, availability_slot, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        course_code = excluded.course_code,
        hobby_tag = excluded.hobby_tag,
        first_name = COALESCE(profiles.first_name, excluded.first_name)
    `);

    for (let i = 1; i <= 30; i++) {
      upsertProfile.run(
        `seed-student-${i}`,
        "CS204",
        hobbies[(i - 1) % hobbies.length],
        null,
        "thursday-19:00",
        now
      );
    }

    upsertProfile.run("andi-seed", "CS204", "badminton", "Andi", "thursday-19:00", now);
    ensureAndiOpenRequest(db);
    setInstantPresenceCount(db, "CS204", "BFS lab 3", 3);
  });

  tx();
}
