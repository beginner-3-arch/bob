/**
 * e2e tests — Spec 17 · Permissions (screen reading)
 *
 * AC coverage:
 * ✓ Onboarding 7 langkah dengan halaman “What Lumi can see” (Calendar/Notifications/Screen)
 * ✓ Klik task CS204 pertama kali → layar izin; Allow once/Always allow → Answer; Not now → Home
 * ✓ Status izin tampil di Settings; Turn off mengembalikan ke none
 * ✓ `always` tersimpan (`screen_access`), `once` sesi saja
 * ✓ Tanpa izin, request hint tidak membawa konteks layar
 * ✓ Verifikasi Playwright: onboarding 7 langkah, permission screen, Allow once → Answer, settings “allowed once”
 */

import { test, expect, type Page } from "@playwright/test";

// ── Helpers ──────────────────────────────────────────────────────────────────

async function seedOnboardedState(page: Page, screenAccess: "none" | "always" = "none") {
  await page.addInitScript((access) => {
    if (sessionStorage.getItem("__lumi_test_seeded")) return;
    sessionStorage.setItem("__lumi_test_seeded", "1");
    localStorage.setItem(
      "lumi_profile",
      JSON.stringify({
        anon_id: "test-rina-permissions",
        course_code: "CS204",
        tags: ["💻 Informatics", "🎨 Design"],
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
      JSON.stringify({ screen_access: access })
    );
    localStorage.removeItem("lumi_tasks");
  }, screenAccess);
}

async function openHomePanel(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /lumi — hold to listen/i }).click();
  await expect(page.getByRole("tab", { name: "Today" })).toBeVisible();
}

// ── Tests ────────────────────────────────────────────────────────────────────

