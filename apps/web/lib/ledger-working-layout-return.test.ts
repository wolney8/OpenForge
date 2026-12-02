import { describe, expect, it } from "vitest";
import { rememberLedgerWorkingLayout, takeLedgerWorkingLayout } from "./ledger-working-layout-return";

const columns = { order: ["account_id", "actions"], widths: { account_id: 440 }, hidden: ["type"] };

describe("one-use combined Workbench layout return", () => {
  it("restores only to the same authenticated viewer and ledger, then consumes the layout", () => {
    rememberLedgerWorkingLayout("token-one", "viewer-a@example.invalid", "accounts", columns);
    expect(takeLedgerWorkingLayout("token-one", "viewer-b@example.invalid", "accounts")).toBeNull();
    expect(takeLedgerWorkingLayout("token-one", "viewer-a@example.invalid", "accounts")).toEqual(columns);
    rememberLedgerWorkingLayout("token-two", "viewer-a@example.invalid", "accounts", columns);
    expect(takeLedgerWorkingLayout("token-two", "viewer-a@example.invalid", "sportsbook-bets")).toBeNull();
    expect(takeLedgerWorkingLayout("token-two", "viewer-a@example.invalid", "accounts")).toEqual(columns);
    rememberLedgerWorkingLayout("token-three", "viewer-a@example.invalid", "accounts", columns);
    expect(takeLedgerWorkingLayout("token-three", "viewer-a@example.invalid", "accounts")).toEqual(columns);
    expect(takeLedgerWorkingLayout("token-three", "viewer-a@example.invalid", "accounts")).toBeNull();
  });
});
