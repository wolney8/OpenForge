import type { CombinedLedgerModule } from "@/lib/profile-scope";

export const activeLedgerStatusFilter = "__active__";

/** Presentation filter only: source status remains the lifecycle authority. */
export function isActiveLedgerStatus(module: CombinedLedgerModule, status: string): boolean {
  const completed: Partial<Record<CombinedLedgerModule, readonly string[]>> = {
    "sportsbook-bets": ["Settled", "Void", "Cancelled", "Free Bet Awarded"],
    "free-bets": ["Settled", "Expired", "Void", "Converted", "Error"],
    "casino-offers": ["Settled"],
    "each-way-extra-places": ["Settled", "Void"],
  };
  return !completed[module]?.includes(status);
}

export function activeLedgerStatusOption(module: CombinedLedgerModule) {
  return ["sportsbook-bets", "free-bets", "casino-offers", "each-way-extra-places"].includes(module)
    ? [{ value: activeLedgerStatusFilter, label: "Exclude completed / converted" }]
    : [];
}
