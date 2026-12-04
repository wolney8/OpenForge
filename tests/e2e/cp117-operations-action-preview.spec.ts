import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  const health = await (await page.request.get("/api/healthz")).json();
  expect(health.database_classification).toBe("isolated");
  expect(health.database_identity).toBe("cp117-integration-synthetic");
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9157/");
});

test("Back and Status proposal targets four distinct synthetic lifecycle states", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/design-lab/sportsbook-proposals?amendment=operations");
  const ledger = page.locator('[data-pd-id="lab.proposal.ledger"]');
  const workbench = page.locator('[data-pd-id="lab.proposal.workbench"]');
  const returnToLedger = async () => {
    await page.locator('[data-pd-id="lab.proposal.breadcrumb"]').getByRole("button", { name: "Sportsbook Bets" }).click();
    const guard = page.locator('[data-pd-id="lab.proposal.unsaved-dialog"]');
    if (await guard.isVisible()) await guard.getByRole("button", { name: "Save and close" }).click();
    await expect(ledger).toBeVisible();
    await expect(workbench).toHaveCount(0);
  };

  const eligible = ledger.locator('[data-pd-id="lab.proposal.row.DEMO-003"]');
  await eligible.getByRole("button", { name: /Back not recorded/ }).click();
  await expect(ledger.getByRole("region", { name: "Back Bet actions" })).toContainText("Brighton v Fulham · Profile A · DEMO-003 · Prospecting");
  await ledger.getByRole("button", { name: "Review Back confirmation in Placement" }).click();
  await expect(ledger).toHaveCount(0);
  await expect(workbench).toContainText("Brighton v Fulham · Profile A · DEMO-003");
  await expect(workbench.getByLabel("Actual Back stake")).toBeFocused();
  await workbench.getByRole("button", { name: "Confirm external Back · synthetic" }).click();
  await expect(workbench.getByLabel("Back placement")).toHaveValue("Confirmed externally");
  await returnToLedger();
  await expect(eligible.getByRole("button", { name: /Back confirmed/ })).toBeVisible();

  const missing = ledger.locator('[data-pd-id="lab.proposal.row.DEMO-002"]');
  await missing.getByRole("button", { name: /Back not recorded/ }).click();
  await expect(ledger.getByRole("region", { name: "Back Bet actions" })).toContainText("Record the actual Back stake and accepted odds");
  await ledger.getByRole("button", { name: "Open Placement to record Back evidence" }).click();
  await expect(workbench).toContainText("Ipswich Town v Norwich City · Profile B · DEMO-002");
  await expect(workbench.getByLabel("Actual Back stake")).toBeFocused();
  await expect(workbench.getByRole("button", { name: "Confirm external Back · synthetic" })).toBeDisabled();
  await returnToLedger();

  const placed = ledger.locator('[data-pd-id="lab.proposal.row.DEMO-001"]');
  await placed.getByRole("button", { name: /Placed/ }).click();
  await expect(ledger.getByRole("region", { name: "Status actions" })).toContainText("Settlement requires a recorded result");
  await expect(ledger.getByRole("button", { name: "Mark Settled · result missing" })).toBeDisabled();
  await ledger.getByRole("button", { name: "Review settlement in Finish" }).click();
  await expect(workbench.getByRole("combobox", { name: "Status" })).toBeFocused();
  await returnToLedger();

  const settled = ledger.locator('[data-pd-id="lab.proposal.row.DEMO-004"]');
  await settled.getByRole("button", { name: /Settled/ }).click();
  await expect(ledger.getByRole("region", { name: "Status actions" })).toContainText("audited correction path");
  await ledger.getByRole("button", { name: "Review protected status in Workbench" }).click();
  await expect(workbench).toContainText("Leeds United v Sunderland · Profile B · DEMO-004");
  await expect(workbench).toContainText("Recorded financial fields are read-only");
  await returnToLedger();
});

test("proposal stays contained and keyboard operable at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/design-lab/sportsbook-proposals?amendment=operations");
  const ledger = page.locator('[data-pd-id="lab.proposal.ledger"]');
  const row = ledger.locator('[data-pd-id="lab.proposal.row.DEMO-002"]');
  const back = row.getByRole("button", { name: /Back not recorded/ });
  await back.focus();
  await back.press("Enter");
  await expect(ledger.getByRole("region", { name: "Back Bet actions" })).toBeVisible();
  await ledger.getByRole("button", { name: "Open Placement to record Back evidence" }).click();
  const workbench = page.locator('[data-pd-id="lab.proposal.workbench"]');
  await expect(workbench.getByLabel("Actual Back stake")).toBeFocused();
  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(horizontalOverflow).toBeLessThanOrEqual(1);
});
