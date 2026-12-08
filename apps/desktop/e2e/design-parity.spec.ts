/**
 * e2e tests — Spec 18 · Design Parity (live shell 760×312)
 *
 * AC coverage:
 * ✓ Panel renders at 760×312 (measured from DOM bounding rect)
 * ✓ Home Today: 3-column widget grid is present
 * ✓ Home Today: avatar rendered as <img> (dot-face orange)
 * ✓ Home Today: top bar has 6 icon buttons (Settings·Calendar·Tasks·Buddy·Screen·Close)
 * ✓ Answer: two-column layout (editor left 290px · overlay right)
 * ✓ Focus: two-column layout (timer left 440px · step right)
 * ✓ Bottom bar shows contextual status text per screen
 */

import { test, expect, type Page } from "@playwright/test";

// ── Helpers ──────────────────────────────────────────────────────────────────

async function seedOnboardedState(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "lumi_profile",
      JSON.stringify({
        anon_id: "test-design-parity",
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
    localStorage.removeItem("lumi_tasks");
    // Allow screen access so CS204 tasks open Answer directly (string map format)
    localStorage.setItem(
      "lumi_settings",
      JSON.stringify({ screen_access: "always", calendar_connected: "0", spotify_connected: "0" })
    );
  });
}

/** Open the panel via notch click */
async function openHomePanel(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /lumi — hold to listen/i }).click();
  await expect(page.getByRole("tab", { name: "Today" })).toBeVisible({ timeout: 5000 });
}

// ── Shell geometry ────────────────────────────────────────────────────────────

test.describe("Spec 18 — Shell 760×312", () => {
  test("panel bounding box is 760×312", async ({ page }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    // Measure the panel element
    const size = await page.evaluate(() => {
      // The panel is the first child of the overlay div
      const panel = document.querySelector('[class*="panel"]') as HTMLElement | null;
      if (!panel) return null;
      const rect = panel.getBoundingClientRect();
      return { width: Math.round(rect.width), height: Math.round(rect.height) };
    });

    expect(size).not.toBeNull();
    expect(size!.width).toBe(760);
    expect(size!.height).toBe(312);
  });

  test("top bar has 6 icon buttons (Settings · Calendar · Tasks · Buddy · Screen · Close)", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    // 6 buttons in the icon row (nav[aria-label="App icons"])
    const iconRow = page.getByRole("navigation", { name: "App icons" });
    await expect(iconRow).toBeVisible();
    const iconBtns = iconRow.getByRole("button");
    await expect(iconBtns).toHaveCount(6);

    // Verify each aria-label
    for (const label of ["Settings", "Calendar", "Tasks", "Buddy", "Screen", "Close"]) {
      await expect(iconRow.getByRole("button", { name: label })).toBeVisible();
    }
  });

  test("avatar in top bar renders as img element", async ({ page }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    const avatarImg = page.locator('[class*="avatar"] img').first();
    await expect(avatarImg).toBeVisible();
    // src should contain 'avatar' (from the Vite ?url import)
    const src = await avatarImg.getAttribute("src");
    expect(src).toBeTruthy();
  });

  test("bottom bar shows 'Today · ready' and functional 'Your profile' button on Home screen", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    const footer = page.locator('[class*="bottomBar"]');
    await expect(footer).toContainText("Today · ready");
    const profileBtn = footer.getByRole("button", { name: "Your profile" });
    await expect(profileBtn).toBeVisible();
    await profileBtn.click();
    await expect(footer).toContainText("Edit profile");
  });

  test("top bar shows Spotify mini pill when spotify_connected is true", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "lumi_profile",
        JSON.stringify({
          anon_id: "test-design-parity",
          course_code: "CS204",
          tags: ["💻 Informatics"],
          plans: ["🖥 Coding"],
          duration: 25,
          quiet_mode: false,
          onboarded_at: "2026-12-09T00:00:00.000Z",
          setup_step: 6,
        })
      );
      localStorage.setItem(
        "lumi_settings",
        JSON.stringify({ screen_access: "always", calendar_connected: "0", spotify_connected: "1" })
      );
    });
    await page.goto("/");
    // When spotify_connected is true, clicking the notch opens Spotify screen
    await page.getByRole("button", { name: /lumi — hold to listen/i }).click();
    await expect(page.getByTestId("spotify-play-pause")).toBeVisible({ timeout: 5000 });

    // Top bar Spotify mini pill is visible and navigates back to Spotify from Home
    const spotifyPill = page.getByRole("button", { name: /Spotify:/i });
    await expect(spotifyPill).toBeVisible();
    await page.getByRole("button", { name: "Tasks" }).click();
    await expect(page.getByRole("tab", { name: /Tasks/i })).toBeVisible();
    await spotifyPill.click();
    await expect(page.getByTestId("spotify-play-pause")).toBeVisible();
  });
});

