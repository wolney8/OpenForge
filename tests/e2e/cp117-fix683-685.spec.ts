import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const profile = "profile-demo-001";
const ledgers = [
  ["accounts", "accounts", "current_balance"],
  ["sportsbook-bets", "sportsbook", "displayed_value"],
  ["free-bets", "free-bets", "status"],
  ["casino-offers", "casino-offers", "status"],
  ["each-way-extra-places", "extra-place", "qualLoss"],
  ["cash-adjustments", "cash-adjustments", "amount"],
] as const;
const editors: Record<string, string> = {
  accounts: "accounts.editor.workbench-surface",
  "sportsbook-bets": "sportsbook.editor.workbench-surface",
  "free-bets": "free-bets.editor.dialog",
  "casino-offers": "casino-offers.editor.dialog",
  "each-way-extra-places": "extra-place.editor.dialog",
  "cash-adjustments": "cash-adjustments.editor.dialog",
};
const addActions: Record<string, string> = {
  accounts: "accounts.toolbar.add-row",
  "sportsbook-bets": "sportsbook.toolbar.add-row",
  "free-bets": "free-bets.toolbar.add-row",
  "casino-offers": "casino-offers.toolbar.add-row",
  "each-way-extra-places": "extra-place.toolbar.add-row",
  "cash-adjustments": "cash-adjustments.toolbar.add-row",
};

test.beforeEach(async ({ page }) => {
  const health = await (await page.request.get("/api/healthz")).json();
  expect(health.database_classification).toBe("isolated");
  expect(health.database_identity).toBe("cp117-integration-synthetic");
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9127/");
  await page.request.put("/api/fund-manager/preferences/selected-range", { data: { selected_range_preset: "All Dates", selected_range_custom_start: null, selected_range_custom_end: null } });
});

test("V2 Account Add and Edit replace the ledger with one page-flow workbench", async ({ page }) => {
  await page.goto(`/profiles/${profile}/tracker/accounts`);
  await expect(page.locator('[data-pd-id="accounts.design-screen"]')).toBeVisible();
  await page.locator('[data-pd-id="accounts.toolbar.add-row"]').click();
  const workbench = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  await expect(workbench).toBeVisible();
  await expect(page.locator('[data-pd-id="accounts.design-screen"]')).toHaveCount(0);
  await expect(page.locator('.accounts-editor-modal, [data-pd-id="accounts.editor.dialog"]')).toHaveCount(0);
  await expect(workbench.locator('[data-pd-id="accounts.editor.sections"]')).toContainText("Overview");
  await expect(workbench.locator('[data-pd-id="accounts.editor.sections"]')).toContainText("History / Notes");
  await expect(workbench.locator('[data-pd-id="accounts.editor.footer"]')).toBeVisible();
  const geometry = await workbench.evaluate(element => ({
    height: element.getBoundingClientRect().height,
    overflow: getComputedStyle(element).overflowY,
    bodyOverflow: getComputedStyle(document.body).overflowY,
    documentOverflow: document.documentElement.scrollWidth - innerWidth,
  }));
  expect(geometry.overflow).not.toBe("auto");
  expect(geometry.bodyOverflow).not.toBe("hidden");
  expect(geometry.documentOverflow).toBeLessThanOrEqual(1);
  await workbench.getByRole("button", { name: "Cancel" }).click();
  await expect(workbench).toHaveCount(0);
  await expect(page.locator('[data-pd-id="accounts.design-screen"]')).toBeVisible();
  await page.locator('td[data-ledger-row="ACC-BOOK-A"]').first().click();
  await page.locator('[data-pd-id="accounts.toolbar.open-selected"]').click();
  await expect(workbench).toBeVisible();
  await expect(workbench).toContainText("Account context");
  await mkdir("data/private/evidence/cp117-fix683-685", { recursive: true });
  await page.screenshot({ path: "data/private/evidence/cp117-fix683-685/accounts-populated-edit-default.png", fullPage: true });
  await workbench.getByRole("button", { name: "Cancel" }).click();
});

