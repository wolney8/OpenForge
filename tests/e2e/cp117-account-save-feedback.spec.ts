import { expect, test } from "@playwright/test";

const profile = "profile-demo-001";
const account = "ACC-BANK-A";
const accountUrl = `/api/profiles/${profile}/accounts/${account}`;
const editorUrl = `/profiles/${profile}/tracker/accounts?record=${account}`;

test.beforeEach(async ({ page }) => {
  const health = await (await page.request.get("/api/healthz")).json();
  expect(health.database_classification).toBe("isolated");
  expect(health.database_identity).toBe("cp117-integration-synthetic");
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9157/");
});

test("Accounts save feedback stays compact around a one-penny persisted change", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const initial = await (await page.request.get(accountUrl)).json() as { current_balance: string };
  const original = initial.current_balance;
  const changed = (Number(original) + 0.01).toFixed(2);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const money = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  const toast = page.locator(".status-toast");
  try {
    await page.goto(editorUrl);
    await expect(editor).toBeVisible();
    await money.getByRole("button", { name: "Edit Current balance" }).dblclick();
    await money.getByRole("textbox", { name: "Current balance" }).fill(changed);
    await money.getByRole("textbox", { name: "Current balance" }).press("Enter");
    await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
    await expect(editor).toHaveCount(0);
    await expect(toast).toBeVisible();
    await expect(toast).toHaveAttribute("role", "status");
    await expect(toast).toHaveAttribute("aria-live", "polite");
    for (const width of [1920, 1366, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const geometry = await toast.evaluate(element => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, left: rect.left, right: rect.right, maxWidth: getComputedStyle(element).maxWidth, viewport: window.innerWidth, pageOverflow: document.documentElement.scrollWidth - window.innerWidth };
      });
      console.log(`Account save toast ${width}px`, geometry);
      expect(geometry.width).toBeLessThanOrEqual(Math.min(450, width - 16));
      expect(geometry.left).toBeGreaterThanOrEqual(0);
      expect(geometry.right).toBeLessThanOrEqual(width);
      expect(geometry.pageOverflow).toBeLessThanOrEqual(1);
    }
    await toast.getByRole("button", { name: "Dismiss notification" }).focus();
    await expect(toast.getByRole("button", { name: "Dismiss notification" })).toBeFocused();
    await toast.getByRole("button", { name: "Dismiss notification" }).press("Enter");
    await expect(toast).toHaveCount(0);
    await expect.poll(async () => (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(changed);
  } finally {
    const current = await (await page.request.get(accountUrl)).json() as { current_balance: string };
    if (current.current_balance !== original) {
      await page.goto(editorUrl);
      await expect(editor).toBeVisible();
      await money.getByRole("button", { name: "Edit Current balance" }).dblclick();
      await money.getByRole("textbox", { name: "Current balance" }).fill(original);
      await money.getByRole("textbox", { name: "Current balance" }).press("Enter");
      await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
      await expect(editor).toHaveCount(0);
      await expect.poll(async () => (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(original);
    }
  }
});

test("long shared feedback wraps in the viewport beside an open Account editor", async ({ page }) => {
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto(editorUrl);
    const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
    await expect(editor).toBeVisible();
    const footer = editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]');
    await footer.scrollIntoViewIfNeeded();
    const geometry = await page.evaluate(() => {
      const host = document.querySelector(".accounts-page-shell");
      const save = document.querySelector('[data-pd-id="accounts.editor.footer"] button[type="submit"]');
      if (!host || !save) throw new Error("Account editor shell or Save is unavailable");
      const toast = document.createElement("div");
      toast.className = "status-toast status-toast-error";
      toast.setAttribute("role", "alert");
      toast.innerHTML = `<span class="status-toast-message">${"Synthetic retryable validation detail ".repeat(15)}</span><button class="status-toast-dismiss" aria-label="Dismiss notification" type="button">×</button>`;
      host.append(toast);
      const rect = toast.getBoundingClientRect();
      const saveRect = save.getBoundingClientRect();
      const message = toast.querySelector<HTMLElement>(".status-toast-message")!;
      const result = {
        left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, viewport: window.innerWidth,
        saveTop: saveRect.top, saveBottom: saveRect.bottom,
        wraps: message.getBoundingClientRect().height > Number.parseFloat(getComputedStyle(message).fontSize) * 2,
        overlapsSave: !(rect.right <= saveRect.left || rect.left >= saveRect.right || rect.bottom <= saveRect.top || rect.top >= saveRect.bottom),
        pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
      };
      toast.remove();
      return result;
    });
    console.log(`Long Account feedback ${width}px`, geometry);
    expect(geometry.left).toBeGreaterThanOrEqual(0);
    expect(geometry.right).toBeLessThanOrEqual(width);
    expect(geometry.width).toBeLessThanOrEqual(Math.min(450, width - 16));
    expect(geometry.wraps).toBe(true);
    expect(geometry.overlapsSave).toBe(false);
    expect(geometry.pageOverflow).toBeLessThanOrEqual(1);
  }
});