// ── Home Today 3-column grid ──────────────────────────────────────────────────

test.describe("Spec 18 — Home Today widget grid", () => {
  test("3-column widget grid renders with exact 240/270/190 widths and 87px right widgets", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    const grid = page.getByTestId("today-widget-grid");
    await expect(grid).toBeVisible({ timeout: 3000 });

    // Both widget headers present
    await expect(grid.getByText("NEXT UP")).toBeVisible();
    await expect(grid.getByText("TODAY")).toBeVisible();
    await expect(grid.getByText("CALENDAR")).toBeVisible();
    await expect(grid.getByText("BUDDY")).toBeVisible();

    const boxes = await page.evaluate(() => {
      const nextUp = document.querySelector('[data-testid="widget-next-up"]')?.getBoundingClientRect();
      const today = document.querySelector('[data-testid="widget-today"]')?.getBoundingClientRect();
      const cal = document.querySelector('[data-testid="widget-calendar"]')?.getBoundingClientRect();
      const buddy = document.querySelector('[data-testid="widget-buddy"]')?.getBoundingClientRect();
      return {
        nextUpW: nextUp ? Math.round(nextUp.width) : 0,
        todayW: today ? Math.round(today.width) : 0,
        calW: cal ? Math.round(cal.width) : 0,
        calH: cal ? Math.round(cal.height) : 0,
        buddyW: buddy ? Math.round(buddy.width) : 0,
        buddyH: buddy ? Math.round(buddy.height) : 0,
      };
    });

    expect(boxes.nextUpW).toBe(240);
    expect(boxes.todayW).toBe(270);
    expect(boxes.calW).toBe(190);
    expect(boxes.buddyW).toBe(190);
    expect(boxes.calH).toBe(87);
    expect(boxes.buddyH).toBe(87);
  });

  test("nudge card in widget grid still has correct data-testid and content", async ({ page }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    // The seed has CS204 · BFS lab 3 due tonight
    const nudgeCard = page.getByTestId("nudge-card");
    await expect(nudgeCard).toBeVisible({ timeout: 3000 });
    await expect(nudgeCard).toContainText("due in 2 hours");
  });

  test("AskBar on Today tab navigates to Ask screen on focus (composer on Ask screen)", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    // Confirm Today tab is active
    await expect(page.getByRole("tab", { name: "Today" }).first()).toHaveAttribute(
      "aria-selected",
      "true"
    );

    // AskBar IS present in bottomBar
    const askBar = page.getByLabel("Ask Lumi");
    await expect(askBar).toBeVisible();

    // Clicking it navigates directly to Ask screen
    await askBar.click();
    await expect(page.getByTestId("screen-ask")).toBeVisible({ timeout: 3000 });
  });
});

// ── Answer screen two-column layout ──────────────────────────────────────────

test.describe("Spec 18 — Answer screen (reading 290 + hint 420)", () => {
  test("Answer screen renders 290px reading + 420px hint, line 40 highlight, Start/Find buddy CTAs", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    // Navigate to Answer via CS204 task click
    const taskRow = page.getByTestId("today-widget-grid").getByRole("button", { name: /CS204 · BFS lab 3/i });
    await expect(taskRow).toBeVisible({ timeout: 3000 });
    await taskRow.click();

    await expect(page.locator('[class*="answerOverlay"]')).toBeVisible({ timeout: 5000 });

    const answerDims = await page.evaluate(() => {
      const ed = document.querySelector('[class*="editorAmbient"]')?.getBoundingClientRect();
      const ans = document.querySelector('[class*="answerOverlay"]')?.getBoundingClientRect();
      const hl = document.querySelector('[class*="codeLineHL"]');
      return {
        editorW: ed ? Math.round(ed.width) : 0,
        answerW: ans ? Math.round(ans.width) : 0,
        hlText: hl?.textContent ?? "",
      };
    });

    expect(answerDims.editorW).toBe(290);
    expect(answerDims.answerW).toBe(420);
    expect(answerDims.hlText).toContain("40");

    await expect(page.getByRole("button", { name: /Start 25/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Find a buddy/i })).toBeVisible();
  });

  test("Answer screen bottom bar shows 'Reading…' and functional 'Ask follow-up'", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    const taskRow = page.getByTestId("today-widget-grid").locator('[class*="wTaskRow"]').first();
    await expect(taskRow).toBeVisible({ timeout: 3000 });
    await taskRow.click();

    const footer = page.locator('[class*="bottomBar"]');
    await expect(footer).toContainText("Reading…", { timeout: 3000 });
    await footer.getByRole("button", { name: "Ask follow-up" }).click();
    await expect(page.getByTestId("screen-ask")).toBeVisible({ timeout: 3000 });
  });
});

