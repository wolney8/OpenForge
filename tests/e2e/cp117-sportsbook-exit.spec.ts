import { expect, test } from "@playwright/test";

const profile = "profile-demo-001";
const owned = `/profiles/${profile}/tracker/sportsbook-bets`;
const authURL = process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9127/";
const baseURL = process.env.OPENFORGE_E2E_BASE_URL ?? "http://127.0.0.1:3010";

test.beforeEach(async ({ page }) => {
  const health = await (await page.request.get("/api/healthz")).json();
  expect(health.database_classification).toBe("isolated");
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(authURL);
  const range = await page.request.put("/api/fund-manager/preferences/selected-range", { data: { selected_range_preset: "All Dates", selected_range_custom_start: null, selected_range_custom_end: null } });
  expect(range.ok()).toBeTruthy();
});

async function ensureReviewedPlan(page: import("@playwright/test").Page, id: string) {
  const existing = await page.request.get(`/api/profiles/${profile}/sportsbook-bets/${id}`);
  if (existing.ok()) return await existing.json() as { lay_plan_json: string; offer_name: string };
  expect(existing.status()).toBe(404);
  const accountsResponse = await page.request.get(`/api/profiles/${profile}/accounts`);
  expect(accountsResponse.ok()).toBeTruthy();
  const accounts = await accountsResponse.json() as Array<{ account_id: string; account: string; type: string }>;
  const exchange = accounts.find(row => row.type === "Exchange" && row.account === "Matchbook");
  expect(exchange).toBeTruthy();
  const commissionsResponse = await page.request.get(`/api/profiles/${profile}/exchange-commissions`);
  expect(commissionsResponse.ok()).toBeTruthy();
  const commissions = await commissionsResponse.json() as Array<{ exchange_name: string; commission_rate: string }>;
  const commission = commissions.find(row => row.exchange_name === exchange!.account)?.commission_rate;
  expect(commission).toBeTruthy();
  const plan = {
    schema_version: "lay-plan-v1", revision: 0, calculation_contract_version: "workbook-reference-v1",
    backing_basis: "Normal", back_stake: "10.00", back_odds: "2.10", lay_odds: "2.12",
    selected_strategy: "Standard", custom_lay_stake: "", exchange_name: exchange!.account,
    exchange_account_id: exchange!.account_id, commission_units: "ratio", commission,
    commission_origin: "default", reviewed_planned_lay_stake: "", source_identity: "", source_checksum: "",
  };
  const created = await page.request.post(`/api/profiles/${profile}/sportsbook-bets`, { data: {
    sportsbook_bet_id: id, event_name: "Synthetic reviewed plan exit", offer_text: "Synthetic source",
    offer_name: "Synthetic plan offer", bookmaker: "Bookmaker A", offer_type: "Bet & Get",
    bet_type: "Single", fixture_type: "Football", market: "Match Odds", status: "Prospecting",
    result: "Pending", back_stake: "10.00", back_odds: "2.10", match_strategy: "Standard",
    lay_odds_1: "2.12", exchange_name: exchange!.account, lay_plan_json: JSON.stringify(plan),
    date_settled: "2026-11-29T15:00",
  } });
  expect(created.status(), await created.text()).toBe(201);
  return await (await page.request.get(`/api/profiles/${profile}/sportsbook-bets/${id}`)).json() as { lay_plan_json: string; offer_name: string };
}

test("Sportsbook exit: untouched owned Edit returns without a dirty prompt", async ({ page }) => {
  for (const record of ["SB-SEED-001", "CP117-CELL-001"]) {
    await page.goto(`${owned}?record=${record}`);
    const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
    await expect(workbench).toBeVisible();
    await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByRole("dialog", { name: /unsaved/i })).toHaveCount(0);
    await expect(workbench).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`${owned}$`));
  }
});

