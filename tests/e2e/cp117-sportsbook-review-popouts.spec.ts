import { expect, test } from "@playwright/test";

const profile = "profile-demo-001";
const record = "CP117-CELL-001";
const owned = `/profiles/${profile}/tracker/sportsbook-bets`;

test.beforeEach(async ({ page }) => {
  const health = await (await page.request.get("/api/healthz")).json();
  expect(health.database_classification).toBe("isolated");
  expect(health.database_identity).toBe("cp117-integration-synthetic");
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9157/");
  // A fresh disposable preview starts on the current week; the synthetic
  // November Sportsbook rows must be visible without another suite priming it.
  const range = await page.request.put("/api/fund-manager/preferences/selected-range", {
    data: { selected_range_preset: "All Dates", selected_range_custom_start: null, selected_range_custom_end: null },
  });
  expect(range.ok()).toBeTruthy();
});

for (const scope of ["owned", "combined"] as const) {
  test(`${scope} Back Bet review stays read-only and returns to its ledger`, async ({ page }) => {
    const sportsbookWrites: string[] = [];
    page.on("request", request => {
      const path = new URL(request.url()).pathname;
      // The Workbench's POST /preview calculates without persisting; watch the
      // actual collection and record command endpoints instead.
      if ((path === `/api/profiles/${profile}/sportsbook-bets` && request.method() === "POST") ||
          (path === `/api/profiles/${profile}/sportsbook-bets/${record}` && !["GET", "HEAD"].includes(request.method()))) {
        sportsbookWrites.push(`${request.method()} ${path}`);
      }
    });
    const beforeResponse = await page.request.get(`/api/profiles/${profile}/sportsbook-bets/${record}`);
    expect(beforeResponse.ok()).toBeTruthy();
    const before = await beforeResponse.json();
    const route = scope === "owned" ? owned : `/tracker/sportsbook-bets?profile=${profile}&q=${record}`;
    await page.goto(route);
    const table = page.locator(`[data-pd-id="${scope === "owned" ? "sportsbook" : "combined.sportsbook-bets"}.table-scroll"]`);
    const back = table.locator(`td[data-ledger-row${scope === "owned" ? `="${record}"` : ""}][data-ledger-column="back_bet_status"]`).filter({ has: page.locator("text=Not Placed") }).first();
    // A cell review is activated by the existing spreadsheet double-click or keyboard path.
    await back.dblclick();
    const popout = page.locator(`[data-pd-id="${scope === "owned" ? "sportsbook" : "combined.sportsbook-bets"}.protected-cell"]`);
    await expect(popout).toBeVisible();
    await expect(popout).toContainText("Back Bet review");
    await expect(popout).toContainText(record);
    await expect(popout).toContainText("These entries alone do not prove external placement");
    await page.keyboard.press("Escape");
    await expect(popout).toHaveCount(0);
    await expect(back).toBeFocused();
    await back.press("Enter");
    await popout.getByRole("button", { name: /Placement/ }).click();
    const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
    await expect(workbench).toBeVisible();
    await expect(workbench.getByLabel("Event name", { exact: true })).toHaveValue(before.event_name);
    await expect(workbench.locator('[data-pd-id="bet-workbench.stage.placement"]')).toHaveAttribute("aria-current", "step");
    await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(workbench).toHaveCount(0);
    await expect.poll(() => new URL(page.url()).pathname).toBe(scope === "owned" ? owned : "/tracker/sportsbook-bets");
    if (scope === "combined") {
      expect(new URL(page.url()).searchParams.get("profile")).toBe(profile);
      expect(new URL(page.url()).searchParams.get("q")).toBe(record);
      await expect(back).toBeFocused();
    }
    const after = await (await page.request.get(`/api/profiles/${profile}/sportsbook-bets/${record}`)).json();
    expect(after).toEqual(before);
    expect(sportsbookWrites).toEqual([]);
  });
}

