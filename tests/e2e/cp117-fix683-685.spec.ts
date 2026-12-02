import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";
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

test("Account Workbench money uses theme foreground while ledger values keep their sign", async ({ page }) => {
  test.setTimeout(90_000);
  for (const [width, theme] of [[1440, "light"], [2048, "dark"], [390, "dark"]] as const) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.addInitScript(value => localStorage.setItem("openforge-theme", value), theme);
    await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
    await expect(editor).toBeVisible();
    const themeText = await editor.evaluate(element => {
      const probe = document.createElement("span");
      probe.style.color = "var(--text)";
      element.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    for (const [field, label] of [["current_balance", "Current balance"], ["pending_withdrawal_amount", "Pending withdrawal"]] as const) {
      const context = editor.locator(`[data-pd-id="accounts.editor.context.${field}"]`);
      for (const amount of ["10", "-10", "0"]) {
        await context.getByRole("button", { name: `Edit ${label}` }).dblclick();
        const input = context.getByRole("textbox", { name: label });
        await input.fill(amount);
        expect(await input.evaluate(element => getComputedStyle(element).color), `${theme} ${field} input ${amount}`).toBe(themeText);
        await input.press("Enter");
        const displayed = context.locator(".financial-value");
        expect(await displayed.evaluate(element => getComputedStyle(element).color), `${theme} ${field} display ${amount}`).toBe(themeText);
      }
    }
    await editor.locator('[data-pd-id="accounts.editor.stage.balances"]').click();
    for (const id of ["accounts.editor.current-balance", "accounts.editor.pending-withdrawal"]) {
      const input = editor.locator(`input[data-pd-id="${id}"]`);
      expect(await input.evaluate(element => getComputedStyle(element).color), `${theme} ${id} stage`).toBe(themeText);
    }
    const evidence = "data/private/evidence/cp117-account-workbench-presentation";
    await mkdir(evidence, { recursive: true });
    await page.screenshot({ path: join(evidence, `balances-${width}-${theme}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/profiles/${profile}/tracker/accounts`);
  const ledgerValue = page.locator('[data-pd-id="accounts.table-scroll"] .financial-value-positive').first();
  await expect(ledgerValue).toBeVisible();
  const ledgerColours = await ledgerValue.evaluate(element => {
    const probe = document.createElement("span");
    probe.style.color = "var(--text)";
    element.append(probe);
    const result = { amount: getComputedStyle(element).color, theme: getComputedStyle(probe).color };
    probe.remove();
    return result;
  });
  expect(ledgerColours.amount).not.toBe(ledgerColours.theme);
});

test("Account Workbench date controls keep glyph, input and picker on one line", async ({ page }) => {
  test.setTimeout(90_000);
  for (const [width, theme] of [[1440, "light"], [2048, "dark"], [390, "dark"]] as const) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.addInitScript(value => localStorage.setItem("openforge-theme", value), theme);
    await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
    const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
    await editor.locator('[data-pd-id="accounts.editor.stage.balances"]').click();
    const signUp = editor.locator('[data-pd-id="accounts.editor.sign-up-date"]');
    expect(await signUp.locator('input[type="date"]').evaluate(element => getComputedStyle(element).colorScheme)).toBe(theme);
    const columnCount = (value: string) => value.includes("minmax(") ? (value.match(/minmax\(/g) ?? []).length : value.trim().split(/\s+/).length;
    const columns = await signUp.evaluate(element => getComputedStyle(element).gridTemplateColumns);
    expect(columnCount(columns), `${width}px date-only columns: ${columns}`).toBe(1);
    const alignment = async (control: Locator) => control.evaluate(element => {
      const icon = element.querySelector(".material-symbols-outlined")!.getBoundingClientRect();
      const input = element.querySelector("input")!.getBoundingClientRect();
      const control = element.getBoundingClientRect();
      return { display: getComputedStyle(element).display, iconX: icon.x, iconRight: icon.right, inputX: input.x, iconCentre: icon.y + icon.height / 2, inputCentre: input.y + input.height / 2, controlCentre: control.y + control.height / 2 };
    });
    let metrics = await alignment(signUp.locator(".material-date-time-control").first());
    expect(metrics.display).toBe("flex");
    expect(metrics.iconRight).toBeLessThan(metrics.inputX);
    expect(Math.abs(metrics.iconCentre - metrics.controlCentre)).toBeLessThanOrEqual(2);
    expect(Math.abs(metrics.inputCentre - metrics.controlCentre)).toBeLessThanOrEqual(2);
    await signUp.locator('input[type="date"]').fill("2026-12-02");
    expect(await signUp.locator('input[type="date"]').inputValue()).toBe("2026-12-02");
    metrics = await alignment(signUp.locator(".material-date-time-control").first());
    expect(metrics.iconRight).toBeLessThan(metrics.inputX);
    await editor.locator('[data-pd-id="accounts.editor.stage.access"]').click();
    const checked = editor.locator('[data-pd-id="accounts.editor.access-observed-at"]');
    expect(columnCount(await checked.evaluate(element => getComputedStyle(element).gridTemplateColumns))).toBe(width === 390 ? 1 : 2);
    for (const control of await checked.locator(".material-date-time-control").all()) {
      metrics = await alignment(control);
      expect(metrics.display).toBe("flex");
      expect(metrics.iconRight).toBeLessThan(metrics.inputX);
    }
    const evidence = "data/private/evidence/cp117-account-workbench-presentation";
    await mkdir(evidence, { recursive: true });
    await page.screenshot({ path: join(evidence, `access-${width}-${theme}.png`), fullPage: true });
  }
});

test("six Workbenches keep shared adornments and icon actions centred", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [module] of ledgers) {
    await page.goto(`/profiles/${profile}/tracker/${module}`);
    await page.locator(`[data-pd-id="${addActions[module]}"]`).click();
    const editor = page.locator(`[data-pd-id="${editors[module]}"]`);
    await expect(editor).toBeVisible();
    const metrics = await editor.evaluate(element => {
      const selectors = ".adorned-text-input, .material-date-time-control, .icon-text-action";
      return Array.from(element.querySelectorAll<HTMLElement>(selectors)).flatMap(control => {
        const bounds = control.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return [];
        const adornment = control.querySelector<HTMLElement>(".financial-text-input-prefix, .percentage-text-input-suffix, .material-symbols-outlined");
        if (!adornment) return [];
        const glyph = adornment.getBoundingClientRect();
        return [{ kind: control.className, offset: Math.abs((bounds.top + bounds.height / 2) - (glyph.top + glyph.height / 2)), glyphLeft: glyph.left, controlLeft: bounds.left, glyphRight: glyph.right, controlRight: bounds.right }];
      });
    });
    for (const metric of metrics) {
      expect(metric.offset, `${module} ${metric.kind} vertical adornment`).toBeLessThanOrEqual(7);
      expect(metric.glyphLeft, `${module} ${metric.kind} left containment`).toBeGreaterThanOrEqual(metric.controlLeft - 1);
      expect(metric.glyphRight, `${module} ${metric.kind} right containment`).toBeLessThanOrEqual(metric.controlRight + 1);
    }
    const selects = editor.locator(".field-control select:visible");
    for (const select of await selects.all()) {
      const rect = await select.boundingBox();
      if (rect) expect(rect.height, `${module} native select affordance`).toBeGreaterThanOrEqual(40);
    }
  }
});

test("Account footer controls, aside edits and Actions row paint follow the shared Workbench", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/profiles/${profile}/tracker/accounts`);
  const row = page.locator('[data-pd-id="accounts.table-scroll"] tr:has(td[data-ledger-row="ACC-BOOK-A"])').first();
  await row.locator('td[data-ledger-column="type"]').click();
  const action = row.locator('td').last();
  expect(await action.evaluate(element => getComputedStyle(element).backgroundImage)).not.toBe("none");
  await page.locator('[data-pd-id="accounts.toolbar.open-selected"]').click();
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const footer = editor.locator('[data-pd-id="accounts.editor.footer"]');
  const controls = await footer.locator('details > summary, .workflow-editor-footer-primary > button').evaluateAll(elements => elements.slice(0, 3).map(element => {
    const box = element.getBoundingClientRect(); const style = getComputedStyle(element);
    return { label: element.textContent?.trim(), y: box.y, height: box.height, padding: style.padding, radius: style.borderRadius };
  }));
  expect(controls.map(control => control.label)).toEqual(["More actions", "Cancel", "Save"]);
  expect(Math.max(...controls.map(control => control.y)) - Math.min(...controls.map(control => control.y))).toBeLessThanOrEqual(1);
  expect(Math.max(...controls.map(control => control.height)) - Math.min(...controls.map(control => control.height))).toBeLessThanOrEqual(1);
  expect(new Set(controls.map(control => control.radius)).size).toBe(1);
  await footer.locator("details > summary").click();
  const expanded = await footer.locator('details > summary, .workflow-editor-footer-primary > button').evaluateAll(elements => elements.slice(0, 3).map(element => ({ y: element.getBoundingClientRect().y, height: element.getBoundingClientRect().height })));
  expect(Math.max(...expanded.map(control => control.y)) - Math.min(...expanded.map(control => control.y))).toBeLessThanOrEqual(1);
  expect(Math.max(...expanded.map(control => control.height)) - Math.min(...expanded.map(control => control.height))).toBeLessThanOrEqual(1);
  await expect(editor.getByRole("button", { name: "Edit Current balance" })).toBeVisible();
  await expect(editor.getByRole("button", { name: "Edit Pending withdrawal" })).toBeVisible();
  const evidence = "data/private/evidence/cp117-batch-20261202";
  await mkdir(evidence, { recursive: true });
  for (const [width, height, theme] of [[2048, 1152, "dark"], [1440, 900, "light"], [390, 844, "dark"]] as const) {
    await page.setViewportSize({ width, height });
    await page.addInitScript(value => localStorage.setItem("openforge-theme", value), theme);
    await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const currentEditor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
    await expect(currentEditor.locator('.account-context-money-actions, .account-context-money-edit')).toHaveCount(0);
    const valueBounds = await currentEditor.locator('[data-pd-id="accounts.editor.context.current_balance"] .account-context-money-value').evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, height: rect.height };
    });
    expect(valueBounds.left).toBeGreaterThanOrEqual(0);
    expect(valueBounds.right).toBeLessThanOrEqual(width + 1);
    expect(valueBounds.height).toBeGreaterThanOrEqual(44);
    const currentFooter = currentEditor.locator('[data-pd-id="accounts.editor.footer"]');
    await currentFooter.locator("details > summary").click();
    const boxes = await currentFooter.locator('details > summary, .workflow-editor-footer-primary > button').evaluateAll(elements => elements.slice(0, 3).map(element => { const r = element.getBoundingClientRect(); return { x: r.x, right: r.right, y: r.y, height: r.height }; }));
    expect(boxes.every(box => box.x >= 0 && box.right <= width + 1), `${width}px footer containment`).toBe(true);
    if (width > 700) {
      expect(Math.max(...boxes.map(box => box.y)) - Math.min(...boxes.map(box => box.y)), `${width}px expanded footer alignment`).toBeLessThanOrEqual(1);
    }
    await page.screenshot({ path: join(evidence, `account-footer-expanded-${width}-${theme}.png`), fullPage: true });
  }
});

test("all six V2 Workbench footers keep their actual controls aligned", async ({ page }) => {
  test.setTimeout(90_000);
  const footerIds: Record<string, string> = {
    accounts: "accounts.editor.footer", "sportsbook-bets": "sportsbook.editor.actions",
    "free-bets": "free-bets.editor.actions", "casino-offers": "casino-offers.editor.actions",
    "each-way-extra-places": "extra-place.editor.actions", "cash-adjustments": "cash-adjustments.editor.actions",
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [module, ownerId] of ledgers) {
    await page.goto(`/profiles/${profile}/tracker/${module}`);
    await page.locator(`[data-pd-id="${addActions[module]}"]`).click();
    const editor = page.locator(`[data-pd-id="${editors[module]}"]`);
    await expect(editor).toBeVisible();
    if (module === "accounts") {
      await expect(editor.locator('[data-pd-id="accounts.editor.context.current_balance"]')).toContainText("Unavailable");
      await expect(editor.locator('[data-pd-id="accounts.editor.context.pending_withdrawal_amount"]')).toContainText("Unavailable");
      await expect(editor.getByRole("button", { name: "Edit Current balance" })).toBeVisible();
    }
    const footer = editor.locator(`[data-pd-id="${footerIds[module]}"]`);
    const controls = footer.locator('.workflow-editor-footer-primary > details > summary, .workflow-editor-footer-primary > button');
    const metrics = await controls.evaluateAll(elements => elements.filter(element => getComputedStyle(element).display !== "none").map(element => {
      const rect = element.getBoundingClientRect(); const style = getComputedStyle(element);
      return { label: element.textContent?.trim(), y: rect.y, h: rect.height, radius: style.borderRadius, padding: style.padding };
    }));
    expect(metrics.length, `${module} footer controls`).toBeGreaterThanOrEqual(2);
    expect(Math.max(...metrics.map(value => value.y)) - Math.min(...metrics.map(value => value.y)), `${module} top alignment`).toBeLessThanOrEqual(1);
    expect(Math.max(...metrics.map(value => value.h)) - Math.min(...metrics.map(value => value.h)), `${module} control height`).toBeLessThanOrEqual(1);
    const more = footer.locator("details > summary");
    if (await more.count()) {
      await more.click();
      const expanded = await controls.evaluateAll(elements => elements.filter(element => getComputedStyle(element).display !== "none").map(element => ({ y: element.getBoundingClientRect().y, h: element.getBoundingClientRect().height })));
      expect(Math.max(...expanded.map(value => value.y)) - Math.min(...expanded.map(value => value.y)), `${module} expanded top alignment`).toBeLessThanOrEqual(1);
      expect(Math.max(...expanded.map(value => value.h)) - Math.min(...expanded.map(value => value.h)), `${module} expanded control height`).toBeLessThanOrEqual(1);
    }
    await expect(editor).toBeVisible();
    expect(ownerId).toBeTruthy();
  }
});

test("Account context edits remain drafts across stages and save with exact audit evidence", async ({ page }) => {
  const accountId = "ACC-BOOK-A";
  const endpoint = `/api/profiles/${profile}/accounts/${accountId}`;
  const original = await (await page.request.get(endpoint)).json() as Record<string, string>;
  await page.goto(`/profiles/${profile}/tracker/accounts?record=${accountId}`);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  await expect(editor).toBeVisible();
  await editor.locator('[data-pd-id="accounts.editor.stage.access"]').click();
  const current = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  await current.locator('.account-context-money-value').dblclick();
  await current.locator('input').fill("52.34");
  await current.locator('input').press("Enter");
  await expect(current.locator('.account-context-money-value')).toContainText("52.34");
  await expect(current.locator('.account-context-money-value')).toHaveAttribute("data-unsaved", "true");
  await expect(editor.locator('[data-pd-id="accounts.editor.panel.access"]')).toBeVisible();
  expect((await (await page.request.get(endpoint)).json()).current_balance).toBe(original.current_balance);

  const pending = editor.locator('[data-pd-id="accounts.editor.context.pending_withdrawal_amount"]');
  await pending.getByRole("button", { name: "Edit Pending withdrawal" }).dblclick();
  await pending.locator('input').fill("9.99");
  await pending.locator('input').press("Escape");
  await expect(pending).not.toContainText("9.99");
  await pending.getByRole("button", { name: "Edit Pending withdrawal" }).dblclick();
  await pending.locator('input').fill("1.234");
  await pending.locator('input').press("Enter");
  await expect(pending.getByRole("alert")).toContainText("at most two decimal places");
  await expect(pending.locator('input')).toHaveValue("1.234");
  await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
  await expect(editor).toContainText("Correct Pending withdrawal before saving.");
  await expect(pending.locator('input')).toHaveValue("1.234");
  await pending.locator('input').fill("3.50");
  await pending.locator('input').press("Enter");
  await expect(pending.locator('.account-context-money-value')).toContainText("3.50");
  await editor.locator('[data-pd-id="accounts.editor.stage.history"]').click();
  await editor.locator('[data-pd-id="accounts.editor.panel.history"] textarea').last().fill("Synthetic audit note");
  await editor.locator('[data-pd-id="accounts.editor.stage.balances"]').click();
  await expect(editor.locator('[data-pd-id="accounts.editor.current-balance"]')).toHaveValue("52.34");
  await expect(editor.locator('[data-pd-id="accounts.editor.pending-withdrawal"]')).toHaveValue("3.50");
  await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
  await expect(editor).toHaveCount(0);
  const saved = await (await page.request.get(endpoint)).json() as Record<string, string>;
  expect(saved.current_balance).toBe("52.34");
  expect(saved.pending_withdrawal_amount).toBe("3.50");
  expect(saved.notes).toBe("Synthetic audit note");
  const history = await (await page.request.get(endpoint + "/history")).json() as Array<{ changed_at: string; payload: Record<string, unknown> }>;
  expect(history[0].changed_at).toBe(saved.updated_at);
  expect(history[0].payload.money_changes).toEqual({
    current_balance: { before: original.current_balance, after: "52.34" },
    pending_withdrawal_amount: { before: original.pending_withdrawal_amount, after: "3.50" },
  });
  await page.goto(`/profiles/${profile}/tracker/accounts?record=${accountId}`);
  await editor.locator('[data-pd-id="accounts.editor.stage.history"]').click();
  await editor.locator('[data-pd-id="accounts.capability.history"] summary').click();
  await expect(editor.locator('[data-pd-id="accounts.capability.history"]')).toContainText("Current balance: £ 50.00 → £ 52.34");
  await expect(editor.locator('[data-pd-id="accounts.capability.history"]')).toContainText("Pending withdrawal: £ 0.00 → £ 3.50");
  await expect(editor.locator('[data-pd-id="accounts.capability.history"] time').first()).toContainText(/\d{2}:\d{2}:\d{2} (?:GMT|BST)/);
});

test("Account context editors work from the conditional Commission stage", async ({ page }) => {
  await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-EXCHANGE-A`);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  await editor.locator('[data-pd-id="accounts.editor.stage.commission"]').click();
  for (const [field, label] of [["current_balance", "Current balance"], ["pending_withdrawal_amount", "Pending withdrawal"]] as const) {
    const context = editor.locator(`[data-pd-id="accounts.editor.context.${field}"]`);
    await context.getByRole("button", { name: `Edit ${label}` }).dblclick();
    await expect(context.locator('input')).toBeFocused();
    await context.locator('input').press("Escape");
    await expect(editor.locator('[data-pd-id="accounts.editor.panel.commission"]')).toBeVisible();
  }
});

