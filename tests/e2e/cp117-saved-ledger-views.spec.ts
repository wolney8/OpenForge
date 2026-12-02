import { expect, test } from "@playwright/test";

const authURL = process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9127/";
const modules = ["accounts", "sportsbook-bets", "free-bets", "casino-offers", "each-way-extra-places", "cash-adjustments"] as const;
const firstLabels: Record<string, string> = {
  accounts: "Account ID", "sportsbook-bets": "Settles", "free-bets": "Settles",
  "casino-offers": "Settles", "each-way-extra-places": "Date / time", "cash-adjustments": "Adjustment ID",
};

async function openSession(page: import("@playwright/test").Page) {
  const health = await (await page.request.get("/api/healthz")).json();
  expect(health.database_classification).toBe("isolated");
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(authURL);
}

for (const module of modules) for (const scope of ["owned", "combined"] as const) {
  test(`saved view: ${module} ${scope} reorder, save, reload, load and restore`, async ({ page }) => {
    await openSession(page);
    const route = scope === "owned" ? `/profiles/profile-demo-001/tracker/${module}` : `/tracker/${module}`;
    await page.goto(route);
    const toolbarId = scope === "combined" ? `combined.${module}.columns` : `${module === "sportsbook-bets" ? "sportsbook" : module === "each-way-extra-places" ? "extra-place" : module}.toolbar.columns`;
    const toolbar = page.locator(`[data-pd-id="${toolbarId}"]`);
    await expect(toolbar).toBeVisible();
    const grid = page.locator("table.data-table").first();
    await expect(grid.locator("thead th").first()).toBeVisible();
    const first = firstLabels[module];
    await toolbar.click();
    const controls = page.locator(`[data-pd-id="${module}.column-order"]`);
    await expect(controls).toBeVisible();
    await controls.getByRole("button", { name: `Move ${first} right` }).click();
    if (scope === "owned") await page.getByRole("button", { name: "Done" }).last().click();
    else await toolbar.click();
    const headers = grid.locator("thead th");
    const initialOffset = scope === "combined" ? 1 : 0;
    await expect(headers.nth(initialOffset)).not.toContainText(first);
    await expect(headers.nth(initialOffset + 1)).toContainText(first);
    await page.getByRole("button", { name: "Save View", exact: true }).click();
    await expect(page.getByText("View saved", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Restore Default Columns" }).click();
    await expect(headers.nth(initialOffset)).toContainText(first);
    await page.getByRole("button", { name: "Load Saved View" }).click();
    await expect(page.getByText("Saved view loaded", { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(headers.nth(initialOffset + 1)).toContainText(first);
    await page.reload();
    await expect(page.getByRole("button", { name: "Load Saved View" })).toBeEnabled();
    await page.getByRole("button", { name: "Load Saved View" }).click();
    await expect(page.getByText("Saved view loaded", { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(grid.locator("thead th").nth(initialOffset + 1)).toContainText(first);
    await expect(grid.locator("thead th").last()).toContainText("Actions");
    if (scope === "combined") await expect(grid.locator("thead th").first()).toContainText("Profile");
  });
}

test("saved view: combined Accounts resize and preserve cell identity", async ({ page }, info) => {
  await openSession(page);
  await page.goto("/tracker/accounts");
  const grid = page.locator("table.data-table").first();
  const header = grid.locator("thead th").nth(1);
  const before = (await header.boundingBox())!.width;
  const handle = header.locator(".table-column-resize-handle");
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  expect((await header.boundingBox())!.width).toBeGreaterThan(before + 50);
  await page.locator('[data-pd-id="combined.accounts.columns"]').click();
  await page.locator('[data-pd-id="accounts.column-order"]').getByRole("button", { name: "Move Account ID right" }).click();
  await page.locator('[data-pd-id="combined.accounts.columns"]').click();
  await expect(grid.locator('tbody tr').first().locator('[data-ledger-column="account_id"]')).toHaveCount(1);
  await page.screenshot({ path: info.outputPath("combined-accounts-reordered.png"), fullPage: true });
});

test("saved view: pointer drag reorders columns without changing table width", async ({ page }) => {
  await openSession(page);
  await page.goto("/tracker/accounts");
  const grid = page.locator("table.data-table").first();
  const width = await grid.evaluate(node => node.getBoundingClientRect().width);
  await page.locator('[data-pd-id="combined.accounts.columns"]').click();
  const rows = page.locator('[data-pd-id="accounts.column-order"] .ledger-column-order-item');
  await rows.nth(0).dragTo(rows.nth(1));
  await page.locator('[data-pd-id="combined.accounts.columns"]').click();
  await expect(grid.locator("thead th").nth(1)).not.toContainText("Account ID");
  await expect(grid.locator("thead th").nth(2)).toContainText("Account ID");
  expect(await grid.evaluate(node => node.getBoundingClientRect().width)).toBeCloseTo(width, 0);
});

test("saved view: Extra Place reordered cells retain their field identity", async ({ page }) => {
  await openSession(page);
  const created = await page.request.post("/api/profiles/profile-demo-001/each-way-extra-places", { data: {
    runner: "Synthetic saved view runner", race: "Synthetic saved view race",
    calculation_provenance: "imported_historical", imported_historical_pnl: "",
    status: "Settled", result: "Pending",
  } });
  expect(created.status(), await created.text()).toBe(201);
  await page.goto("/profiles/profile-demo-001/tracker/each-way-extra-places");
  await page.locator('[data-pd-id="extra-place.toolbar.columns"]').click();
  await page.locator('[data-pd-id="each-way-extra-places.column-order"]').getByRole("button", { name: "Move Date / time right" }).click();
  await page.getByRole("button", { name: "Done" }).last().click();
  const grid = page.locator("table.extra-place-data-table").first();
  await expect(grid.locator("thead th").first()).toContainText("Runner / Race");
  const row = grid.locator('tbody tr:has(td[data-ledger-column="date"])').first();
  await expect(row.locator("td[data-ledger-column]").first()).toHaveAttribute("data-ledger-column", "runner");
  await expect(row.locator("td[data-ledger-column]").nth(1)).toHaveAttribute("data-ledger-column", "date");
});

test("saved view: stale browser Save retains working order", async ({ browser }) => {
  const context = await browser.newContext();
  const first = await context.newPage();
  const second = await context.newPage();
  await openSession(first);
  await first.goto("/tracker/accounts");
  await second.goto("/tracker/accounts");
  for (const page of [first, second]) await expect(page.getByRole("button", { name: "Save View", exact: true })).toBeEnabled();
  await first.locator('[data-pd-id="combined.accounts.columns"]').click();
  await first.locator('[data-pd-id="accounts.column-order"]').getByRole("button", { name: "Move Account ID right" }).click();
  await first.locator('[data-pd-id="combined.accounts.columns"]').click();
  await first.getByRole("button", { name: "Save View", exact: true }).click();
  await expect(first.getByText("View saved", { exact: true })).toBeVisible();
  const secondGrid = second.locator("table.data-table").first();
  await expect(secondGrid.locator("thead th").nth(1)).toContainText("Account ID");
  await second.getByRole("button", { name: "Save View", exact: true }).click();
  await expect(second.getByText(/changed in another session/i)).toBeVisible();
  await expect(secondGrid.locator("thead th").nth(1)).toContainText("Account ID");
  await context.close();
});

test("saved view: failed Save retains the working layout for retry", async ({ page }) => {
  await openSession(page);
  await page.goto("/tracker/accounts");
  await page.locator('[data-pd-id="combined.accounts.columns"]').click();
  await page.locator('[data-pd-id="accounts.column-order"]').getByRole("button", { name: "Move Account ID right" }).click();
  await page.locator('[data-pd-id="combined.accounts.columns"]').click();
  const grid = page.locator("table.data-table").first();
  await expect(grid.locator("thead th").nth(2)).toContainText("Account ID");
  await page.route("**/fund-manager/ledger-views/accounts*", async route => {
    if (route.request().method() === "PUT") await route.fulfill({ status: 503, json: { detail: "Synthetic saved-view outage" } });
    else await route.continue();
  });
  await page.getByRole("button", { name: "Save View", exact: true }).click();
  await expect(page.getByText("Synthetic saved-view outage", { exact: true })).toBeVisible();
  await expect(grid.locator("thead th").nth(2)).toContainText("Account ID");
  await page.unrouteAll();
  await page.getByRole("button", { name: "Save View", exact: true }).click();
  await expect(page.getByText("View saved", { exact: true })).toBeVisible();
});

test("saved view: revoked combined Profile is disclosed and never applied on Load", async ({ page }) => {
  await openSession(page);
  await page.goto("/tracker/accounts");
  const search = page.locator('[data-pd-id="combined.accounts.search"] input');
  await search.fill("saved selection");
  await page.getByRole("button", { name: "Save View", exact: true }).click();
  await expect(page.getByText("View saved", { exact: true })).toBeVisible();
  await search.fill("working selection");
  await page.route("**/fund-manager/ledger-views/accounts*", async route => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...await response.json(), unavailable_profile_filter: true } });
  });
  await page.getByRole("button", { name: "Load Saved View" }).click();
  await expect(page.getByText(/saved Profile filter is no longer available/i)).toBeVisible();
  await expect(search).toHaveValue("working selection");
});

test("saved view: saved filters and visibility survive a new session; Restore only changes columns", async ({ browser }) => {
  const firstContext = await browser.newContext();
  const first = await firstContext.newPage();
  await openSession(first);
  await first.goto("/tracker/accounts");
  const search = first.locator('[data-pd-id="combined.accounts.search"] input');
  await search.fill("Bookmaker A");
  const grid = first.locator("table.data-table").first();
  const accountIdHeader = grid.locator("thead th").nth(1);
  const originalWidth = (await accountIdHeader.boundingBox())!.width;
  const handle = accountIdHeader.locator(".table-column-resize-handle");
  const handleBox = (await handle.boundingBox())!;
  await first.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
  await first.mouse.down();
  await first.mouse.move(handleBox.x + handleBox.width / 2 + 80, handleBox.y + handleBox.height / 2, { steps: 5 });
  await first.mouse.up();
  const savedWidth = (await accountIdHeader.boundingBox())!.width;
  expect(savedWidth).toBeGreaterThan(originalWidth + 50);
  await accountIdHeader.getByRole("button").click();
  await expect(accountIdHeader).toHaveAttribute("aria-sort", "ascending");
  await first.locator('[data-pd-id="combined.accounts.columns"]').click();
  await first.locator('[data-pd-id="combined.accounts.control-panel"]').getByLabel("Type", { exact: true }).uncheck();
  await first.locator('[data-pd-id="combined.accounts.columns"]').click();
  await expect(grid.locator("thead th").filter({ hasText: "Type" })).toHaveCount(0);
  await first.getByRole("button", { name: "Save View", exact: true }).click();
  await expect(first.getByText("View saved", { exact: true })).toBeVisible();
  const stored = await (await first.request.get("/api/fund-manager/ledger-views/accounts")).json();
  expect(stored.snapshot.search).toBe("Bookmaker A");
  expect(stored.snapshot.columns.hidden).toContain("type");
  expect(stored.snapshot.columns.widths.account_id).toBeGreaterThan(originalWidth + 50);
  expect(stored.snapshot.sort).toEqual({ key: "account_id", direction: "asc" });
  await first.getByRole("button", { name: "Restore Default Columns" }).click();
  await expect(search).toHaveValue("Bookmaker A");
  await expect(grid.locator("thead th").filter({ hasText: "Type" })).toHaveCount(1);
  await expect(grid.locator("thead th").nth(1)).toHaveAttribute("aria-sort", "ascending");
  await first.getByRole("button", { name: "Load Saved View" }).click();
  await expect(grid.locator("thead th").filter({ hasText: "Type" })).toHaveCount(0);
  expect((await grid.locator("thead th").nth(1).boundingBox())!.width).toBeCloseTo(savedWidth, 0);
  await firstContext.close();

  const secondContext = await browser.newContext();
  const second = await secondContext.newPage();
  await openSession(second);
  await second.goto("/tracker/accounts");
  const secondGrid = second.locator("table.data-table").first();
  await expect(secondGrid.locator("thead th").filter({ hasText: "Type" })).toHaveCount(1);
  await second.getByRole("button", { name: "Load Saved View" }).click();
  await expect(second.locator('[data-pd-id="combined.accounts.search"] input')).toHaveValue("Bookmaker A");
  await expect(secondGrid.locator("thead th").filter({ hasText: "Type" })).toHaveCount(0);
  await expect(secondGrid.locator("thead th").nth(1)).toHaveAttribute("aria-sort", "ascending");
  expect((await secondGrid.locator("thead th").nth(1).boundingBox())!.width).toBeCloseTo(savedWidth, 0);
  await secondContext.close();
});

for (const [width, theme] of [[2048, "dark"], [1440, "light"], [390, "dark"]] as const) {
  test(`saved view: responsive column controls ${width}px ${theme}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await openSession(page);
    await page.goto("/profiles/profile-demo-001/tracker/accounts");
    await page.evaluate(value => { localStorage.setItem("openforge-theme", value); document.documentElement.dataset.theme = value; }, theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.locator('[data-pd-id="accounts.toolbar.columns"]').click();
    const order = page.locator('[data-pd-id="accounts.column-order"]');
    await expect(order).toBeVisible();
    const geometry = await order.evaluate(node => {
      const bounds = node.getBoundingClientRect();
      return { left: bounds.left, right: bounds.right, viewport: document.documentElement.clientWidth };
    });
    expect(geometry.left).toBeGreaterThanOrEqual(-1);
    expect(geometry.right).toBeLessThanOrEqual(geometry.viewport + 1);
    await page.screenshot({ path: info.outputPath(`accounts-columns-${width}-${theme}.png`), fullPage: true });
  });
}
