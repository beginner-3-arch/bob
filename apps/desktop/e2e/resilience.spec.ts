/**
 * e2e tests — Spec 16 · Resilience
 *
 * AC coverage:
 * ✓ Nudge screen: card → screen → Start/Open/Later work; notch follows
 * ✓ Offline: dispatch offline event → screen appears; dispatch online → Home + toast
 * ✓ Answer-failed: ?hintfail=1 → screen; Try again → Answer; Ask differently → Ask with draft
 */

import { test, expect, type Page } from "@playwright/test";

// ── Helpers ──────────────────────────────────────────────────────────────────

async function seedOnboardedState(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "lumi_profile",
      JSON.stringify({
        anon_id: "test-rina-resilience",
        course_code: "CS204",
        tags: ["💻 Informatics"],
        plans: ["🖥 Coding"],
        duration: 25,
        quiet_mode: false,
        onboarded_at: "2026-12-09T00:00:00.000Z",
        setup_step: 6,
      })
    );
    localStorage.setItem("lumi_active_tab", "today");
    // Ensure we have a task due today (seed tasks from useTodayTasks already handle this,
    // but we clear storage so the seed is used)
    localStorage.removeItem("lumi_tasks");
  });
}

/** Navigate to the Home panel via notch click */
async function openHomePanel(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /lumi — hold to listen/i }).click();
  await expect(page.getByRole("tab", { name: "Today" })).toBeVisible();
}

// ── Nudge tests ───────────────────────────────────────────────────────────────

test.describe("Spec 16 — Nudge (screen 26)", () => {
  test("nudge card in Today → nudge screen shows; Start 25 min → focus; notch title updates", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    // The seed has CS204 · BFS lab 3 due tonight — nudge card should appear
    const nudgeCard = page.getByTestId("nudge-card");
    await expect(nudgeCard).toBeVisible({ timeout: 3000 });

    // The card text matches spec
    await expect(nudgeCard).toContainText("due in 2 hours");
    await expect(nudgeCard).toContainText("One session is enough to start.");
    await expect(nudgeCard).toHaveAttribute("aria-label", "Open deadline nudge");

    // Click → nudge screen
    await nudgeCard.click();
    const nudgeScreen = page.getByTestId("screen-nudge");
    await expect(nudgeScreen).toBeVisible();
    await expect(page.getByRole("tablist")).toHaveCount(0);
    await expect(page.getByLabel("Ask Lumi")).toHaveCount(0);
    await expect(page.getByText("DEADLINE NUDGE")).toBeVisible();
    await expect(page.getByText(/due in 2 hours/i)).toBeVisible();
    await expect(page.getByText("One session is enough to start.")).toBeVisible();

    // Start 25 min → focus screen
    await page.getByTestId("btn-nudge-start-focus").click();
    // Focus screen shows remaining time (Pause button is visible)
    await expect(page.getByRole("button", { name: "Pause" }).first()).toBeVisible({
      timeout: 3000,
    });
  });

  test("nudge card → Open task → Answer screen", async ({ page }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    const nudgeCard = page.getByTestId("nudge-card");
    await expect(nudgeCard).toBeVisible({ timeout: 3000 });
    await nudgeCard.click();

    await expect(page.getByTestId("screen-nudge")).toBeVisible();
    await page.getByTestId("btn-nudge-open-task").click();

    // Should navigate to answer screen (reading bar or answer overlay appears)
    await expect(
      page.locator('[class*="readingBarWrap"], [class*="answerOverlay"]').first()
    ).toBeVisible({ timeout: 3000 });
  });

  test("nudge card → Later → panel closes, shows nudge toast, and notch follows", async ({ page }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    const nudgeCard = page.getByTestId("nudge-card");
    await expect(nudgeCard).toBeVisible({ timeout: 3000 });
    await nudgeCard.click();

    await expect(page.getByTestId("screen-nudge")).toBeVisible();

    // Later → closes panel to idle notch and shows "1 nudge" toast
    await page.getByTestId("btn-nudge-later").click();

    const notch = page.getByRole("button", { name: /lumi — hold to listen/i });
    await expect(notch).toBeVisible({ timeout: 2000 });
    await expect(page.getByRole("tab", { name: "Today" })).toHaveCount(0);

    // Toast "1 nudge" appears
    await expect(page.getByRole("status").filter({ hasText: "1 nudge" })).toBeVisible({
      timeout: 2000,
    });

    // Hover notch → compact mode shows nudge title & sub
    await notch.hover();
    await expect(notch).toContainText("CS204 · BFS lab 3 is due in 2 hours");
    await expect(notch).toContainText("One session is enough to start.");
  });
});

// ── Offline tests ─────────────────────────────────────────────────────────────