test("Account context Enter, click-away and direct Save use one native money write", async ({ page }) => {
  const accountId = "ACC-BOOK-A";
  const endpoint = `/api/profiles/${profile}/accounts/${accountId}`;
  const original = await (await page.request.get(endpoint)).json() as Record<string, string>;
  const initialHistory = await (await page.request.get(`${endpoint}/history`)).json() as unknown[];
  let writes = 0;
  await page.route(`**${endpoint}`, async route => {
    if (route.request().method() === "PUT") writes += 1;
    await route.continue();
  });
  await page.goto(`/profiles/${profile}/tracker/accounts?record=${accountId}`);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const current = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  const pending = editor.locator('[data-pd-id="accounts.editor.context.pending_withdrawal_amount"]');
  await current.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await current.locator("input").fill(String(Number(original.current_balance)));
  await current.locator("input").press("Enter");
  await expect(current.locator('.account-context-money-value')).toHaveAttribute("data-unsaved", "false");
  await current.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await current.locator("input").fill("54.25");
  const historyStage = editor.locator('[data-pd-id="accounts.editor.stage.history"]');
  await historyStage.click();
  await expect(current.locator('.account-context-money-value')).toContainText("54.25");
  await expect(historyStage).toBeFocused();
  await expect(editor.locator('[data-pd-id="accounts.editor.panel.history"]')).toBeVisible();
  await pending.getByRole("button", { name: "Edit Pending withdrawal" }).dblclick();
  await pending.locator("input").fill("6.75");
  expect(writes).toBe(0);
  expect((await (await page.request.get(endpoint)).json()).current_balance).toBe(original.current_balance);
  expect(await (await page.request.get(`${endpoint}/history`)).json() as unknown[]).toHaveLength(initialHistory.length);
  await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
  await expect(editor).toHaveCount(0);
  expect(writes).toBe(1);
  const saved = await (await page.request.get(endpoint)).json() as Record<string, string>;
  expect(saved.current_balance).toBe("54.25");
  expect(saved.pending_withdrawal_amount).toBe("6.75");
  const history = await (await page.request.get(`${endpoint}/history`)).json() as Array<{ payload: Record<string, unknown> }>;
  expect(history).toHaveLength(initialHistory.length + 1);
  expect(history[0].payload.money_changes).toEqual({
    current_balance: { before: original.current_balance, after: "54.25" },
    pending_withdrawal_amount: { before: original.pending_withdrawal_amount, after: "6.75" },
  });
  await page.goto(`/profiles/${profile}/tracker/accounts?record=${accountId}`);
  await expect(page.locator('[data-pd-id="accounts.editor.context.current_balance"] .account-context-money-value')).toContainText("54.25");
  await expect(page.locator('[data-pd-id="accounts.editor.context.pending_withdrawal_amount"] .account-context-money-value')).toContainText("6.75");
});