// ── Focus screen two-column layout ───────────────────────────────────────────

test.describe("Spec 18 — Focus screen (timer 440 + step 270)", () => {
  test("Focus screen renders 440px timer + 270px step with Pause, Done early, and Give up", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    const taskRow = page.getByTestId("today-widget-grid").getByRole("button", { name: /CS204 · BFS lab 3/i });
    await expect(taskRow).toBeVisible({ timeout: 3000 });
    await taskRow.click();

    const startBtn = page.getByRole("button", { name: /Start 25/i });
    await expect(startBtn).toBeVisible({ timeout: 5000 });
    await startBtn.click();

    await expect(page.locator('[class*="timerCol"]')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('[class*="stepCol"]')).toBeVisible({ timeout: 3000 });

    const focusDims = await page.evaluate(() => {
      const timer = document.querySelector('[class*="timerCol"]')?.getBoundingClientRect();
      const step = document.querySelector('[class*="stepCol"]')?.getBoundingClientRect();
      return {
        timerW: timer ? Math.round(timer.width) : 0,
        stepW: step ? Math.round(step.width) : 0,
      };
    });

    expect(focusDims.timerW).toBe(440);
    expect(focusDims.stepW).toBe(270);

    await expect(page.getByRole("button", { name: "Pause" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Done early" }).first()).toBeVisible();
    const giveUpBtn = page.getByRole("button", { name: "Give up" });
    await expect(giveUpBtn).toBeVisible();

    // Give up returns to Home
    await giveUpBtn.click();
    await expect(page.getByTestId("today-widget-grid")).toBeVisible({ timeout: 3000 });
  });

  test("Focus screen bottom bar shows 'Focus session' and Pause toggles Resume", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await openHomePanel(page);

    const taskRow = page.getByTestId("today-widget-grid").getByRole("button", { name: /CS204 · BFS lab 3/i });
    await expect(taskRow).toBeVisible({ timeout: 3000 });
    await taskRow.click();

    const startBtn = page.getByRole("button", { name: /Start 25/i });
    await expect(startBtn).toBeVisible({ timeout: 5000 });
    await startBtn.click();

    const footer = page.locator('[class*="bottomBar"]');
    await expect(footer).toContainText("Focus session", { timeout: 3000 });
    await footer.getByRole("button", { name: "Pause" }).click();
    await expect(footer.getByRole("button", { name: "Resume" })).toBeVisible();
  });
});

// ── Notch compact / minimized dimensions & tokens ─────────────────────────────

test.describe("Spec 18 — Notch compact/minimized 420×42 / 200×34 & tokens", () => {
  test("minimized notch is 200×34, compact hover is 420×42 without 'Lumi ·' prefix", async ({
    page,
  }) => {
    await seedOnboardedState(page);
    await page.goto("/");

    const notch = page.getByRole("button", { name: /lumi — hold to listen/i });
    await expect(notch).toBeVisible();

    const minSize = await notch.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor };
    });
    expect(minSize.w).toBe(200);
    expect(minSize.h).toBe(34);
    expect(minSize.bg).toBe("rgb(5, 6, 8)"); // --notch-bg: #050608

    // Hover to expand to compact mode
    await notch.hover();
    await page.waitForTimeout(300);

    const compactSize = await notch.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    });
    expect(compactSize.w).toBe(420);
    expect(compactSize.h).toBe(42);

    const notchText = await notch.textContent();
    expect(notchText).not.toMatch(/^Lumi ·/);
  });
});
