import { expect, test, type Page } from "@playwright/test";

const baseURL = process.env.OPENFORGE_CP117_BASE_URL ?? "http://127.0.0.1:3127";
const authURL = process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9127/";
const legacy = process.env.OPENFORGE_CP117_VERIFY_LEGACY === "true";
const profile = "profile-demo-001";
const cases = [
  { module: "sportsbook-bets", id: "sportsbook", row: "CP117-CELL-001", idKey: "sportsbook_bet_id", column: "event_name", field: "event_name", label: "Event name", limit: 200, review: "displayed_value", dialog: "Edit sportsbook row", money: ["status", "result", "back_stake", "back_odds", "lay_odds_1", "lay_actual", "lay_matched_stake_1", "lay_commission_1", "projected_current_pnl", "final_net_pnl", "manual_override_value"] },
  { module: "free-bets", id: "free-bets", row: "CP117-FB-001", idKey: "free_bet_id", column: "event_name", field: "event_name", label: "Event name", limit: 200, review: "status", dialog: "Edit free-bet row", money: ["status", "result", "retention_mode", "free_bet_value", "back_odds", "lay_odds_1", "lay_actual", "lay_commission_1", "final_net_pnl", "manual_override_value"] },
  { module: "casino-offers", id: "casino-offers", row: "CP117-CAS-001", idKey: "casino_offer_id", column: "game", field: "game", label: "Game", limit: 200, review: "status", dialog: "Edit casino row", money: ["status", "result", "offer_type", "cash_stake", "free_spins_value", "own_cash_committed", "cash_returned", "final_net_pnl", "expected_reward_cash_value", "required_spins", "date_settling"] },
  { module: "each-way-extra-places", id: "extra-place", row: "CP117-EP-001", idKey: "each_way_extra_place_id", column: "runner", field: "runner", label: "Runner", limit: 240, review: "stake", dialog: "Edit Extra Place row", money: ["status", "result", "each_way_stake", "back_odds", "win_lay_odds", "place_lay_odds", "actual_win_lay_stake", "actual_place_lay_stake", "qualifying_loss", "current_value", "final_value", "win_liability", "place_liability", "bookmaker_account", "win_exchange", "place_exchange"] },
  { module: "cash-adjustments", id: "cash-adjustments", row: "CA-SEED-001", idKey: "cash_adjustment_id", column: "description", field: "description", label: "Description", limit: 2000, review: "amount", dialog: "Edit cash adjustment", money: ["adjustment_date", "amount", "direction", "adjustment_type", "affects_investment", "affects_cash_snapshot", "linked_account", "signed_amount"] },
] as const;
type Case = typeof cases[number];
const editorFor = (page: Page, item: { module: string; dialog: string }) => item.module === "sportsbook-bets" && !legacy
  ? page.locator('[data-pd-id="sportsbook.editor.workbench-surface"]')
  : page.getByRole("dialog", { name: item.dialog, exact: true });

async function ready(page: Page, module: string) {
  await page.goto(`${baseURL}/profiles/${profile}/tracker/${module}`);
  await expect(page.locator("section.content-panel[aria-busy=true]")).toHaveCount(0);
  await expect(page.locator(".ledger-loading-overlay")).toHaveCount(0, { timeout: 45_000 });
  if (module !== "accounts") {
    if (!legacy) {
      await expect(page.locator('[data-pd-id$=".design-screen"]')).toBeVisible();
      const range = page.locator('[data-pd-id="tracker.range-card.select"]');
      await expect(range).toBeVisible();
      if (!await range.getByText("All Dates", { exact: true }).count()) {
        await range.click();
        await page.getByRole("option", { name: "All Dates", exact: true }).click();
      }
      await expect(range).toContainText("All Dates");
    } else {
      if (module !== "each-way-extra-places") await expect(page.locator("section.content-panel[aria-busy=false]").first()).toBeVisible();
      const range = page.getByRole("combobox", { name: "Change tracker date range" });
      await expect(range).toBeVisible();
      await expect(range).toHaveValue("All Dates");
      await expect(range).toBeEnabled();
    }
  }
}
async function read(page: Page, item: Case) {
  const response = await page.request.get(`/api/profiles/${profile}/${item.module}`);
  expect(response.status()).toBe(200);
  const record = (await response.json()).find((row: Record<string, unknown>) => row[item.idKey] === item.row);
  expect(record).toBeTruthy(); return record as Record<string, unknown>;
}
function cell(page: Page, item: Case, column: string = item.column) { return page.locator(`td[data-ledger-row="${item.row}"][data-ledger-column="${column}"]`); }
const floating = (page: Page) => page.locator('[data-pd-id="ledger.floating-editor"]');
async function commitFloating(page: Page, input: ReturnType<Page["getByRole"]>) {
  const save = floating(page).getByRole("button", { name: "Save", exact: true });
  if (await save.count()) await save.click();
  else await input.press("Enter");
}