test("Account context Escape prevents blur acceptance and invalid input stays editable", async ({ page }) => {
  const endpoint = `/api/profiles/${profile}/accounts/ACC-BOOK-A`;
  const original = await (await page.request.get(endpoint)).json() as Record<string, string>;
  await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const current = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  await current.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await current.locator("input").fill("77.00");
  await current.locator("input").press("Escape");
  await editor.locator('[data-pd-id="accounts.editor.stage.access"]').click();
  await expect(current.locator('.account-context-money-value')).toContainText(original.current_balance);
  await current.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await current.locator("input").fill("1.234");
  await editor.locator('[data-pd-id="accounts.editor.stage.history"]').click();
  await expect(current.locator("input")).toHaveValue("1.234");
  await expect(current.getByRole("alert")).toContainText("at most two decimal places");
  await current.locator("input").press("Escape");
  await editor.locator('[data-pd-id="accounts.editor.footer"]').getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(editor).toHaveCount(0);
  expect((await (await page.request.get(endpoint)).json()).current_balance).toBe(original.current_balance);
});

test("Equivalent Account money formatting is a clean no-op", async ({ page }) => {
  const endpoint = `/api/profiles/${profile}/accounts/ACC-BOOK-A`;
  const original = await (await page.request.get(endpoint)).json() as Record<string, string>;
  const historyBefore = await (await page.request.get(`${endpoint}/history`)).json() as unknown[];
  await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const current = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  await current.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await current.locator("input").fill(String(Number(original.current_balance)));
  await current.locator("input").press("Enter");
  await expect(current.locator('.account-context-money-value')).toHaveAttribute("data-unsaved", "false");
  await editor.locator('[data-pd-id="accounts.editor.footer"]').getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Discard changes?" })).toHaveCount(0);
  expect((await (await page.request.get(endpoint)).json()).current_balance).toBe(original.current_balance);
  expect(await (await page.request.get(`${endpoint}/history`)).json() as unknown[]).toHaveLength(historyBefore.length);
});

test("Unavailable Account amounts remain editable and explicit zero stays distinct", async ({ page }) => {
  const endpoint = `/api/profiles/${profile}/accounts/ACC-BOOK-A`;
  const original = await (await page.request.get(endpoint)).json() as Record<string, string>;
  const prepared = await page.request.put(endpoint, { data: {
    ...original, current_balance: "", pending_withdrawal_amount: "", expected_updated_at: original.updated_at,
  } });
  expect(prepared.status()).toBe(200);
  await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  for (const field of ["current_balance", "pending_withdrawal_amount"] as const) {
    const context = editor.locator(`[data-pd-id="accounts.editor.context.${field}"]`);
    await expect(context.locator('.account-context-money-value')).toContainText("Unavailable");
    await context.getByRole("button", { name: field === "current_balance" ? "Edit Current balance" : "Edit Pending withdrawal" }).dblclick();
    await context.locator("input").fill("0");
    await context.locator("input").press("Enter");
    // The accepted shared financial formatter renders a recorded zero as £ -.
    // It must remain distinct from the unavailable placeholder and persist as 0.00.
    await expect(context.locator('.account-context-money-value')).toContainText("£ -");
    await expect(context.locator('.account-context-money-value')).not.toContainText("Unavailable");
  }
  const beforeSave = await (await page.request.get(endpoint)).json() as Record<string, string>;
  expect(beforeSave.current_balance).toBe("");
  expect(beforeSave.pending_withdrawal_amount).toBe("");
  await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
  await expect(editor).toHaveCount(0);
  const saved = await (await page.request.get(endpoint)).json() as Record<string, string>;
  expect(saved.current_balance).toBe("0.00");
  expect(saved.pending_withdrawal_amount).toBe("0.00");
});

test("Account aside retains an unsaved amount through rejected Save and stale-version conflict", async ({ page }) => {
  const accountId = "ACC-BOOK-A";
  const endpoint = `/api/profiles/${profile}/accounts/${accountId}`;
  const original = await (await page.request.get(endpoint)).json() as Record<string, string>;
  const attempted = (Number(original.current_balance) + 2).toFixed(2);
  await page.goto(`/profiles/${profile}/tracker/accounts?record=${accountId}`);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const context = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  await context.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await context.locator("input").fill(attempted);
  await context.locator("input").press("Enter");
  await expect(context.locator('.account-context-money-value')).toHaveAttribute("data-unsaved", "true");
  let rejectOnce = true;
  await page.route(`**${endpoint}`, async route => {
    if (route.request().method() === "PUT" && rejectOnce) {
      rejectOnce = false;
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ detail: "Synthetic retryable failure" }) });
    } else await route.continue();
  });
  await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
  await expect(editor.getByRole("alert")).toContainText("Synthetic retryable failure");
  await expect(context.locator('.account-context-money-value')).toHaveAttribute("data-unsaved", "true");
  expect((await (await page.request.get(endpoint)).json()).current_balance).toBe(original.current_balance);
  await page.unroute(`**${endpoint}`);
  const concurrent = await page.request.put(endpoint, { data: { ...original, notes: "Synthetic concurrent Account note", expected_updated_at: original.updated_at } });
  expect(concurrent.status()).toBe(200);
  await editor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
  await expect(editor.getByRole("alert")).toContainText("changed elsewhere");
  await expect(context.locator('.account-context-money-value')).toHaveAttribute("data-unsaved", "true");
  expect((await (await page.request.get(endpoint)).json()).current_balance).toBe(original.current_balance);
  await page.reload();
  const freshEditor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const freshContext = freshEditor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  await freshContext.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await freshContext.locator("input").fill(attempted);
  await freshContext.locator("input").press("Enter");
  await freshEditor.locator('[data-pd-id="accounts.editor.footer"] button[type="submit"]').click();
  await expect(freshEditor).toHaveCount(0);
  expect((await (await page.request.get(endpoint)).json()).current_balance).toBe(attempted);
});

test("Account context money editing stays on every stage and field Escape restores only that edit", async ({ page }) => {
  await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const stages = ["overview", "access", "balances", "history"];
  for (const stage of stages) {
    await editor.locator(`[data-pd-id="accounts.editor.stage.${stage}"]`).click();
    for (const [field, label] of [["current_balance", "Current balance"], ["pending_withdrawal_amount", "Pending withdrawal"]] as const) {
      const context = editor.locator(`[data-pd-id="accounts.editor.context.${field}"]`);
      await context.getByRole("button", { name: `Edit ${label}` }).dblclick();
      await context.locator("input").fill("8.25");
      await context.locator("input").press("Escape");
      await expect(editor.locator(`[data-pd-id="accounts.editor.panel.${stage}"]`)).toBeVisible();
      await expect(context.getByRole("button", { name: `Edit ${label}` })).toBeFocused();
      await expect(context).not.toContainText("8.25");
    }
  }
});