test("Sportsbook exit: untouched combined Edit returns directly to filtered combined ledger", async ({ page }) => {
  const combined = `/tracker/sportsbook-bets?profile=${profile}&q=Synthetic%20cell%20review&f_status=Prospecting`;
  let savedViewWrites = 0;
  page.on("request", request => { if (request.url().includes("/ledger-views/") && request.method() !== "GET") savedViewWrites++; });
  await page.goto(combined);
  await page.locator('[data-pd-id="combined.sportsbook-bets.columns"]').click();
  await page.locator('[data-pd-id="sportsbook-bets.column-order"]').getByRole("button", { name: "Move Settles right" }).click();
  await page.locator('[data-pd-id="combined.sportsbook-bets.columns"]').click();
  await expect(page.locator("table.data-table thead th").nth(1)).not.toContainText("Settles");
  const row = page.locator('[data-pd-id="combined.sportsbook-bets.table-scroll"] tbody tr', { hasText: "Synthetic cell review" }).first();
  await expect(row).toBeVisible();
  await row.locator("a").first().click();
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await expect(workbench).toBeVisible();
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /unsaved/i })).toHaveCount(0);
  await expect(page).toHaveURL(/\/tracker\/sportsbook-bets\?.*profile=.*q=Synthetic.*f_status=Prospecting/);
  await expect(page.locator("table.data-table thead th").nth(1)).not.toContainText("Settles");
  expect(savedViewWrites).toBe(0);
  await row.locator("a").first().click();
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  const offer = workbench.getByLabel("Offer Name", { exact: true });
  const original = await offer.inputValue();
  await offer.fill(`${original} draft`);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  const guard = page.getByRole("dialog", { name: /unsaved/i });
  await expect(guard).toBeVisible();
  await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(offer).toHaveValue(`${original} draft`);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await guard.getByRole("button", { name: "Discard changes" }).click();
  await expect(page).toHaveURL(/\/tracker\/sportsbook-bets\?.*profile=.*q=Synthetic.*f_status=Prospecting/);
  await expect(page.locator("table.data-table thead th").nth(1)).not.toContainText("Settles");
  expect(savedViewWrites).toBe(0);
  await row.locator("a").first().click();
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  await expect(workbench.getByLabel("Offer Name", { exact: true })).toHaveValue(original);
  await page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Sportsbook Bets" }).click();
  await expect(page).toHaveURL(new RegExp(`${owned}$`));
});

test("Sportsbook exit: owned Edit saves Offer Name, then restores it through the Workbench", async ({ page }) => {
  await page.goto(`${owned}?record=CP117-CELL-001`);
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  const offer = workbench.getByLabel("Offer Name", { exact: true });
  const original = await offer.inputValue();
  const changed = `${original} exit check`;
  await offer.fill(changed);
  await workbench.getByRole("button", { name: "Save Existing Bet" }).click();
  await expect(workbench).toHaveCount(0);
  await page.goto(`${owned}?record=CP117-CELL-001`);
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  await expect(offer).toHaveValue(changed);
  await offer.fill(original);
  await workbench.getByRole("button", { name: "Save Existing Bet" }).click();
  await expect(workbench).toHaveCount(0);
  await page.goto(`${owned}?record=CP117-CELL-001`);
  await expect(offer).toHaveValue(original);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /unsaved/i })).toHaveCount(0);
});