// No owner-token fixture or authentication bypass. The endpoint is a generated
// synthetic identity backed by the runner's isolated database and independent key.
test.beforeEach(async ({ page }) => {
  const health = await (await page.request.get("/api/healthz")).json();
  expect(health.database_classification).toBe("isolated"); expect(health.database_identity).toBe("cp117-integration-synthetic");
  await page.addInitScript(() => localStorage.setItem("pd-required-storage-notice", "acknowledged"));
  await page.goto(authURL);
  const session = await (await page.request.get("/api/auth/session")).json();
  expect(session.authenticated).toBe(true); expect(session.email).toBe("demo@example.invalid");
  // Fixture scope is set through the existing preference authority before loading
  // the table; an initial settings fetch cannot race a synthetic range selection.
  const rangeSetup = await page.request.put("/api/fund-manager/preferences/selected-range", { data: {
    selected_range_preset: "All Dates", selected_range_custom_start: null, selected_range_custom_end: null,
  } });
  expect(rangeSetup.status()).toBe(200);
});

test("free-bet new draft keeps SNR-only retention while existing record keeps its mode", async ({ page }) => {
  test.skip(legacy);
  await ready(page, "free-bets");
  await page.locator('[data-pd-id="free-bets.toolbar.add-row"]').click();
  const dialog = page.locator('[data-pd-id="free-bets.editor.dialog"]');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-pd-id="ledger-editor.tab.settlement"]').click();
  await expect(dialog.getByLabel("Retention mode")).toHaveValue("SNR");
  await expect(dialog.getByLabel("Retention mode").locator("option")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await cell(page, cases[1], "event_name").click();
  await page.keyboard.press("F2");
  await floating(page).getByRole("textbox", { name: "Event name", exact: true }).press("Alt+Enter");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-pd-id="ledger-editor.tab.settlement"]').click();
  await expect(dialog.getByLabel("Retention mode").locator("option")).toHaveCount(2);
});

