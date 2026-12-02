import { describe, expect, it } from "vitest";
import { ledgerColumnContracts, ledgerHideableColumns } from "@/lib/ledger-column-contracts";
import { ledgerOrderedColumns, ledgerSnapshot, reconcileLedgerOrder } from "@/components/ledger-saved-view";
import type { CombinedLedgerModule } from "@/lib/profile-scope";

const modules = Object.keys(ledgerColumnContracts) as CombinedLedgerModule[];

describe.each(modules)("%s saved column layout", module => {
  const base = ledgerColumnContracts[module];
  it("keeps mandatory columns and Actions in their contracts after reorder and visibility changes", () => {
    const moved = reconcileLedgerOrder(module, [base[1].key, base[0].key, ...base.slice(2).map(column => column.key)]);
    expect(moved[0]).toBe(base[1].key);
    expect(moved.at(-1)).toBe("actions");
    const hideable = [...ledgerHideableColumns[module]][0];
    const visible = new Set(base.map(column => column.key).filter(key => key !== hideable));
    const saved = ledgerSnapshot(module, moved, { [base[0].key]: 440 }, visible, {}, { key: "", direction: "asc" }, "demo");
    expect(saved.columns.order).toEqual(moved);
    expect(saved.columns.widths[base[0].key]).toBe(440);
    expect(saved.columns.hidden).toEqual([hideable]);
    expect(ledgerOrderedColumns(base.filter(column => visible.has(column.key)), moved).map(column => column.key)).toEqual(moved.filter(key => key !== hideable));
  });
  it("drops retired keys and appends new keys deterministically", () => {
    const old = ["retired", base[1].key, base[0].key, base[1].key, "actions"];
    const next = reconcileLedgerOrder(module, old);
    expect(next).toEqual([base[1].key, base[0].key, ...base.slice(2, -1).map(column => column.key), "actions"]);
  });
});
