import { describe, expect, it } from "vitest";

import { accountAuditSummary, formatAccountAuditTime } from "./account-audit-summary";

describe("Account audit money evidence", () => {
  it("preserves unknown and explicit zero and labels each changed field", () => {
    expect(accountAuditSummary({ action: "updated", payload: {
      money_changes: {
        current_balance: { before: "", after: "0.00" },
        pending_withdrawal_amount: { before: "3.50", after: "1.25" },
      }, source: "account-editor", actor: "demo@example.invalid",
    } })).toContain("Current balance: Unavailable → £ 0.00; Pending withdrawal: £ 3.50 → £ 1.25");
    expect(accountAuditSummary({ action: "updated", payload: { notes: "Synthetic note" } })).toBe("Account details updated.");
  });

  it("shows London date, clock time and zone while retaining source precision", () => {
    expect(formatAccountAuditTime("2026-07-20T18:54:12.123456Z")).toMatch(/20 July 2026.*19:54:12.*BST/);
    expect(formatAccountAuditTime("2026-12-02T09:10:11.987654Z")).toMatch(/2 December 2026.*09:10:11.*GMT/);
  });
});