// The seeded Cash row is resolved: its Description uses explicit governed review.
// Persisted Cash authority and the eligible combined retry remain covered by
// cp117-scalar-authority-probe.spec.ts rather than a synthetic unlocked row.
for (const item of cases.filter(item => item.module !== "cash-adjustments")) {
  test(`${item.module}: floating Save, authoritative invalid-input error, retry and specialist handoff`, async ({ page }) => {
    test.skip(legacy);
    await ready(page, item.module);
    const before = await read(page, item);
    const target = cell(page, item);
    await target.click(); await page.keyboard.press("F2");
    const editor = floating(page); await expect(editor).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const input = editor.getByRole("textbox", { name: item.label, exact: true });
    await expect(input).toHaveValue(String(before[item.field] ?? ""));
    const originalGeometry = await target.boundingBox();
    const value = `Synthetic ${item.label} Reviewed ${Date.now()}`;
    await input.fill(value);
    await commitFloating(page, input);
    await expect(editor).toHaveCount(0);
    const after = await read(page, item);
    expect(after[item.field]).toBe(value);
    for (const key of ["profile_id", item.idKey, ...item.money]) {
      expect(Object.hasOwn(before, key), `fixture response contains ${key}`).toBe(true);
      // Native full-form authorities normalize timestamp serialization, retaining
      // the same calendar/time value. No monetary/result assertion is relaxed.
      const normalized = (value: unknown) => typeof value === "string" && /^(adjustment_date|date_settling)$/.test(key)
        ? value.replace(" ", "T").replace(/:00Z$/, "").replace(/Z$/, "") : value;
      expect(normalized(after[key]), key).toEqual(normalized(before[key]));
    }
    await page.reload(); await ready(page, item.module);
    await target.dblclick(); await expect(input).toHaveValue(value);
    const geometry = await target.boundingBox(); expect(Math.abs(geometry!.height - originalGeometry!.height)).toBeLessThanOrEqual(1);
    // Real Pydantic field limits: invalid text is rejected by the existing Save API.
    await input.fill("X".repeat(item.limit + 1));
    await commitFloating(page, input);
    await expect(editor.getByRole("alert")).toContainText(/characters|length|at most|less than/i);
    await expect(input).toHaveValue("X".repeat(item.limit + 1));
    expect((await read(page, item))[item.field]).toBe(value);
    await expect(editor).toHaveAttribute("aria-busy", "false");
    if (await editor.locator('[data-pd-id="ledger.floating-editor.cancel"]').count()) await expect(editor.locator('[data-pd-id="ledger.floating-editor.cancel"]')).toBeEnabled();
    await page.keyboard.press("Escape"); await expect(editor).toHaveCount(0); await expect(target).toBeFocused();
    await page.keyboard.press("Enter");
    await input.fill(`${value} Retry`);
    let rejected = false;
    await page.route(`**/api/profiles/${profile}/${item.module}/${item.row}`, async route => {
      if (route.request().method() === "PUT" && !rejected) { rejected = true; await route.fulfill({ status: 503, json: { detail: "Synthetic rejection: retry this field" } }); }
      else await route.continue();
    });
    await commitFloating(page, input);
    await expect(editor.getByRole("alert")).toContainText("Synthetic rejection"); await expect(input).toHaveValue(`${value} Retry`);
    await commitFloating(page, input); await expect(editor).toHaveCount(0);
    expect((await read(page, item))[item.field]).toBe(`${value} Retry`);
    const foreignWrite = await page.request.put(`/api/profiles/profile-demo-002/${item.module}/${item.row}`, { data: await read(page, item) });
    expect([403, 404]).toContain(foreignWrite.status());
    const foreign = await page.request.get(`/api/profiles/profile-demo-002/${item.module}`);
    expect(foreign.status()).toBe(200); expect((await foreign.json()).some((row: Record<string, unknown>) => row[item.idKey] === item.row)).toBe(false);
    await cell(page, item, item.review).click(); await page.keyboard.press("Enter");
    const protectedNotice = page.locator(item.module === "sportsbook-bets" ? '[data-pd-id="sportsbook.protected-cell"]' : `[data-pd-id="${item.id}.table-scroll.protected-cell"]`);
    await expect(protectedNotice).toBeVisible();
    await protectedNotice.getByRole("button", { name: /Open .* for review/ }).click();
    await expect(editorFor(page, item)).toBeVisible();
    await expect(floating(page)).toHaveCount(0); await page.keyboard.press("Escape");
  });
}

