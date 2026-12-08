#!/usr/bin/env node
/**
 * scripts/verify-hint-engine.mjs — Spec 10 verification tests
 *
 * Run with:
 *   node --experimental-strip-types scripts/verify-hint-engine.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  detectQuestionLang,
  routeIntent,
  passesGuardrails,
  pickSeed,
} from "../apps/desktop/src/lib/useHintEngine.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

async function checkAsync(name, fn) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// 1. Language detection (EN + ASCII Indonesian)
check("detectQuestionLang recognizes English and Indonesian questions", () => {
  assert.equal(detectQuestionLang("why is my queue empty?"), "en");
  assert.equal(detectQuestionLang("explain line 40"), "en");
  assert.equal(detectQuestionLang("what's my schedule today?"), "en");
  assert.equal(detectQuestionLang("kenapa queue saya kosong?"), "id");
  assert.equal(detectQuestionLang("jelaskan baris 40"), "id");
  assert.equal(detectQuestionLang("apa jadwal hari ini?"), "id");
  assert.equal(detectQuestionLang("cek tugas saya malam ini"), "id");
});

// 2. Intent routing (EN + ID)
check("routeIntent routes technical, schedule, assignments, and fallback", () => {
  assert.equal(routeIntent("why is my queue empty?"), "technical");
  assert.equal(routeIntent("kenapa antrian saya kosong?"), "technical");
  assert.equal(routeIntent("what's my schedule today?"), "schedule");
  assert.equal(routeIntent("apa jadwal hari ini?"), "schedule");
  assert.equal(routeIntent("check my assignments"), "assignments");
  assert.equal(routeIntent("cek tugas saya"), "assignments");
  assert.equal(routeIntent("hello"), "fallback");
});

// 3. Guardrails
check("passesGuardrails enforces word count, code blocks, forbidden phrases, line/baris, and language", () => {
  const base = {
    intent: "technical",
    read: "READING · CS204 · lab3.py · line 40",
    hint: "Mark the node when popping from the queue at line 40.",
    line: 40,
    actions: ["focus", "buddy"],
    switch_tab: null,
  };
  assert.equal(passesGuardrails(base, "technical", "en"), true);

  // > 60 words rejected
  const longHint = Array.from({ length: 61 }, () => "word").join(" ") + " line 40";
  assert.equal(passesGuardrails({ ...base, hint: longHint }, "technical", "en"), false);

  // > 3 line fenced code block rejected
  const longFence = "Check line 40:\n```python\na = 1\nb = 2\nc = 3\nd = 4\n```";
  assert.equal(passesGuardrails({ ...base, hint: longFence }, "technical", "en"), false);

  // 3 line fenced code block allowed
  const shortFence = "Check line 40:\n```python\na = 1\nb = 2\nc = 3\n```";
  assert.equal(passesGuardrails({ ...base, hint: shortFence }, "technical", "en"), true);

  // > 3 line indented code block rejected
  const longIndent = "Check line 40:\n    a = 1\n    b = 2\n    c = 3\n    d = 4";
  assert.equal(passesGuardrails({ ...base, hint: longIndent }, "technical", "en"), false);

  // Forbidden phrases rejected
  assert.equal(passesGuardrails({ ...base, hint: "Solution: move visited to pop on line 40." }, "technical", "en"), false);
  assert.equal(passesGuardrails({ ...base, hint: "Here's the fix for line 40." }, "technical", "en"), false);

  // Technical without line/baris rejected
  assert.equal(passesGuardrails({ ...base, hint: "Mark visited when popping from the queue." }, "technical", "en"), false);

  // Indonesian technical hint with "baris 40" accepted when lang=id, rejected when lang=en
  const idHint = {
    ...base,
    hint: "Tandai node saat keluar dari antrian, bukan saat masuk. Cek baris 40.",
  };
  assert.equal(passesGuardrails(idHint, "technical", "id"), true);
  assert.equal(passesGuardrails(idHint, "technical", "en"), false);

  // English technical hint rejected when lang=id
  assert.equal(passesGuardrails(base, "technical", "id"), false);
});

// 4. Prototype seed fallback exact copy
check("pickSeed returns exact prototype copy for BFS, schedule, assignments, fallback", () => {
  const cs204Task = {
    id: "seed-1",
    course: "CS204",
    title: "BFS lab 3",
    due_at: "2026-12-09T23:59:00",
    state: "open",
    planned_day: "2026-12-09",
    sort: 0,
  };
  const bfs = pickSeed("technical", cs204Task);
  assert.equal(bfs.read, "READING · CS204 · lab3.py · line 40");
  assert.equal(bfs.line, 40);
  assert.match(bfs.hint, /Mark it on pop, line 40\./);
  assert.equal(passesGuardrails(bfs, "technical", "en"), true);

  const sched = pickSeed("schedule", cs204Task);
  assert.equal(sched.switch_tab, "calendar");

  const assign = pickSeed("assignments", cs204Task);
  assert.equal(assign.switch_tab, "tasks");
});

// 5. End-to-end mock-hermes.mjs test (persona adaptation + CORE invariants)
await checkAsync("mock-hermes adapts to Badminton vs Graphs and EN vs ID while passing guardrails", async () => {
  const port = 12346;
  const srv = spawn("node", ["scripts/mock-hermes.mjs"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
  });

  try {
    await new Promise((r) => setTimeout(r, 400));

    const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(healthRes.status, 200);

    async function callMock(system, question) {
      const res = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "mock",
          messages: [
            { role: "system", content: system },
            { role: "user", content: `Question: ${question}\nTask: CS204 · BFS lab 3` },
          ],
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      return JSON.parse(data.choices[0].message.content);
    }

    const enBadminton = await callMock(
      "CORE\nReply in English.\nUse analogies from the user's interests when helpful: 🏸 Badminton.",
      "why is my queue empty?"
    );
    const enGraphs = await callMock(
      "CORE\nReply in English.\nUse analogies from the user's interests when helpful: 📊 Graphs.",
      "why is my queue empty?"
    );
    const idBadminton = await callMock(
      "CORE\nReply in Bahasa Indonesia.\nUse analogies from the user's interests when helpful: 🏸 Badminton.",
      "kenapa queue saya kosong?"
    );
    const idGraphs = await callMock(
      "CORE\nReply in Bahasa Indonesia.\nUse analogies from the user's interests when helpful: 📊 Graphs.",
      "kenapa queue saya kosong?"
    );

    assert.notEqual(enBadminton.hint, enGraphs.hint);
    assert.match(enBadminton.hint.toLowerCase(), /badminton/);
    assert.match(enGraphs.hint.toLowerCase(), /graph/);

    assert.notEqual(idBadminton.hint, idGraphs.hint);
    assert.match(idBadminton.hint.toLowerCase(), /bulu tangkis/);
    assert.match(idGraphs.hint.toLowerCase(), /grafik/);

    for (const [resp, lang] of [
      [enBadminton, "en"],
      [enGraphs, "en"],
      [idBadminton, "id"],
      [idGraphs, "id"],
    ]) {
      assert.equal(passesGuardrails(resp, "technical", lang), true);
      assert.doesNotMatch(resp.hint.toLowerCase(), /streak|guilt|shame|lazy|terlambat|malas/);
    }
  } finally {
    srv.kill();
  }
});

// 6. Static checks: credentials isolation, Rust backend hooks, memory schema
check("Static checks: credentials isolation, Rust screen/scripted/memory hooks", () => {
  const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
  assert.match(gitignore, /apps\/hermes-skill\/llm\.json/);

  const serverSrc = fs.readFileSync(path.join(ROOT, "apps/server/src/index.js"), "utf8");
  assert.doesNotMatch(serverSrc, /LLM_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY/);

  const libRs = fs.readFileSync(path.join(ROOT, "apps/desktop/src-tauri/src/lib.rs"), "utf8");
  assert.match(libRs, /parse_scripted_flag/);
  assert.match(libRs, /ensure_and_prune_hint_memory/);
  assert.match(libRs, /14\*86400/);
  assert.match(libRs, /LIMIT 50/);
  assert.match(libRs, /clear_lumi_memory/);

  const answerTsx = fs.readFileSync(path.join(ROOT, "apps/desktop/src/components/Answer/AnswerScreen.tsx"), "utf8");
  assert.match(answerTsx, /buildSeedScreen/);
  assert.match(answerTsx, /screen,/);
});

console.log(`\nAll ${passed} Spec 10 checks passed.`);
