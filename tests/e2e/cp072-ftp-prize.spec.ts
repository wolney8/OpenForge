import { expect, test } from "@playwright/test";

const authURL = process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9187/";
const profileId = "profile-demo-001";

test("signed-in no-stake quiz prize, external credit, audit and Profile report", async ({ page }) => {
  test.setTimeout(120_000);
  const round = `Fictional football quiz · round 1 ${Date.now()}`;
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(authURL);
  await page.goto(`/opportunities?scope=${profileId}`);
  await page.getByRole("link", { name: "Record or review FTP prizes" }).click();
  await expect(page.getByRole("heading", { name: "Free-to-play prizes" })).toBeVisible();
  const record = page.getByRole("heading", { name: "Record FTP prize" }).locator("..").locator("form");
  await record.getByLabel("Bookmaker").fill("Bookmaker A");
  await record.getByLabel("Game or round").fill(round);
  await record.getByLabel("Score · optional").fill("6/6");
  await record.getByLabel("Award date").fill("2026-12-08");
  await record.getByLabel("Amount · if known").fill("45.00");
  await record.getByRole("button", { name: "Save prize" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Prize evidence saved" })).toBeVisible();
  const details = page.locator('[data-pd-id="ftp-prizes.details"]');
  await expect(details).toContainText(round);
  await expect(details).toContainText("Pending");
  const listResponse = await page.request.get(`/api/profiles/${profileId}/ftp-prizes`);
  expect(listResponse.ok()).toBeTruthy();
  const prizes = await listResponse.json() as { prize_id: string; game_round: string; credit_status: string }[];
  const prize = prizes.find(item => item.game_round === round);
  expect(prize).toBeTruthy();
  await page.reload();
  await page.getByRole("button", { name: new RegExp(round) }).click();
  await expect(details).toContainText("45.00");
  const credit = details.getByRole("heading", { name: "Confirm actual bookmaker cash credit" }).locator("..");
  await credit.getByLabel("Linked bookmaker Account").selectOption("ACC-BOOK-A");
  await credit.getByLabel("Actual credit date").fill("2026-12-08");
  await credit.getByLabel("Reference · optional").fill("Synthetic statement line 001");
  await credit.getByLabel("I checked the actual external credit").check();
  await credit.getByRole("button", { name: "Confirm actual credit" }).click();
  await expect(details).toContainText("Promotional win recognised once on 2026-12-08");
  await details.getByText("History and audit").click();
  await expect(details).toContainText("confirm_credit");
  await page.reload();
  await page.getByRole("button", { name: new RegExp(round) }).click();
  await expect(details).toContainText("Credited");
  await page.getByRole("link", { name: "View Profile report" }).click();
  await expect(page.getByText("Promotional wins", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("45.00", { exact: false }).first()).toBeVisible();
  const history = await page.request.get(`/api/profiles/${profileId}/ftp-prizes/${prize!.prize_id}/history`);
  expect(history.ok()).toBeTruthy();
  expect((await history.json() as { operation: string }[]).map(item => item.operation)).toContain("confirm_credit");
});

test("pending noncash evidence can be reasonedly corrected and retracted without credit", async ({ page }) => {
  test.setTimeout(90_000);
  const round = `Fictional quiz · token evidence ${Date.now()}`;
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(authURL);
  await page.goto(`/profiles/${profileId}/tracker/ftp-prizes`);
  const record = page.getByRole("heading", { name: "Record FTP prize" }).locator("..").locator("form");
  await record.getByLabel("Bookmaker").fill("Bookmaker A");
  await record.getByLabel("Game or round").fill(round);
  await record.getByLabel("Award date").fill("2026-12-08");
  await record.getByLabel("Prize type").selectOption("free_bet_token");
  await record.getByRole("button", { name: "Save prize" }).click();
  const details = page.locator('[data-pd-id="ftp-prizes.details"]');
  await expect(details).toContainText("Free-bet token");
  await expect(details.getByRole("button", { name: "Confirm actual credit" })).toHaveCount(0);
  await details.getByText("Correct or retract evidence").click();
  const correction = details.locator("form");
  await correction.getByLabel("Score · optional").fill("6/6");
  await correction.getByLabel("Reason for correction").fill("Added score from fictional award notice");
  await correction.getByRole("button", { name: "Save correction" }).click();
  await expect(details).toContainText("6/6");
  await correction.getByLabel("Reason for correction").fill("Duplicate fictional award notice");
  await correction.getByRole("button", { name: "Retract with reason" }).click();
  await expect(details).toContainText("Retracted");
  await page.reload();
  await page.getByRole("button", { name: new RegExp(round) }).click();
  await details.getByText("History and audit").click();
  await expect(details).toContainText("Duplicate fictional award notice");
});

test("two-period credit, factual correction and later verified clawback reconcile in signed-in reports", async ({ page }) => {
  test.setTimeout(120_000);
  const round = `Fictional 6/6 football quiz · two periods ${Date.now()}`;
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(authURL);
  await page.goto(`/profiles/${profileId}/tracker/ftp-prizes`);
  const record = page.getByRole("heading", { name: "Record FTP prize" }).locator("..").locator("form");
  await record.getByLabel("Bookmaker").fill("Bookmaker A");
  await record.getByLabel("Game or round").fill(round);
  await record.getByLabel("Score · optional").fill("6/6");
  await record.getByLabel("Award date").fill("2026-11-20");
  await record.getByLabel("Amount · if known").fill("45.00");
  await record.getByRole("button", { name: "Save prize" }).click();
  const details = page.locator('[data-pd-id="ftp-prizes.details"]');
  await expect(details).toContainText("Pending");
  const list = await page.request.get(`/api/profiles/${profileId}/ftp-prizes`);
  const prize = (await list.json() as { prize_id: string; game_round: string }[])
    .find(item => item.game_round === round);
  expect(prize).toBeTruthy();
  const source = async () => await (await page.request.get(`/api/profiles/${profileId}/tracker-summary-sources`)).json() as {
    ftp_prizes: { prize_id: string; amount: string; credit_status: string; credit_date: string | null }[];
    ftp_prize_reversals: { prize_id: string; amount: string; reversal_date: string }[];
  };
  expect((await source()).ftp_prizes.find(item => item.prize_id === prize!.prize_id)?.credit_status).toBe("pending");
  const credit = details.getByRole("heading", { name: "Confirm actual bookmaker cash credit" }).locator("..");
  await credit.getByLabel("Linked bookmaker Account").selectOption("ACC-BOOK-A");
  await credit.getByLabel("Actual credit date").fill("2026-11-23");
  await credit.getByLabel("I checked the actual external credit").check();
  await credit.getByRole("button", { name: "Confirm actual credit" }).click();
  await expect(details).toContainText("Promotional win recognised once on 2026-11-23");
  await details.getByText("Correct original credited evidence").click();
  const correction = details.locator("details").filter({ hasText: "Correct original credited evidence" }).locator("form");
  await correction.getByLabel("Corrected amount").fill("40.001");
  await correction.getByLabel("Reason for correction").fill("Fictional source statement showed forty, not forty-five");
  await correction.getByRole("button", { name: "Save factual correction" }).click();
  await expect(page.locator('p[role="alert"]')).toContainText("at most two decimal places");
  await expect(correction.getByLabel("Corrected amount")).toHaveValue("40.001");
  await correction.getByLabel("Corrected amount").fill("40.00");
  await correction.getByRole("button", { name: "Save factual correction" }).click();
  await expect(details).toContainText("40.00");
  expect((await source()).ftp_prizes.find(item => item.prize_id === prize!.prize_id)?.amount).toBe("40.00");
  await details.getByText("Record actual later clawback").click();
  const reversal = details.locator("details").filter({ hasText: "Record actual later clawback" }).locator("form");
  await reversal.getByLabel("Verified reversal date").fill("2026-12-08");
  await reversal.getByLabel("External reference").fill("SYNTHETIC-REVERSAL-STATEMENT-001");
  await reversal.getByLabel("Reason").fill("Synthetic bookmaker statement shows full cash clawback");
  await reversal.getByLabel("I checked the actual external clawback").check();
  await reversal.getByRole("button", { name: "Record verified clawback" }).click();
  await expect(details).toContainText("Verified clawback");
  expect((await source()).ftp_prize_reversals.filter(item => item.prize_id === prize!.prize_id))
    .toEqual([expect.objectContaining({ amount: "40.00", reversal_date: "2026-12-08" })]);
  await page.reload();
  await page.getByRole("button", { name: new RegExp(round) }).click();
  await expect(details).toContainText("Verified clawback");
  await details.getByText("History and audit").click();
  await expect(details).toContainText("Fictional source statement showed forty");
  await expect(details).toContainText("Synthetic bookmaker statement shows full cash clawback");
  await page.getByRole("link", { name: "View Profile report" }).click();
  for (const heading of ["Weekly reports", "Monthly reports", "Yearly reports"]) {
    const table = page.getByRole("heading", { name: heading }).locator("..").locator("..").locator("table");
    await expect(table.getByRole("columnheader", { name: "Promotional wins" })).toBeVisible();
  }
  await page.goto("/");
  await page.getByText("Explore performance, source records and profile comparisons").click();
  const bookmakerTable = page.getByRole("heading", { name: "Bookmaker P&L" }).locator("..").locator("table");
  await expect(bookmakerTable.locator("th", { hasText: "Promotional wins" })).toBeVisible();
  const bookmakerCells = bookmakerTable.locator("tbody tr").filter({ hasText: "Bookmaker A" }).first().locator("td");
  await expect(bookmakerCells.nth(1).locator(".financial-value")).toHaveAttribute(
    "aria-label",
    await bookmakerCells.nth(2).locator(".financial-value").getAttribute("aria-label") ?? "",
  );
  for (const [width, theme] of [[1440, "light"], [390, "dark"]] as const) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await expect(bookmakerTable.locator("th", { hasText: "Promotional wins" })).toBeAttached();
  }
});