test("Accounts: bounded access-channel floating control, rejected draft and reload preserve money/identity", async ({ page }) => {
  test.skip(legacy); await ready(page, "accounts");
  const readAccount = async () => (await (await page.request.get(`/api/profiles/${profile}/accounts`)).json()).find((row: { account_id: string }) => row.account_id === "ACC-BOOK-A");
  const before = await readAccount();
  const channel = ["Mobile", "Retail", "Unknown", "Online"].find(value => !before.access_channels.includes(value)) ?? "Mobile";
  const adding = !before.access_channels.includes(channel);
  const target = page.locator('td[data-ledger-row="ACC-BOOK-A"][data-ledger-column="channel"]');
  await target.click(); await page.keyboard.press("Enter");
  const editor = floating(page); await expect(editor).toBeVisible();
  const combo = editor.getByRole("combobox", { name: "Access channels", exact: true });
  await expect(combo).toHaveAttribute("aria-expanded", "false");
  await combo.fill("not-an-authorised-channel"); await expect(editor).toContainText("No matches");
  await page.keyboard.press("Escape"); await expect(combo).toHaveAttribute("aria-expanded", "false"); await expect(editor).toBeVisible();
  await editor.getByRole("button", { name: "Show all access channels options", exact: true }).click();
  await editor.getByRole("option", { name: channel, exact: true }).click(); await expect(combo).toHaveAttribute("aria-expanded", "false");
  let rejected = false;
  await page.route(`**/api/profiles/${profile}/accounts/ACC-BOOK-A`, async route => {
    if (route.request().method() === "PUT" && !rejected) { rejected = true; await route.fulfill({ status: 409, json: { detail: "Synthetic invalid/stale access change. Retry." } }); }
    else await route.continue();
  });
  await editor.getByRole("button", { name: "Apply access channels", exact: true }).click(); await expect(editor.getByRole("alert")).toContainText("Synthetic invalid/stale");
  await expect(editor.getByRole("button", { name: `Remove ${channel}`, exact: true })).toHaveCount(adding ? 1 : 0);
  await editor.getByRole("button", { name: "Apply access channels", exact: true }).click(); await expect(editor).toHaveCount(0);
  const after = await readAccount(); expect(after.access_channels.includes(channel)).toBe(adding);
  for (const key of ["profile_id", "account_id", "catalogue_id", "account", "type", "status", "current_balance", "pending_withdrawal_amount", "counts_in_cash_total"]) expect(after[key], key).toEqual(before[key]);
  await page.reload(); await ready(page, "accounts"); await target.dblclick(); await expect(editor.getByRole("button", { name: `Remove ${channel}`, exact: true })).toHaveCount(adding ? 1 : 0);
  await page.keyboard.press("Escape");
  await page.locator('td[data-ledger-row="ACC-BOOK-A"][data-ledger-column="current_balance"]').click(); await page.keyboard.press("Enter");
  await page.locator('[data-pd-id="accounts.table-scroll.protected-cell"]').getByRole("button", { name: "Open record for review" }).click();
  await expect(page.getByRole("dialog", { name: "Edit account", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
});

test("pending floating Save rejects duplicate submissions, Escape and competing actions", async ({ page }) => {
  test.skip(legacy); const item = cases[0]; await ready(page, item.module); await cell(page, item).dblclick();
  const editor = floating(page); const input = editor.getByRole("textbox", { name: "Event name", exact: true }); await input.fill("Synthetic held edit");
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }); let writes = 0;
  await page.route(`**/api/profiles/${profile}/${item.module}/${item.row}`, async route => { if (route.request().method() === "PUT") { writes += 1; await gate; } await route.continue(); });
  await input.press("Enter"); await expect(input).toBeDisabled();
  await page.keyboard.press("Enter"); await page.keyboard.press("Escape"); await expect(editor).toBeVisible();
  await expect(editor).toHaveAttribute("aria-busy", "true"); expect(writes).toBe(1);
  release(); await expect(editor).toHaveCount(0); expect((await read(page, item)).event_name).toBe("Synthetic held edit");
});

test("floating Tab, click-away rejection and full-editor transition retain one native draft", async ({ page }) => {
  test.skip(legacy); const item = cases[0]; await ready(page, item.module); const target = cell(page, item); await target.dblclick();
  const editor = floating(page); const input = editor.getByRole("textbox", { name: "Event name", exact: true });
  await input.fill("Synthetic handoff draft"); await input.press("Alt+Enter");
  const full = editorFor(page, cases[0]);
  await full.locator('[data-pd-id="bet-workbench.stage.offer"]').click();
  await full.locator('[data-pd-id="sportsbook.editor.additional-offer-details"] summary').click();
  await expect(full.getByRole("textbox", { name: "Event name", exact: true })).toHaveValue("Synthetic handoff draft");
  // The full editor retains its governed Save action and the same draft;
  // leaving without saving must not write this descriptive change.
  await expect(full.getByRole("button", { name: "Save Existing Bet" })).toBeVisible();
  await full.locator('[data-pd-id="sportsbook.editor.actions"]').getByRole("button", { name: "Cancel" }).click();
  const guard = page.getByRole("dialog", { name: "Unsaved tracker changes" });
  if (await guard.count()) await guard.getByRole("button", { name: "Discard changes" }).click();
  await expect(full).toHaveCount(0);
  expect((await read(page, item)).event_name).not.toBe("Synthetic handoff draft");
  await target.dblclick(); await input.fill("Synthetic Tab saved"); await page.keyboard.press("Tab"); await expect(editor).toHaveCount(0);
  await expect(target).not.toBeFocused(); expect((await read(page, item)).event_name).toBe("Synthetic Tab saved");
  await target.dblclick(); await input.fill("X".repeat(201)); await page.getByRole("heading", { name: "Sportsbook Bets", exact: true, level: 1 }).click();
  await expect(editor).toBeVisible(); await expect(editor.getByRole("alert")).toContainText(/characters|length|at most|less than/i);
  await page.keyboard.press("Escape");
});

for (const theme of ["light", "dark"]) {
  test(`six-ledger ${theme} floating geometry, selection and specialist reachability at 390px`, async ({ page }) => {
    test.setTimeout(120_000);
    test.skip(legacy); await page.setViewportSize({ width: 390, height: 844 });
    for (const item of [...cases, {module: "accounts", row: "ACC-BOOK-A", column: "channel"}]) {
      await ready(page, item.module); await page.evaluate(theme => document.documentElement.setAttribute("data-theme", theme), theme);
      const target = page.locator(`td[data-ledger-row="${item.row}"][data-ledger-column="${item.column}"]`); await target.click(); await page.keyboard.press("F2");
      if (item.module === "cash-adjustments") {
        await expect(floating(page)).toHaveCount(0);
        const review = page.locator('[data-pd-id="cash-adjustments.table-scroll.protected-cell"]');
        await expect(review).toBeVisible();
        await review.getByRole("button", { name: "Open record for review" }).click();
        await expect(page.getByRole("dialog", { name: "Edit cash adjustment" })).toBeVisible();
        await page.keyboard.press("Escape");
        continue;
      }
      const editor = floating(page); await expect(editor).toBeVisible();
      const box = await editor.boundingBox(); expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.x + box!.width).toBeLessThanOrEqual(await page.evaluate(() => Math.min(document.documentElement.clientWidth, document.body.clientWidth))); expect(box!.y).toBeGreaterThanOrEqual(0); expect(box!.y + box!.height).toBeLessThanOrEqual(845);
      const overflow = await page.evaluate(() => ({ amount: document.documentElement.scrollWidth - innerWidth, nodes: [...document.querySelectorAll("body *")].filter(node => node instanceof HTMLElement && node.getBoundingClientRect().right > innerWidth + 2).slice(0, 12).map(node => ({ tag: node.tagName, className: typeof node.className === "string" ? node.className.slice(0, 90) : "", right: Math.round(node.getBoundingClientRect().right) })) }));
      expect(overflow.amount, JSON.stringify(overflow.nodes)).toBeLessThanOrEqual(1);
      if (item.module === "each-way-extra-places" || item.module === "accounts") {
        await expect(editor.getByRole("button", { name: item.module === "accounts" ? "Apply access channels" : "Apply Runner / Race" })).toBeInViewport();
      } else {
        await expect(editor.getByRole("textbox")).toBeInViewport();
        await expect(editor.getByRole("button", { name: "Save", exact: true })).toHaveCount(0);
      }
      const close = editor.locator(".modal-close-button");
      const closeGeometry = await close.count() ? await close.boundingBox() : null;
      const heading = await editor.locator(".workflow-panel-header strong").count() ? await editor.locator(".workflow-panel-header strong").boundingBox() : null;
      if (closeGeometry && heading) expect(Math.abs((heading.y + heading.height / 2) - (closeGeometry.y + closeGeometry.height / 2))).toBeLessThanOrEqual(1);
      await expect.poll(() => editor.locator(item.module === "each-way-extra-places" || item.module === "accounts" ? 'button[type="submit"]' : "input,textarea").first().evaluate(element => {
        const style = getComputedStyle(element);
        const luminance = (value: string) => {
          const channels = value.match(/[\d.]+/g)!.slice(0,3).map(Number).map(channel => { const v=channel/255; return v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4; });
          return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
        };
        // Lab's compact input intentionally has a transparent background;
        // its containing floating surface supplies the visible colour.
        const background = style.backgroundColor === "rgba(0, 0, 0, 0)"
          ? getComputedStyle(element.closest('[data-pd-id="ledger.floating-editor"]')!).backgroundColor
          : style.backgroundColor;
        const a=luminance(style.color), b=luminance(background);
        return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      }), { message: `Readable editor control in ${item.module}` }).toBeGreaterThanOrEqual(4.5);
      if (closeGeometry) { expect(closeGeometry.width).toBeCloseTo(closeGeometry.height, 0); expect(closeGeometry.width).toBeGreaterThanOrEqual(24); }
      for (const control of await editor.locator("input,textarea,select,button").all()) {
        if (!await control.isVisible()) continue;
        const bounds = await control.boundingBox();
        expect(bounds!.x).toBeGreaterThanOrEqual(box!.x);
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(box!.x + box!.width + 1);
      }
      await page.keyboard.press("Escape"); await expect(target).toBeFocused();
    }
  });
}

