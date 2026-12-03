import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const authURL = process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9127/";
const modules = ["accounts", "sportsbook-bets", "free-bets", "casino-offers", "each-way-extra-places", "cash-adjustments"] as const;
const ownedIds = ["accounts", "sportsbook", "free-bets", "casino-offers", "extra-place", "cash-adjustments"] as const;

test.beforeEach(async ({ page }) => {
  const health = await (await page.request.get("/api/healthz")).json();
  expect(health.database_classification).toBe("isolated");
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(authURL);
});

for (const [index, module] of modules.entries()) {
  for (const scope of ["combined", "owned"] as const) {
    test(`CP-141 ${module} ${scope}: anchored controls retain grid geometry`, async ({ page }) => {
      await page.setViewportSize({ width: index % 2 ? 1440 : 2048, height: 900 });
      const url = scope === "combined" ? `/tracker/${module}` : `/profiles/profile-demo-001/tracker/${module}`;
      await page.goto(url);
      await expect(page.locator("html")).toHaveAttribute("data-ux-shell", "v2");
      const id = scope === "combined" ? `combined.${module}` : ownedIds[index];
      const grid = page.locator("table.data-table").first();
      await expect(grid.locator("thead")).toBeVisible();
      await page.waitForLoadState("networkidle");
      const documentTop = () => grid.locator("thead").evaluate(element => element.getBoundingClientRect().top + window.scrollY);
      const before = await documentTop();
      const filter = page.locator(`[data-pd-id="${id}.${scope === "combined" ? "filters" : "toolbar.filter"}"]`);
      await filter.click();
      const filterPanel = page.locator(`[data-pd-id="${id}.${scope === "combined" ? "filters" : "toolbar.filter"}.panel"]`);
      await expect(filterPanel).toBeVisible();
      const after = await documentTop();
      expect(Math.abs(after - before)).toBeLessThanOrEqual(2);
      const panelBox = await filterPanel.boundingBox();
      expect(panelBox?.x ?? -1).toBeGreaterThanOrEqual(0);
      expect((panelBox?.x ?? 0) + (panelBox?.width ?? 0)).toBeLessThanOrEqual(2048);
      expect(await filterPanel.evaluate(element => getComputedStyle(element).boxShadow)).toBe("none");
      const column = page.locator(`[data-pd-id="${id}.${scope === "combined" ? "columns" : "toolbar.columns"}"]`);
      await column.click();
      const columnPanel = page.locator(`[data-pd-id="${id}.${scope === "combined" ? "columns" : "toolbar.columns"}.panel"]`);
      await expect(columnPanel).toBeVisible();
      await expect(columnPanel.getByRole("button", { name: "Restore Default Columns" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(columnPanel).toHaveCount(0);
      await expect(grid.locator("thead")).toBeVisible();
      const top = page.locator(`[data-pd-id$="pagination.top"]`).first();
      const bottom = page.locator(`[data-pd-id$="pagination.bottom"]`).first();
      await expect(top).toBeVisible();
      await expect(bottom).toBeVisible();
    });
  }
}

test("CP-141 narrow dark combined controls stay within viewport and preserve nested Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tracker/accounts");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const filter = page.locator('[data-pd-id="combined.accounts.filters"]');
  await filter.click();
  const panel = page.locator('[data-pd-id="combined.accounts.filters.panel"]');
  await expect(panel).toBeVisible();
  const box = await panel.boundingBox();
  expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= 390).toBeTruthy();
  const sort = panel.locator('[data-pd-id="combined.accounts.sort"]');
  await sort.click();
  await expect(page.getByRole("listbox", { name: "Sort ledger options" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

test("CP-141 all twelve narrow dark contexts keep anchored controls and contained pages", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [index, module] of modules.entries()) for (const scope of ["owned", "combined"] as const) {
    await page.goto(scope === "owned" ? `/profiles/profile-demo-001/tracker/${module}` : `/tracker/${module}`);
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    const id = scope === "owned" ? ownedIds[index] : `combined.${module}`;
    const trigger = page.locator(`[data-pd-id="${id}.${scope === "owned" ? "toolbar.columns" : "columns"}"]`);
    await expect(trigger).toBeVisible();
    await trigger.click();
    const panel = page.locator(`[data-pd-id="${id}.${scope === "owned" ? "toolbar.columns" : "columns"}.panel"]`);
    await expect(panel).toBeVisible();
    const rect = await panel.boundingBox();
    expect(rect).not.toBeNull();
    expect(rect!.x).toBeGreaterThanOrEqual(0);
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  }
});

test("CP-141 configurable Reports and Settings tables retain only supported controls", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/reports");
  const advanced = page.locator('[data-pd-id="reports.explorer.advanced"]');
  await advanced.locator(":scope > summary").click();
  await advanced.locator(".v2-report-source-detail > summary").click();
  const reportTable = page.locator('[data-pd-id="reports.explorer.groups-table"]');
  await expect(reportTable).toBeVisible();
  const before = await reportTable.evaluate(element => element.getBoundingClientRect().top + window.scrollY);
  await page.locator('[data-pd-id="reports.explorer.filters"]').click();
  await expect(page.locator('[data-pd-id="reports.explorer.filters.panel"]')).toBeVisible();
  const after = await reportTable.evaluate(element => element.getBoundingClientRect().top + window.scrollY);
  expect(Math.abs(after - before)).toBeLessThanOrEqual(2);
  await expect(advanced.getByRole("button", { name: "Columns" })).toHaveCount(0);
  await expect(advanced.getByRole("button", { name: "My Views" })).toHaveCount(0);
  await page.goto("/settings");
  await page.getByRole("tab", { name: "Account Catalogue" }).click();
  const toolbar = page.locator('[data-pd-id="account-catalogue.controls"]');
  await expect(toolbar).toBeVisible();
  await expect(toolbar.getByRole("searchbox")).toBeVisible();
  await expect(toolbar.getByRole("button", { name: "Columns" })).toHaveCount(0);
  await expect(toolbar.getByRole("button", { name: "My Views" })).toHaveCount(0);
});

test("CP-141 capture matching dark native controls without owner data", async ({ page }) => {
  const evidence = process.env.LAB_LEDGER_REVIEW_DIR;
  if (!evidence) return;
  await mkdir(evidence, { recursive: true });
  for (const [width, module] of [[1440, "accounts"], [2048, "sportsbook-bets"], [390, "sportsbook-bets"]] as const) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto(`/tracker/${module}`);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator(`[data-pd-id="combined.${module}.columns"]`).click();
    await expect(page.locator(`[data-pd-id="combined.${module}.columns.panel"]`)).toBeVisible();
    await page.screenshot({ path: join(evidence, `native-dark-columns-${width}.png`), style: "nextjs-portal { display: none !important; }" });
  }
});