test("Sportsbook exit: untouched selected-row Workbench stays clean after source refresh", async ({ page }) => {
  await page.goto(owned);
  await expect(page.locator(".ledger-loading-overlay")).toHaveCount(0);
  await page.locator('[data-pd-id="sportsbook.toolbar.columns"]').click();
  await page.locator('[data-pd-id="sportsbook-bets.column-order"]').getByRole("button", { name: "Move Settles right" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-pd-id="sportsbook.toolbar.columns.panel"]')).toHaveCount(0);
  await expect(page.locator("table.data-table thead th").first()).not.toContainText("Settles");
  await page.getByRole("searchbox", { name: "Search sportsbook rows" }).fill("Synthetic cell review 1");
  await page.locator('td[data-ledger-column="event_name"]', { hasText: "Synthetic cell review 1" }).click();
  await page.locator('[data-pd-id="sportsbook.toolbar.open-selected"]').click();
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await expect(workbench).toBeVisible();
  await page.waitForTimeout(500);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /unsaved/i })).toHaveCount(0);
  await expect(workbench).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${owned}$`));
  await expect(page.getByRole("searchbox", { name: "Search sportsbook rows" })).toHaveValue("Synthetic cell review 1");
  await expect(page.locator("table.data-table thead th").first()).not.toContainText("Settles");
  await expect(page.locator('[data-pd-id="sportsbook.toolbar.open-selected"]')).toBeFocused();
});

test("Sportsbook exit: owned dirty Cancel retains or discards the actual Offer Name draft", async ({ page }) => {
  await page.goto(`${owned}?record=CP117-CELL-001`);
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  const offer = workbench.getByLabel("Offer Name", { exact: true });
  const original = await offer.inputValue();
  await offer.fill(`${original} unsaved`);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  const guard = page.getByRole("dialog", { name: /unsaved/i });
  await expect(guard).toBeVisible();
  await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(offer).toHaveValue(`${original} unsaved`);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await guard.getByRole("button", { name: "Discard changes", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${owned}$`));
  await page.goto(`${owned}?record=CP117-CELL-001`);
  await expect(offer).toHaveValue(original);
});