test("all six ledgers reuse roving cell arrows, Home/End and explicit activation", async ({ page }) => {
  test.skip(legacy);
  for (const item of [...cases, {module: "accounts", row: "ACC-BOOK-A", column: "channel"}]) {
    await ready(page, item.module);
    const target = page.locator(`td[data-ledger-row="${item.row}"][data-ledger-column="${item.column}"]`);
    await target.click(); await expect(target).toBeFocused(); await expect(floating(page)).toHaveCount(0);
    await page.keyboard.press("ArrowRight"); await expect(target).not.toBeFocused();
    await page.keyboard.press("ArrowLeft"); await expect(target).toBeFocused();
    await page.keyboard.press("Home"); await page.keyboard.press("End");
    expect(await page.locator(`td[data-ledger-row="${item.row}"][data-ledger-selected=true]`).count()).toBe(1);
    await target.click(); await page.keyboard.press("Enter");
    if (item.module === "cash-adjustments") await expect(page.locator('[data-pd-id="cash-adjustments.table-scroll.protected-cell"]')).toBeVisible();
    else await expect(floating(page)).toBeVisible();
    await page.keyboard.press("Escape"); await expect(target).toBeFocused();
  }
});

test("settled rows and legacy Casino preparation preserve populated correction gates", async ({ page }) => {
  test.skip(legacy);
  for (const item of [
    { module: "sportsbook-bets", row: "SB-SEED-001", column: "event_name", dialog: "Edit sportsbook row", label: "Event name" },
    { module: "free-bets", row: "FB-SEED-001", column: "event_name", dialog: "Edit free-bet row", label: "Event name" },
    { module: "casino-offers", row: "CO-SEED-001", column: "game", dialog: "Edit casino row", label: "Game / slot" },
  ]) {
    await ready(page, item.module);
    await page.locator(`td[data-ledger-row="${item.row}"][data-ledger-column="${item.column}"]`).dblclick();
    await expect(floating(page)).toHaveCount(0);
    const review = page.locator(item.module === "sportsbook-bets" ? '[data-pd-id="sportsbook.protected-cell"]' : `[data-pd-id="${item.module}.table-scroll.protected-cell"]`);
    await expect(review).toBeVisible();
    await expect(editorFor(page, item)).toHaveCount(0);
    await review.getByRole("button", { name: /Open .* for review/ }).click();
    const dialog = editorFor(page, item); await expect(dialog).toBeVisible();
    await dialog.locator(item.module === "sportsbook-bets" ? '[data-pd-id="bet-workbench.stage.offer"]' : '[data-pd-id="ledger-editor.tab.setup"]').click();
    if (item.module === "sportsbook-bets") await dialog.locator('[data-pd-id="sportsbook.editor.additional-offer-details"] summary').click();
    await expect(dialog.getByRole("textbox", {name:item.label,exact:true})).toBeDisabled();
    await page.keyboard.press("Escape");
  }
  const item = cases[4]; await ready(page,item.module); await cell(page,item).dblclick();
  await expect(floating(page)).toHaveCount(0);
  const cashReview = page.locator('[data-pd-id="cash-adjustments.table-scroll.protected-cell"]');
  await expect(cashReview).toBeVisible();
  await cashReview.getByRole("button", { name: "Open record for review" }).click();
  const cashDialog = page.getByRole("dialog", { name: "Edit cash adjustment" });
  await cashDialog.locator('[data-pd-id="ledger-editor.tab.notes"]').click();
  await expect(cashDialog.getByRole("textbox", { name: "Description", exact: true })).toBeDisabled();
  await cashDialog.getByRole("button", { name: "Edit cash-adjustment row" }).click();
  await expect(cashDialog.getByRole("textbox", { name: "Description", exact: true })).toBeEnabled();
  await page.keyboard.press("Escape");
});

