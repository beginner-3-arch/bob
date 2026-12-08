/**
 * e2e tests — Spec 15 · Buddy edge states
 *
 * AC coverage:
 * ✓ Book → booked; Open session → session; Wrap up → outcome
 * ✓ Cancel booking two-step; Keep booking → booked; Cancel final → offer (rematch)
 * ✓ Outcome 3 choices; "Not for me" → report; pick reason → Done → report-sent ("ANDI IS BLOCKED FOR YOU")
 * ✓ Empty (no-task) and no-match stages have correct copy + CTA
 * ✓ Question-sent stage shows question text + no-read-receipt copy
 * ✓ Playwright: booked → cancel → keep; outcome → report → "Andi is blocked for you"
 */

import { test, expect, type Page } from "@playwright/test";

// ── Helpers ──────────────────────────────────────────────────────────────────

interface MockApiOptions {
  matchId?: string | null;
  matchStatus?: "accepted_self" | "live";
  peerName?: string;
  onDecline?: (matchId: string) => void;
  onReport?: (matchId: string, body: { profile_id?: string; reason?: string }) => void;
  onQuestion?: (body: { question_text?: string }) => void;
}

async function seedOnboardedState(page: Page, tasks?: unknown[]) {
  await page.addInitScript((customTasks) => {
    localStorage.setItem(
      "lumi_profile",
      JSON.stringify({
        anon_id: "test-rina-anon",
        course_code: "CS204",
        tags: ["💻 Informatics", "🏸 Badminton"],
        plans: ["🖥 Coding"],
        duration: 25,
        quiet_mode: false,
        onboarded_at: "2026-12-09T00:00:00.000Z",
        setup_step: 6,
      })
    );
    localStorage.setItem("lumi_active_tab", "today");
    localStorage.setItem(
      "lumi_settings",
      JSON.stringify({ screen_access: "always" })
    );
    if (customTasks !== undefined) {
      localStorage.setItem("lumi_tasks", JSON.stringify(customTasks));
    } else {
      localStorage.removeItem("lumi_tasks");
    }
  }, tasks);
}

async function mockBuddyBackend(page: Page, opts: MockApiOptions = {}) {
  const {
    matchId = "match-andi-1",
    matchStatus = "live",
    peerName = "Andi",
    onDecline,
    onReport,
    onQuestion,
  } = opts;

  let roomEnded = false;

  await page.route("**/v1/**", async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes("/v1/match-requests/instant")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ count: 1, available: false }),
      });
    }

    if (url.endsWith("/v1/match-requests") && method === "POST") {
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: "req-1",
          match_id: matchId,
          offers: matchId ? [{ id: matchId, slot: "Thursday 19:00", status: "proposed" }] : [],
        }),
      });
    }

    const acceptMatch = url.match(/\/v1\/matches\/([^/]+)\/accept$/);
    if (acceptMatch && method === "POST") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: acceptMatch[1],
          status: matchStatus,
          slot: "Thursday 19:00",
          ...(matchStatus === "live" ? { name_a: "You", name_b: peerName } : {}),
        }),
      });
    }

    const declineMatch = url.match(/\/v1\/matches\/([^/]+)\/decline$/);
    if (declineMatch && method === "POST") {
      onDecline?.(declineMatch[1]);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
    }

    const reportMatch = url.match(/\/v1\/matches\/([^/]+)\/report$/);
    if (reportMatch && method === "POST") {
      const body = route.request().postDataJSON() as { profile_id?: string; reason?: string };
      onReport?.(reportMatch[1], body);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, blocked: true }),
      });
    }

    if (url.endsWith("/v1/rooms") && method === "POST") {
      roomEnded = false;
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ id: "room-1" }),
      });
    }

    if (url.includes("/v1/rooms/room-1/join") && method === "POST") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "room-1",
          course_code: "CS204",
          topic: "BFS lab 3",
          members: ["Rina", "Andi", "Maya"],
          pad: "// CS204 BFS",
          pad_rev: 1,
          line: 40,
          quote: "Andi: line 40",
          messages: [],
          remaining_seconds: 2700,
          ended: roomEnded,
        }),
      });
    }

    if (url.includes("/v1/rooms/room-1/events")) {
      return route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: `data: ${JSON.stringify({
          id: "room-1",
          course_code: "CS204",
          topic: "BFS lab 3",
          members: ["Rina", "Andi", "Maya"],
          pad: "// CS204 BFS",
          pad_rev: 1,
          line: 40,
          quote: "Andi: line 40",
          messages: [],
          remaining_seconds: 2700,
          ended: roomEnded,
        })}\n\n`,
      });
    }

    if (url.includes("/v1/rooms/room-1/state")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "room-1",
          course_code: "CS204",
          topic: "BFS lab 3",
          members: ["Rina", "Andi", "Maya"],
          pad: "// CS204 BFS",
          pad_rev: 1,
          line: 40,
          quote: "Andi: line 40",
          messages: [],
          remaining_seconds: 2700,
          ended: roomEnded,
        }),
      });
    }

    if (url.includes("/v1/rooms/room-1/end") && method === "POST") {
      roomEnded = true;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
    }

    if (url.endsWith("/v1/questions") && method === "POST") {
      const body = route.request().postDataJSON() as { question_text?: string };
      onQuestion?.(body);
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ id: "q-1", question_id: "q-1" }),
      });
    }

    if (url.includes("/v1/questions") && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      });
    }

    return route.fulfill({ status: 404, body: "{}" });
  });
}

