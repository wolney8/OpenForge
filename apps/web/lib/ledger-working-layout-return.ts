import type { LedgerViewSnapshot } from "@/components/ledger-saved-view";
import type { CombinedLedgerModule } from "@/lib/profile-scope";

type WorkingColumns = LedgerViewSnapshot["columns"];
type ReturnEntry = { viewer: string; module: CombinedLedgerModule; columns: WorkingColumns; created: number };

// A one-use, same-tab Workbench return handoff. Server saved views remain the
// only durable layout authority; a fresh ledger visit never reads this map.
const returnLayouts = new Map<string, ReturnEntry>();
const maxAgeMs = 15 * 60 * 1000;

export function rememberLedgerWorkingLayout(token: string, viewer: string, module: CombinedLedgerModule, columns: WorkingColumns): void {
  if (!token || !viewer) return;
  for (const [key, entry] of returnLayouts) if (Date.now() - entry.created > maxAgeMs) returnLayouts.delete(key);
  if (returnLayouts.size >= 32) returnLayouts.delete(returnLayouts.keys().next().value!);
  returnLayouts.set(token, { viewer, module, columns: { order: [...columns.order], widths: { ...columns.widths }, hidden: [...columns.hidden] }, created: Date.now() });
}

export function takeLedgerWorkingLayout(token: string, viewer: string, module: CombinedLedgerModule): WorkingColumns | null {
  const entry = returnLayouts.get(token);
  if (!entry || entry.viewer !== viewer || entry.module !== module || Date.now() - entry.created > maxAgeMs) return null;
  returnLayouts.delete(token);
  return entry.columns;
}