test.describe("Spec 17 — Permissions (screen reading)", () => {
  test("onboarding has 7 steps including What Lumi can see (Calendar, Notifications, Screen)", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.clear();
    });

    await page.goto("/");

    // Step 1 of 7 — Welcome
    await expect(page.getByLabel("Step 1 of 7")).toBeVisible();
    await expect(page.getByText("Welcome!")).toBeVisible();
    await page.getByRole("button", { name: /set up lumi/i }).click();

    // Step 2 of 7 — Tags
    await expect(page.getByLabel("Step 2 of 7")).toBeVisible();
    await page.getByRole("button", { name: /Informatics/i }).click();
    await page.getByRole("button", { name: /Design/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 3 of 7 — Plans
    await expect(page.getByLabel("Step 3 of 7")).toBeVisible();
    await page.getByRole("button", { name: "Set up first session" }).click();

    // Step 4 of 7 — How Lumi works
    await expect(page.getByLabel("Step 4 of 7")).toBeVisible();
    await page.getByRole("button", { name: "Got it!" }).click();

    // Step 5 of 7 — Community guidelines
    await expect(page.getByLabel("Step 5 of 7")).toBeVisible();
    await page.getByRole("button", { name: "Agree" }).click();

    // Step 6 of 7 — 00e2 What Lumi can see
    await expect(page.getByLabel("Step 6 of 7")).toBeVisible();
    await expect(page.getByRole("heading", { name: "What Lumi can see" })).toBeVisible();
    await expect(page.getByText("Calendar", { exact: true })).toBeVisible();
    await expect(page.getByText("Class times only, read-only.")).toBeVisible();
    await expect(page.getByText("Notifications", { exact: true })).toBeVisible();
    await expect(page.getByText("One quiet nudge when a deadline is close.")).toBeVisible();
    await expect(page.getByText("Screen", { exact: true })).toBeVisible();
    await expect(page.getByText("Only when you tap Get a hint.")).toBeVisible();
    await expect(
      page.getByText("Lumi never shares any of it. You can turn each off in Settings · Privacy.")
    ).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 7 of 7 — Book
    await expect(page.getByLabel("Step 7 of 7")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Book your first quiet block" })).toBeVisible();
    await page.getByRole("button", { name: "Set up my day" }).click();

    // Lands on Home
    await expect(page.getByRole("tab", { name: "Today" })).toBeVisible();
  });

  test("clicking CS204 first time → permission screen; Not now → Home + toast", async ({
    page,
  }) => {
    await seedOnboardedState(page, "none");
    await openHomePanel(page);

    await page.getByRole("button", { name: /CS204 · BFS lab 3/i }).click();

    // Permission screen (25)
    await expect(page.getByText("LUMI ASKS FIRST")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Can I read lab3\.py to give one hint\?/i })
    ).toBeVisible();
    await expect(page.getByText("Only this window, only now.")).toBeVisible();
    await expect(page.getByText("WHAT HAPPENS")).toBeVisible();

    // Turn off is NOT shown when currentAccess === "none"
    await expect(page.getByRole("button", { name: "Turn off screen access" })).toHaveCount(0);

    await page.getByRole("button", { name: "Not now" }).click();

    // Returns to Home with toast
    await expect(page.getByRole("tab", { name: "Today" })).toBeVisible();
    await expect(
      page.getByRole("status").filter({ hasText: "No problem. Lumi can still plan your day." })
    ).toBeVisible();
  });

  test("Allow once → Answer + toast; Settings shows 'allowed once'; resets to 'not allowed' on reload", async ({
    page,
  }) => {
    await seedOnboardedState(page, "none");
    await openHomePanel(page);

    await page.getByRole("button", { name: /CS204 · BFS lab 3/i }).click();
    await expect(page.getByText("LUMI ASKS FIRST")).toBeVisible();

    await page.getByRole("button", { name: "Allow once" }).click();

    // Toast + Answer screen with screen context
    await expect(
      page.getByRole("status").filter({ hasText: "Read once. Nothing saved." })
    ).toBeVisible();
    await expect(page.getByText("READING · CS204 · lab3.py · line 40")).toBeVisible({
      timeout: 5000,
    });

    // Open Settings → Screen access shows "allowed once"
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByText("Screen access")).toBeVisible();
    await expect(page.getByText("allowed once")).toBeVisible();

    // Verify `once` is NOT persisted in localStorage
    const storedAccess = await page.evaluate(() => {
      const raw = localStorage.getItem("lumi_settings");
      return raw ? (JSON.parse(raw) as { screen_access?: string }).screen_access : null;
    });
    expect(storedAccess).toBe("none");

    // Reload page → session-only `once` resets to "not allowed"
    await page.reload();
    await page.getByRole("button", { name: /lumi — hold to listen/i }).click();
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByText("not allowed")).toBeVisible();
  });

  test("Always allow → Answer + persisted across reload; Settings Turn off → none", async ({
    page,
  }) => {
    await seedOnboardedState(page, "none");
    await openHomePanel(page);

    await page.getByRole("button", { name: /CS204 · BFS lab 3/i }).click();
    await expect(page.getByText("LUMI ASKS FIRST")).toBeVisible();

    await page.getByRole("button", { name: "Always allow" }).click();

    // Navigates to Answer
    await expect(page.getByText("READING · CS204 · lab3.py · line 40")).toBeVisible({
      timeout: 5000,
    });

    // Persisted in localStorage
    const storedAccess = await page.evaluate(() => {
      const raw = localStorage.getItem("lumi_settings");
      return raw ? (JSON.parse(raw) as { screen_access?: string }).screen_access : null;
    });
    expect(storedAccess).toBe("always");

    // Reload → still "always allowed" in Settings, and clicking CS204 skips permission screen
    await page.reload();
    await page.getByRole("button", { name: /lumi — hold to listen/i }).click();
    await page.getByRole("button", { name: "CS204 · BFS lab 3, due 23:59" }).click();
    await expect(page.getByText("READING · CS204 · lab3.py · line 40")).toBeVisible({
      timeout: 5000,
    });

    // Settings → Manage → Turn off screen access → returns to Settings as "not allowed"
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByText("always allowed")).toBeVisible();
    await page.getByRole("button", { name: "Screen access settings" }).click();
    await expect(page.getByText("LUMI ASKS FIRST")).toBeVisible();

    const turnOffBtn = page.getByRole("button", { name: "Turn off screen access" });
    await expect(turnOffBtn).toBeVisible();
    await turnOffBtn.click();

    await expect(page.getByText("Screen access")).toBeVisible();
    await expect(page.getByText("not allowed")).toBeVisible();
  });

  test("without permission, hint request does not carry screen context", async ({ page }) => {
    // Mock Tauri IPC invoke to inspect exact `llm_hint` payload
    await page.addInitScript(() => {
      const calls: Array<{ cmd: string; args: Record<string, unknown> }> = [];
      (window as unknown as Record<string, unknown>).__lumiHintCalls = calls;
      (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {
        invoke: async (cmd: string, args: Record<string, unknown> = {}) => {
          calls.push({ cmd, args });
          if (cmd === "llm_hint") {
            const hasScreen = args.screen !== null && args.screen !== undefined;
            return {
              intent: "technical",
              read: hasScreen ? "READING · CS204 · lab3.py · line 40" : "READING · today",
              hint: hasScreen
                ? "Mark the node on pop at line 40 instead of before enqueue."
                : "Trace when you mark nodes visited relative to enqueuing them, check that line.",
              line: hasScreen ? 40 : null,
              actions: ["focus", "buddy"],
              switch_tab: null,
            };
          }
          if (cmd === "load_settings") return {};
          if (cmd === "load_tasks") return [];
          return null;
        },
        transformCallback: () => 0,
      };
    });

    await seedOnboardedState(page, "none");
    await openHomePanel(page);

    // Ask technical question while screenAccess === "none"
    const askInput = page.getByLabel("Ask Lumi");
    await askInput.fill("why is the queue empty on line 40?");
    await askInput.press("Enter");

    await expect(page.getByText("READING · today")).toBeVisible({ timeout: 5000 });
    await expect(page.getByText("READING · CS204 · lab3.py · line 40")).toHaveCount(0);

    // Verify llm_hint received screen: null
    const callsWithoutPerm = await page.evaluate(() =>
      (
        window as unknown as {
          __lumiHintCalls: Array<{ cmd: string; args: { screen?: unknown } }>;
        }
      ).__lumiHintCalls.filter((c) => c.cmd === "llm_hint")
    );
    expect(callsWithoutPerm.length).toBeGreaterThan(0);
    expect(callsWithoutPerm[0].args.screen).toBeNull();

    // Now grant permission via CS204 → Always allow, and confirm screen context IS sent
    await page.getByRole("button", { name: "Calendar" }).click();
    await page.getByRole("tab", { name: "Today" }).click();
    await page.getByRole("button", { name: /CS204 · BFS lab 3/i }).click();
    await page.getByRole("button", { name: "Always allow" }).click();

    await expect(page.getByText("READING · CS204 · lab3.py · line 40")).toBeVisible({
      timeout: 5000,
    });

    const callsWithPerm = await page.evaluate(() =>
      (
        window as unknown as {
          __lumiHintCalls: Array<{ cmd: string; args: { screen?: { file_name?: string } | null } }>;
        }
      ).__lumiHintCalls.filter((c) => c.cmd === "llm_hint")
    );
    const lastCall = callsWithPerm[callsWithPerm.length - 1];
    expect(lastCall.args.screen).toMatchObject({
      file_name: "lab3.py",
      language: "python",
    });
  });
});
