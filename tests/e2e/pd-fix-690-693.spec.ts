import { expect, test } from "@playwright/test";

const authURL = process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9127/";
const modules = ["accounts", "sportsbook-bets", "free-bets", "casino-offers", "each-way-extra-places", "cash-adjustments"];

test.beforeEach(async ({ page }) => {
  const health = await (await page.request.get("/api/healthz")).json();
  expect(health.database_classification).toBe("isolated");
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(authURL);
  const range = await page.request.put("/api/fund-manager/preferences/selected-range", { data: {
    selected_range_preset: "All Dates", selected_range_custom_start: null, selected_range_custom_end: null,
  } });
  expect(range.ok()).toBe(true);
});

test("Position contains a long sticky Profile name and its current destinations survive the removed strip", async ({ page }) => {
  for (const [width, theme] of [[2048, "dark"], [1440, "light"], [390, "dark"]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const grid = page.locator('[data-pd-id="position.financial-table-scroll"]');
    await expect(grid.locator("tbody tr").first()).toBeVisible();
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await grid.locator("tbody tr th strong").first().evaluate(element => { element.textContent = "Synthetic Profile With a Deliberately Very Long Name That Must Wrap Inside Its Own Column"; });
    await grid.evaluate(element => { element.scrollLeft = 240; });
    const bounds = await grid.locator("tbody tr").first().evaluate(row => {
      const profile = row.querySelector("th")!;
      const name = profile.querySelector("strong")!;
      const pnl = row.querySelector("td")!;
      return { profileRight: profile.getBoundingClientRect().right, nameRight: name.getBoundingClientRect().right,
        nameScrollWidth: name.scrollWidth, nameClientWidth: name.clientWidth, pnlWidth: pnl.getBoundingClientRect().width };
    });
    expect(bounds.nameRight).toBeLessThanOrEqual(bounds.profileRight + 1);
    expect(bounds.nameScrollWidth).toBeLessThanOrEqual(bounds.nameClientWidth + 1);
    expect(bounds.pnlWidth).toBeGreaterThan(40);
    await expect(page.locator('[data-pd-id="profiles.navigation.tabs"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("link", { name: "Review exposure" }).click();
  await expect(page).toHaveURL(/\/reports#exposure$/);
  await expect(page.getByRole("heading", { name: "Exposure", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Exposure", exact: true })).toBeVisible();
  await page.goto("/reports#fees");
  await expect(page.getByRole("heading", { name: "Fees", exact: true })).toBeVisible();
  await page.goto("/reports");
  await expect(page.getByRole("heading", { name: "Reports", exact: true })).toBeVisible();
  await page.goto("/tasks");
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test("combined Sportsbook paints the sticky first cell with its row and keeps Value plain", async ({ page }) => {
  await page.goto("/tracker/sportsbook-bets");
  const first = page.locator('tr:has(> td[data-ledger-column="profile_name"])').first();
  await expect(first).toBeVisible();
  const colours = () => first.evaluate(row => [...row.querySelectorAll("td")].slice(0, 2).map(cell => getComputedStyle(cell).backgroundColor));
  expect(new Set(await colours()).size).toBe(1);
  await first.locator('td[data-ledger-column="profile_name"]').hover();
  expect(new Set(await colours()).size).toBe(1);
  await first.locator('td[data-ledger-column="profile_name"]').click();
  await expect(first).toHaveClass(/is-selected-row/);
  expect(new Set(await colours()).size).toBe(1);
  const selected = await first.locator("td").first().evaluate(cell => getComputedStyle(cell).boxShadow);
  expect(selected).toMatch(/2px 0px/);
  expect(selected).toMatch(/0px 2px/);
  const value = first.locator('td[data-ledger-column="displayed_value"]');
  await expect(value.locator(".ledger-value-state")).toBeHidden();
  const money = value.locator(".ledger-financial-value");
  await expect(money).toBeVisible();
  expect(await money.evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  await expect(first.locator('td[data-ledger-column="profile_name"]')).not.toContainText("Outcome Needed");
  const warning = first.locator('button[aria-controls^="ledger-warnings-"]');
  if (await warning.count()) {
    await warning.click();
    const detail = page.locator('[data-ledger-warning-detail="true"] [data-open="true"]');
    await expect(detail).toBeVisible();
    await expect(detail.locator("li strong[data-tone]").first()).toBeVisible();
  }
  const status = page.locator('[data-pd-id="combined.sportsbook-bets.status-filter"]');
  await status.click();
  await page.getByRole("option", { name: "Exclude completed / converted" }).click();
  await expect(status).toContainText("Exclude completed / converted");
  for (const cell of await page.locator('td[data-ledger-column="status"]').all()) {
    await expect(cell).not.toContainText(/Settled|Free Bet Awarded|Void|Cancelled/);
  }
});

test("all twelve ledger entries mount without React key or site errors", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", error => errors.push(String(error)));
  for (const module of modules) for (const scope of ["combined", "owned"] as const) {
    await page.goto(scope === "combined" ? `/tracker/${module}` : `/profiles/profile-demo-001/tracker/${module}`);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await page.waitForTimeout(500);
  }
  expect(errors).toEqual([]);
});
