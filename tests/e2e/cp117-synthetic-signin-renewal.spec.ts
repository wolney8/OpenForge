import { expect, test } from "@playwright/test";

const signIn = process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9157/";
const preview = process.env.OPENFORGE_E2E_BASE_URL ?? "http://127.0.0.1:3157";

test("disposable sign-in renews its server session and opens both review deep links", async ({ browser, request }) => {
  const health = await (await request.get(`${preview}/api/healthz`)).json();
  expect(health.database_classification).toBe("isolated");
  expect(health.database_identity).toBe("cp117-integration-synthetic");

  const issued = [] as Array<{ sid: string; exp: number }>;
  for (let index = 0; index < 2; index += 1) {
    const response = await request.get(signIn, { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    const cookie = response.headers()["set-cookie"];
    const token = cookie.match(/pd_session=([^;]+)/)?.[1];
    expect(token).toBeTruthy();
    const payload = JSON.parse(Buffer.from(token!.split(".")[0], "base64url").toString("utf8")) as { sid: string; exp: number };
    expect(payload.exp - Math.floor(Date.now() / 1000)).toBeGreaterThan(43_100);
    issued.push(payload);
  }
  expect(issued[1].sid).not.toBe(issued[0].sid);

  const context = await browser.newContext();
  try {
    await context.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
    const page = await context.newPage();
    await page.goto(signIn);
    await expect(page).toHaveURL(/\/profiles(?:\?|$)/);
    await page.goto(`${preview}/design-lab/sportsbook-proposals?amendment=operations`);
    await expect(page.locator('[data-pd-id="lab.proposal.row.DEMO-003"]')).toBeVisible();
    await page.goto(`${preview}/profiles/profile-demo-001/tracker/accounts?record=ACC-BANK-A`);
    await expect(page.locator('[data-pd-id="accounts.editor.workbench-surface"]')).toBeVisible();
    await expect(page).not.toHaveURL(/session_expired/);
  } finally {
    await context.close();
  }
});
