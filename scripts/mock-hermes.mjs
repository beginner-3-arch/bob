#!/usr/bin/env node
/**
 * scripts/mock-hermes.mjs — Spec 10 dev tool
 *
 * OpenAI-compatible mock server that mimics a local LLM for development.
 * Returns persona-adaptive seed answers so the guardrail + LLM path can be
 * exercised before a real Hermes runtime is installed.
 *
 * Usage:
 *   node scripts/mock-hermes.mjs
 *   # then in apps/hermes-skill/llm.json:
 *   # { "base_url": "http://localhost:1234/v1", "model": "mock", "api_key": "" }
 *
 * Env:
 *   PORT  — listening port (default 1234)
 */

import http from "node:http";

const PORT = Number(process.env.PORT ?? 1234);

// ── Seed answers by intent ──────────────────────────────────────────────────

function buildHintResponse(question, systemPrompt) {
  const sys = systemPrompt.toLowerCase();

  // Detect language from persona
  const isId = sys.includes("bahasa indonesia");

  // Detect hobby tags for analogy injection
  const hasBadminton = sys.includes("badminton");
  const hasGraphs    = sys.includes("graphs") || sys.includes("graph");

  // Route intent (only inspect the Question line so Task due/title metadata doesn't skew routing)
  const questionLine = question.split("\n").find((l) => l.startsWith("Question:")) ?? question;
  const ql = questionLine.toLowerCase();

  let intent = "fallback";
  if (
    ql.includes("schedule") || ql.includes("calendar") || ql.includes("today") ||
    ql.includes("jadwal") || ql.includes("kalender") || ql.includes("hari ini")
  ) {
    intent = "schedule";
  } else if (
    ql.includes("assignment") || ql.includes("task") || ql.includes("due") || ql.includes("homework") ||
    ql.includes("tugas") || ql.includes("tenggat") || ql.includes("malam ini")
  ) {
    intent = "assignments";
  } else if (
    ql.includes("why") || ql.includes("how") || ql.includes("error") ||
    ql.includes("line") || ql.includes("code") || ql.includes("bug") ||
    ql.includes("bfs") || ql.includes("queue") || ql.includes("empty") ||
    ql.includes("kenapa") || ql.includes("mengapa") || ql.includes("bagaimana") ||
    ql.includes("gimana") || ql.includes("jelaskan") || ql.includes("baris") ||
    ql.includes("kode") || ql.includes("antrian") || ql.includes("kosong") ||
    ql.includes("salah")
  ) {
    intent = "technical";
  }

  // Build hint with persona flavour
  let hint, read, line, actions, switch_tab;

  if (intent === "technical") {
    read    = "READING · CS204 · lab3.py · line 40";
    line    = 40;
    actions = ["focus", "buddy"];
    switch_tab = null;

    if (hasBadminton) {
      hint = isId
        ? "Bayangkan giliran servis bulu tangkis — kamu tandai pemain sudah main sebelum gilirannya tiba. Tandai saat keluar antrian, bukan masuk. Cek baris 40."
        : "Think of a badminton serve rotation — you mark the player as served before their turn arrives. Mark on dequeue, not enqueue, line 40.";
    } else if (hasGraphs) {
      hint = isId
        ? "Di grafik BFS, node ditandai saat masuk antrian — berarti tetangga dilewati sebelum dikunjungi. Tandai saat keluar, baris 40."
        : "In BFS graph traversal the node is marked on enqueue — neighbours get skipped before they're visited. Mark it on pop, line 40.";
    } else {
      hint = isId
        ? "Kamu menandai node sebelum dimasukkan ke antrian — saat sampai depan, tetangganya sudah dilewati. Tandai saat keluar antrian, baris 40."
        : "You mark the node visited before enqueuing it — by the time it reaches the front, its neighbours are already skipped. Mark it on pop, line 40.";
    }
  } else if (intent === "schedule") {
    read    = "READING · today";
    line    = null;
    actions = ["focus"];
    switch_tab = "calendar";
    hint = isId
      ? "CS204 lab 3 tenggat 23:59 malam ini, plus Stats dan Writing masih terbuka. Satu yang mendesak malam ini."
      : "You have CS204 lab 3 due at 23:59, plus Stats and Writing open. One tight deadline tonight.";
  } else if (intent === "assignments") {
    read    = "READING · today";
    line    = null;
    actions = ["focus"];
    switch_tab = "tasks";
    hint = isId
      ? "Tiga yang terbuka: BFS lab 3 (malam ini), Stats problem set, dan Writing 200 kata. BFS yang paling mendesak."
      : "Three things open: BFS lab 3 (due tonight), Stats problem set, and Writing 200 words. BFS is the urgent one.";
  } else {
    read    = "READING · today";
    line    = null;
    actions = [];
    switch_tab = null;
    hint = isId
      ? "Aku bisa lihat harimu dan baris yang kamu kerjakan — tanya tentang tugasmu atau kode yang sedang dibuka."
      : "I can see the day and the line you are on — ask me about your tasks or the code you're working on.";
  }

  return { intent, read, hint, line, actions, switch_tab };
}

// ── HTTP server ─────────────────────────────────────────────────────────────

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  // Health probe
  if (req.method === "GET" && url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, server: "mock-hermes" }));
    return;
  }

  // OpenAI-compatible chat completions
  if (req.method === "POST" && url.pathname === "/v1/chat/completions") {
    let body = "";
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      try {
        const payload = JSON.parse(body);
        const messages = payload.messages ?? [];
        const systemMsg = messages.find((m) => m.role === "system")?.content ?? "";
        const userMsg   = messages.find((m) => m.role === "user")?.content ?? "";

        const hintResp = buildHintResponse(userMsg, systemMsg);
        const content  = JSON.stringify(hintResp);

        const response = {
          id:      "chatcmpl-mock-" + Date.now(),
          object:  "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model:   payload.model ?? "mock",
          choices: [
            {
              index:         0,
              message:       { role: "assistant", content },
              finish_reason: "stop",
            },
          ],
          usage: { prompt_tokens: 80, completion_tokens: 60, total_tokens: 140 },
        };

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(response));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: { message: String(err) } }));
      }
    });
    return;
  }

  // 404 for anything else
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: { message: "not found" } }));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[mock-hermes] OpenAI-compatible mock listening on http://127.0.0.1:${PORT}`);
  console.log(`[mock-hermes] Health: GET http://127.0.0.1:${PORT}/health`);
  console.log(`[mock-hermes] Set in apps/hermes-skill/llm.json:`);
  console.log(`  { "base_url": "http://localhost:${PORT}/v1", "model": "mock", "api_key": "" }`);
});

server.on("error", (err) => {
  console.error("[mock-hermes] Server error:", err);
  process.exit(1);
});
