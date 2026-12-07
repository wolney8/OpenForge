"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { DesignLabSelect } from "@/components/design-lab-select";
import { DesignOfferDetailsCellFields } from "@/components/design-offer-details-cell-fields";
import { DesignRunnerRaceCellFields } from "@/components/design-runner-race-cell-fields";
import { DesignLedgerSearch } from "@/components/design-ledger-search";
import { DesignLedgerMobileRows, DesignLedgerNarrowToggle, DesignLedgerScreen, DesignLedgerToolbar, DesignLedgerToolbarAction, DesignLedgerPrimaryAction, DesignLedgerPagination, DesignLedgerRowAction, DesignPageHead, designLedgerClasses, designPageHeadClasses, type DesignLedgerDetailRow } from "@/components/design-ledger-screen";
import { CombinedLedgerCell } from "@/components/combined-ledger-cell";
import { LedgerTableScroll } from "@/components/ledger-table-scroll";
import { highestLedgerWarningTone, LedgerWarningDetailsRow, LedgerWarningTrigger } from "@/components/ledger-row-warnings";
import { ledgerWarningPresentation } from "@/lib/ledger-warning-target";
import { LedgerFloatingCellEditor, useLedgerCellEditor } from "@/components/ledger-floating-cell-editor";
import { SearchableCombobox, type OptionListMode } from "@/components/selection-controls";
import { designFloatingCellInputClass } from "@/components/design-lab-floating-cell-editor";
import labStyles from "@/components/design-lab-connected.module.css";
import { TrackerRangeCard } from "@/components/tracker-range-card";
import { apiBaseUrl } from "@/lib/api";
import { LabLedgerMenu } from "@/components/design-lab-ledger-controls";
import controlStyles from "@/components/design-lab-ledger-controls.module.css";
import { LedgerColumnOrderControls, LedgerSavedViewActions, ledgerOrderedColumns, ledgerSnapshot, reconcileLedgerOrder, useLedgerSavedView } from "@/components/ledger-saved-view";
import { isWithinLedgerRange, ledgerRangeAnchor } from "@/lib/ledger-range-anchor";
import { ledgerDateSortValue } from "@/lib/ledger-compact-date";
import { resolveDateRange, type DatePreset } from "@/lib/tracker-summary";
import { saveFundManagerSelectedRange } from "@/lib/tracker-settings-client";
import { commitOwnedAccessChannels, commitOwnedRunnerRace, commitOwnedScalar, commitOwnedSportsbookPlanning, ownedAccessChannelsEditable, ownedScalarField } from "@/lib/ledger-scalar-command";
import { canInlineSportsbookField } from "@/components/sportsbook-workflow-first-shell";
import { commitRoutineCumulativeLay, routineLayEligibility, type RoutineLay } from "@/lib/sportsbook-cumulative-lay";
import { DesignCumulativeLayCellFields } from "@/components/design-bet-workbench-presentation";
import { stageSportsbookLayDraft } from "@/lib/sportsbook-lay-handoff";
import { fixtureTypeOptions, getAllowedBetTypesForOfferType, getOfferTypeOptions } from "@/lib/workbook-options";
import { accountAccessChannelOptions } from "@/lib/account-access-channels";
import { commitOwnedExtraPlaceTyped, extraPlaceBookmakerOptions, extraPlaceTypedCellEligibility, extraPlaceTypedSourceKey, type ExtraPlaceTypedColumn } from "@/lib/extra-place-typed-cell";
import { getNewSportsbookActivityAccountNamesByType, type AccountAuthorityRecord } from "@/lib/account-authorities";
import { toDateTimeLocalValue } from "@/lib/date-format";
import { useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";
import { useAuthoritativeSession } from "@/components/session-bootstrap-gate";
import { rememberLedgerWorkingLayout, takeLedgerWorkingLayout } from "@/lib/ledger-working-layout-return";
import { presentLedgerCell, type LedgerSourceRecord } from "@/lib/combined-ledger-source";
import { combinedLedgerFilters, combinedFilterOptions, combinedFilterValue, combinedIssueLabels, combinedIssueTone, combinedIssueWarnings, matchesCombinedLedgerFilters } from "@/lib/combined-ledger-filters";
import { activeLedgerStatusOption } from "@/lib/ledger-status-filter";
import type { MasterAccountCatalogue, MasterAccountCatalogueRecord } from "@/lib/bookmaker-catalogue";
import { ledgerColumnContracts, ledgerColumnWidths, ledgerSortableColumns, ledgerV2ActionColumnWidth } from "@/lib/ledger-column-contracts";
import { ledgerCellCapability, ledgerCellDecision } from "@/lib/ledger-cell-capabilities";
import { sportsbookCellReview } from "@/lib/sportsbook-cell-review";
import type { CombinedLedgerModule } from "@/lib/profile-scope";
import { trackerModuleDefinitions } from "@/lib/tracker-modules";

type Profile = { profile_id: string; display_name: string; status?: string };
type OwnedRecord = { profileId: string; profileName: string; recordId: string; data: LedgerSourceRecord };
type OwnedOpportunity = { profileId: string; profileName: string; opportunityKey: string; label: string; bookmaker: string; alreadyCreated: boolean; riskWarnings: string[] };
type ProfileRangeSettings = { custom_start_date: string; custom_end_date: string; range_back_days: number; range_forward_days: number };
const recordKeys: Record<CombinedLedgerModule, string> = {
  accounts: "account_id", "sportsbook-bets": "sportsbook_bet_id", "free-bets": "free_bet_id", "casino-offers": "casino_offer_id",
  "each-way-extra-places": "each_way_extra_place_id", "cash-adjustments": "cash_adjustment_id",
};
const addLabels: Record<CombinedLedgerModule, string> = {
  accounts: "Add Account", "sportsbook-bets": "Add Sportsbook Bet", "free-bets": "Add Free Bet",
  "casino-offers": "Add Casino Offer", "each-way-extra-places": "Add Extra Place", "cash-adjustments": "Add Cash Adjustment",
};

async function readProfilesInBatches<T>(profiles: Profile[], read: (profile: Profile) => Promise<T>): Promise<PromiseSettledResult<T>[]> {
  const results: PromiseSettledResult<T>[] = [];
  for (let index = 0; index < profiles.length; index += 4) {
    results.push(...await Promise.allSettled(profiles.slice(index, index + 4).map(read)));
  }
  return results;
}

const identity = (row: OwnedRecord) => `${encodeURIComponent(row.profileId)}::${encodeURIComponent(row.recordId)}`;

export function CombinedLedgerPage({ module }: { module: CombinedLedgerModule }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewer = useAuthoritativeSession()?.email ?? "";
  const [layoutReturnToken, setLayoutReturnToken] = useState("");
  const localProfile = searchParams.get("profile") ?? "all";
  const selectedFilters = useMemo(() => Object.fromEntries(combinedLedgerFilters[module].map(filter => [filter.key, searchParams.get(`f_${filter.key}`) ?? ""])), [module, searchParams]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [rows, setRows] = useState<OwnedRecord[]>([]);
  const [catalogue, setCatalogue] = useState<MasterAccountCatalogueRecord[]>([]);
  const [failedProfiles, setFailedProfiles] = useState<string[]>([]);
  const [rangeSettings, setRangeSettings] = useState<Map<string, ProfileRangeSettings>>(new Map());
  const [rangePreset, setRangePreset] = useState<DatePreset | null>(null);
  const [rangeLoading, setRangeLoading] = useState(module !== "accounts");
  const [rangeCustom, setRangeCustom] = useState<{ start: string | null; end: string | null }>({ start: null, end: null });
  const [rangeError, setRangeError] = useState("");
  const [rangeSaving, setRangeSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterReset, setFilterReset] = useState(false);
  const [filterNotice, setFilterNotice] = useState("");
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [sortKey, setSortKey] = useState(searchParams.get("sort") ?? "profile_name");
  const [sortDescending, setSortDescending] = useState(searchParams.get("desc") === "1");
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get("page")) || 1));
  const [pageSize, setPageSize] = useState([8, 16, 32].includes(Number(searchParams.get("size"))) ? Number(searchParams.get("size")) : 8);
  const [visibleColumnKeys, setVisibleColumnKeys] = useState(() => new Set(ledgerColumnContracts[module].map(column => column.key)));
  const [columnOrder, setColumnOrder] = useState(() => ledgerColumnContracts[module].map(column => column.key));
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(() => ({ ...ledgerColumnWidths[module] }));
  const [controlView, setControlView] = useState<"filters" | "columns" | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [creating, setCreating] = useState(searchParams.get("create") === "1");
  const [createMode, setCreateMode] = useState<"quick" | "full">(searchParams.get("entry") === "quick" ? "quick" : "full");
  const [newOwner, setNewOwner] = useState("");
  const [opportunities, setOpportunities] = useState<OwnedOpportunity[]>([]);
  const [opportunityFailures, setOpportunityFailures] = useState<string[]>([]);
  const [showOpportunities, setShowOpportunities] = useState(false);
  const readId = useRef(0);
  const opportunityReadId = useRef(0);
  const previousModule = useRef(module);
  const [refreshKey, setRefreshKey] = useState(0);
  const cellEditor = useLedgerCellEditor();
  const [activeCell, setActiveCell] = useState<{ row: OwnedRecord; column: string; original: string; sourceOriginal?: string; bookmakerOptions?: string[]; originalRace?: string; originalChannels?: string[]; routineLay?: RoutineLay; label: string } | null>(null);
  const [sportsbookDraft, setSportsbookDraft] = useState<{ offer_type: string; bet_type: string; fixture_type: string; match_strategy: string } | null>(null);
  const [cellDraft, setCellDraft] = useState("");
  const [raceDraft, setRaceDraft] = useState("");
  const [channelDraft, setChannelDraft] = useState<string[]>([]);
  const [channelMode, setChannelMode] = useState<OptionListMode>("CLOSED");
  const [cellError, setCellError] = useState("");
  const [cellPending, setCellPending] = useState(false);
  const [selectedRowIdentity, setSelectedRowIdentity] = useState<string | null>(null);
  const [expandedWarningIdentity, setExpandedWarningIdentity] = useState<string | null>(searchParams.get("warning"));
  const warningTriggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const returnScrollRestored = useRef(false);
  const cellSaving = useRef(false);
  const cellActivationRequest = useRef(0);
  const cashScalarOperation = useRef<{ row: string; column: string; value: string; key: string } | null>(null);
  const activeCellDirty = Boolean(activeCell && (cellDraft !== activeCell.original || activeCell.originalRace !== undefined && raceDraft !== activeCell.originalRace || activeCell.originalChannels !== undefined && JSON.stringify(channelDraft) !== JSON.stringify(activeCell.originalChannels) || sportsbookDraft && ["offer_details", "match_strategy"].includes(activeCell.column) && (activeCell.column === "offer_details" ? ["offer_type", "bet_type", "fixture_type"] : ["match_strategy"]).some(key => sportsbookDraft[key as keyof typeof sportsbookDraft] !== String(activeCell.row.data[key] ?? ""))));
  const confirmDiscardCell = useUnsavedChangesGuard(activeCellDirty, {
    message: "Discard the unsaved ledger field change?",
    onDiscard: () => { cellEditor.close(); setActiveCell(null); setSportsbookDraft(null); setCellDraft(""); setRaceDraft(""); setChannelDraft([]); setChannelMode("CLOSED"); setCellError(""); },
  });
  const savedView = useLedgerSavedView(module, null, () => ledgerSnapshot(
    module, columnOrder, columnWidths, visibleColumnKeys, selectedFilters,
    { key: sortKey, direction: sortDescending ? "desc" : "asc" }, search, localProfile,
  ), snapshot => {
    setColumnOrder(reconcileLedgerOrder(module, snapshot.columns.order));
    setColumnWidths({ ...ledgerColumnWidths[module], ...snapshot.columns.widths });
    setVisibleColumnKeys(new Set(ledgerColumnContracts[module].map(column => column.key).filter(key => !snapshot.columns.hidden.includes(key))));
    const params = new URLSearchParams(searchParams.toString());
    params.set("profile", snapshot.profile_filter || "all");
    params.set("q", snapshot.search);
    params.set("sort", snapshot.sort.key || "profile_name");
    params.set("desc", snapshot.sort.direction === "desc" ? "1" : "0");
    for (const filter of combinedLedgerFilters[module]) params.set(`f_${filter.key}`, snapshot.filters[filter.key] ?? "");
    params.set("page", "1");
    setSearch(snapshot.search); setSortKey(snapshot.sort.key || "profile_name");
    setSortDescending(snapshot.sort.direction === "desc"); setPage(1);
    setExpandedWarningIdentity(null); setSelectedRowIdentity(null);
    router.replace(`/tracker/${module}?${params.toString()}`);
  }, async () => {
    if (cellSaving.current || cellPending) return false;
    if (!activeCell) return true;
    if (!activeCellDirty) return false;
    return confirmDiscardCell();
  });
  const localProfileValid = localProfile === "all" || profiles.some(profile => profile.profile_id === localProfile);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setLayoutReturnToken(crypto.randomUUID()));
    return () => cancelAnimationFrame(frame);
  }, [module]);
  useEffect(() => {
    if (!layoutReturnToken || !viewer) return;
    rememberLedgerWorkingLayout(layoutReturnToken, viewer, module,
      ledgerSnapshot(module, columnOrder, columnWidths, visibleColumnKeys, {}, { key: "", direction: "asc" }, "").columns);
  }, [layoutReturnToken, viewer, module, columnOrder, columnWidths, visibleColumnKeys]);
  useEffect(() => {
    const token = searchParams.get("layoutReturn");
    if (!token || !viewer) return;
    const frame = requestAnimationFrame(() => {
      const columns = takeLedgerWorkingLayout(token, viewer, module);
      if (!columns) return;
      setColumnOrder(reconcileLedgerOrder(module, columns.order));
      setColumnWidths({ ...ledgerColumnWidths[module], ...columns.widths });
      setVisibleColumnKeys(new Set(ledgerColumnContracts[module].map(column => column.key).filter(key => !columns.hidden.includes(key))));
    });
    return () => cancelAnimationFrame(frame);
  }, [module, searchParams, viewer]);

  useEffect(() => {
    if (previousModule.current === module) return;
    previousModule.current = module;
    setVisibleColumnKeys(new Set(ledgerColumnContracts[module].map(column => column.key)));
    setColumnOrder(ledgerColumnContracts[module].map(column => column.key));
    setColumnWidths({ ...ledgerColumnWidths[module] });
    setSortKey("profile_name");
    setSortDescending(false);
    setPage(1);
    setCreating(false);
    setControlView(null);
  }, [module]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchParams.get("q") ?? "");
      setSortKey(searchParams.get("sort") ?? "profile_name");
      setSortDescending(searchParams.get("desc") === "1");
      setPage(Math.max(1, Number(searchParams.get("page")) || 1));
      setPageSize([8, 16, 32].includes(Number(searchParams.get("size"))) ? Number(searchParams.get("size")) : 8);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    void fetch(`${apiBaseUrl}/account-catalogue/source`, { cache: "no-store", credentials: "include" }).then(async response => {
      if (!response.ok) return;
      const source = await response.json() as MasterAccountCatalogue;
      if (active && Array.isArray(source.records)) setCatalogue(source.records);
    }).catch(() => { /* A failed brand read retains names without inventing catalogue identities. */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (module === "accounts") return;
    let active = true;
    const timer = window.setTimeout(() => { if (active) { setRangeLoading(true); setRangePreset(null); } }, 0);
    void fetch(`${apiBaseUrl}/fund-manager/preferences/selected-range`, { cache: "no-store", credentials: "include" }).then(async response => {
      if (!response.ok) throw new Error("Selected Range could not be loaded; combined rows are unfiltered by date.");
      const value = await response.json() as { selected_range_preset: DatePreset; selected_range_custom_start: string | null; selected_range_custom_end: string | null };
      if (active) { setRangePreset(value.selected_range_preset); setRangeCustom({ start: value.selected_range_custom_start, end: value.selected_range_custom_end }); setRangeError(""); }
    }).catch(error => { if (active) setRangeError(error instanceof Error ? error.message : "Selected Range is unavailable; combined rows are unfiltered by date."); }).finally(() => { if (active) setRangeLoading(false); });
    return () => { active = false; window.clearTimeout(timer); };
  }, [module]);

  useEffect(() => {
    if (!loading && !localProfileValid) {
      const timer = window.setTimeout(() => {
        setFilterReset(true);
        router.replace(`/tracker/${module}`);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [loading, localProfileValid, module, router]);

  useEffect(() => {
    const sync = () => setShowOpportunities(window.location.hash === "#profile-opportunities");
    sync(); window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    const current = ++readId.current;
    const run = async () => {
      setLoading(true); setError(""); setRows([]); setFailedProfiles([]); setRangeSettings(new Map());
      try {
        const profileResponse = await fetch(`${apiBaseUrl}/profiles`, { cache: "no-store", credentials: "include" });
        if (!profileResponse.ok) throw new Error("Authorised Profiles could not be loaded.");
        const authorised = (await profileResponse.json() as Profile[]).filter(profile => (profile.status ?? "active").toLowerCase() !== "archived");
        if (current !== readId.current) return;
        setProfiles(authorised);
        const results = await readProfilesInBatches(authorised, async profile => {
          const response = await fetch(`${apiBaseUrl}/profiles/${encodeURIComponent(profile.profile_id)}/${module}`, { cache: "no-store", credentials: "include" });
          if (!response.ok) throw new Error(profile.display_name);
          const records = await response.json() as LedgerSourceRecord[];
          if (!Array.isArray(records)) throw new Error(profile.display_name);
          let settings: ProfileRangeSettings | null = null;
          if (module !== "accounts") {
            const settingsResponse = await fetch(`${apiBaseUrl}/profiles/${encodeURIComponent(profile.profile_id)}/tracker-settings`, { cache: "no-store", credentials: "include" });
            if (!settingsResponse.ok) throw new Error(profile.display_name);
            settings = await settingsResponse.json() as ProfileRangeSettings;
          }
          return { settings, records: records.map(data => {
            const id = data[recordKeys[module]];
            if (typeof id !== "string" || !id || data.profile_id !== profile.profile_id) throw new Error(profile.display_name);
            return { profileId: profile.profile_id, profileName: profile.display_name, recordId: id, data } satisfies OwnedRecord;
          }) };
        });
        if (current !== readId.current) return;
        setRows(results.flatMap(result => result.status === "fulfilled" ? result.value.records : []));
        setRangeSettings(new Map(results.flatMap((result, index) => result.status === "fulfilled" && result.value.settings ? [[authorised[index].profile_id, result.value.settings] as const] : [])));
        setFailedProfiles(results.flatMap((result, index) => result.status === "rejected" ? [authorised[index].display_name] : []));
      } catch (cause) {
        if (current === readId.current) setError(cause instanceof Error ? cause.message : "Combined ledger could not be loaded.");
      } finally { if (current === readId.current) setLoading(false); }
    };
    void run();
    return () => { readId.current += 1; };
  }, [module, refreshKey]);

  useEffect(() => {
    if (module !== "accounts" || !profiles.length) return;
    const current = ++opportunityReadId.current;
    const run = async () => {
      const results = await readProfilesInBatches(profiles, async profile => {
        const response = await fetch(`${apiBaseUrl}/fund-manager/common-bet-combos/profile-opportunities/${encodeURIComponent(profile.profile_id)}`, { cache: "no-store", credentials: "include" });
        if (!response.ok) throw new Error(profile.display_name);
        const values = await response.json() as Array<{ opportunity_key: string; label: string; bookmaker: string; already_created: boolean; risk_warnings: string[] }>;
        if (!Array.isArray(values)) throw new Error(profile.display_name);
        return values.map(value => ({ profileId: profile.profile_id, profileName: profile.display_name, opportunityKey: value.opportunity_key, label: value.label, bookmaker: value.bookmaker, alreadyCreated: value.already_created, riskWarnings: value.risk_warnings ?? [] }));
      });
      if (current !== opportunityReadId.current) return;
      setOpportunities(results.flatMap(result => result.status === "fulfilled" ? result.value : []));
      setOpportunityFailures(results.flatMap((result, index) => result.status === "rejected" ? [profiles[index].display_name] : []));
    };
    void run();
    return () => { opportunityReadId.current += 1; };
  }, [module, profiles, refreshKey]);

  const startColumnResize = (event: React.MouseEvent<HTMLSpanElement>, key: string) => {
    event.preventDefault(); event.stopPropagation();
    const start = event.clientX;
    const width = columnWidths[key] ?? ledgerColumnWidths[module][key];
    const move = (next: MouseEvent) => setColumnWidths(current => ({ ...current, [key]: Math.max(96, Math.min(2000, Math.round(width + next.clientX - start))) }));
    const stop = () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", stop); };
    window.addEventListener("mousemove", move); window.addEventListener("mouseup", stop);
  };
  const nativeColumns = ledgerColumnContracts[module];
  const tableColumns = ledgerOrderedColumns(nativeColumns.filter(column => visibleColumnKeys.has(column.key)), columnOrder);
  const toggleSort = (key: string) => { if (sortKey === key) setSortDescending(value => !value); else { setSortKey(key); setSortDescending(false); } setPage(1); };
  const dateSortKey = sortKey === "date" && module === "each-way-extra-places" ? "placed_at" : sortKey;
  const isDateSort = ["date_settled", "date_settling", "expiry_datetime", "adjustment_date", "last_balance_update", "date"].includes(sortKey);
  const visible = useMemo(() => rows.filter(row => {
    if (localProfileValid && localProfile !== "all" && row.profileId !== localProfile) return false;
    if (module !== "accounts" && rangePreset) {
      const settings = rangeSettings.get(row.profileId);
      if (!settings) return false;
      const range = resolveDateRange({ preset: rangePreset, customStart: settings.custom_start_date, customEnd: settings.custom_end_date, rangeBackDays: settings.range_back_days, rangeForwardDays: settings.range_forward_days });
      const inRange = isWithinLedgerRange(ledgerRangeAnchor(module, row.data), range);
      const retainedIssue = module === "each-way-extra-places" && (combinedIssueLabels(module, row.data)?.length ?? 0) > 0;
      if (!inRange && !retainedIssue) return false;
    }
    if (!matchesCombinedLedgerFilters(module, row.data, selectedFilters)) return false;
    const searchable = [row.profileName, row.recordId, ...ledgerColumnContracts[module].filter(column => column.key !== "actions").map(column => presentLedgerCell(module, row.data, column.key).text)];
    return !search || searchable.some(value => value.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  }).sort((a, b) => {
    const leftCell = sortKey === "profile_name" ? null : presentLedgerCell(module, a.data, sortKey);
    const rightCell = sortKey === "profile_name" ? null : presentLedgerCell(module, b.data, sortKey);
    const left = leftCell?.text ?? a.profileName;
    const right = rightCell?.text ?? b.profileName;
    const comparison = isDateSort
      ? (() => {
          const leftDate = String(a.data[dateSortKey] ?? "");
          const rightDate = String(b.data[dateSortKey] ?? "");
          const leftTime = ledgerDateSortValue(leftDate);
          const rightTime = ledgerDateSortValue(rightDate);
          return leftTime !== null && rightTime !== null
            ? leftTime - rightTime
            : leftDate.localeCompare(rightDate);
        })()
      : leftCell?.money != null && rightCell?.money != null
        ? leftCell.money - rightCell.money
        : left.localeCompare(right, undefined, { numeric: true });
    return (sortDescending ? -comparison : comparison) || a.profileId.localeCompare(b.profileId) || a.recordId.localeCompare(b.recordId);
  }), [rows, localProfile, localProfileValid, search, module, sortKey, sortDescending, selectedFilters, rangePreset, rangeSettings, dateSortKey, isDateSort]);
  const count = Math.max(1, Math.ceil(visible.length / pageSize));
  const current = Math.min(page, count);
  const paginated = visible.slice((current - 1) * pageSize, current * pageSize);
  const selectedRow = paginated.find(row => identity(row) === selectedRowIdentity);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (selectedRowIdentity && !paginated.some(row => identity(row) === selectedRowIdentity)) setSelectedRowIdentity(null);
      if (!loading && expandedWarningIdentity && !paginated.some(row => identity(row) === expandedWarningIdentity)) setExpandedWarningIdentity(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [paginated, selectedRowIdentity, expandedWarningIdentity, loading]);
  const returnQuery = new URLSearchParams();
  if (localProfile !== "all") returnQuery.set("profile", localProfile);
  if (search) returnQuery.set("q", search);
  if (sortKey !== "profile_name") returnQuery.set("sort", sortKey);
  if (sortDescending) returnQuery.set("desc", "1");
  if (current > 1) returnQuery.set("page", String(current));
  if (pageSize !== 8) returnQuery.set("size", String(pageSize));
  for (const filter of combinedLedgerFilters[module]) if (selectedFilters[filter.key]) returnQuery.set(`f_${filter.key}`, selectedFilters[filter.key]);
  const workbenchReturnQuery = new URLSearchParams(returnQuery);
  if (layoutReturnToken) workbenchReturnQuery.set("layoutReturn", layoutReturnToken);
  const returnPath = `/tracker/${module}${workbenchReturnQuery.size ? `?${workbenchReturnQuery.toString()}` : ""}`;
  const rowHref = (row: OwnedRecord, warning?: string, cellReview?: { column: string; label: string }) => {
    const returnWithWarning = new URLSearchParams(workbenchReturnQuery);
    if (warning || cellReview) {
      if (warning) returnWithWarning.set("warning", identity(row));
      if (cellReview) returnWithWarning.set("cellReturn", `${identity(row)}|${cellReview.column}`);
      returnWithWarning.set("sy", String(Math.round(window.scrollY)));
      const scroll = document.querySelector<HTMLElement>(`[data-pd-id="combined.${module}.table-scroll"]`);
      if (scroll) returnWithWarning.set("sx", String(Math.round(scroll.scrollLeft)));
    }
    const destination = warning || cellReview ? `/tracker/${module}?${returnWithWarning.toString()}` : returnPath;
    const reviewLabel = warning ?? cellReview?.label;
    return `/profiles/${encodeURIComponent(row.profileId)}/tracker/${module}?record=${encodeURIComponent(row.recordId)}&returnTo=${encodeURIComponent(destination)}${reviewLabel ? `&reviewWarning=${encodeURIComponent(reviewLabel)}` : ""}`;
  };
  useEffect(() => {
    if (loading || returnScrollRestored.current || !(searchParams.get("warning") || searchParams.get("cellReturn"))) return;
    returnScrollRestored.current = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const scroll = document.querySelector<HTMLElement>(`[data-pd-id="combined.${module}.table-scroll"]`);
      if (scroll) scroll.scrollLeft = Number(searchParams.get("sx") || 0);
      window.scrollTo({ top: Number(searchParams.get("sy") || 0), behavior: "instant" });
      const cellReturn = searchParams.get("cellReturn");
      const returnedCell = cellReturn ? [...document.querySelectorAll<HTMLElement>(`[data-pd-id="combined.${module}.table-scroll"] td[data-ledger-row][data-ledger-column]`)].find(cell => `${cell.dataset.ledgerRow}|${cell.dataset.ledgerColumn}` === cellReturn) : null;
      const returnedTrigger = returnedCell ?? warningTriggerRefs.current[searchParams.get("warning") || ""];
      (returnedTrigger ?? document.querySelector<HTMLElement>(`[data-pd-id="combined.${module}.warning-return-missing"]`))?.focus({ preventScroll: true });
    }));
  }, [loading, module, searchParams]);
  const blockedCellReview = (row: OwnedRecord, column: string) => {
    const capability = ledgerCellCapability(module, column);
    const field = ownedScalarField(module, column, row.data);
    const runnerRace = module === "each-way-extra-places" && column === "runner" && capability.authority === "native-composite";
    const accountChannels = module === "accounts" && column === "channel" && Array.isArray(row.data.access_channels) && ownedAccessChannelsEditable(row.data);
    const typedExtraPlace = module === "each-way-extra-places" && (["date", "bookmaker", "stake"] as string[]).includes(column) && !extraPlaceTypedCellEligibility(row.data, column);
    const typedExpiry = (module === "free-bets" || module === "casino-offers") && column === "expiry_datetime" && Boolean(field);
    const typedSportsbook = module === "sportsbook-bets" && ["bookmaker", "date_settled"].includes(column) && Boolean(field);
    const sportsbookPlanning = module === "sportsbook-bets" && ["offer_details", "match_strategy"].includes(column) && canInlineSportsbookField(row.data as Parameters<typeof canInlineSportsbookField>[0], column);
    const routineLay = module === "sportsbook-bets" && column === "lay_status" ? routineLayEligibility(row.data).value : null;
    if (accountChannels || typedExtraPlace || typedExpiry || typedSportsbook || sportsbookPlanning || routineLay || (runnerRace || capability.authority === "scalar") && field) return null;
    const sportsbookReview = module === "sportsbook-bets" && (column === "back_bet_status" || column === "status")
      ? sportsbookCellReview(column, row.data, row.profileName, row.recordId)
      : null;
    return {
      ...(sportsbookReview ?? {
        reason: `${column === "profile_name" ? "Profile" : nativeColumns.find(entry => entry.key === column)?.label ?? column}: ${ledgerCellDecision(module, column, row.data, false).reason}`,
      }),
      onReview: () => router.push(sportsbookReview
        ? rowHref(row, undefined, { column, label: column === "back_bet_status"
          ? sportsbookReview.stage === "placement" ? "Back placement review" : "Protected status review"
          : String(row.data.status) === "Placed" && String(row.data.result) === "Pending" ? "Outcome Needed" : "Status review" })
        : rowHref(row)),
    };
  };
  const activateCell = async (row: OwnedRecord, column: string, anchor: HTMLElement) => {
    const request = ++cellActivationRequest.current;
    setError("");
    const capability = ledgerCellCapability(module, column);
    const field = ownedScalarField(module, column, row.data);
    const runnerRace = module === "each-way-extra-places" && column === "runner" && capability.authority === "native-composite";
    const accountChannels = module === "accounts" && column === "channel" && Array.isArray(row.data.access_channels) && ownedAccessChannelsEditable(row.data);
    const typedExtraPlace = module === "each-way-extra-places" && (["date", "bookmaker", "stake"] as string[]).includes(column) && !extraPlaceTypedCellEligibility(row.data, column);
    const typedExpiry = (module === "free-bets" || module === "casino-offers") && column === "expiry_datetime" && Boolean(field);
    const typedSportsbook = module === "sportsbook-bets" && ["bookmaker", "date_settled"].includes(column) && Boolean(field);
    const sportsbookPlanning = module === "sportsbook-bets" && ["offer_details", "match_strategy"].includes(column) && canInlineSportsbookField(row.data as Parameters<typeof canInlineSportsbookField>[0], column);
    const routineLay = module === "sportsbook-bets" && column === "lay_status" ? routineLayEligibility(row.data).value : null;
    if (!accountChannels && !typedExtraPlace && !typedExpiry && !typedSportsbook && !sportsbookPlanning && !routineLay && ((!runnerRace && capability.authority !== "scalar") || !field)) return;
    let bookmakerOptions: string[] | undefined;
    if ((typedExtraPlace || typedSportsbook) && column === "bookmaker") {
      try {
        const response = await fetch(`${apiBaseUrl}/profiles/${encodeURIComponent(row.profileId)}/accounts`, { cache: "no-store", credentials: "include" });
        if (!response.ok) throw new Error("Authorised bookmaker options could not be loaded.");
        const accounts = await response.json() as AccountAuthorityRecord[];
        bookmakerOptions = typedSportsbook
          ? [...new Set([...getNewSportsbookActivityAccountNamesByType(accounts, "Bookie"), String(row.data.bookmaker ?? "")].filter(Boolean))]
          : extraPlaceBookmakerOptions(accounts, row.data);
      } catch (cause) { if (request === cellActivationRequest.current) setError(cause instanceof Error ? cause.message : "Authorised bookmaker options could not be loaded."); return; }
      if (request !== cellActivationRequest.current || !anchor.isConnected) return;
    }
    cashScalarOperation.current = null;
    const sourceOriginal = typedExtraPlace ? String(row.data[extraPlaceTypedSourceKey(column as ExtraPlaceTypedColumn)] ?? "") : typedExpiry || typedSportsbook ? String(row.data[column] ?? "") : undefined;
    const original = routineLay ? routineLay.matched.toFixed(2) : typedExtraPlace ? column === "date" ? toDateTimeLocalValue(sourceOriginal ?? "") : sourceOriginal ?? "" : typedExpiry || typedSportsbook && column === "date_settled" ? toDateTimeLocalValue(sourceOriginal ?? "") : String(row.data[column] ?? "");
    const originalChannels = accountChannels && Array.isArray(row.data.access_channels) ? row.data.access_channels as string[] : undefined;
    setActiveCell({ row, column, original, sourceOriginal, bookmakerOptions, routineLay: routineLay ?? undefined, originalRace: runnerRace ? String(row.data.race ?? "") : undefined, originalChannels, label: routineLay ? "Matched so far" : sportsbookPlanning ? column === "offer_details" ? "Offer details" : "Strategy" : accountChannels ? "Access channels" : runnerRace ? "Runner / Race" : typedExtraPlace ? { date: "Date / time", bookmaker: "Bookmaker", stake: "E/W Stake" }[column]! : field!.label });
    setSportsbookDraft(sportsbookPlanning ? { offer_type: String(row.data.offer_type ?? ""), bet_type: String(row.data.bet_type ?? ""), fixture_type: String(row.data.fixture_type ?? ""), match_strategy: String(row.data.match_strategy ?? "") } : null);
    setCellDraft(original); setRaceDraft(runnerRace ? String(row.data.race ?? "") : ""); setChannelDraft(originalChannels ?? []); setChannelMode("CLOSED"); setCellError("");
    cellEditor.start(column, anchor);
  };
  const saveCell = async (): Promise<boolean> => {
    if (!activeCell || cellSaving.current) return false;
    cellSaving.current = true; setCellPending(true); setCellError("");
    try {
      const operationRow = identity(activeCell.row);
      if (module === "cash-adjustments" && (!cashScalarOperation.current || cashScalarOperation.current.row !== operationRow || cashScalarOperation.current.column !== activeCell.column || cashScalarOperation.current.value !== cellDraft)) {
        cashScalarOperation.current = { row: operationRow, column: activeCell.column, value: cellDraft, key: crypto.randomUUID() };
      }
      const confirmed = module === "sportsbook-bets" && activeCell.routineLay
        ? await commitRoutineCumulativeLay({ profileId: activeCell.row.profileId, recordId: activeCell.row.recordId, expectedUpdatedAt: String(activeCell.row.data.updated_at ?? ""), cumulative: cellDraft })
        : module === "sportsbook-bets" && sportsbookDraft && ["offer_details", "match_strategy"].includes(activeCell.column)
        ? await commitOwnedSportsbookPlanning({ profileId: activeCell.row.profileId, recordId: activeCell.row.recordId, column: activeCell.column as "offer_details" | "match_strategy", expected: { offer_type: String(activeCell.row.data.offer_type ?? ""), bet_type: String(activeCell.row.data.bet_type ?? ""), fixture_type: String(activeCell.row.data.fixture_type ?? ""), match_strategy: String(activeCell.row.data.match_strategy ?? "") }, proposal: sportsbookDraft })
        : module === "each-way-extra-places" && activeCell.sourceOriginal !== undefined
        ? await commitOwnedExtraPlaceTyped({ profileId: activeCell.row.profileId, recordId: activeCell.row.recordId, column: activeCell.column as ExtraPlaceTypedColumn, expected: activeCell.sourceOriginal, value: cellDraft, bookmakerOptions: activeCell.bookmakerOptions })
        : activeCell.originalChannels !== undefined
        ? await commitOwnedAccessChannels({ profileId: activeCell.row.profileId, recordId: activeCell.row.recordId, expected: activeCell.originalChannels, values: channelDraft })
        : activeCell.originalRace !== undefined
          ? await commitOwnedRunnerRace({ profileId: activeCell.row.profileId, recordId: activeCell.row.recordId, expectedRunner: activeCell.original, expectedRace: activeCell.originalRace, runner: cellDraft, race: raceDraft })
          : await commitOwnedScalar({ module, profileId: activeCell.row.profileId, recordId: activeCell.row.recordId, column: activeCell.column, expected: activeCell.sourceOriginal ?? activeCell.original, value: cellDraft, operationId: cashScalarOperation.current?.key });
      setRows(current => current.map(row => identity(row) === identity(activeCell.row) ? { ...row, data: confirmed } : row));
      cashScalarOperation.current = null;
      cellEditor.close(); setActiveCell(null); setSportsbookDraft(null); setCellDraft(""); setRaceDraft(""); setChannelDraft([]); setChannelMode("CLOSED");
      return true;
    } catch (cause) {
      setCellError(cause instanceof Error ? cause.message : "The field was not saved. Your draft is retained.");
      return false;
    } finally { cellSaving.current = false; setCellPending(false); }
  };
  const detailRows: DesignLedgerDetailRow[] = paginated.map(row => ({
    id: identity(row), title: presentLedgerCell(module, row.data, nativeColumns[1]?.key ?? recordKeys[module]).text, subtitle: `${row.profileName} · ${row.recordId}`,
    status: presentLedgerCell(module, row.data, "status").text, fields: nativeColumns.filter(column => column.key !== "actions").map(column => ({ key: column.key, label: column.label, value: <CombinedLedgerCell catalogue={catalogue} cell={presentLedgerCell(module, row.data, column.key)} column={column.key} module={module} row={row.data} /> })),
    onOpen: () => router.push(rowHref(row)),
  }));
  const setLocalProfile = async (value: string) => {
    if (!(await confirmDiscardCell())) return;
    setPage(1);
    const query = new URLSearchParams(returnQuery);
    query.delete("page");
    if (value === "all") query.delete("profile"); else query.set("profile", value);
    const reset: string[] = [];
    for (const filter of combinedLedgerFilters[module]) {
      const selected = query.get(`f_${filter.key}`);
      if (selected && !rows.some(row => (value === "all" || row.profileId === value) && (filter.key === "issue_type" ? (selected === "All issues" ? (combinedIssueLabels(module, row.data)?.length ?? 0) > 0 : combinedIssueLabels(module, row.data)?.includes(selected)) : combinedFilterValue(module, row.data, filter.key) === selected))) {
        query.delete(`f_${filter.key}`);
        reset.push(filter.label);
      }
    }
    setFilterNotice(reset.length ? `Filters unavailable in this Profile were reset: ${reset.join(", ")}.` : "");
    router.push(`/tracker/${module}${query.size ? `?${query.toString()}` : ""}`);
  };
  const setFilter = (key: string, value: string) => { const query = new URLSearchParams(returnQuery); query.delete("page"); if (value) query.set(`f_${key}`, value); else query.delete(`f_${key}`); router.push(`/tracker/${module}${query.size ? `?${query.toString()}` : ""}`); setPage(1); };
  const clearFilters = () => { const query = new URLSearchParams(returnQuery); for (const filter of combinedLedgerFilters[module]) query.delete(`f_${filter.key}`); query.delete("q"); query.delete("page"); setSearch(""); setPage(1); router.push(`/tracker/${module}${query.size ? `?${query.toString()}` : ""}`); };
  const profileOptions = [{ value: "all", label: "All Profiles" }, ...profiles.map(profile => ({ value: profile.profile_id, label: profile.display_name }))];
  const label = module === "each-way-extra-places" ? "Extra Place" : trackerModuleDefinitions[module].title;
  const statusFilter = combinedLedgerFilters[module].find(filter => filter.key === "status" || module === "cash-adjustments" && filter.key === "calculation_state");
  const chooseOwnerForAdd = (mode: "quick" | "full") => { setCreating(true); setCreateMode(mode); setNewOwner(localProfile !== "all" && localProfileValid ? localProfile : ""); };
  const changeRange = async (preset: DatePreset) => {
    if (rangeSaving || preset === rangePreset) return;
    if (preset === "Custom" && (!rangeCustom.start || !rangeCustom.end)) { setRangeError("Set a custom date range in Reports before selecting it here."); return; }
    setRangeSaving(true); setRangeError("");
    try { const saved = await saveFundManagerSelectedRange(preset, rangeCustom.start, rangeCustom.end); setRangePreset(saved.selected_range_preset as DatePreset); }
    catch { setRangeError("Selected Range could not be saved. The previous range remains active."); }
    finally { setRangeSaving(false); }
  };

  const controlPanelContent = controlView ? <div className={controlStyles.nativePanel} data-pd-id={`combined.${module}.control-panel`} data-pd-overlay-child>
        {controlView === "filters" ? <><div className="form-grid">{combinedLedgerFilters[module].filter(filter => filter.key !== statusFilter?.key).map(filter => <DesignLabSelect compact dataPdId={`combined.${module}.filter.${filter.key}`} key={filter.key} label={filter.label} onChange={value => setFilter(filter.key, value)} options={[{ value: "", label: `All ${filter.label.toLowerCase()}` }, ...combinedFilterOptions(module, rows.filter(row => localProfile === "all" || row.profileId === localProfile).map(row => row.data), filter.key).map(value => ({ value, label: value }))]} value={selectedFilters[filter.key]} />)}<DesignLabSelect compact dataPdId={`combined.${module}.sort`} label="Sort ledger" onChange={value => { setSortKey(value); setPage(1); }} options={[{ value: "profile_name", label: "Profile" }, ...nativeColumns.filter(column => column.key !== "actions").map(column => ({ value: column.key, label: column.label }))]} value={sortKey} /></div><div className={designLedgerClasses.actionRow}><button aria-label={sortDescending ? "Sort ascending" : "Sort descending"} className="button-link" data-pd-id={`combined.${module}.sort-direction`} onClick={() => setSortDescending(value => !value)} type="button"><span aria-hidden="true" className="material-symbols-outlined">{sortDescending ? "arrow_downward" : "arrow_upward"}</span>{sortDescending ? "Descending" : "Ascending"}</button><DesignLedgerToolbarAction dataPdId={`combined.${module}.clear-filters`} onClick={clearFilters}>Clear Filters</DesignLedgerToolbarAction></div></> : <LedgerColumnOrderControls module={module} order={columnOrder} onChange={setColumnOrder} presentation={{ isVisible: key => visibleColumnKeys.has(key), onToggleVisibility: key => setVisibleColumnKeys(previous => { const next = new Set(previous); if (next.has(key)) next.delete(key); else next.add(key); return next; }), widthOf: key => columnWidths[key] ?? ledgerColumnWidths[module][key], onWidthChange: (key, width) => setColumnWidths(current => ({ ...current, [key]: width })), onRestore: () => { setVisibleColumnKeys(new Set(nativeColumns.map(column => column.key))); setColumnOrder(nativeColumns.map(column => column.key)); setColumnWidths({ ...ledgerColumnWidths[module] }); }, restoreId: `combined.${module}.restore-columns` }} />}
      </div> : null;

  return <main className="page-shell stack sportsbook-page-shell ledger-v2-page" data-pd-id={`combined.${module}.page`}>
    <DesignPageHead><div><h1>{label}</h1></div>{module !== "accounts" && rangePreset ? <div className={designPageHeadClasses.actions}><TrackerRangeCard activePreset={rangePreset} isSaving={rangeSaving} onPresetChange={preset => void changeRange(preset)} rangeContext={{ "sportsbook-bets": "Settled date, then creation date; each Profile's custom window applies.", "free-bets": "Settled date, then recorded expiry, then creation date; each Profile's custom window applies.", "casino-offers": "Settlement date, then start date, then expiry; each Profile's custom window applies.", "each-way-extra-places": "Placement date; unresolved issues outside the range remain visible.", "cash-adjustments": "Adjustment date; each Profile's custom window applies." }[module]} visualV2 /></div> : null}</DesignPageHead>
    {module !== "accounts" && rangeError ? <p role="alert">{rangeError}</p> : null}
    {module === "accounts" && showOpportunities ? <DesignLedgerScreen dataPdId="combined.opportunities" description="Profile-owned opportunities. Availability and actions remain specific to each Profile." title="Opportunities">
      {opportunityFailures.length ? <p role="alert">Partial read: opportunities for {opportunityFailures.join(", ")} could not be loaded.</p> : null}
      <div className="stack">{opportunities.filter(item => localProfile === "all" || item.profileId === localProfile).map(item => <article className="content-subpanel" key={`${item.profileId}:${item.opportunityKey}`}><strong>{item.label}</strong><p>{item.profileName} · {item.bookmaker} · {item.alreadyCreated ? "Already created" : "Available for review"}</p>{item.riskWarnings.length ? <p>{item.riskWarnings.join(" · ")}</p> : null}<Link href={`/profiles/${encodeURIComponent(item.profileId)}/tracker/accounts#profile-opportunities`}>Open Profile opportunity</Link></article>)}</div>
    </DesignLedgerScreen> : null}
    <DesignLedgerScreen dataPdId={`combined.${module}.design-screen`} description={`${visible.length} of ${rows.length} rows · ${localProfile === "all" ? `${profiles.length} authorised Profiles` : profiles.find(profile => profile.profile_id === localProfile)?.display_name ?? "Selected Profile"} · ${search || Object.values(selectedFilters).some(Boolean) ? "Filters active" : "No filters"}`} title={label} actions={<div className={designLedgerClasses.actionRow}>
      {module === "sportsbook-bets" ? <DesignLedgerToolbarAction dataPdId={`combined.${module}.quick-capture`} onClick={() => chooseOwnerForAdd("quick")}>Quick Capture</DesignLedgerToolbarAction> : null}
      <DesignLedgerToolbarAction dataPdId={`combined.${module}.open-selected`} disabled={!selectedRow} onClick={() => { if (selectedRow) router.push(rowHref(selectedRow)); }} title={!selectedRow ? "Select a record in this ledger first" : undefined}>Open {module === "sportsbook-bets" ? "Bet " : ""}Workbench</DesignLedgerToolbarAction>
      <DesignLedgerPrimaryAction dataPdId={`combined.${module}.add`} onClick={() => chooseOwnerForAdd("full")}>{module === "sportsbook-bets" ? "New Sportsbook Bet" : addLabels[module]}</DesignLedgerPrimaryAction>
    </div>}>
      <DesignLedgerToolbar ariaLabel={`${label} controls`} dataPdId={`combined.${module}.toolbar`}>
        <DesignLedgerSearch dataPdId={`combined.${module}.search`} label={`Search ${label}`} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Search This Ledger" value={search} />
        {statusFilter ? <DesignLabSelect compact dataPdId={`combined.${module}.status-filter`} label={statusFilter.key === "status" ? "Status Filter" : "Calculation state"} onChange={value => setFilter(statusFilter.key, value)} options={[{ value: "", label: statusFilter.key === "status" ? "All statuses" : "All states" }, ...activeLedgerStatusOption(module), ...combinedFilterOptions(module, rows.filter(row => localProfile === "all" || row.profileId === localProfile).map(row => row.data), statusFilter.key).map(value => ({ value, label: value }))]} value={selectedFilters[statusFilter.key] ?? ""} /> : null}
        <DesignLabSelect compact dataPdId={`combined.${module}.profile-filter`} label="Filter ledger by Profile" onChange={setLocalProfile} options={profileOptions} value={profileOptions.some(option => option.value === localProfile) ? localProfile : "all"} />
        <LabLedgerMenu active={controlView} dataPdId={`combined.${module}.filters`} icon="filter_list" id="filters" label="Filters" onChange={setControlView}>{controlPanelContent}</LabLedgerMenu>
        <LabLedgerMenu active={controlView} dataPdId={`combined.${module}.columns`} icon="view_column" id="columns" label="Columns" onChange={setControlView}>{controlPanelContent}</LabLedgerMenu>
        <LedgerSavedViewActions id={`combined.${module}`} view={savedView} />
        <DesignLedgerToolbarAction dataPdId={`combined.${module}.refresh`} onClick={() => setRefreshKey(value => value + 1)}>Refresh</DesignLedgerToolbarAction>
      </DesignLedgerToolbar>

      {creating ? <section aria-label={`Add ${label}`} className="content-subpanel stack"><h3>Choose the owning Profile</h3><p>New records use that Profile’s existing Add workflow and financial rules.</p><DesignLabSelect dataPdId={`combined.${module}.new-owner`} label="Owning Profile" onChange={setNewOwner} options={[{ value: "", label: "Choose Profile" }, ...profiles.map(profile => ({ value: profile.profile_id, label: profile.display_name }))]} value={newOwner} /><div><button className="button-link" data-pd-id={`combined.${module}.continue-add`} disabled={!newOwner || !profiles.some(profile => profile.profile_id === newOwner)} onClick={() => router.push(`/profiles/${encodeURIComponent(newOwner)}/tracker/${module}?create=1${module === "sportsbook-bets" && createMode === "quick" ? "&entry=quick" : ""}&returnTo=${encodeURIComponent(returnPath)}`)} type="button">Continue to Add workflow</button><button className="button-link" data-pd-id={`combined.${module}.cancel-add`} onClick={() => setCreating(false)} type="button">Cancel</button></div></section> : null}
      {error ? <p role="alert">{error}</p> : null}
      {filterReset ? <p role="status">The ledger Profile filter was reset because that Profile is no longer available.</p> : null}
      {filterNotice ? <p role="status">{filterNotice}</p> : null}
      {failedProfiles.length ? <p role="alert">Partial read: {failedProfiles.join(", ")} unavailable. Counts below cover loaded Profiles only.</p> : null}
      {selectedFilters.issue_type && rows.some(row => (localProfile === "all" || row.profileId === localProfile) && combinedIssueLabels(module, row.data) === null) ? <p role="alert">Some loaded records lack the source fields needed for the issue filter. The filtered count excludes those unclassified records.</p> : null}
      {loading || rangeLoading && module !== "accounts" ? <p role="status">Loading authorised records and selected range…</p> : <>
        <p aria-live="polite">{visible.length} records{localProfile !== "all" ? ` in ${profiles.find(profile => profile.profile_id === localProfile)?.display_name ?? "selected Profile"}` : " across loaded Profiles"}</p>
        <DesignLedgerNarrowToggle expanded={mobileDetail} onToggle={() => setMobileDetail(value => !value)} />
        <DesignLedgerMobileRows dataPdId={`combined.${module}.details`} expanded={mobileDetail} rows={detailRows} />
        <DesignLedgerPagination currentPage={current} dataPdId={`combined.${module}.pagination.top`} label={`${label} combined`} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); setPage(1); }} pageCount={count} pageSize={pageSize} totalRows={visible.length} />
        {!loading && searchParams.get("warning") && !paginated.some(row => identity(row) === searchParams.get("warning")) ? <p data-pd-id={`combined.${module}.warning-return-missing`} role="status" tabIndex={-1}>The reviewed record no longer appears on this page with the current filters. Your ledger scope and filters are preserved.</p> : null}
        <LedgerTableScroll cellNavigation={{ label, onSelect: setSelectedRowIdentity, onActivate: (rowId, column, anchor) => { const row = paginated.find(item => identity(item) === rowId); if (!row) return; const blocked = blockedCellReview(row, column); if (blocked) return blocked; void activateCell(row, column, anchor); } }} dataPdId={`combined.${module}.table-scroll`} protectedCellId={`combined.${module}.protected-cell`} narrowDetail={mobileDetail} visualV2>
          <table className={`data-table ${module === "accounts" ? "accounts-data-table" : module === "each-way-extra-places" ? "extra-place-data-table" : "sportsbook-data-table"}`}><colgroup><col style={{ width: "160px" }} />{tableColumns.map(column => <col key={column.key} style={{ width: `${column.key === "actions" ? ledgerV2ActionColumnWidth : columnWidths[column.key] ?? ledgerColumnWidths[module][column.key]}px` }} />)}</colgroup><thead><tr><th aria-sort={sortKey === "profile_name" ? sortDescending ? "descending" : "ascending" : "none"} scope="col"><div className="table-header-cell"><button className={`table-sort-button${sortKey === "profile_name" ? " is-active" : ""}`} onClick={() => toggleSort("profile_name")} type="button"><span>Profile</span><span aria-hidden="true">{sortKey === "profile_name" ? sortDescending ? "▼" : "▲" : "↕"}</span></button></div></th>{tableColumns.map(column => { const sortable = ledgerSortableColumns[module].has(column.key); const active = sortKey === column.key; return <th aria-sort={sortable ? active ? sortDescending ? "descending" : "ascending" : "none" : undefined} className={column.align === "end" ? "align-end" : undefined} key={column.key} scope="col"><div className="table-header-cell">{sortable ? <button className={`table-sort-button${active ? " is-active" : ""}`} onClick={() => toggleSort(column.key)} type="button"><span>{column.label}</span><span aria-hidden="true">{active ? sortDescending ? "▼" : "▲" : "↕"}</span></button> : <span className="table-header-label">{column.label}</span>}{column.key !== "actions" ? <span aria-hidden="true" className="table-column-resize-handle" onMouseDown={event => startColumnResize(event, column.key)} /> : null}</div></th>; })}</tr></thead><tbody>
            {paginated.map(row => { const issueTone = combinedIssueTone(module, row.data); const issueLabels = combinedIssueLabels(module, row.data); const issueWarnings = combinedIssueWarnings(module, row.data); const rowKey = identity(row); const recordLabel = String(row.data.event_name ?? row.data.offer_name ?? row.data.runner ?? row.data.account ?? row.data.description ?? row.recordId); const dateColumn = module === "accounts" ? "last_balance_update" : module === "sportsbook-bets" || module === "free-bets" ? "date_settled" : module === "casino-offers" ? "date_settling" : module === "each-way-extra-places" ? "date" : "adjustment_date"; return <Fragment key={rowKey}><tr className={[rowKey === selectedRowIdentity ? "is-selected-row" : "", issueTone === "danger" ? `${designLedgerClasses.urgentRow} row-state-issue-danger` : issueTone === "warning" ? `${designLedgerClasses.warningRow} row-state-issue-warning` : ""].filter(Boolean).join(" ") || undefined}><td data-ledger-column="profile_name" data-ledger-row={rowKey}>{row.profileName}</td>{tableColumns.map(column => { const cell = presentLedgerCell(module, row.data, column.key); return <td data-ledger-column={column.key} data-ledger-row={rowKey} key={column.key} style={{ textAlign: column.align === "end" ? "right" : undefined }}>{column.key === "actions" ? <div className="table-action-row"><DesignLedgerRowAction href={rowHref(row)} label={`Open ${row.recordId} in ${row.profileName}`} /></div> : <div className={column.key === dateColumn ? "ledger-warning-date" : undefined}><CombinedLedgerCell catalogue={catalogue} cell={cell} column={column.key} module={module} row={row.data} />{column.key === dateColumn ? issueLabels === null ? <span aria-label="Warning classification unavailable" className="ledger-warning-unavailable">?</span> : <LedgerWarningTrigger identity={rowKey} count={issueLabels.length} tone={highestLedgerWarningTone(issueWarnings ?? [])} open={expandedWarningIdentity === rowKey} record={recordLabel} profile={row.profileName} onToggle={() => setExpandedWarningIdentity(current => current === rowKey ? null : rowKey)} triggerRef={node => { warningTriggerRefs.current[rowKey] = node; }} /> : null}</div>}</td>; })}</tr><LedgerWarningDetailsRow identity={rowKey} colSpan={tableColumns.length + 1} open={expandedWarningIdentity === rowKey} record={recordLabel} profile={row.profileName} warnings={(issueWarnings ?? []).map(warning => ({ ...ledgerWarningPresentation(module, warning.label), tone: warning.tone }))} onClose={() => { setExpandedWarningIdentity(null); requestAnimationFrame(() => warningTriggerRefs.current[rowKey]?.focus({ preventScroll: true })); }} onReview={warning => void (async () => { if (!(await confirmDiscardCell())) return; router.push(rowHref(row, warning.label)); })()} /></Fragment>; })}
          </tbody></table>
        </LedgerTableScroll>
        <DesignLedgerPagination currentPage={current} dataPdId={`combined.${module}.pagination.bottom`} label={`${label} combined`} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); setPage(1); }} pageCount={count} pageSize={pageSize} totalRows={visible.length} />
      </>}
    </DesignLedgerScreen>
    {activeCell && cellEditor.session ? <LedgerFloatingCellEditor compact wide={Boolean(activeCell.routineLay)} cellBound={activeCell.column === "offer_details"} commitOnTab={activeCell.originalRace === undefined && activeCell.originalChannels === undefined && activeCell.column !== "offer_details" && !activeCell.routineLay} session={cellEditor.session} ledger={label} label={activeCell.label} dirty={activeCellDirty} pending={cellPending} error={cellError} onSave={saveCell} onCancel={() => { cellEditor.close(); setActiveCell(null); setSportsbookDraft(null); setCellDraft(""); setRaceDraft(""); setChannelDraft([]); setChannelMode("CLOSED"); setCellError(""); }} onReview={() => { if (activeCellDirty && !activeCell.routineLay) { setCellError("Save or cancel this draft before opening the native editor."); return; } if (activeCell.routineLay) stageSportsbookLayDraft(activeCell.row.profileId, activeCell.row.recordId, cellDraft); cellEditor.close(); setActiveCell(null); router.push(rowHref(activeCell.row)); }}>
      {activeCell.routineLay ? <DesignCumulativeLayCellFields matched={activeCell.routineLay.matched} onCancel={() => { cellEditor.close(); setActiveCell(null); setCellDraft(""); setCellError(""); }} onChange={value => { setCellDraft(value); setCellError(""); }} pending={cellPending} remaining={activeCell.routineLay.remaining} requested={activeCell.routineLay.requested} value={cellDraft} /> : sportsbookDraft && module === "sportsbook-bets" && activeCell.column === "offer_details" ? <DesignOfferDetailsCellFields dataPdId="combined.sportsbook-bets.cell-editor.offer_details" value={{ offerType: sportsbookDraft.offer_type, betType: sportsbookDraft.bet_type, fixtureType: sportsbookDraft.fixture_type }} offerTypes={getOfferTypeOptions(String(activeCell.row.data.offer_type ?? ""))} betTypes={getAllowedBetTypesForOfferType(sportsbookDraft.offer_type, sportsbookDraft.bet_type)} fixtureTypes={[...new Set([...fixtureTypeOptions, sportsbookDraft.fixture_type])].filter(Boolean)} onOfferTypeChange={offer_type => { const options = getAllowedBetTypesForOfferType(offer_type, sportsbookDraft.bet_type); setSportsbookDraft(current => current ? { ...current, offer_type, bet_type: options.includes(current.bet_type) ? current.bet_type : options[0] ?? "" } : current); setCellError(""); }} onBetTypeChange={bet_type => { setSportsbookDraft(current => current ? { ...current, bet_type } : current); setCellError(""); }} onFixtureTypeChange={fixture_type => { setSportsbookDraft(current => current ? { ...current, fixture_type } : current); setCellError(""); }} /> : sportsbookDraft && module === "sportsbook-bets" && activeCell.column === "match_strategy" ? <label><span className="sr-only">Strategy</span><select aria-label="Strategy" className={designFloatingCellInputClass} data-pd-id="combined.sportsbook-bets.cell-editor.match_strategy" onChange={event => { setSportsbookDraft(current => current ? { ...current, match_strategy: event.target.value } : current); setCellError(""); }} value={sportsbookDraft.match_strategy}>{["Standard", "Underlay", "Overlay", "Custom", "No Lay"].map(option => <option key={option} value={option}>{option}</option>)}</select></label> : activeCell.originalRace !== undefined ? <DesignRunnerRaceCellFields dataPdId={`combined.${module}.cell-editor.runner-race`} runner={cellDraft} race={raceDraft} onRunnerChange={value => { setCellDraft(value); setCellError(""); }} onRaceChange={value => { setRaceDraft(value); setCellError(""); }} /> : activeCell.originalChannels !== undefined ? <><SearchableCombobox floatingOptions dataPdId="combined.accounts.cell-editor.channel" id="combined-account-cell-channels" label="Access channels" mode={channelMode} onChange={values => { setChannelDraft(values); setCellError(""); }} onModeChange={setChannelMode} options={accountAccessChannelOptions} values={channelDraft} /><button className={labStyles.secondaryButton} type="submit">Apply access channels</button></> : <>
        {activeCell.bookmakerOptions ? <select aria-label={activeCell.label} className={designFloatingCellInputClass} data-pd-id={`combined.${module}.cell-editor.${activeCell.column}`} onChange={event => { setCellDraft(event.target.value); setCellError(""); }} value={cellDraft}>{activeCell.bookmakerOptions.map(option => <option key={option} value={option}>{option}</option>)}</select> : <label><span className={activeCell.originalRace === undefined ? "sr-only" : undefined}>{activeCell.originalRace === undefined ? activeCell.label : "Runner"}</span><input aria-label={activeCell.originalRace === undefined ? activeCell.label : "Runner"} className={designFloatingCellInputClass} data-pd-id={`combined.${module}.cell-editor.${activeCell.column}`} inputMode={activeCell.column === "stake" ? "decimal" : undefined} onChange={event => { setCellDraft(event.target.value); setCellError(""); }} pattern={activeCell.column === "stake" ? "[0-9]+(\\.[0-9]+)?" : undefined} title={activeCell.column === "stake" ? "Enter a non-negative decimal stake" : undefined} type={activeCell.column === "date" || activeCell.column === "expiry_datetime" || activeCell.column === "date_settled" ? "datetime-local" : "text"} value={cellDraft} /></label>}
      </>}
    </LedgerFloatingCellEditor> : null}
  </main>;
}