test("unapplied Account amounts join guarded exit and whole-draft Revert", async ({ page }) => {
  await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const current = editor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  const pending = editor.locator('[data-pd-id="accounts.editor.context.pending_withdrawal_amount"]');
  await current.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await editor.locator('[data-pd-id="accounts.editor.footer"]').getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(editor).toHaveCount(0); // Opening an unchanged field is not dirty.

  await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
  const workbench = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const currentAgain = workbench.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  const pendingAgain = workbench.locator('[data-pd-id="accounts.editor.context.pending_withdrawal_amount"]');
  await currentAgain.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await currentAgain.locator("input").fill("61.75");
  await workbench.locator('[data-pd-id="accounts.editor.footer"]').getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Discard changes?" })).toBeVisible();
  await page.getByRole("dialog", { name: "Discard changes?" }).getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(currentAgain.locator('.account-context-money-value')).toContainText("61.75");
  await workbench.locator('[data-pd-id="accounts.editor.stage.history"]').click();
  const note = workbench.locator('[data-pd-id="accounts.editor.panel.history"] textarea').last();
  await note.fill("Retain this synthetic note");
  await pendingAgain.getByRole("button", { name: "Edit Pending withdrawal" }).dblclick();
  await pendingAgain.locator("input").fill("4.25");
  await workbench.locator('[data-pd-id="accounts.editor.footer"]').getByRole("button", { name: "Cancel", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Discard changes?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(currentAgain.locator('.account-context-money-value')).toContainText("61.75");
  await expect(pendingAgain.locator('.account-context-money-value')).toContainText("4.25");
  await expect(note).toHaveValue("Retain this synthetic note");
  await currentAgain.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await currentAgain.locator("input").fill("1.234");
  await currentAgain.locator("input").press("Enter");
  await expect(currentAgain.getByRole("alert")).toBeVisible();
  await workbench.locator('[data-pd-id="accounts.editor.footer"]').getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("dialog", { name: "Discard changes?" }).getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(currentAgain.locator("input")).toHaveValue("1.234");
  await expect(currentAgain.getByRole("alert")).toBeVisible();
  await workbench.locator('[data-pd-id="accounts.editor.footer"] summary').click();
  await workbench.getByRole("button", { name: "Revert draft" }).click();
  await expect(currentAgain.locator("input")).toHaveCount(0);
  await expect(pendingAgain.locator("input")).toHaveCount(0);
  await expect(note).not.toHaveValue("Retain this synthetic note");
  await workbench.locator('[data-pd-id="accounts.editor.footer"]').getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(workbench).toHaveCount(0);

  await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
  const finalEditor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  const finalCurrent = finalEditor.locator('[data-pd-id="accounts.editor.context.current_balance"]');
  await finalCurrent.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await finalCurrent.locator("input").fill("70.00");
  await page.getByRole("link", { name: "Reports" }).first().click();
  await expect(page.getByRole("dialog", { name: "Discard changes?" })).toBeVisible();
  await page.getByRole("dialog", { name: "Discard changes?" }).getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(finalCurrent.locator('.account-context-money-value')).toContainText("70.00");
  await finalEditor.locator('[data-pd-id="accounts.editor.footer"]').getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("dialog", { name: "Discard changes?" }).getByRole("button", { name: "Discard changes" }).click();
  await expect(finalEditor).toHaveCount(0);
});

test("Account amount-only controls keep Escape local and remain keyboard/touch accessible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
  const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  await editor.locator('[data-pd-id="accounts.editor.stage.history"]').click();
  const note = editor.locator('[data-pd-id="accounts.editor.panel.history"] textarea').last();
  await note.fill("Retain another synthetic note");
  for (const [field, label] of [
    ["current_balance", "Current balance"],
    ["pending_withdrawal_amount", "Pending withdrawal"],
  ] as const) {
    const context = editor.locator(`[data-pd-id="accounts.editor.context.${field}"]`);
    const edit = context.getByRole("button", { name: `Edit ${label}` });
    const geometry = await edit.evaluate(element => { const style = getComputedStyle(element); return { radius: style.borderRadius, height: element.getBoundingClientRect().height }; });
    expect(geometry.radius).toBe("0px");
    expect(geometry.height).toBeGreaterThanOrEqual(44);
    await edit.hover();
    expect(await edit.evaluate(element => getComputedStyle(element).transform)).toBe("none");
    await edit.focus();
    await edit.press("Enter");
    await expect(context.locator("input")).toBeFocused();
    await context.locator("input").fill("8.25");
    await context.locator("input").press("Escape");
    await expect(context.locator("input")).toHaveCount(0);
    await expect(edit).toBeFocused();
    const focused = await edit.evaluate(element => getComputedStyle(element).outlineStyle);
    expect(focused).toBe("solid");
    await expect(editor.locator('[data-pd-id="accounts.editor.panel.history"]')).toBeVisible();
    await expect(note).toHaveValue("Retain another synthetic note");
  }
  const evidence = "data/private/evidence/cp117-account-aside-followup";
  await mkdir(evidence, { recursive: true });
  await editor.getByRole("button", { name: "Edit Current balance" }).dblclick();
  await page.screenshot({ path: join(evidence, "account-aside-actions-1440.png"), fullPage: true });
  await editor.locator('[data-pd-id="accounts.editor.context.current_balance"] input').press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileEdit = editor.getByRole("button", { name: "Edit Current balance" });
  const mobile = await mobileEdit.evaluate(element => { const style = getComputedStyle(element); const r = element.getBoundingClientRect(); return { radius: style.borderRadius, height: r.height, left: r.left, right: r.right }; });
  expect(mobile.radius).toBe("0px");
  expect(mobile.height).toBeGreaterThanOrEqual(44);
  expect(mobile.left).toBeGreaterThanOrEqual(0);
  expect(mobile.right).toBeLessThanOrEqual(391);
  await mobileEdit.evaluate(element => element.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch" })));
  await expect(editor.locator('[data-pd-id="accounts.editor.context.current_balance"] input')).toBeFocused();
  await expect(editor.locator('.account-context-money-actions, .account-context-money-edit')).toHaveCount(0);
  await page.screenshot({ path: join(evidence, "account-aside-actions-390.png"), fullPage: true });
});

test("Account amount opens from a genuine mobile touch tap", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: process.env.OPENFORGE_CP117_BASE_URL ?? "http://127.0.0.1:3127", hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    const touchPage = await context.newPage();
    await touchPage.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
    await touchPage.goto(process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9127/");
    await touchPage.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
    const amount = touchPage.locator('[data-pd-id="accounts.editor.context.current_balance"]');
    await amount.getByRole("button", { name: "Edit Current balance" }).tap();
    await expect(amount.locator("input")).toBeFocused();
    await amount.locator("input").fill("8.25");
    await amount.locator("input").press("Escape");
    await expect(amount.locator('.account-context-money-value')).toBeFocused();
  } finally {
    await context.close();
  }
});

test("all owned and combined ledgers paint each direct record cell on hover and selection", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [module] of ledgers) for (const route of [`/profiles/${profile}/tracker/${module}`, `/tracker/${module}`]) {
    await page.goto(route);
    const row = page.locator('table.data-table tbody tr:has(> td[data-ledger-row])').first();
    await expect(row).toBeVisible({ timeout: 30_000 });
    const cells = row.locator(':scope > td');
    await cells.first().hover();
    const hover = await cells.evaluateAll(elements => elements.map(element => getComputedStyle(element).backgroundImage));
    expect(hover.every(value => value !== "none"), `${route} hover`).toBe(true);
    const editable = row.locator('td[data-ledger-column]').filter({ hasNot: page.locator('button') }).first();
    await editable.click();
    await expect(row).toHaveClass(/is-selected-row/);
    const selectedHover = await cells.evaluateAll(elements => elements.map(element => getComputedStyle(element).backgroundImage));
    expect(selectedHover.every(value => value !== "none"), `${route} selected plus hover`).toBe(true);
    expect(selectedHover, `${route} selected tint survives hover`).not.toEqual(hover);
    await page.mouse.move(0, 0);
    const selected = await cells.evaluateAll(elements => elements.map(element => getComputedStyle(element).backgroundImage));
    expect(selected.every(value => value !== "none"), `${route} selected after pointer-away`).toBe(true);
    const grid = page.locator(".table-scroll").filter({ has: row }).first();
    for (const end of ["left", "right"] as const) {
      await grid.evaluate((element, side) => { element.scrollLeft = side === "right" ? element.scrollWidth - element.clientWidth : 0; }, end);
      const edgePaint = await cells.evaluateAll(elements => [elements[0], elements[elements.length - 1]].map(element => getComputedStyle(element).backgroundImage));
      expect(edgePaint.every(value => value !== "none"), `${route} ${end} identity and Actions paint`).toBe(true);
    }
    expect(await cells.count()).toBeGreaterThan(2);
    if (module === "accounts" && route.startsWith("/profiles/")) {
      const evidence = "data/private/evidence/cp117-batch-20261202";
      await mkdir(evidence, { recursive: true });
      await page.screenshot({ path: join(evidence, "account-selected-row-1440.png") });
    }
  }
});

