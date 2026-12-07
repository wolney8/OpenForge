import { combinedLedgerFilters } from "@/lib/combined-ledger-filters";

export const combinedLedgerModules = ["accounts", "sportsbook-bets", "free-bets", "casino-offers", "each-way-extra-places", "cash-adjustments"] as const;
export type CombinedLedgerModule = typeof combinedLedgerModules[number];

export function isCombinedLedgerModule(value: string): value is CombinedLedgerModule {
  return combinedLedgerModules.some(module => module === value);
}

/** Route location is the source of viewing scope; local ledger filters remain page state. */
export function routeForProfileScope(pathname: string, profileId: string | null): string {
  const scopedModule = pathname.match(/^\/profiles\/[^/]+\/tracker\/([^/]+)/)?.[1];
  const combinedModule = pathname.match(/^\/tracker\/([^/]+)/)?.[1];
  const ledgerModule = scopedModule ?? combinedModule;
  if (ledgerModule && isCombinedLedgerModule(ledgerModule)) return profileId
    ? `/profiles/${encodeURIComponent(profileId)}/tracker/${ledgerModule}`
    : `/tracker/${ledgerModule}`;
  if (scopedModule === "reports" || pathname === "/reports") return profileId ? `/reports?scope=${encodeURIComponent(profileId)}` : "/reports";
  if (pathname === "/tasks") return profileId ? `/tasks?scope=${encodeURIComponent(profileId)}` : "/tasks";
  if (pathname === "/tracker" || pathname === "/opportunities") return profileId ? `${pathname}?scope=${encodeURIComponent(profileId)}` : pathname;
  if (pathname === "/") return profileId ? `/?scope=${encodeURIComponent(profileId)}` : "/";
  if (scopedModule === "dashboard") return profileId ? `/profiles/${encodeURIComponent(profileId)}/tracker/dashboard` : "/";
  if (scopedModule === "settings") return profileId ? `/profiles/${encodeURIComponent(profileId)}/tracker/settings` : "/settings";
  return profileId ? `/?scope=${encodeURIComponent(profileId)}` : "/";
}

export function scopedGlobalHref(href: string, profileId: string | null): string {
  if (!profileId || !["/", "/tasks", "/reports", "/tracker", "/opportunities"].includes(href)) return href;
  return `${href}?scope=${encodeURIComponent(profileId)}`;
}

/** Accept only the combined ledger's own view state as a return destination. */
export function safeCombinedLedgerReturn(module: CombinedLedgerModule, requested: string | undefined): string | undefined {
  if (!requested || requested.length > 1400) return undefined;
  const path = `/tracker/${module}`;
  if (requested === path) return path;
  if (!requested.startsWith(`${path}?`)) return undefined;
  const query = new URLSearchParams(requested.slice(path.length + 1));
  const allowed = new Set(["profile", "q", "sort", "desc", "page", "size", "warning", "cellReturn", "sy", "sx", "layoutReturn", ...combinedLedgerFilters[module].map(filter => `f_${filter.key}`)]);
  if ([...query.keys()].some(key => !allowed.has(key) || query.getAll(key).length !== 1 || (query.get(key)?.length ?? 0) > 200)) return undefined;
  const profile = query.get("profile");
  if (profile && !/^[A-Za-z0-9_-]{1,120}$/.test(profile)) return undefined;
  const sort = query.get("sort");
  if (sort && !/^[A-Za-z][A-Za-z0-9_]{0,50}$/.test(sort)) return undefined;
  if (query.has("desc") && query.get("desc") !== "1") return undefined;
  for (const key of ["page", "size"]) if (query.has(key) && !/^[0-9]{1,4}$/.test(query.get(key) ?? "")) return undefined;
  if (query.has("warning") && !/^[A-Za-z0-9_%.-]{1,120}::[A-Za-z0-9_%.-]{1,120}$/.test(query.get("warning") ?? "")) return undefined;
  if (query.has("cellReturn") && !/^[A-Za-z0-9_%.-]{1,120}::[A-Za-z0-9_%.-]{1,120}\|[A-Za-z][A-Za-z0-9_]{0,50}$/.test(query.get("cellReturn") ?? "")) return undefined;
  if (query.has("layoutReturn") && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(query.get("layoutReturn") ?? "")) return undefined;
  for (const key of ["sy", "sx"]) if (query.has(key) && !/^[0-9]{1,7}$/.test(query.get(key) ?? "")) return undefined;
  return `${path}?${query.toString()}`;
}