test("integrated shell reaches Calculators, Oddsmatcher and Reports without provider activity", async ({ page }) => {
  test.skip(legacy); await ready(page, "sportsbook-bets");
  let providerCalls = 0;
  page.on("request", request => { if (/api\.the-odds-api\.com/.test(request.url())) providerCalls += 1; });
  for (const tool of ["calculators", "oddsmatcher"]) {
    await page.locator('[data-pd-id="ux-v2.launcher.trigger"]').click(); await page.locator(`[data-pd-id="ux-v2.launcher.${tool}"]`).click();
    await expect(page.locator('[data-pd-id="ux-v2.sidebar"]')).toBeVisible();
    await expect(page).toHaveURL(tool === "calculators" ? /calculators/ : /oddsmatcher/);
  }
  await page.locator('[data-pd-id="ux-v2.nav.reports"]').click(); await expect(page).toHaveURL(/\/reports$/);
  await expect(page.locator('[data-pd-id="ux-v2.sidebar"]')).toBeVisible();
  expect(providerCalls).toBe(0);
});

test("flag OFF: all six ledgers preserve native editor activation and no floating adapter", async ({ page }) => {
  test.skip(!legacy);
  for (const item of cases) {
    await ready(page, item.module);
    const search = page.locator(`[data-pd-id="${item.id}.toolbar.search"]`);
    await expect(search).toBeVisible();
    await expect(search.locator(".material-symbols-outlined")).toBeHidden();
    // Synthetic integration writes can move this stable row beyond page one.
    for (let index = 0; index < 50 && await cell(page, item).count() === 0; index += 1) {
      const next = page.getByRole("button", { name: "Next", exact: true }).first();
      if (!await next.isVisible() || await next.isDisabled()) break;
      await next.click();
    }
    await expect(cell(page, item)).toBeVisible();
    await cell(page, item).click(); await expect(editorFor(page, item)).toBeVisible(); await expect(floating(page)).toHaveCount(0); await page.keyboard.press("Escape");
  }
  await ready(page, "accounts");
  await expect(page.locator('[data-pd-id="accounts.toolbar.search"] .material-symbols-outlined')).toBeHidden();
  await page.locator('td[data-ledger-row="ACC-BOOK-A"][data-ledger-column="channel"]').click(); await expect(page.getByRole("dialog", { name: "Edit account", exact: true })).toBeVisible(); await expect(floating(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.goto("/notifications");
  await expect(page.locator('[data-pd-id="notifications.history"]')).toBeVisible();
  await expect(page.locator('[data-pd-id^="notifications.history.tab."]')).toHaveCount(0);
  await expect(page.locator(".hero-panel").getByRole("heading", { name: "Notifications" })).toBeVisible();
  await page.locator('[data-pd-id="notifications.trigger"]').click();
  await expect(page.locator('[data-pd-id="notifications.panel"]')).toBeVisible();
  await expect(page.locator('[data-pd-id="notifications.v2.dropdown"]')).toHaveCount(0);
});

test("flag OFF: scrolled Account Overview control returns to its visible anchor", async ({ page }) => {
  test.skip(!legacy);
  await ready(page, "accounts");
  await page.locator('td[data-ledger-row="ACC-BOOK-A"]').first().click();
  const editor = page.getByRole("dialog", { name: "Edit account", exact: true });
  await expect(editor).toBeVisible();
  const anchor = editor.locator("#account-overview");
  expect(await anchor.evaluate(element => getComputedStyle(element).display)).not.toBe("none");
  const body = editor.locator(".workflow-editor-body");
  await body.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect.poll(() => body.evaluate(element => element.scrollTop)).toBeGreaterThan(100);
  const before = await body.evaluate(element => element.scrollTop);
  await editor.locator('[data-pd-id="accounts.editor.stage.overview"]').click();
  await expect.poll(() => body.evaluate(element => element.scrollTop)).toBeLessThan(before - 100);
  await expect.poll(async () => {
    const top = await anchor.evaluate(element => element.getBoundingClientRect().top);
    const bodyTop = await body.evaluate(element => element.getBoundingClientRect().top);
    return top - bodyTop;
  }).toBeGreaterThanOrEqual(-1);
  const top = await anchor.evaluate(element => element.getBoundingClientRect().top);
  const bodyTop = await body.evaluate(element => element.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(bodyTop - 1);
  expect(top).toBeLessThanOrEqual(bodyTop + 90);
  await page.screenshot({ path: "data/private/evidence/cp117-spreadsheet-integration/flag-off/account-overview-return.png" });
});

test("flag OFF: Profile directory keeps its original table and financial overview order", async ({ page }) => {
  test.skip(!legacy);
  await page.goto("/profiles");
  await expect(page.locator("html")).toHaveAttribute("data-ux-shell", "legacy");
  const panel = page.locator('[data-pd-id="profiles.directory.panel"]');
  // The legacy panel can also render its pinned-Profile table. Target the
  // captured Account table whose position this rollback check measures.
  const accountTable = panel.locator("table").filter({ hasText: "Captured" });
  await expect(accountTable).toBeVisible();
  await expect(page.locator('[data-pd-id="profiles.design-list"]')).toHaveCount(0);
  await expect(page.locator('[data-pd-id="profiles.design-screen"]')).toHaveCount(0);
  await expect(page.locator('[data-pd-id="profiles.directory.details"]')).toHaveCount(0);
  const summaryTop = await panel.locator('.stat-strip').evaluate(element => element.getBoundingClientRect().top);
  const tableTop = await accountTable.evaluate(element => element.getBoundingClientRect().top);
  expect(summaryTop).toBeLessThan(tableTop);
});

test("flag OFF: legacy header retains its Back/Lay colour control", async ({ page }) => {
  test.skip(!legacy);
  await page.goto("/profiles");
  await expect(page.locator("html")).toHaveAttribute("data-ux-shell", "legacy");
  const palette = page.getByRole("button", { name: "Choose back/lay colour theme" });
  await expect(palette).toBeVisible();
  await palette.click();
  await expect(page.getByRole("menu").getByRole("button", { name: /Smarkets/ })).toBeVisible();
  await expect(page.getByRole("menu").getByRole("button", { name: /Betfair/ })).toBeVisible();
});

test("flag OFF: Profile onboarding keeps the original shell and guided controls", async ({ page }) => {
  test.skip(!legacy);
  await page.goto("/profiles/new");
  await expect(page.locator("html")).toHaveAttribute("data-ux-shell", "legacy");
  const onboarding = page.locator('[data-pd-id="founder-onboarding.page"]');
  await expect(onboarding.getByRole("heading", { name: "Create Profile", exact: true })).toBeVisible();
  await expect(page.locator("main.page-shell")).toContainText("Profile relationship");
  await expect(onboarding.getByRole("button", { name: "Next", exact: true })).toBeVisible();
  await expect(onboarding.getByRole("button", { name: "Exit onboarding" })).toHaveCount(0);
});