test("Sportsbook exit: Today inspector returns to its scoped working view and Free Bet opens under the same Profile", async ({ page }) => {
  const id = "CP117-CELL-001";
  const now = new Date().toISOString();
  await page.route("**/fund-manager/notifications", route => route.fulfill({ status: 200, json: [
    { audience: "fund_manager", security_tag: "fund_manager_only", kind: "task", task_state: "new", notification_id: id, notification_type: "settlement_review", title: "Review synthetic Sportsbook exit", ledger_label: "Sportsbook Bets", bookmaker_label: "Bookmaker A", message: "Synthetic review", profile_id: profile, profile_name: "Subscriber Alpha", record_id: id, due_at: now, settles_at: "", created_at: now, href: `${owned}?record=${id}`, completion_href: "", tone: "warning" },
    { audience: "fund_manager", security_tag: "fund_manager_only", kind: "task", task_state: "new", notification_id: "CP117-FB-001", notification_type: "settlement_review", title: "Review synthetic Free Bet", ledger_label: "Free Bets", bookmaker_label: "Bookmaker A", message: "Synthetic review", profile_id: profile, profile_name: "Subscriber Alpha", record_id: "CP117-FB-001", due_at: now, settles_at: "", created_at: now, href: `/profiles/${profile}/tracker/free-bets?record=CP117-FB-001`, completion_href: "", tone: "warning" },
  ] }));
  await page.goto(`/tasks?scope=${profile}`);
  await page.locator('[data-pd-id="tasks.v2.filter-toggle"]').click();
  await page.locator('[data-pd-id="tasks.search"]').fill("synthetic");
  await page.locator(`[data-pd-id="tasks.v2.row.${id}"]`).click();
  await page.locator('[data-pd-id="tasks.v2.inspector"]').getByRole("link", { name: "Open Bet" }).click();
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await expect(workbench).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${owned}\\?record=${id}`));
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/tasks\\?scope=${profile}$`));
  await expect(page.locator('[data-pd-id="tasks.search"]')).toHaveValue("synthetic");
  await expect(page.locator('[data-pd-id="tasks.v2.inspector"]')).toBeVisible();
  await page.locator('[data-pd-id="tasks.v2.inspector"]').getByRole("link", { name: "Open Bet" }).click();
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  const offer = workbench.getByLabel("Offer Name", { exact: true });
  await offer.fill("Synthetic Today unsaved exit");
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  const guard = page.getByRole("dialog", { name: /unsaved/i });
  await expect(guard).toBeVisible();
  await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(offer).toHaveValue("Synthetic Today unsaved exit");
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await guard.getByRole("button", { name: "Discard changes", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/tasks\\?scope=${profile}$`));
  await expect(page.locator('[data-pd-id="tasks.search"]')).toHaveValue("synthetic");
  await page.locator('[data-pd-id="tasks.v2.row.CP117-FB-001"]').click();
  await page.locator('[data-pd-id="tasks.v2.inspector"]').getByRole("link", { name: "Open Free Bet" }).click();
  await expect(page).toHaveURL(new RegExp(`/profiles/${profile}/tracker/free-bets\\?record=CP117-FB-001`));
});

test("Sportsbook exit: untouched partial and multi-lay records remain clean", async ({ page }) => {
  for (const [suffix, strategy, extra] of [
    ["PARTIAL", "Partial Lay", JSON.stringify([{ id: "leg-1", label: "Lay leg 1", layOdds: "2.20", exchangeName: "Matchbook", matchedStake: "5.00", isFinal: false }])],
    ["MULTI", "Multilay", JSON.stringify([{ id: "outcome1", label: "A", layOdds: "2.5", commission: "0.05", calculationVersion: "multi-lay-v2", backingType: "normal" }, { id: "outcome2", label: "B", layOdds: "3", commission: "0.02" }])],
  ] as const) {
    const id = `CP117-EXIT-${suffix}-${Date.now()}`;
    const created = await page.request.post(`/api/profiles/${profile}/sportsbook-bets`, { data: {
      sportsbook_bet_id: id, event_name: `Synthetic exit ${suffix}`, offer_text: "Synthetic source",
      offer_name: `Synthetic ${suffix} offer`, bookmaker: "Bookmaker A", offer_type: "Bet & Get",
      bet_type: "Single", fixture_type: "Football", market: "Match Odds", status: strategy === "Multilay" ? "Prospecting" : "Placed",
      result: "Pending", back_stake: "10.00", back_odds: "2.10", match_strategy: strategy,
      lay_odds_1: strategy === "Multilay" ? "2.5" : "2.20", lay_actual: strategy === "Multilay" ? "" : "8.00", lay_matched_stake_1: strategy === "Multilay" ? "" : "5.00", requested_lay_stake: strategy === "Multilay" ? null : "8.00",
      lay_commission_1: strategy === "Multilay" ? "0.05" : "0.02", exchange_name: "Matchbook", multi_lay_outcome_1_name: strategy === "Multilay" ? "A" : "",
      multi_lay_outcomes_json: extra, date_settled: "2026-11-29T15:00",
    } });
    expect(created.status(), await created.text()).toBe(201);
    await page.goto(`${owned}?record=${id}`);
    const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
    await expect(workbench).toBeVisible();
    await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByRole("dialog", { name: /unsaved/i })).toHaveCount(0);
    await expect(workbench).toHaveCount(0);
  }
});

test("Sportsbook exit: every seeded existing lifecycle opens and cancels cleanly", async ({ page }) => {
  test.setTimeout(120_000);
  const response = await page.request.get(`/api/profiles/${profile}/sportsbook-bets`);
  expect(response.ok()).toBeTruthy();
  const rows = await response.json() as Array<{ sportsbook_bet_id: string }>;
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    await page.goto(`${owned}?record=${encodeURIComponent(row.sportsbook_bet_id)}`);
    const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
    await expect(workbench).toBeVisible();
    await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByRole("dialog", { name: /unsaved/i }), row.sportsbook_bet_id).toHaveCount(0);
    await expect(workbench).toHaveCount(0);
  }
});

test("Sportsbook exit: a persisted reviewed lay plan does not dirty untouched Matching", async ({ page, browser }) => {
  test.setTimeout(60_000);
  const id = "CP117-EXIT-PLAN-1796386279701";
  const record = await ensureReviewedPlan(page, id);
  expect(JSON.parse(record.lay_plan_json)).toMatchObject({ oddsmatcher_source: null, reviewed_planned_lay_stake: expect.any(String) });
  const preview = page.waitForResponse(response => response.url().includes("/fund-manager/calculators/matched-betting/preview") && response.ok());
  await page.goto(`${owned}?record=${id}`);
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await expect(workbench).toBeVisible();
  await expect(page.locator('[data-pd-id="sportsbook.matching.core-planner"]')).toBeVisible();
  await preview;
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /unsaved/i })).toHaveCount(0);
  await expect(workbench).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${owned}$`));
  const unchanged = await (await page.request.get(`/api/profiles/${profile}/sportsbook-bets/${id}`)).json() as { lay_plan_json: string; offer_name: string };
  expect(unchanged.lay_plan_json).toBe(record.lay_plan_json);

  const combined = `/tracker/sportsbook-bets?profile=${profile}&q=Synthetic%20reviewed%20plan%20exit&f_status=Prospecting`;
  await page.goto(combined);
  const row = page.locator('[data-pd-id="combined.sportsbook-bets.table-scroll"] tbody tr', {
    has: page.getByRole("link", { name: new RegExp(`Open ${id} in`) }),
  });
  await expect(row).toBeVisible();
  await row.locator("a").first().click();
  await expect(workbench).toBeVisible();
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /unsaved/i })).toHaveCount(0);
  await expect(page).toHaveURL(/\/tracker\/sportsbook-bets\?.*profile=.*q=Synthetic.*f_status=Prospecting/);

  await row.locator("a").first().click();
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  const offer = workbench.getByLabel("Offer Name", { exact: true });
  const original = await offer.inputValue();
  expect(original).toBe(unchanged.offer_name);
  await offer.fill(`${original} unsaved`);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  const guard = page.getByRole("dialog", { name: /unsaved/i });
  await expect(guard).toBeVisible();
  await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(offer).toHaveValue(`${original} unsaved`);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await guard.getByRole("button", { name: "Discard changes", exact: true }).click();
  await expect(page).toHaveURL(/\/tracker\/sportsbook-bets\?.*profile=.*q=Synthetic.*f_status=Prospecting/);
  await row.locator("a").first().click();
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  await expect(offer).toHaveValue(original);
  await offer.fill(`${original} saved`);
  await workbench.getByRole("button", { name: "Save Existing Bet" }).click();
  await expect(workbench).toHaveCount(0);
  await page.goto(`${owned}?record=${id}`);
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  await expect(offer).toHaveValue(`${original} saved`);
  await offer.fill(original);
  await workbench.getByRole("button", { name: "Save Existing Bet" }).click();
  await expect(workbench).toHaveCount(0);
  await page.goto(`${owned}?record=${id}`);
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  await expect(offer).toHaveValue(original);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /unsaved/i })).toHaveCount(0);
  await page.goto(`${owned}?record=${id}`);
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.matching"]').click();
  const layOdds = workbench.locator('[data-pd-id="sportsbook.matching.core-planner.paired-segments"]').getByLabel("Lay odds", { exact: true });
  await layOdds.fill("2.13");
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /unsaved/i })).toBeVisible();

  // The owner opens the preview from an external link, not from page.goto(authURL).
  // A fresh context proves the disposable bridge accepts that deliberate navigation.
  const fresh = await browser.newContext();
  try {
    const freshPage = await fresh.newPage();
    await freshPage.route("http://preview-entry.example.invalid/start", route => route.fulfill({
      status: 200,
      contentType: "text/html",
      body: `<a href="${authURL}">Open synthetic preview</a>`,
    }));
    await freshPage.goto("http://preview-entry.example.invalid/start");
    await freshPage.getByRole("link", { name: "Open synthetic preview" }).click();
    await expect(freshPage).toHaveURL(/127\.0\.0\.1:\d+\/profiles$/);
    await freshPage.goto(`${owned}?record=${id}`);
    const freshWorkbench = freshPage.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
    await expect(freshWorkbench).toBeVisible();
    await freshWorkbench.locator('[data-pd-id="bet-workbench.stage.matching"]').click();
    await freshWorkbench.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(freshPage.getByRole("dialog", { name: /unsaved/i })).toHaveCount(0);
    await expect(freshPage).toHaveURL(new RegExp(`${owned}$`));
  } finally {
    await fresh.close();
  }
});