/** Open Home from the notch, click CS204 task, wait for Answer, click Find a buddy */
async function navigateToBuddyViaTask(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /lumi — hold to listen/i }).click();
  await page.getByRole("button", { name: /CS204 · BFS lab 3/i }).click();
  const findBuddyBtn = page.getByRole("button", { name: /find a buddy/i });
  await expect(findBuddyBtn).toBeVisible({ timeout: 5000 });
  await findBuddyBtn.click();
  await expect(page.getByText("BUDDY · SIDE DOOR")).toBeVisible();
}

// ── Tests ────────────────────────────────────────────────────────────────────

test.describe("Spec 15 — Buddy edge states", () => {
  test("booked → cancel (2-step) → keep → cancel final → offer (rematch)", async ({ page }) => {
    const declined: string[] = [];
    await seedOnboardedState(page);
    await mockBuddyBackend(page, {
      onDecline: (id) => declined.push(id),
    });

    await navigateToBuddyViaTask(page);

    // Book Thursday → stops at booked stage (09b)
    await page.getByRole("button", { name: /book thursday/i }).click();
    const bookedEl = page.getByTestId("stage-booked");
    await expect(bookedEl).toBeVisible();
    await expect(page.getByText("BOOKED", { exact: true })).toBeVisible();
    await expect(page.getByText(/Thursday 19:00 with Andi/i)).toBeVisible();
    await expect(page.getByTestId("btn-open-session")).toBeVisible();

    // Step 1: Cancel booking › → cancel confirmation (29b)
    await page.getByTestId("btn-cancel-booking").click();
    const cancelEl = page.getByTestId("stage-cancel");
    await expect(cancelEl).toBeVisible();
    await expect(page.getByText(/CANCEL THURSDAY\?/i)).toBeVisible();
    await expect(page.getByText(/plain note: can't make it\. No reason is shown\./i)).toBeVisible();

    // Keep booking → returns to booked
    await page.getByTestId("btn-keep-booking").click();
    await expect(bookedEl).toBeVisible();

    // Step 2: Confirm cancel → calls declineMatch and returns to offer
    await page.getByTestId("btn-cancel-booking").click();
    await expect(cancelEl).toBeVisible();
    await page.getByTestId("btn-confirm-cancel").click();

    await expect(page.getByRole("button", { name: /book thursday/i })).toBeVisible();
    expect(declined).toEqual(["match-andi-1"]);
  });

  test("Book → Open session → Wrap up → outcome → Not for me → report → Done → Andi is blocked for you", async ({
    page,
  }) => {
    const reports: Array<{ id: string; reason?: string }> = [];
    await seedOnboardedState(page);
    await mockBuddyBackend(page, {
      onReport: (id, body) => reports.push({ id, reason: body.reason }),
    });

    await navigateToBuddyViaTask(page);

    // Book Thursday → booked
    await page.getByRole("button", { name: /book thursday/i }).click();
    await expect(page.getByTestId("stage-booked")).toBeVisible();

    // Open session → HuddleScreen
    await page.getByTestId("btn-open-session").click();
    const wrapUpBtn = page.getByRole("button", { name: /wrap up/i });
    await expect(wrapUpBtn).toBeVisible();

    // Wrap up → outcome stage (10b), NOT directly Done
    await wrapUpBtn.click();
    const outcomeEl = page.getByTestId("stage-outcome");
    await expect(outcomeEl).toBeVisible();
    await expect(page.getByText(/WAS THIS A GOOD MATCH\?/i)).toBeVisible();
    await expect(page.getByTestId("btn-outcome-helpful")).toBeVisible();
    await expect(page.getByTestId("btn-outcome-okay")).toBeVisible();
    await expect(page.getByTestId("btn-outcome-not-for-me")).toBeVisible();

    // Not for me → report stage (10c)
    await page.getByTestId("btn-outcome-not-for-me").click();
    const reportEl = page.getByTestId("stage-report");
    await expect(reportEl).toBeVisible();
    await expect(page.getByText(/PICK THE CLOSEST ONE/i)).toBeVisible();
    await expect(page.getByTestId("btn-report-no-show")).toBeVisible();
    await expect(page.getByTestId("btn-report-off-topic")).toBeVisible();
    await expect(page.getByTestId("btn-report-unkind")).toBeVisible();

    // Done is disabled until a reason is picked
    const reportDoneBtn = page.getByTestId("btn-report-done");
    await expect(reportDoneBtn).toBeDisabled();

    // Pick Unkind → click Done → report-sent (10d)
    await page.getByTestId("btn-report-unkind").click();
    await expect(reportDoneBtn).toBeEnabled();
    await reportDoneBtn.click();

    const reportSentEl = page.getByTestId("stage-report-sent");
    await expect(reportSentEl).toBeVisible();
    await expect(page.getByText(/ANDI IS BLOCKED FOR YOU/i)).toBeVisible();
    await expect(page.getByText("Blocked", { exact: true })).toBeVisible();
    await expect(page.getByText("Reported", { exact: true })).toBeVisible();
    expect(reports).toEqual([{ id: "match-andi-1", reason: "unkind" }]);

    // Done → DoneScreen (and task was marked done on Wrap up)
    await page.getByTestId("btn-report-sent-done").click();
    await expect(page.getByText(/Back to Lumi/i)).toBeVisible();
    await expect(page.getByText("2 of 4", { exact: true })).toBeVisible();
  });

  test("Outcome Helpful → DoneScreen", async ({ page }) => {
    await seedOnboardedState(page);
    await mockBuddyBackend(page);

    await navigateToBuddyViaTask(page);
    await page.getByRole("button", { name: /book thursday/i }).click();
    await page.getByTestId("btn-open-session").click();
    await page.getByRole("button", { name: /wrap up/i }).click();

    await expect(page.getByTestId("stage-outcome")).toBeVisible();
    await page.getByTestId("btn-outcome-helpful").click();

    await expect(page.getByText(/Back to Lumi/i)).toBeVisible();
  });

  test("Report Just rematch me → calls decline and returns to offer", async ({ page }) => {
    const declined: string[] = [];
    await seedOnboardedState(page);
    await mockBuddyBackend(page, {
      onDecline: (id) => declined.push(id),
    });

    await navigateToBuddyViaTask(page);
    await page.getByRole("button", { name: /book thursday/i }).click();
    await page.getByTestId("btn-open-session").click();
    await page.getByRole("button", { name: /wrap up/i }).click();

    await page.getByTestId("btn-outcome-not-for-me").click();
    await expect(page.getByTestId("stage-report")).toBeVisible();
    await page.getByTestId("btn-just-rematch").click();

    await expect(page.getByRole("button", { name: /book thursday/i })).toBeVisible();
    expect(declined).toEqual(["match-andi-1"]);
  });

  test("No-match stage when API returns match_id: null → Widen the search returns to offer", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await mockBuddyBackend(page, { matchId: null });

    await navigateToBuddyViaTask(page);
    await page.getByRole("button", { name: /book thursday/i }).click();

    const noMatchEl = page.getByTestId("stage-no-match");
    await expect(noMatchEl).toBeVisible();
    await expect(page.getByText(/NO MATCH YET/i)).toBeVisible();
    await expect(page.getByText(/Nobody from CS204 is free this week/i)).toBeVisible();
    await expect(page.getByText(/Lumi keeps looking/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /tell me later/i })).toBeVisible();

    await page.getByTestId("btn-widen-search").click();
    await expect(page.getByRole("button", { name: /book thursday/i })).toBeVisible();
  });

  test("None (empty) stage when no task is active shows THE SESSION + Add a task CTA", async ({
    page,
  }) => {
    await seedOnboardedState(page, []);
    await mockBuddyBackend(page);

    await page.goto("/");
    await page.getByRole("button", { name: /lumi — hold to listen/i }).click();

    // Ask Lumi for a buddy when no task is selected
    const askInput = page.getByLabel("Ask Lumi");
    await askInput.click();
    await page.getByLabel("Ask Lumi").fill("find a buddy");
    await page.getByLabel("Ask Lumi").press("Enter");

    const findBuddyBtn = page.getByRole("button", { name: /find a buddy/i });
    await expect(findBuddyBtn).toBeVisible({ timeout: 5000 });
    await findBuddyBtn.click();

    const noneEl = page.getByTestId("stage-none");
    await expect(noneEl).toBeVisible();
    await expect(page.getByText(/THE SESSION/i)).toBeVisible();
    await expect(page.getByText(/45 min · cameras off · 3 in · first names only/i)).toBeVisible();
    await expect(page.getByText(/Opens with a task/i)).toBeVisible();

    // Add a task → opens new task form
    await page.getByTestId("btn-add-task").click();
    await expect(page.getByRole("button", { name: /save|add task/i })).toBeVisible();
  });

  test("Question-sent stage displays quoted question + no read receipt copy", async ({ page }) => {
    const questions: string[] = [];
    await seedOnboardedState(page);
    await mockBuddyBackend(page, {
      onQuestion: (b) => {
        if (b.question_text) questions.push(b.question_text);
      },
    });

    await navigateToBuddyViaTask(page);

    await page.getByRole("button", { name: /leave an async question/i }).click();
    const textarea = page.getByLabel("Async question text");
    await textarea.fill("Why does BFS skip D on line 40?");
    await page.getByRole("button", { name: /send question/i }).click();

    const qSentEl = page.getByTestId("stage-question-sent");
    await expect(qSentEl).toBeVisible();
    await expect(page.getByText(/LEFT FOR ANDI/i)).toBeVisible();
    await expect(page.getByText(/"Why does BFS skip D on line 40\?"/)).toBeVisible();
    await expect(page.getByText(/No read receipt, no hurry\./i)).toBeVisible();
    await expect(page.getByRole("button", { name: /back to today/i })).toBeVisible();
    expect(questions).toEqual(["Why does BFS skip D on line 40?"]);

    await page.getByRole("button", { name: /back to today/i }).click();
    await expect(page.getByRole("tab", { name: "Today" })).toBeVisible();
  });
});