for (const scope of ["owned", "combined"] as const) test(`${scope} Placed/Pending Status review explains the missing result and opens Finish`, async ({ page }) => {
  const id = "CP117-REVIEW-PENDING-001";
  const eventName = "Synthetic pending result review";
  const endpoint = `/api/profiles/${profile}/sportsbook-bets/${id}`;
  const existing = await page.request.get(endpoint);
  if (existing.status() === 404) {
    const created = await page.request.post(`/api/profiles/${profile}/sportsbook-bets`, { data: {
      sportsbook_bet_id: id, event_name: eventName, offer_text: "Synthetic review-only fixture",
      offer_name: "Demo Offer", bookmaker: "Bookmaker A", offer_type: "Bet & Get",
      bet_type: "Single", fixture_type: "Football", market: "Match Odds", status: "Placed",
      result: "Pending", back_stake: "10.00", back_odds: "2.10", match_strategy: "Standard",
      lay_odds_1: "2.20", lay_actual: "9.54", lay_matched_stake_1: "9.54",
      lay_commission_1: "0.02", exchange_name: "Matchbook", date_settled: "2026-11-03T18:00",
      user_notes: "Synthetic only",
    } });
    expect(created.status(), await created.text()).toBe(201);
  } else expect(existing.ok()).toBeTruthy();
  const before = await (await page.request.get(endpoint)).json();
  const sportsbookWrites: string[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname === endpoint && !["GET", "HEAD"].includes(request.method())) sportsbookWrites.push(request.method());
  });
  await page.goto(scope === "owned" ? owned : `/tracker/sportsbook-bets?profile=${profile}&q=${encodeURIComponent(eventName)}`);
  if (scope === "owned") await page.getByRole("searchbox", { name: "Search sportsbook rows" }).fill(eventName);
  const rowKey = scope === "owned" ? id : `${encodeURIComponent(profile)}::${encodeURIComponent(id)}`;
  const status = page.locator(`[data-pd-id="${scope === "owned" ? "sportsbook" : "combined.sportsbook-bets"}.table-scroll"] td[data-ledger-row="${rowKey}"][data-ledger-column="status"]`);
  await status.dblclick();
  const popout = page.locator(`[data-pd-id="${scope === "owned" ? "sportsbook" : "combined.sportsbook-bets"}.protected-cell"]`);
  await expect(popout).toContainText("Status: Placed. Result: Pending.");
  await expect(popout).toContainText("recorded result is still needed");
  await popout.getByRole("button", { name: "Review Status in Finish / Review" }).click();
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await expect(workbench.locator('[data-pd-id="bet-workbench.stage.finish"]')).toHaveAttribute("aria-current", "step");
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(workbench).toHaveCount(0);
  const after = await (await page.request.get(endpoint)).json();
  expect(after).toEqual(before);
  expect(sportsbookWrites).toEqual([]);
});

test("settled Status review points to the protected correction path", async ({ page }) => {
  const id = "SB-SEED-001";
  const endpoint = `/api/profiles/${profile}/sportsbook-bets/${id}`;
  const before = await (await page.request.get(endpoint)).json();
  const sportsbookWrites: string[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname === endpoint && !["GET", "HEAD"].includes(request.method())) sportsbookWrites.push(request.method());
  });
  await page.goto(`${owned}?record=${id}`);
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await expect(workbench).toBeVisible();
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  const table = page.locator('[data-pd-id="sportsbook.table-scroll"]');
  const status = table.locator(`td[data-ledger-row="${id}"][data-ledger-column="status"]`);
  await status.dblclick();
  const popout = page.locator('[data-pd-id="sportsbook.protected-cell"]');
  await expect(popout).toContainText("Status review");
  await expect(popout).toContainText("Review Correction remains the audited change path");
  await popout.getByRole("button", { name: "Review protected status in Workbench" }).click();
  await expect(workbench.locator('[data-pd-id="bet-workbench.stage.finish"]')).toHaveAttribute("aria-current", "step");
  await expect(workbench.getByRole("button", { name: "Review Correction" })).toBeVisible();
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(workbench).toHaveCount(0);
  expect(await (await page.request.get(endpoint)).json()).toEqual(before);
  expect(sportsbookWrites).toEqual([]);
});

test("narrow keyboard review remains in the viewport and Escape restores cell focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const theme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.evaluate(value => localStorage.setItem("openforge-theme", value), theme);
    await page.goto(owned);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.getByRole("searchbox", { name: "Search sportsbook rows" }).fill("Synthetic cell review 1");
    const cell = page.locator(`td[data-ledger-row="${record}"][data-ledger-column="back_bet_status"]`);
    await cell.focus();
    await cell.press("F2");
    const popout = page.locator('[data-pd-id="sportsbook.protected-cell"]');
    await expect(popout).toBeVisible();
    const bounds = await popout.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(391);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(845);
    expect(await popout.evaluate(node => getComputedStyle(node).boxShadow)).toBe("none");
    await page.keyboard.press("Escape");
    await expect(popout).toHaveCount(0);
    await expect(cell).toBeFocused();
  }
});