test("Sportsbook exit: Save then Open immediately reopens a deep-linked record", async ({ page }) => {
  test.setTimeout(90_000);
  const id = "CP117-EXIT-PLAN-1796386279701";
  await ensureReviewedPlan(page, id);
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  const offer = workbench.getByLabel("Offer Name", { exact: true });
  await page.goto(`${owned}?record=${id}`);
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  const original = "Synthetic plan offer";
  if (await offer.inputValue() !== original) {
    await offer.fill(original);
    await workbench.getByRole("button", { name: "Save Existing Bet" }).click();
    await expect(workbench).toHaveCount(0);
    await page.getByRole("button", { name: `Open ${id}`, exact: true }).click();
    await expect(workbench).toBeVisible();
    await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  }
  try {
    for (const suffix of ["first", "second", "third"]) {
      const changed = `${original} ${suffix} immediate reopen`;
      await offer.fill(changed);
      await workbench.getByRole("button", { name: "Save Existing Bet" }).click();
      await expect(workbench).toHaveCount(0);
      expect(new URL(page.url()).searchParams.has("record"), `after ${suffix} save`).toBe(false);
      if (suffix === "third") {
        await page.reload();
        await expect(workbench).toHaveCount(0);
      }
      await page.getByRole("button", { name: `Open ${id}`, exact: true }).click();
      await expect(workbench).toBeVisible();
      await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
      await expect(offer).toHaveValue(changed);
      await page.waitForTimeout(1000);
      await expect(workbench).toBeVisible();
    }
  } finally {
    await page.goto(`${owned}?record=${id}`);
    await expect(workbench).toBeVisible();
    await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
    if (await offer.inputValue() !== original) {
      await offer.fill(original);
      await workbench.getByRole("button", { name: "Save Existing Bet" }).click();
      await expect(workbench).toHaveCount(0);
    }
    await expect.poll(async () => {
      const restored = await (await page.request.get(`/api/profiles/${profile}/sportsbook-bets/${id}`)).json() as { offer_name: string };
      return restored.offer_name;
    }).toBe(original);
  }
});