test("Accounts rejected Save retains its draft and retry records one balance change", async ({ page }) => {
  const original = (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance;
  const historyBefore = await (await page.request.get(`${accountUrl}/history`)).json() as unknown[];
  const changed = (Number(original) + 0.02).toFixed(2);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const money = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  let writes = 0;
  let reject = true;
  await page.route(`**${accountUrl}`, async route => {
    if (route.request().method() !== "PUT") return route.continue();
    writes += 1;
    if (reject) { reject = false; return route.fulfill({ status: 503, json: { detail: "Synthetic retryable failure" } }); }
    return route.continue();
  });
  try {
    await page.goto(editorUrl);
    await expect(editor).toBeVisible();
    await money.getByRole("button", { name: "Edit Current balance" }).dblclick();
    await money.getByRole("textbox", { name: "Current balance" }).fill(changed);
    await money.getByRole("textbox", { name: "Current balance" }).press("Enter");
    await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
    await expect(editor.getByRole("alert")).toContainText("Synthetic retryable failure");
    await expect(money.locator(".account-context-money-value")).toHaveAttribute("data-unsaved", "true");
    await expect(page.locator(".status-toast-success")).toHaveCount(0);
    expect((await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(original);
    expect(await (await page.request.get(`${accountUrl}/history`)).json() as unknown[]).toHaveLength(historyBefore.length);
    await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
    await expect(editor).toHaveCount(0);
    await expect.poll(async () => (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(changed);
    expect(writes).toBe(2);
    expect(await (await page.request.get(`${accountUrl}/history`)).json() as unknown[]).toHaveLength(historyBefore.length + 1);
  } finally {
    await page.unroute(`**${accountUrl}`);
    if ((await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance !== original) {
      await page.goto(editorUrl);
      await expect(editor).toBeVisible();
      await money.getByRole("button", { name: "Edit Current balance" }).dblclick();
      await money.getByRole("textbox", { name: "Current balance" }).fill(original);
      await money.getByRole("textbox", { name: "Current balance" }).press("Enter");
      await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
      await expect.poll(async () => (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(original);
    }
  }
});

test("invalid Account inline amount blocks direct footer Save without an API write", async ({ page }) => {
  const original = (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance;
  const historyBefore = await (await page.request.get(`${accountUrl}/history`)).json() as unknown[];
  let writes = 0;
  page.on("request", request => { if (request.url().includes(accountUrl) && request.method() === "PUT") writes += 1; });
  await page.goto(editorUrl);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const money = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  await money.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await money.getByRole("textbox", { name: "Current balance" }).fill("1.234");
  await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
  await expect(editor).toBeVisible();
  await expect(money.getByRole("textbox", { name: "Current balance" })).toHaveValue("1.234");
  await expect(money.getByRole("alert")).toContainText("at most two decimal places");
  expect(writes).toBe(0);
  expect((await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(original);
  expect(await (await page.request.get(`${accountUrl}/history`)).json() as unknown[]).toHaveLength(historyBefore.length);
  await money.getByRole("textbox", { name: "Current balance" }).press("Escape");
  await editor.locator('[data-pd-id="accounts.editor.footer"]').getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(editor).toHaveCount(0);
});

test("Accounts pending Save blocks a rapid repeat activation", async ({ page }) => {
  const original = (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance;
  const historyBefore = await (await page.request.get(`${accountUrl}/history`)).json() as unknown[];
  const changed = (Number(original) + 0.03).toFixed(2);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const money = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  const save = editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]');
  let writes = 0;
  let release!: () => void;
  let intercepted!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const seen = new Promise<void>(resolve => { intercepted = resolve; });
  await page.route(`**${accountUrl}`, async route => {
    if (route.request().method() !== "PUT") return route.continue();
    writes += 1;
    intercepted();
    await held;
    return route.continue();
  });
  try {
    await page.goto(editorUrl);
    await expect(editor).toBeVisible();
    await money.getByRole("button", { name: "Edit Current balance" }).dblclick();
    await money.getByRole("textbox", { name: "Current balance" }).fill(changed);
    await money.getByRole("textbox", { name: "Current balance" }).press("Enter");
    await save.click();
    await seen;
    await expect(save).toBeDisabled();
    await page.keyboard.press("Enter");
    expect(writes).toBe(1);
    expect((await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(original);
    expect(await (await page.request.get(`${accountUrl}/history`)).json() as unknown[]).toHaveLength(historyBefore.length);
    release();
    await expect(editor).toHaveCount(0);
    await expect.poll(async () => (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(changed);
    expect(writes).toBe(1);
    expect(await (await page.request.get(`${accountUrl}/history`)).json() as unknown[]).toHaveLength(historyBefore.length + 1);
  } finally {
    release();
    await page.unroute(`**${accountUrl}`);
    if ((await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance !== original) {
      await page.goto(editorUrl);
      await expect(editor).toBeVisible();
      await money.getByRole("button", { name: "Edit Current balance" }).dblclick();
      await money.getByRole("textbox", { name: "Current balance" }).fill(original);
      await money.getByRole("textbox", { name: "Current balance" }).press("Enter");
      await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
      await expect.poll(async () => (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(original);
    }
  }
});

test("shared feedback stays flat and contained in an open dark Sportsbook Workbench", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem("openforge-theme", "dark"));
  await page.goto(`/profiles/${profile}/tracker/sportsbook-bets?record=SB-SEED-001`);
  await expect(page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
  const geometry = await page.evaluate(() => {
    const host = document.querySelector('[data-pd-id="sportsbook.editor.workbench-surface"]')?.closest("section");
    if (!host) throw new Error("Sportsbook Workbench host is unavailable");
    const toast = document.createElement("div");
    toast.className = "status-toast status-toast-error";
    toast.setAttribute("role", "alert");
    toast.innerHTML = '<span class="status-toast-message">Synthetic error in Sportsbook editor.</span><button aria-label="Dismiss notification" type="button">×</button>';
    host.prepend(toast);
    const rect = toast.getBoundingClientRect();
    const style = getComputedStyle(toast);
    const result = { width: rect.width, left: rect.left, right: rect.right, top: rect.top, maxWidth: style.maxWidth, shadow: style.boxShadow, overflow: document.documentElement.scrollWidth - innerWidth };
    toast.remove();
    return result;
  });
  expect(geometry.width).toBeLessThanOrEqual(358);
  expect(geometry.left).toBeGreaterThanOrEqual(0);
  expect(geometry.right).toBeLessThanOrEqual(390);
  expect(geometry.top).toBeLessThan(150);
  expect(geometry.shadow).toBe("none");
  expect(geometry.overflow).toBeLessThanOrEqual(1);
});

test("combined Accounts balance Save retains owning Profile and working search on return", async ({ page }) => {
  const original = (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance;
  const changed = (Number(original) + 0.01).toFixed(2);
  let savedViewWrites = 0;
  page.on("request", request => { if (request.url().includes("/ledger-views/") && request.method() !== "GET") savedViewWrites += 1; });
  const combined = "/tracker/accounts?q=ACC-BANK-A";
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const money = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  try {
    await page.goto(combined);
    await expect(page.locator('[data-pd-id="combined.accounts.search"] input')).toHaveValue("ACC-BANK-A");
    const row = page.locator('[data-pd-id="combined.accounts.table-scroll"] tbody tr', { hasText: account }).first();
    await expect(row).toBeVisible();
    await row.getByRole("link", { name: /Open/ }).click();
    await expect(page).toHaveURL(new RegExp(`/profiles/${profile}/tracker/accounts\\?record=${account}`));
    await expect(editor).toBeVisible();
    await money.getByRole("button", { name: "Edit Current balance" }).dblclick();
    await money.getByRole("textbox", { name: "Current balance" }).fill(changed);
    await money.getByRole("textbox", { name: "Current balance" }).press("Enter");
    await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
    await expect(editor).toHaveCount(0);
    await expect.poll(async () => (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(changed);
    await page.getByRole("link", { name: /Back to combined ledger/i }).click();
    await expect(page.locator('[data-pd-id="combined.accounts.search"] input')).toHaveValue("ACC-BANK-A");
    await expect(page.locator('[data-pd-id="combined.accounts.table-scroll"] tbody tr', { hasText: account }).first()).toBeVisible();
    expect(savedViewWrites).toBe(0);
  } finally {
    if ((await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance !== original) {
      await page.goto(editorUrl);
      await expect(editor).toBeVisible();
      await money.getByRole("button", { name: "Edit Current balance" }).dblclick();
      await money.getByRole("textbox", { name: "Current balance" }).fill(original);
      await money.getByRole("textbox", { name: "Current balance" }).press("Enter");
      await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
      await expect.poll(async () => (await (await page.request.get(accountUrl)).json() as { current_balance: string }).current_balance).toBe(original);
    }
  }
});
