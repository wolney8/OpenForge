import { expect, test } from "@playwright/test";

const profile = "profile-demo-001";
const ledgers = [
  ["accounts", "accounts", "current_balance"],
  ["sportsbook-bets", "sportsbook", "displayed_value"],
  ["free-bets", "free-bets", "status"],
  ["casino-offers", "casino-offers", "status"],
  ["each-way-extra-places", "extra-place", "qualLoss"],
  ["cash-adjustments", "cash-adjustments", "amount"],
] as const;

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