test("Sportsbook exit: external-link session can Save then Open the same row", async ({ page, browser }) => {
  const id = "CP117-EXIT-PLAN-1796386279701";
  await ensureReviewedPlan(page, id);
  const fresh = await browser.newContext();
  try {
    const qa = await fresh.newPage();
    await qa.route("http://preview-entry.example.invalid/**", route => route.fulfill({
      status: 200,
      contentType: "text/html",
      body: `<a href="${route.request().url().endsWith("/signin") ? authURL : `${baseURL}${owned}?record=${id}`}">Open preview</a>`,
    }));
    await qa.goto("http://preview-entry.example.invalid/signin");
    await qa.getByRole("link", { name: "Open preview" }).click();
    await expect(qa).toHaveURL(/127\.0\.0\.1:\d+\/profiles$/);
    await qa.goto("http://preview-entry.example.invalid/record");
    await qa.getByRole("link", { name: "Open preview" }).click();
    const workbench = qa.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
    const offer = workbench.getByLabel("Offer Name", { exact: true });
    await expect(workbench).toBeVisible();
    await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
    const original = "Synthetic plan offer";
    if (await offer.inputValue() !== original) {
      await offer.fill(original);
      await workbench.getByRole("button", { name: "Save Existing Bet" }).click();
      await expect(workbench).toHaveCount(0);
      await qa.getByRole("button", { name: `Open ${id}`, exact: true }).click();
      await expect(workbench).toBeVisible();
      await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
    }
    try {
      await offer.fill(`${original} external QA`);
      await workbench.getByRole("button", { name: "Save Existing Bet" }).click();
      await expect(workbench).toHaveCount(0);
      await qa.getByRole("button", { name: `Open ${id}`, exact: true }).click();
      await expect(workbench).toBeVisible();
      await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
      await expect(offer).toHaveValue(`${original} external QA`);
    } finally {
      await qa.goto(`${owned}?record=${id}`);
      await expect(workbench).toBeVisible();
      await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
      if (await offer.inputValue() !== original) {
        await offer.fill(original);
        await workbench.getByRole("button", { name: "Save Existing Bet" }).click();
        await expect(workbench).toHaveCount(0);
      }
      await expect.poll(async () => {
        const restored = await (await qa.request.get(`/api/profiles/${profile}/sportsbook-bets/${id}`)).json() as { offer_name: string };
        return restored.offer_name;
      }).toBe(original);
    }
  } finally {
    await fresh.close();
  }
});