test("Account aside follows the Sportsbook scroll rule across the 700–850px boundary", async ({ page }) => {
  for (const width of [1440, 780]) {
    await page.setViewportSize({ width, height: 480 });
    await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
    const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
    await expect(editor).toBeVisible();
    await editor.locator('[data-pd-id="accounts.editor.stage.access"]').click();
    const summary = editor.locator('[data-pd-id="accounts.editor.summary"]');
    const accountStyle = await summary.evaluate(element => ({ position: getComputedStyle(element).position, top: getComputedStyle(element).top }));
    await page.goto(`/profiles/${profile}/tracker/sportsbook-bets?record=CP117-CELL-001`);
    const sportsbookSummary = page.locator('[data-pd-id="sportsbook.editor.financial-context"]');
    const referenceStyle = await sportsbookSummary.evaluate(element => ({ position: getComputedStyle(element).position, top: getComputedStyle(element).top }));
    expect(accountStyle, `${width}px Account summary`).toEqual(referenceStyle);
    await page.goto(`/profiles/${profile}/tracker/accounts?record=ACC-BOOK-A`);
    const longEditor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
    await longEditor.locator('[data-pd-id="accounts.editor.stage.access"]').click();
    await page.evaluate(() => scrollTo(0, 0));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    const stickyRange = await longEditor.locator('[data-pd-id="accounts.editor.summary"]').evaluate(element => {
      const aside = element.getBoundingClientRect();
      const grid = element.parentElement!.getBoundingClientRect();
      return { entryTop: aside.top, target: Math.min(aside.top + 25, grid.bottom - aside.height - 15) };
    });
    expect(stickyRange.target, `${width}px long Account stage has a sticky interval`).toBeGreaterThan(stickyRange.entryTop + 5);
    await page.evaluate(target => scrollTo(0, target), stickyRange.target);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(stickyRange.entryTop + 5);
    const scrolled = await longEditor.locator('[data-pd-id="accounts.editor.summary"]').evaluate(element => ({ top: element.getBoundingClientRect().top, left: element.getBoundingClientRect().left, width: element.getBoundingClientRect().width }));
    expect(scrolled.top, `${width}px scrolled Account summary`).toBeGreaterThanOrEqual(-1);
    expect(scrolled.top, `${width}px scrolled Account summary`).toBeLessThanOrEqual(2);
    expect(scrolled.left).toBeGreaterThanOrEqual(0);
    expect(scrolled.left + scrolled.width).toBeLessThanOrEqual(width + 1);
    const evidence = "data/private/evidence/cp117-fix683-685";
    await mkdir(evidence, { recursive: true });
    await page.screenshot({ path: join(evidence, `account-aside-scrolled-${width}.png`) });
  }
});

test("connected Lab Free Bet and Casino retain header close and dirty-exit behaviour", async ({ page }) => {
  await page.goto("/design-lab");
  await expect(page.locator('[data-pd-id="design-lab-connected.root"]')).toBeVisible();
  await page.locator('[data-pd-id="lab.nav.freeBets"]').click();
  await page.locator('[data-pd-id="lab.concept-add.freeBets"]').click();
  let workbench = page.locator('[data-pd-id="lab.cp116.free-bet-workbench"]');
  await expect(workbench.locator('[data-pd-financial-header="true"] h2')).toContainText("Free Bet");
  await expect(workbench.getByRole("button", { name: "Close Financial Workbench" })).toBeVisible();
  await workbench.getByRole("button", { name: "Add Split" }).click();
  await workbench.getByRole("button", { name: "Close Financial Workbench" }).click();
  await expect(workbench.getByRole("alertdialog", { name: "Leave Free Bet Workbench" })).toBeVisible();
  await workbench.getByRole("button", { name: "Keep Editing" }).click();
  await workbench.getByRole("button", { name: "Close Financial Workbench" }).click();
  await workbench.getByRole("button", { name: "Leave With Draft Saved" }).click();
  await expect(workbench).toHaveCount(0);
  await page.locator('[data-pd-id="lab.nav.casino"]').click();
  await page.locator('[data-pd-id="lab.concept-add.casino"]').click();
  workbench = page.locator('[data-pd-id="lab.cp116.casino-workbench"]');
  await expect(workbench.locator('[data-pd-financial-header="true"] h2')).toContainText("Casino Offer");
  await expect(workbench.getByRole("button", { name: "Close Financial Workbench" })).toBeVisible();
  await page.locator('[data-pd-id="lab.cp116.casino-type"]').click();
  await page.getByRole("option", { name: "Wager To Earn Reward" }).click();
  await workbench.getByRole("button", { name: "Close Financial Workbench" }).click();
  await expect(workbench.getByRole("alertdialog", { name: "Leave Casino Workbench" })).toBeVisible();
  await workbench.getByRole("button", { name: "Keep Editing" }).click();
  await workbench.getByRole("button", { name: "Close Financial Workbench" }).click();
  await workbench.getByRole("button", { name: "Leave With Draft Saved" }).click();
  await expect(workbench).toHaveCount(0);
  await page.goto(`/profiles/${profile}/tracker/free-bets`);
  await expect(page.locator(".ledger-loading-overlay")).toHaveCount(0, { timeout: 45_000 });
  await page.locator('[data-pd-id="free-bets.toolbar.add-row"]').click();
  await expect(page.locator('[data-pd-id="free-bets.editor.dialog"] [data-pd-bet-workbench-context="true"]')).toBeVisible();
  await expect(page.getByRole("button", { name: "Close Financial Workbench" })).toHaveCount(0);
});

