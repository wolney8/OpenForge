import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const ledgers = ["accounts", "sportsbook", "freeBets", "casino", "extraPlace", "cash"] as const;
const toggle = (root: Locator, name: string) => root.getByRole("button", { name, exact: true });
const panel = (root: Locator, name: string) => root.getByRole("region", { name, exact: true });
async function openLedger(page: Page, key: typeof ledgers[number]) {
  const nav = page.locator(`[data-pd-id="lab.nav.${key}"]`);
  if (!await nav.isVisible()) await page.getByRole("button", { name: "Open navigation", exact: true }).click();
  await nav.click();
  const grid = page.locator(`[data-pd-id="lab.ledger.${key}"]`);
  await expect(grid.locator("thead")).toBeVisible();
  return grid;
}
async function scopeTo(page: Page, name: "Profile A" | "All Profiles") {
  await page.locator('[data-pd-id="lab.profile"]').click();
  await page.getByRole("option", { name, exact: true }).click();
}
test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/session") {
      await route.fulfill({ json: { authenticated: true, email: "demo@example.invalid", name: "Lab Reviewer", role: "fund_manager", expires_at: 4102444800, session_policy: { absolute_expires_at: 4102444800, auto_logout_enabled: false, effective_expires_at: 4102444800, inactivity_expires_at: null, last_activity_at: 1, preference_configured: true, timeout_minutes: 30, valid_now: true } } });
    } else if (path === "/api/auth/activity") {
      await route.fulfill({ json: { ok: true } });
    } else {
      if (process.env.OPENFORGE_CP117_AUTH_URL) return route.continue();
      throw new Error(`Unexpected Lab API call ${route.request().method()} ${path}`);
    }
  });
  if (process.env.OPENFORGE_CP117_AUTH_URL) await page.goto(process.env.OPENFORGE_CP117_AUTH_URL);
  await page.goto("/design-lab");
  await expect(page.locator('[data-pd-id="design-lab-connected.root"]')).toBeVisible();
  const cookieNotice = page.getByRole("button", { name: "Understood", exact: true });
  if (await cookieNotice.isVisible()) await cookieNotice.click();
});

for (const key of ledgers) {
  test(`${key}: one non-displacing toolbar in combined and owned scope`, async ({ page }) => {
    for (const owned of [false, true]) {
      if (owned) await scopeTo(page, "Profile A");
      const grid = await openLedger(page, key);
      if (owned) await expect(grid.locator("thead")).not.toContainText("Profile");
      else await expect(grid.locator("thead")).toContainText("Profile");
      const initialHeader = (await grid.locator("thead").boundingBox())!.y;
      await toggle(grid, "Filters").click();
      await expect(panel(grid, "Filters")).toBeVisible();
      await expect(panel(grid, "Filters")).toHaveCSS("box-shadow", "none");
      await expect(grid.locator("thead")).toBeVisible();
      expect((await grid.locator("thead").boundingBox())!.y).toBe(initialHeader);
      await toggle(grid, "Columns").click();
      await expect(panel(grid, "Filters")).toHaveCount(0);
      const columns = panel(grid, "Columns");
      await expect(columns).toBeVisible();
      await expect(columns).toHaveCSS("box-shadow", "none");
      await expect(columns.getByRole("checkbox").first()).toBeVisible();
      await expect(grid.locator("thead th").last()).toContainText("Actions");
      expect((await grid.locator("thead").boundingBox())!.y).toBe(initialHeader);
      await page.keyboard.press("Escape");
      await expect(toggle(grid, "Columns")).toBeFocused();
      await toggle(grid, "My Views").click();
      await expect(toggle(grid, "Load Saved View")).toBeDisabled();
      await expect(panel(grid, "My Views")).toHaveCSS("box-shadow", "none");
      await page.keyboard.press("Escape");
      await expect(toggle(grid, "My Views")).toBeFocused();
    }
  });
}

test("columns hide, reorder, resize, restore and load without altering filter or scope", async ({ page }) => {
  const grid = await openLedger(page, "accounts");
  await grid.getByRole("searchbox").fill("Bookmaker");
  await toggle(grid, "Columns").click();
  const columns = panel(grid, "Columns");
  const accountId = columns.getByRole("checkbox", { name: "Account ID", exact: true });
  await accountId.uncheck();
  await expect(grid.getByRole("button", { name: "Sort Account ID", exact: true })).toHaveCount(0);
  const required = columns.getByRole("checkbox", { name: "Account", exact: true });
  await expect(required).toBeDisabled();
  await expect(required).toBeChecked();
  await toggle(columns, "Move Type right").click();
  const status = grid.locator('th').filter({ has: page.getByRole("button", { name: "Sort Status", exact: true }) });
  const initialWidth = (await status.boundingBox())!.width;
  await toggle(columns, "Widen Status").click();
  expect((await status.boundingBox())!.width).toBeGreaterThan(initialWidth);
  const order = await grid.locator("thead th").allTextContents();
  await toggle(grid, "My Views").click();
  await toggle(grid, "Save Lab View").click();
  await expect(grid).toContainText("Saved lab view active");
  await toggle(grid, "Columns").click();
  await toggle(columns, "Restore Default Columns").click();
  await expect(grid.getByRole("searchbox")).toHaveValue("Bookmaker");
  await expect(accountId).toBeChecked();
  await toggle(grid, "My Views").click();
  await toggle(grid, "Load Saved View").click();
  expect(await grid.locator("thead th").allTextContents()).toEqual(order);
  await scopeTo(page, "Profile A");
  await toggle(grid, "My Views").click();
  await expect(toggle(grid, "Load Saved View")).toBeDisabled();
  await expect(grid.getByRole("searchbox")).toHaveValue("");
  await scopeTo(page, "All Profiles");
  await expect(grid).toContainText("Saved lab view active");
  expect(await grid.locator("thead th").allTextContents()).toEqual(order);
});