test.describe("Spec 16 — Offline (screen 28)", () => {
  test("dispatch offline event → offline screen; Try again (online) → Home + toast", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    // Dispatch offline event
    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
      window.dispatchEvent(new Event("offline"));
    });

    // Offline screen appears without tabs or composer
    const offlineScreen = page.getByTestId("screen-offline");
    await expect(offlineScreen).toBeVisible({ timeout: 3000 });
    await expect(page.getByRole("tablist")).toHaveCount(0);
    await expect(page.getByLabel("Ask Lumi")).toHaveCount(0);
    await expect(page.getByText("NO CONNECTION")).toBeVisible();
    await expect(page.getByText("Can't reach the internet.")).toBeVisible();
    await expect(page.getByText("Your plan and tasks still work on this Mac.")).toBeVisible();
    await expect(page.getByText("Calendar")).toBeVisible();
    await expect(page.getByText("Focus session")).toBeVisible();

    // Come back online → go home and show toast
    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
      window.dispatchEvent(new Event("online"));
    });

    // Home screen returns
    await expect(page.getByRole("tab", { name: "Today" })).toBeVisible({ timeout: 3000 });

    // "Back online." toast
    await expect(page.getByRole("status").filter({ hasText: "Back online." })).toBeVisible({
      timeout: 2000,
    });
  });

  test("offline screen: Work offline → Home → Tasks tab", async ({ page }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
      window.dispatchEvent(new Event("offline"));
    });

    await expect(page.getByTestId("screen-offline")).toBeVisible({ timeout: 3000 });

    // Work offline → Home → Tasks tab
    await page.getByTestId("btn-work-offline").click();
    const tasksTab = page.getByRole("tab", { name: /Tasks/i });
    await expect(tasksTab).toBeVisible({ timeout: 2000 });
    await expect(tasksTab).toHaveAttribute("aria-selected", "true");
  });

  test("offline screen: Try again while still offline → 'Still offline.' toast", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
      window.dispatchEvent(new Event("offline"));
    });

    await expect(page.getByTestId("screen-offline")).toBeVisible({ timeout: 3000 });

    // Try again while still offline
    await page.evaluate(() => {
      // navigator.onLine stays false
    });
    await page.getByTestId("btn-try-again").click();

    await expect(page.getByRole("status").filter({ hasText: "Still offline." })).toBeVisible({
      timeout: 2000,
    });
  });
});

// ── Answer-failed tests ───────────────────────────────────────────────────────

test.describe("Spec 16 — Answer failed (screen 28b)", () => {
  test("?hintfail=1 → answer-failed screen; question is saved", async ({ page }) => {
    await seedOnboardedState(page);
    await page.goto("/?hintfail=1");

    // Open panel and ask a question
    await page.getByRole("button", { name: /lumi — hold to listen/i }).click();

    const askInput = page.getByLabel("Ask Lumi");
    await askInput.fill("why is the queue empty on line 40?");
    await askInput.press("Enter");

    // Should land on answer-failed (hintfail=1 bypasses engine) without tabs or composer
    const failedScreen = page.getByTestId("screen-answer-failed");
    await expect(failedScreen).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole("tablist")).toHaveCount(0);
    await expect(page.getByLabel("Ask Lumi")).toHaveCount(0);

    await expect(page.getByText("SOMETHING FAILED")).toBeVisible();
    await expect(page.getByText("That one didn't go through.")).toBeVisible();
    await expect(page.getByText(/ANSWER TIMED OUT/)).toBeVisible();

    // Saved question is visible in the panel
    const savedEl = page.locator('[aria-label="Saved question"]');
    await expect(savedEl).toBeVisible();
    await expect(savedEl).toContainText("why is the queue empty on line 40?");

    // Closing panel updates notch to "Couldn't answer" / "the answer timed out"
    await page.getByRole("button", { name: "Close" }).click();
    const notch = page.getByRole("button", { name: /lumi — hold to listen/i });
    await expect(notch).toBeVisible();
    await notch.hover();
    await expect(notch).toContainText("Couldn't answer");
    await expect(notch).toContainText("the answer timed out");
  });

  test("answer-failed: Try again → Answer screen (re-navigates)", async ({ page }) => {
    await seedOnboardedState(page);
    await page.goto("/?hintfail=1");

    await page.getByRole("button", { name: /lumi — hold to listen/i }).click();
    const askInput = page.getByLabel("Ask Lumi");
    await askInput.fill("why is queue empty?");
    await askInput.press("Enter");

    await expect(page.getByTestId("screen-answer-failed")).toBeVisible({ timeout: 5000 });

    await page.getByTestId("btn-try-again-failed").click();

    // Should navigate back to answer (reading bar or answer overlay visible)
    await expect(
      page.locator('[class*="readingBarWrap"], [class*="answerOverlay"]').first()
    ).toBeVisible({ timeout: 3000 });
    await expect(page.locator('[class*="answerOverlay"]')).toBeVisible({ timeout: 3000 });
  });

  test("answer-failed: Ask differently → Ask screen with draft question", async ({ page }) => {
    await seedOnboardedState(page);
    await page.goto("/?hintfail=1");

    await page.getByRole("button", { name: /lumi — hold to listen/i }).click();
    const askInput = page.getByLabel("Ask Lumi");
    const question = "why is queue empty on line 40?";
    await askInput.fill(question);
    await askInput.press("Enter");

    await expect(page.getByTestId("screen-answer-failed")).toBeVisible({ timeout: 5000 });

    await page.getByTestId("btn-ask-differently").click();

    // Should navigate to Ask screen with the draft pre-filled
    const askScreen = page.getByLabel("Ask Lumi");
    await expect(askScreen).toBeVisible({ timeout: 2000 });
    await expect(askScreen).toHaveValue(question);
  });
});