test("all twelve ledger grids paint selected identity cells and flat protected review", async ({ page }) => {
  test.setTimeout(180_000);
  for (const [module, ownedId, protectedColumn] of ledgers) {
    for (const combined of [false, true]) {
      await page.goto(combined ? `/tracker/${module}` : `/profiles/${profile}/tracker/${module}`);
      await expect(page.locator(".ledger-loading-overlay")).toHaveCount(0, { timeout: 45_000 });
      const gridId = combined ? `combined.${module}` : ownedId;
      const grid = page.locator(`[data-pd-id="${gridId}.table-scroll"]`);
      const identityCell = grid.locator("td[data-ledger-row][data-ledger-column]").first();
      await identityCell.click();
      await expect(identityCell).toHaveAttribute("data-ledger-selected", "true");
      const selection = await identityCell.evaluate(element => ({
        border: getComputedStyle(element, "::after").borderTopWidth,
        color: getComputedStyle(element, "::after").borderTopColor,
        position: getComputedStyle(element).position,
      }));
      expect(selection.border).toBe("2px");
      expect(selection.color).not.toBe("rgba(0, 0, 0, 0)");
      if (module === "accounts") expect(selection.position).toBe("sticky");
      const blocked = grid.locator(`td[data-ledger-row][data-ledger-column="${protectedColumn}"]`).first();
      await blocked.dblclick();
      const popover = page.locator(".ledger-cell-review-popover");
      await expect(popover).toBeVisible();
      expect(await popover.evaluate(element => getComputedStyle(element).boxShadow)).toBe("none");
      const action = popover.getByRole("button", { name: "Open record for review" });
      expect(await action.evaluate(element => getComputedStyle(element).boxShadow)).toBe("none");
      await action.press("Escape");
      await expect(popover).toHaveCount(0);
      await expect(blocked).toBeFocused();
    }
  }
});

test("six owned Add and six combined Review entries use one V2 workbench", async ({ page }) => {
  test.setTimeout(180_000);
  for (const [module, , protectedColumn] of ledgers) {
    await page.goto(`/profiles/${profile}/tracker/${module}`);
    await expect(page.locator(".ledger-loading-overlay")).toHaveCount(0, { timeout: 45_000 });
    await page.locator(`[data-pd-id="${addActions[module]}"]`).click();
    const editor = page.locator(`[data-pd-id="${editors[module]}"]`);
    await expect(editor).toBeVisible();
    await expect(page.locator(`[data-pd-id="${module === "sportsbook-bets" ? "sportsbook" : module === "each-way-extra-places" ? "extra-place" : module}.design-screen"]`)).toHaveCount(0);
    await expect(page.locator(".modal-backdrop:has(.workflow-editor-modal)")).toHaveCount(0);
    const geometry = await editor.evaluate(element => ({ overflow: getComputedStyle(element).overflowY, documentOverflow: document.documentElement.scrollWidth - innerWidth }));
    expect(geometry.overflow).toBe("visible");
    expect(geometry.documentOverflow).toBeLessThanOrEqual(1);
    await page.keyboard.press("Escape");
    await expect(editor).toHaveCount(0);

    await page.goto(`/tracker/${module}`);
    await expect(page.locator(".ledger-loading-overlay")).toHaveCount(0, { timeout: 45_000 });
    const blocked = page.locator(`[data-pd-id="combined.${module}.table-scroll"] td[data-ledger-row][data-ledger-column="${protectedColumn}"]`).first();
    const owningProfile = (await blocked.getAttribute("data-ledger-row"))?.split("::")[0];
    expect(owningProfile).toBeTruthy();
    await blocked.dblclick();
    const review = page.locator(".ledger-cell-review-popover");
    await review.getByRole("button", { name: "Open record for review" }).click();
    await expect(page).toHaveURL(new RegExp(`/profiles/${owningProfile}/tracker/${module}\\?record=`));
    await expect(page.locator(`[data-pd-id="${editors[module]}"]`)).toBeVisible();
    await expect(page.locator(".modal-backdrop:has(.workflow-editor-modal)")).toHaveCount(0);
  }
});

test("Account Workbench and protected feedback are contained in three approved viewports", async ({ page }) => {
  const evidence = "data/private/evidence/cp117-fix683-685";
  await mkdir(evidence, { recursive: true });
  for (const [width, height, theme] of [[2048, 1152, "dark"], [1440, 900, "light"], [390, 844, "dark"]] as const) {
    await page.setViewportSize({ width, height });
    await page.addInitScript(value => localStorage.setItem("openforge-theme", value), theme);
    await page.goto(`/profiles/${profile}/tracker/accounts`);
    await page.locator('[data-pd-id="accounts.toolbar.add-row"]').click();
    const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
    await expect(editor).toBeVisible();
    const bounds = await editor.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: join(evidence, `accounts-workbench-${width}-${theme}.png`), fullPage: true });
    await page.keyboard.press("Escape");
    const blocked = page.locator('[data-pd-id="accounts.table-scroll"] td[data-ledger-column="current_balance"][data-ledger-row]').first();
    await blocked.dblclick();
    const popover = page.locator(".ledger-cell-review-popover");
    await expect(popover).toBeVisible();
    const popoverBounds = await popover.boundingBox();
    expect(popoverBounds!.x + popoverBounds!.width).toBeLessThanOrEqual(width + 1);
    await page.screenshot({ path: join(evidence, `accounts-protected-cell-${width}-${theme}.png`), fullPage: true });
  }
});