test("Sportsbook exit: persisted Today QA task opens its owning Workbench and returns", async ({ page }) => {
  const id = "CP117-TODAY-QA-001";
  const existing = await page.request.get(`/api/profiles/${profile}/sportsbook-bets/${id}`);
  if (existing.status() === 404) {
    const created = await page.request.post(`/api/profiles/${profile}/sportsbook-bets`, { data: {
      sportsbook_bet_id: id,
      event_name: "Synthetic Today QA: Arsenal v Chelsea",
      offer_text: "Synthetic settlement-review task",
      offer_name: "QA settlement review",
      bookmaker: "Bookmaker A",
      offer_type: "Bet & Get",
      bet_type: "Single",
      fixture_type: "Football",
      status: "Placed",
      result: "Pending",
      back_stake: "10.00",
      back_odds: "2.10",
      match_strategy: "Partial Lay",
      lay_odds_1: "2.20",
      lay_actual: "8.00",
      lay_matched_stake_1: "5.00",
      requested_lay_stake: "8.00",
      lay_commission_1: "0.02",
      exchange_name: "Matchbook",
      date_settled: "2026-12-04T15:00:00Z",
    } });
    expect(created.status(), await created.text()).toBe(201);
  } else expect(existing.ok()).toBeTruthy();
  const response = await page.request.get("/api/fund-manager/notifications");
  expect(response.ok()).toBeTruthy();
  const notifications = await response.json() as Array<{ notification_id: string; notification_type: string; profile_id: string; record_id: string; href: string }>;
  const task = notifications.find(item => item.profile_id === profile && item.record_id === id && item.notification_type === "settlement_review");
  expect(task).toBeTruthy();
  await page.goto(`/tasks?scope=${profile}`);
  await page.locator('[data-pd-id="tasks.v2.filter-toggle"]').click();
  await page.locator('[data-pd-id="tasks.search"]').fill("Synthetic Today QA");
  const row = page.locator(`[data-pd-id="tasks.v2.row.${task!.notification_id}"]`);
  await expect(row).toBeVisible();
  await row.click();
  const inspector = page.locator('[data-pd-id="tasks.v2.inspector"]');
  await expect(inspector).toBeVisible();
  await inspector.getByRole("link", { name: "Open Bet" }).click();
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await expect(workbench).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/profiles/${profile}/tracker/sportsbook-bets\\?record=${id}`));
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /unsaved/i })).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/tasks\\?scope=${profile}$`));
  await expect(inspector).toBeVisible();
  await expect(page.locator('[data-pd-id="tasks.search"]')).toHaveValue("Synthetic Today QA");
  await inspector.getByRole("link", { name: "Open Bet" }).click();
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  const offer = workbench.getByLabel("Offer Name", { exact: true });
  const original = await offer.inputValue();
  await offer.fill(`${original} unsaved Today check`);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  const guard = page.getByRole("dialog", { name: /unsaved/i });
  await expect(guard).toBeVisible();
  await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(offer).toHaveValue(`${original} unsaved Today check`);
  await workbench.getByRole("button", { name: "Cancel", exact: true }).click();
  await guard.getByRole("button", { name: "Discard changes", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/tasks\\?scope=${profile}$`));
  await expect(page.locator('[data-pd-id="tasks.search"]')).toHaveValue("Synthetic Today QA");
  await expect(inspector).toBeVisible();
  await inspector.getByRole("link", { name: "Open Bet" }).click();
  await expect(workbench).toBeVisible();
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  await expect(offer).toHaveValue(original);
});
