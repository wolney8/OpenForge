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
    const toolbar = page.locator(`[data-pd-id="${scope === "combined" ? `combined.${module}` : module === "sportsbook-bets" ? "sportsbook" : module === "each-way-extra-places" ? "extra-place" : module}.toolbar.columns"]`);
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
    await expect(headers.nth(initialOffset + 1)).toContainText(first);
    await page.reload();
    await expect(page.getByRole("button", { name: "Load Saved View" })).toBeEnabled();
    await page.getByRole("button", { name: "Load Saved View" }).click();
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