test("unsaved Account columns survive Workbench return without loading the saved view", async ({ page }) => {
  const grid = await openLedger(page, "accounts");
  await toggle(grid, "My Views").click();
  await toggle(grid, "Save Lab View").click();
  await toggle(grid, "Columns").click();
  await panel(grid, "Columns").getByRole("checkbox", { name: "Account ID", exact: true }).uncheck();
  await page.keyboard.press("Escape");
  await expect(grid).toContainText("Custom view");
  await grid.getByRole("button", { name: /Open Bookmaker A/ }).first().click();
  await page.getByRole("button", { name: "Back to Accounts" }).click();
  await expect(grid.getByRole("button", { name: "Sort Account ID", exact: true })).toHaveCount(0);
  await expect(grid).toContainText("Custom view");
  await toggle(grid, "My Views").click();
  await toggle(grid, "Load Saved View").click();
  await expect(grid.getByRole("button", { name: "Sort Account ID", exact: true })).toBeVisible();
});

test("nested selector Escape, empty results and synchronized row-size selectors", async ({ page }) => {
  const grid = await openLedger(page, "sportsbook");
  await toggle(grid, "Filters").click();
  const filter = grid.locator('[data-pd-id="lab.ledger.filter.bookmaker"]');
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await filter.click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(page.getByRole("listbox")).toHaveCSS("box-shadow", "none");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(panel(grid, "Filters")).toBeVisible();
  await expect(filter).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel(grid, "Filters")).toHaveCount(0);
  await expect(toggle(grid, "Filters")).toBeFocused();
  const bottom = grid.locator('[data-pd-id="lab.ledger.sportsbook.pagination.bottom"]');
  const top = grid.locator('[data-pd-id="lab.ledger.sportsbook.pagination.top"]');
  await bottom.getByRole("combobox").click();
  await page.getByRole("option", { name: "16 rows" }).click();
  await expect(top.getByRole("combobox")).toContainText("16 rows");
  await grid.getByRole("searchbox").fill("zed nonexistent");
  await expect(grid.getByText("No rows match this view.")).toBeVisible();
  await expect(top.getByRole("combobox")).toHaveCount(0);
  await grid.getByRole("group", { name: "Table controls" }).getByRole("button", { name: "Clear Filters" }).click();
  await expect(top.getByRole("combobox")).toContainText("16 rows");
});

for (const theme of ["light", "dark"]) {
  test(`${theme}: bounded at desktop and mobile with real Lab evidence`, async ({ page }) => {
    const evidence = process.env.LAB_LEDGER_REVIEW_DIR;
    if (evidence) {
      await mkdir(evidence, { recursive: true });
      const symbols = process.env.LAB_LEDGER_SYMBOLS_FONT;
      if (symbols) {
        const font = await readFile(symbols);
        await page.addStyleTag({ content: `@font-face { font-family: "Material Symbols Outlined"; font-style: normal; font-weight: 100 700; src: url(data:font/woff2;base64,${font.toString("base64")}) format("woff2"); } .material-symbols-outlined { font-family: "Material Symbols Outlined"; font-weight: normal; font-style: normal; font-size: 24px; line-height: 1; letter-spacing: normal; text-transform: none; white-space: nowrap; word-wrap: normal; direction: ltr; font-feature-settings: "liga"; -webkit-font-smoothing: antialiased; }` });
        await page.evaluate(() => document.fonts.load('24px "Material Symbols Outlined"'));
      }
    }
    for (const width of [2048, 1440, 390]) {
      const height = width === 390 ? 844 : 900;
      await page.setViewportSize({ width, height });
      await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
      const grid = await openLedger(page, width === 1440 ? "accounts" : "sportsbook");
      if (evidence && width !== 390) await page.screenshot({style:"nextjs-portal { display: none !important; }", path:join(evidence,`lab-${theme}-default-${width}.png`)});
      const columns = toggle(grid, "Columns");
      if (await columns.getAttribute("aria-expanded") !== "true") await columns.click();
      const opened = panel(grid, "Columns");
      const bounds = (await opened.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await expect(opened.getByRole("button", { name: "Restore Default Columns" })).toBeVisible();
      if (evidence) await page.screenshot({style:"nextjs-portal { display: none !important; }", path:join(evidence,`lab-${theme}-columns-${width}.png`)});
      await page.keyboard.press("Escape");
    }
  });
}