test("Account Workbench uses the accepted page composition and actual stage panels", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/profiles/${profile}/tracker/sportsbook-bets?record=CP117-CELL-001`);
  const reference = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await expect(reference).toBeVisible();
  const referenceBox = await reference.boundingBox();
  await page.goto(`/profiles/${profile}/tracker/accounts`);
  await page.locator('[data-pd-id="accounts.toolbar.add-row"]').click();
  const account = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
  await expect(account).toBeVisible();
  await expect(page.locator('[data-pd-id="accounts.workbench.page-head"]')).toBeVisible();
  await expect(account.locator('[data-pd-bet-workbench-context="true"]')).toBeVisible();
  expect(Math.abs((await account.boundingBox())!.width - referenceBox!.width)).toBeLessThanOrEqual(2);
  await expect(account.locator('[data-pd-id="accounts.editor.stage.overview"]')).toHaveAttribute("aria-current", "step");
  await expect(account.locator('[data-pd-id="accounts.editor.panel.access"]')).toBeHidden();
  await account.locator('[data-pd-id="accounts.editor.stage.access"]').click();
  await expect(account.locator('[data-pd-id="accounts.editor.panel.access"]')).toBeVisible();
  await expect(account.locator('[data-pd-id="accounts.editor.panel.overview"]')).toBeHidden();
  await account.locator('[data-pd-id="accounts.editor.stage.history"]').click();
  await account.getByRole("textbox", { name: "Notes" }).fill("Synthetic review draft");
  await account.locator('[data-pd-id="accounts.editor.stage.access"]').click();
  await account.locator('[data-pd-id="accounts.editor.stage.history"]').click();
  await expect(account.getByRole("textbox", { name: "Notes" })).toHaveValue("Synthetic review draft");
  await account.getByRole("button", { name: "Create" }).click();
  await expect(account.locator('[data-pd-id="accounts.editor.stage.overview"]')).toHaveAttribute("aria-current", "step");
  await expect(account.getByRole("combobox", { name: "Account", exact: true })).toBeFocused();
});

test("all native V2 Add and populated Edit Workbenches use the Sportsbook frame, rail, card and full-width footer", async ({ page }) => {
  test.setTimeout(180_000);
  const surfaces = {
    accounts: ["accounts.editor.workbench-surface", "accounts.editor.columns", "accounts.editor.summary", "accounts.editor.footer"],
    "sportsbook-bets": ["sportsbook.editor.workbench-surface", "sportsbook.editor.workbench", "sportsbook.editor.financial-context", "sportsbook.editor.actions"],
    "free-bets": ["free-bets.editor.dialog", "free-bets.editor.workbench", "free-bets.editor.financial-context", "free-bets.editor.actions"],
    "casino-offers": ["casino-offers.editor.dialog", "casino-offers.editor.workbench", "casino-offers.editor.financial-context", "casino-offers.editor.actions"],
    "each-way-extra-places": ["extra-place.editor.dialog", "extra-place.editor.columns", "extra-place.editor.financial-context", "extra-place.editor.actions"],
    "cash-adjustments": ["cash-adjustments.editor.dialog", "cash-adjustments.editor.columns", "cash-adjustments.editor.financial-context", "cash-adjustments.editor.actions"],
  } as const;
  const geometry = async (module: keyof typeof surfaces, mode: "add" | "edit") => {
    const [surfaceId, gridId, asideId, footerId] = surfaces[module];
    await page.goto(`/profiles/${profile}/tracker/${module}`);
    if (mode === "add") await page.locator(`[data-pd-id="${addActions[module]}"]`).click();
    else {
      const ownerId = ledgers.find(([route]) => route === module)![1];
      await page.locator(`[data-pd-id="${ownerId}.table-scroll"] td[data-ledger-row][data-ledger-column]`).first().click();
      await page.locator(`[data-pd-id="${ownerId}.toolbar.open-selected"]`).click();
    }
    return page.evaluate(({ surfaceId, gridId, asideId, footerId }) => {
      const byId = (id: string) => document.querySelector<HTMLElement>(`[data-pd-id="${id}"]`);
      const box = (node: HTMLElement | null) => { const rect = node!.getBoundingClientRect(); const style = getComputedStyle(node!); return { x: rect.x, y: rect.y + scrollY, width: rect.width, bottom: rect.bottom + scrollY, padding: style.padding, gap: style.gap, background: style.backgroundColor, radius: style.borderRadius, font: style.fontSize, line: style.lineHeight, border: style.borderTopColor }; };
      const surface = byId(surfaceId)!;
      const grid = byId(gridId)!;
      const rail = surface.querySelector<HTMLElement>('[data-pd-id="bet-workbench.stages"], [data-pd-id="accounts.editor.sections"], [data-pd-id="ledger-editor.tabs"]');
      const heading = document.querySelector<HTMLElement>('[data-pd-id$="workbench.page-head"] h1');
      return { theme: document.documentElement.dataset.theme, heading: box(heading), surface: box(surface), context: box(surface.querySelector<HTMLElement>('[data-pd-bet-workbench-context]')), rail: box(rail), activeStage: box(rail!.querySelector<HTMLElement>('button[aria-current="step"]')), railClientWidth: rail!.clientWidth, railScrollWidth: rail!.scrollWidth, grid: box(grid), main: box(grid.firstElementChild as HTMLElement), aside: box(byId(asideId)), footer: box(byId(footerId)), overflow: document.documentElement.scrollWidth - innerWidth };
    }, { surfaceId, gridId, asideId, footerId });
  };
  for (const [width, height, theme] of [[2048, 1152, "dark"], [1440, 900, "light"], [390, 844, "dark"]] as const) {
    await page.setViewportSize({ width, height });
    await page.addInitScript(value => localStorage.setItem("openforge-theme", value), theme);
    for (const mode of ["add", "edit"] as const) {
      const reference = await geometry("sportsbook-bets", mode);
      expect(reference.theme).toBe(theme);
      for (const [module] of ledgers) {
        if (module === "sportsbook-bets") continue;
        const actual = await geometry(module, mode);
      expect(actual.theme, module).toBe(theme);
      expect(actual.overflow, module).toBeLessThanOrEqual(1);
      expect(actual.heading.x, `${module} ${mode} heading left edge`).toBe(reference.heading.x);
      expect(actual.heading.font, `${module} ${mode} heading type`).toBe(reference.heading.font);
      expect(actual.heading.line, `${module} ${mode} heading line height`).toBe(reference.heading.line);
      if (width <= 700) expect(actual.railScrollWidth - actual.railClientWidth, `${module} ${mode} mobile stage rail clipping`).toBeLessThanOrEqual(1);
      for (const part of ["surface", "context", "rail", "grid", "main", "aside", "footer"] as const) {
        expect(Math.abs(actual[part].x - reference[part].x), `${module} ${mode} ${width} ${part} left edge`).toBeLessThanOrEqual(2);
        expect(Math.abs(actual[part].width - reference[part].width), `${module} ${mode} ${width} ${part} width`).toBeLessThanOrEqual(2);
      }
      if (width > 700 && mode === "add") expect(Math.abs(actual.rail.y - reference.rail.y), `${module} ${mode} ${width} rail position`).toBeLessThanOrEqual(2);
      expect(Math.abs(actual.rail.y - actual.context.bottom - (reference.rail.y - reference.context.bottom)), `${module} ${mode} ${width} context-to-rail gap`).toBeLessThanOrEqual(2);
      expect(Math.abs(actual.grid.y - actual.rail.bottom - (reference.grid.y - reference.rail.bottom)), `${module} ${mode} ${width} rail-to-card gap`).toBeLessThanOrEqual(2);
      expect(actual.main.padding, module).toBe(reference.main.padding);
      expect(actual.main.gap, module).toBe(reference.main.gap);
      expect(actual.main.background, module).toBe(reference.main.background);
      expect(actual.main.radius, module).toBe(reference.main.radius);
      expect(actual.aside.padding, module).toBe(reference.aside.padding);
      expect(actual.aside.background, module).toBe(reference.aside.background);
      expect(actual.aside.radius, module).toBe(reference.aside.radius);
      expect(actual.activeStage.font, module).toBe(reference.activeStage.font);
      expect(actual.activeStage.line, module).toBe(reference.activeStage.line);
      expect(actual.activeStage.padding, module).toBe(reference.activeStage.padding);
      expect(actual.activeStage.background, module).toBe(reference.activeStage.background);
      expect(actual.activeStage.radius, module).toBe(reference.activeStage.radius);
      expect(actual.footer.padding, module).toBe(reference.footer.padding);
      expect(actual.footer.gap, module).toBe(reference.footer.gap);
      expect(actual.footer.y, module).toBeGreaterThanOrEqual(actual.main.bottom);
      }
    }
  }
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

test("Account and Sportsbook Review Account actions keep their shared flat variants", async ({ page }) => {
  await page.goto(`/profiles/${profile}/tracker/accounts`);
  await page.locator('td[data-ledger-row="ACC-BOOK-A"]').first().click();
  await page.locator('[data-pd-id="accounts.toolbar.open-selected"]').click();
  const account = page.locator('[data-pd-id="accounts.editor.summary"] [data-pd-id="account.review.open"]');
  await expect(account).toBeVisible();
  const accountStyle = await account.evaluate(element => ({
    height: element.getBoundingClientRect().height,
    radius: getComputedStyle(element).borderRadius,
    background: getComputedStyle(element).backgroundColor,
    shadow: getComputedStyle(element).boxShadow,
  }));
  expect(accountStyle.height).toBeGreaterThanOrEqual(42);
  expect(accountStyle.radius).toBe("10px");
  expect(accountStyle.shadow).toBe("none");
  await account.hover();
  expect(await account.evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe(accountStyle.background);
  expect(await account.evaluate(element => getComputedStyle(element).boxShadow)).toBe("none");
  await page.keyboard.press("Tab");
  await account.focus();
  expect(Number.parseFloat(await account.evaluate(element => getComputedStyle(element).outlineWidth))).toBeGreaterThan(0);
  await account.evaluate(element => { (element as HTMLButtonElement).disabled = true; });
  expect(Number(await account.evaluate(element => getComputedStyle(element).opacity))).toBeLessThan(1);
  await account.evaluate(element => { (element as HTMLButtonElement).disabled = false; });

  await page.goto(`/profiles/${profile}/tracker/sportsbook-bets?record=CP117-CELL-001`);
  const workbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await workbench.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  await workbench.locator('[data-pd-id="sportsbook.editor.additional-offer-details"] summary').click();
  const sportsbook = workbench.locator('[data-pd-id="account.review.open"]');
  await expect(sportsbook).toBeVisible();
  const normal = await sportsbook.evaluate(element => ({
    height: element.getBoundingClientRect().height,
    radius: getComputedStyle(element).borderRadius,
    background: getComputedStyle(element).backgroundColor,
    shadow: getComputedStyle(element).boxShadow,
  }));
  expect(normal.height).toBeGreaterThanOrEqual(42);
  expect(normal.radius).toBe("10px");
  expect(normal.shadow).toBe("none");
  await sportsbook.hover();
  expect(await sportsbook.evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe(normal.background);
  expect(await sportsbook.evaluate(element => getComputedStyle(element).boxShadow)).toBe("none");
  await page.keyboard.press("Tab");
  await sportsbook.focus();
  expect(Number.parseFloat(await sportsbook.evaluate(element => getComputedStyle(element).outlineWidth))).toBeGreaterThan(0);

  await page.goto(`/profiles/${profile}/tracker/sportsbook-bets`);
  await page.locator('[data-pd-id="sportsbook.toolbar.add-row"]').click();
  const add = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await add.locator('[data-pd-id="sportsbook.editor.additional-offer-details"] summary').click();
  const unavailable = add.locator('[data-pd-id="account.review.open"]');
  await expect(unavailable).toBeDisabled();
  const disabled = await unavailable.evaluate(element => ({
    height: element.getBoundingClientRect().height,
    opacity: getComputedStyle(element).opacity,
    cursor: getComputedStyle(element).cursor,
    shadow: getComputedStyle(element).boxShadow,
  }));
  expect(disabled.height).toBeGreaterThanOrEqual(42);
  expect(Number(disabled.opacity)).toBeLessThan(1);
  expect(disabled.cursor).toBe("not-allowed");
  expect(disabled.shadow).toBe("none");
  await page.evaluate(() => localStorage.setItem("openforge-theme", "light"));
  await page.goto(`/profiles/${profile}/tracker/sportsbook-bets`);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator('[data-pd-id="sportsbook.toolbar.add-row"]').click();
  const lightWorkbench = page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]');
  await lightWorkbench.locator('[data-pd-id="sportsbook.editor.additional-offer-details"] summary').click();
  const lightDisabled = lightWorkbench.locator('[data-pd-id="account.review.open"]');
  await expect(lightDisabled).toBeDisabled();
  expect(await lightDisabled.evaluate(element => getComputedStyle(element).boxShadow)).toBe("none");
  await page.goto(`/profiles/${profile}/tracker/accounts`);
  await page.locator('td[data-ledger-row="ACC-BOOK-A"]').first().click();
  await page.locator('[data-pd-id="accounts.toolbar.open-selected"]').click();
  const lightAccount = page.locator('[data-pd-id="accounts.editor.summary"] [data-pd-id="account.review.open"]');
  await expect(lightAccount).toBeVisible();
  expect(await lightAccount.evaluate(element => getComputedStyle(element).boxShadow)).toBe("none");
});

test("Extra Place resized widths survive ordinary and warning Workbench return", async ({ page }) => {
  test.setTimeout(120_000);
  const stamp = Date.now();
  const created = await page.request.post('/api/profiles/onboarding', { data: {
    accounts: [], display_name: `Synthetic width return ${stamp}`, profile_code: `WIDTH-${stamp}`,
    profile_relationship: 'Personal', management_fee_percent: '0', investment_fee_percent: '0',
    enabled_modules: ['sportsbook-bets', 'free-bets', 'cash-adjustments', 'each-way-extra-places'], quick_actions: [], setup_path: 'import', tracking_start_date: '2026-09-01',
  } });
  expect(created.status(), await created.text()).toBe(201);
  const widthProfile = (await created.json()).profile.profile_id as string;
  try {
    for (let index = 0; index < 7; index += 1) {
      const row = await page.request.post(`/api/profiles/${widthProfile}/each-way-extra-places`, { data: {
        runner: `Synthetic width runner ${index + 1}`, race: `Synthetic width race ${index + 1}`,
        calculation_provenance: 'imported_historical', imported_historical_pnl: '', status: 'Settled', result: 'Pending',
      } });
      expect(row.status(), await row.text()).toBe(201);
    }
    await page.setViewportSize({ width: 1440, height: 560 });
    await page.goto(`/profiles/${widthProfile}/tracker/each-way-extra-places`);
    const grid = page.locator('[data-pd-id="extra-place.table-scroll"]');
    await expect(grid.locator('tbody tr:has(td[data-ledger-row])')).toHaveCount(7);
    const runnerWidth = () => grid.locator('colgroup col').nth(1).evaluate(element => element.getBoundingClientRect().width);
    const original = await runnerWidth();
    const handle = grid.locator('th:has-text("Runner / Race") .table-column-resize-handle');
    const rect = await handle.boundingBox();
    expect(rect).toBeTruthy();
    await page.mouse.move(rect!.x + rect!.width / 2, rect!.y + rect!.height / 2);
    await page.mouse.down();
    await page.mouse.move(rect!.x + rect!.width / 2 + 78, rect!.y + rect!.height / 2, { steps: 4 });
    await page.mouse.up();
    const resized = await runnerWidth();
    expect(resized).toBeGreaterThan(original + 40);
    const lower = grid.locator('tbody tr:has(td[data-ledger-row])').last();
    await lower.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await lower.getByRole('button', { name: /^Open / }).click();
    const editor = page.locator('[data-pd-id="extra-place.editor.dialog"]');
    await expect(editor).toBeVisible();
    const focused = await editor.evaluate(element => {
      const active = document.activeElement as HTMLElement | null;
      const rect = active?.getBoundingClientRect();
      return { inside: Boolean(active && element.contains(active)), top: rect?.top ?? -1, bottom: rect?.bottom ?? -1, viewport: innerHeight };
    });
    expect(focused.inside).toBe(true);
    expect(focused.top).toBeGreaterThanOrEqual(0);
    expect(focused.bottom).toBeLessThanOrEqual(focused.viewport);
    await page.keyboard.press('Escape');
    await expect(editor).toHaveCount(0);
    expect(await runnerWidth()).toBeCloseTo(resized, 0);
    await lower.getByRole('button', { name: /^Open / }).click();
    await editor.getByRole('button', { name: 'Cancel' }).click();
    await expect(editor).toHaveCount(0);
    expect(await runnerWidth()).toBeCloseTo(resized, 0);
    const trigger = lower.locator('button[aria-controls^="ledger-warnings-"]');
    await trigger.click();
    const panel = page.locator(`[id="${await trigger.getAttribute('aria-controls')}"]`);
    const warningScroll = await page.evaluate(() => scrollY);
    const warningTableScroll = await grid.evaluate(element => element.scrollLeft);
    await panel.locator('li button').first().click();
    await expect(editor).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(editor).toHaveCount(0);
    expect(await runnerWidth()).toBeCloseTo(resized, 0);
    await expect(trigger).toBeFocused();
    await expect(panel).toBeVisible();
    expect(await page.evaluate(() => scrollY)).toBeCloseTo(warningScroll, 0);
    expect(await grid.evaluate(element => element.scrollLeft)).toBeCloseTo(warningTableScroll, 0);
  } finally {
    const archived = await page.request.patch(`/api/profiles/${widthProfile}`, { data: { status: 'Archived' } });
    expect(archived.status(), await archived.text()).toBe(200);
  }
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
        shadow: getComputedStyle(element).boxShadow,
        position: getComputedStyle(element).position,
      }));
      expect(selection.shadow).toContain("inset");
      expect(selection.position).not.toBe("fixed");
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
  for (const [module, ownedId, protectedColumn] of ledgers) {
    await page.goto(`/profiles/${profile}/tracker/${module}`);
    await expect(page.locator(".ledger-loading-overlay")).toHaveCount(0, { timeout: 45_000 });
    await page.locator(`[data-pd-id="${addActions[module]}"]`).click();
    const editor = page.locator(`[data-pd-id="${editors[module]}"]`);
    await expect(editor).toBeVisible();
    if (module !== "sportsbook-bets") expect(await editor.evaluate(element => element.contains(document.activeElement) && document.activeElement?.matches("input,select,textarea"))).toBe(true);
    await expect(page.locator(`[data-pd-id="${module === "sportsbook-bets" ? "sportsbook" : module === "each-way-extra-places" ? "extra-place" : module}.design-screen"]`)).toHaveCount(0);
    await expect(page.locator(".modal-backdrop:has(.workflow-editor-modal)")).toHaveCount(0);
    const geometry = await editor.evaluate(element => ({ overflow: getComputedStyle(element).overflowY, documentOverflow: document.documentElement.scrollWidth - innerWidth }));
    expect(geometry.overflow).toBe("visible");
    expect(geometry.documentOverflow).toBeLessThanOrEqual(1);
    await page.keyboard.press("Escape");
    await expect(editor).toHaveCount(0);
    if (module !== "sportsbook-bets") await expect(page.locator(`[data-pd-id="${addActions[module]}"]`)).toBeFocused();
    if (module !== "sportsbook-bets") {
      const grid = page.locator(`[data-pd-id="${ownedId}.table-scroll"]`);
      const sourceCell = grid.locator('td[data-ledger-row][data-ledger-column]').first();
      const sourceId = await sourceCell.getAttribute('data-ledger-row');
      await sourceCell.click();
      await page.locator(`[data-pd-id="${ownedId}.toolbar.open-selected"]`).click();
      await expect(editor).toBeVisible();
      await expect.poll(() => editor.evaluate(element => element.contains(document.activeElement) && document.activeElement !== element && Boolean(document.activeElement?.matches('input,select,textarea,button')))).toBe(true);
      await page.keyboard.press('Escape');
      await expect(editor).toHaveCount(0);
      await expect(grid.locator(`td[data-ledger-row="${sourceId}"][data-ledger-column]`).first()).toBeFocused();
    }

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
    await expect(page.getByRole("link", { name: "Back to combined ledger" })).toHaveCount(0);
    await page.goto(`/tracker/${module}`);
    await page.locator(`[data-pd-id="combined.${module}.add"]`).click();
    await page.getByRole("combobox", { name: /Owning Profile/ }).click();
    await page.getByRole("option", { name: "Subscriber Alpha" }).click();
    await page.locator(`[data-pd-id="combined.${module}.continue-add"]`).click();
    await expect(page).toHaveURL(new RegExp(`/profiles/${profile}/tracker/${module}\\?create=1`));
    await expect(page.locator(`[data-pd-id="${editors[module]}"]`)).toBeVisible();
    await expect(page.locator(".modal-backdrop:has(.workflow-editor-modal)")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Back to combined ledger" })).toHaveCount(0);
  }
});

test("Account Workbench and protected feedback are contained in three approved viewports", async ({ page }) => {
  const evidence = "data/private/evidence/cp117-fix683-685";
  await mkdir(evidence, { recursive: true });
  for (const [width, height, theme] of [[2048, 1152, "dark"], [1440, 900, "light"], [390, 844, "dark"]] as const) {
    await page.setViewportSize({ width, height });
    await page.addInitScript(value => localStorage.setItem("openforge-theme", value), theme);
    await page.goto(`/profiles/${profile}/tracker/accounts`);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.locator('[data-pd-id="accounts.toolbar.add-row"]').click();
    const editor = page.locator('[data-pd-id="accounts.editor.workbench-surface"]');
    await expect(editor).toBeVisible();
    const bounds = await editor.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: join(evidence, `accounts-workbench-${width}-${theme}.png`), fullPage: true });
    await page.keyboard.press("Escape");
    await page.locator('td[data-ledger-row="ACC-BOOK-A"]').first().click();
    await page.locator('[data-pd-id="accounts.toolbar.open-selected"]').click();
    await expect(editor).toBeVisible();
    await expect(editor.locator('[data-pd-id="accounts.editor.footer"]')).toBeVisible();
    await expect(editor).toContainText("History / Notes");
    const contentTop = await editor.locator('[data-pd-id="accounts.editor.columns"] > div').first().boundingBox();
    const asideTop = await editor.locator('[data-pd-id="accounts.editor.summary"]').boundingBox();
    expect(contentTop && asideTop).toBeTruthy();
    if (width > 700) expect(Math.abs(contentTop!.y - asideTop!.y)).toBeLessThanOrEqual(2);
    await editor.locator('[data-pd-id="accounts.editor.stage.history"]').click();
    await expect(editor.locator('[data-pd-id="accounts.editor.panel.history"]')).toBeVisible();
    await editor.locator('[data-pd-id="accounts.capability.history"] summary').click();
    await expect(editor.locator('[data-pd-id="accounts.capability.form"]')).toBeVisible();
    await page.screenshot({ path: join(evidence, `accounts-populated-capability-${width}-${theme}.png`), fullPage: true });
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

test("Account ordinary Add focuses its first field; non-first selection paints the entire row without changing identity positioning", async ({ page }) => {
  await page.goto(`/profiles/${profile}/tracker/accounts`);
  await page.locator('[data-pd-id="accounts.toolbar.add-row"]').click();
  await expect(page.locator('[data-pd-id="accounts.editor.workbench-surface"]')).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Account", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  const grid = page.locator('[data-pd-id="accounts.table-scroll"]');
  const row = grid.locator('tr:has(td[data-ledger-row="ACC-BOOK-A"])').first();
  const identity = row.locator('td[data-ledger-column="account_id"]');
  const type = row.locator('td[data-ledger-column="type"]');
  const before = await identity.evaluate(element => getComputedStyle(element).position);
  await type.click();
  await expect(type).toHaveAttribute("data-ledger-selected", "true");
  await expect(row).toHaveClass(/is-selected-row/);
  const treatment = await identity.evaluate(element => ({ position: getComputedStyle(element).position, shadow: getComputedStyle(element).boxShadow, background: getComputedStyle(element).backgroundImage }));
  expect(treatment.position).toBe(before);
  expect(treatment.shadow).not.toBe("none");
  expect(treatment.background).not.toBe("none");
  const rowPaint = await row.locator(':scope > td').evaluateAll(cells => cells.map(cell => ({
    column: (cell as HTMLElement).dataset.ledgerColumn,
    background: getComputedStyle(cell).backgroundImage,
    boundary: getComputedStyle(cell).boxShadow,
  })));
  expect(rowPaint.length).toBeGreaterThan(3);
  for (const cell of rowPaint) {
    expect(cell.background, `selected row background: ${cell.column}`).not.toBe("none");
    expect(cell.boundary, `selected row boundary: ${cell.column}`).not.toBe("none");
  }
  await grid.evaluate(element => { element.scrollLeft = element.scrollWidth - element.clientWidth; });
  expect(await identity.evaluate(element => getComputedStyle(element).position)).toBe(before);
  expect(await identity.evaluate(element => getComputedStyle(element).boxShadow)).not.toBe("none");
  await grid.evaluate(element => { element.scrollLeft = 0; });
  const resize = grid.locator('th:has-text("Account ID") .table-column-resize-handle').first();
  const handle = await resize.boundingBox();
  expect(handle).toBeTruthy();
  await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle!.x + handle!.width / 2 + 36, handle!.y + handle!.height / 2);
  await page.mouse.up();
  expect(await identity.evaluate(element => getComputedStyle(element).position)).toBe(before);
  expect(await identity.evaluate(element => getComputedStyle(element).boxShadow)).not.toBe("none");
  await type.dblclick();
  await expect(page.locator('.ledger-cell-review-popover')).toContainText("Account Type is inherited from the Account Catalogue");
});

test("combined Account Type review names the actual restriction", async ({ page }) => {
  await page.goto('/tracker/accounts');
  const type = page.locator('[data-pd-id="combined.accounts.table-scroll"] td[data-ledger-column="type"]').first();
  await type.dblclick();
  await expect(page.locator('.ledger-cell-review-popover')).toContainText("Account Type is inherited from the Account Catalogue");
  await page.keyboard.press("Escape");
  await expect(type).toBeFocused();
});

test("Account and Extra Place warning return restores the same expanded warning and trigger", async ({ page }) => {
  test.setTimeout(120_000);
  const stamp = Date.now();
  const created = await page.request.post('/api/profiles/onboarding', { data: {
    accounts: [], display_name: `Synthetic return ${stamp}`, profile_code: `RET-${stamp}`,
    profile_relationship: 'Personal', management_fee_percent: '0', investment_fee_percent: '0',
    enabled_modules: ['sportsbook-bets', 'free-bets', 'cash-adjustments', 'each-way-extra-places'], quick_actions: [], setup_path: 'import', tracking_start_date: '2026-09-01',
  } });
  expect(created.status(), await created.text()).toBe(201);
  const warningProfile = (await created.json()).profile.profile_id as string;
  const account = await page.request.post(`/api/profiles/${warningProfile}/accounts`, { data: {
    account: 'Bookmaker A', type: 'Bookie', status: 'Active', lifecycle_status: 'Active',
    channel: 'Online', stake_access: 'Normal', promo_access: 'Full', restrictions: [],
    current_balance: '', pending_withdrawal_amount: '0.00',
  } });
  expect(account.status(), await account.text()).toBe(201);
  const extra = await page.request.post(`/api/profiles/${warningProfile}/each-way-extra-places`, { data: {
    runner: 'Synthetic return runner', race: 'Synthetic return race', calculation_provenance: 'imported_historical',
    imported_historical_pnl: '', status: 'Settled', result: 'Pending',
  } });
  expect(extra.status(), await extra.text()).toBe(201);
  try {
    for (const module of ["accounts", "each-way-extra-places"] as const) {
      await page.goto(`/profiles/${warningProfile}/tracker/${module}`);
      const gridId = module === "accounts" ? "accounts" : "extra-place";
      const trigger = page.locator(`[data-pd-id="${gridId}.table-scroll"] button[aria-controls^="ledger-warnings-"]`).first();
      await expect(trigger).toBeVisible();
      const controls = await trigger.getAttribute("aria-controls");
      await trigger.click();
      const panel = page.locator(`[id="${controls}"]`);
      await expect(panel).toBeVisible();
      await panel.locator("li button").first().click();
      const editorId = module === "accounts" ? "accounts.editor.workbench-surface" : "extra-place.editor.dialog";
      const editor = page.locator(`[data-pd-id="${editorId}"]`);
      await expect(editor).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(editor).toHaveCount(0);
      const restored = page.locator(`[data-pd-id="${gridId}.table-scroll"] button[aria-controls="${controls}"]`);
      await expect(restored).toBeVisible();
      await expect(restored).toBeFocused();
      await expect(page.locator(`[id="${controls}"]`)).toBeVisible();
    }
  } finally {
    const archived = await page.request.patch(`/api/profiles/${warningProfile}`, { data: { status: "Archived" } });
    expect(archived.status(), await archived.text()).toBe(200);
  }
});

test("Cash rejected Save keeps draft and form/summary in their columns for retry", async ({ page }) => {
  const seed = await (await page.request.get(`/api/profiles/${profile}/cash-adjustments/CA-SEED-001`)).json() as Record<string, unknown>;
  const stamp = Date.now();
  const createdProfile = await page.request.post('/api/profiles/onboarding', { data: {
    accounts: [], display_name: `Synthetic cash retry ${stamp}`, profile_code: `CASH-${stamp}`,
    profile_relationship: 'Personal', management_fee_percent: '0', investment_fee_percent: '0',
    enabled_modules: ['sportsbook-bets', 'free-bets', 'cash-adjustments', 'each-way-extra-places'], quick_actions: [], setup_path: 'import', tracking_start_date: '2026-09-01',
  } });
  expect(createdProfile.status(), await createdProfile.text()).toBe(201);
  const cashProfile = (await createdProfile.json()).profile.profile_id as string;
  const id = `CP117-CASH-RETRY-${crypto.randomUUID()}`;
  const created = await page.request.post(`/api/profiles/${cashProfile}/cash-adjustments`, { data: {
    cash_adjustment_id: id, adjustment_date: seed.adjustment_date, direction: seed.direction,
    amount: seed.amount, adjustment_type: seed.adjustment_type,
    affects_investment: false, affects_cash_snapshot: false,
    linked_account: "", description: "Synthetic Cash retry candidate",
  }, headers: { "Idempotency-Key": crypto.randomUUID() } });
  expect(created.status(), await created.text()).toBe(201);
  await page.goto(`/profiles/${cashProfile}/tracker/cash-adjustments?record=${id}`);
  const editor = page.locator('[data-pd-id="cash-adjustments.editor.dialog"]');
  await expect(editor).toBeVisible();
  await editor.getByRole("button", { name: "Review correction" }).click();
  await editor.getByRole("tab", { name: "Notes" }).click();
  const description = editor.getByRole("textbox", { name: "Description" });
  const revised = "Synthetic cash review retry";
  await description.fill(revised);
  const form = editor.locator("form.form-grid");
  const aside = editor.locator('[data-pd-id="cash-adjustments.editor.financial-context"]');
  const before = { form: await form.boundingBox(), aside: await aside.boundingBox() };
  let attempts = 0;
  await page.route(`**/cash-adjustments/${id}`, async route => {
    if (route.request().method() !== "PUT" || ++attempts > 1) return route.continue();
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ detail: "Synthetic rejected save" }) });
  });
  await editor.getByRole("button", { name: "Save Edits" }).click();
  await expect(editor.getByRole("alert")).toContainText("Synthetic rejected save");
  await expect(description).toHaveValue(revised);
  const after = { form: await form.boundingBox(), aside: await aside.boundingBox() };
  expect(before.form && before.aside && after.form && after.aside).toBeTruthy();
  expect(Math.abs(after.form!.x - before.form!.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.aside!.x - before.aside!.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.form!.y - after.aside!.y)).toBeLessThanOrEqual(2);
  await editor.getByRole("button", { name: "Save Edits" }).click();
  await expect(editor.getByRole("alert")).toHaveCount(0);
  await page.goto(`/profiles/${cashProfile}/tracker/cash-adjustments?record=${id}`);
  await expect(editor).toBeVisible();
  await editor.getByRole("tab", { name: "Notes" }).click();
  await expect(editor.getByRole("textbox", { name: "Description" })).toHaveValue(revised);
  const archived = await page.request.patch(`/api/profiles/${cashProfile}`, { data: { status: "Archived" } });
  expect(archived.status(), await archived.text()).toBe(200);
});
