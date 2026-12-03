"use client";

import { activeLedgerStatusFilter, activeLedgerStatusOption, isActiveLedgerStatus } from "@/lib/ledger-status-filter";


import { Children, Fragment, isValidElement, type ReactNode, type Dispatch, type RefObject, type SetStateAction, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FinancialValue, FinancialValueReplayGroup } from "@/components/financial-value";
import { FinancialReadValue, type FinancialReadState } from "@/components/financial-read-value";
import { FinancialHistoryPanel } from "@/components/financial-history-panel";
import {
  EachWayBackBetSection,
  EachWayColourSchemeToggle,
  EachWayLaySection,
  EachWayModeToggle,
  EachWayOutcomeMatrix,
  EachWayPlaceTermsSection,
  EachWayStakeSummary,
  EachWayTermField,
  type EachWayOutcomeRow,
} from "@/components/each-way-calculator-presentation";
import {
  BookmakerIdentity,
  catalogueIdForBookmaker,
  useBookmakerCatalogue,
} from "@/components/bookmaker-identity";
import { LedgerAddRowButton } from "@/components/ledger-add-row-button";
import { DesignLedgerSearch } from "@/components/design-ledger-search";
import { ledgerColumnContracts, ledgerColumnWidths, ledgerHideableColumns } from "@/lib/ledger-column-contracts";
import { LedgerColumnOrderControls, LedgerSavedViewActions, ledgerOrderedColumns, ledgerSnapshot, reconcileLedgerOrder, useLedgerSavedView } from "@/components/ledger-saved-view";
import { LedgerControlOverlay } from "@/components/ledger-control-overlay";
import { DesignLedgerScreen, DesignLedgerToolbar, DesignLedgerToolbarAction, DesignLedgerPrimaryAction, DesignLedgerPagination, DesignPageHead, DesignLedgerNarrowToggle, DesignLedgerMobileRows, designPageHeadClasses, designLedgerClasses } from "@/components/design-ledger-screen";
import { DesignLabSelect } from "@/components/design-lab-select";
import { ledgerRangeAnchor } from "@/lib/ledger-range-anchor";
import { DesignLedgerRowActions } from "@/components/design-ledger-row-actions";
import { LedgerViewContext } from "@/components/ledger-view-context";
import { LedgerPagination } from "@/components/ledger-pagination";
import { LedgerTableScroll } from "@/components/ledger-table-scroll";
import { highestLedgerWarningTone, LedgerWarningContextNotice, LedgerWarningDetailsRow, LedgerWarningTrigger, useLedgerWarningExpansion, useLedgerWarningReturnFocus } from "@/components/ledger-row-warnings";
import { ledgerWarningPresentation, ledgerWarningTarget, type LedgerWarningTarget } from "@/lib/ledger-warning-target";
import { ledgerCellDecision } from "@/lib/ledger-cell-capabilities";
import { extraPlaceWorkbenchEntry } from "@/lib/ledger-workbench-entry";
import { formatApiErrorBody } from "@/lib/api-error";
import { displayedExtraPlaceIssueReasons, extraPlaceHasIssue, extraPlaceIssueReasons } from "@/lib/ledger-operational-issues";
import { LedgerFloatingCellEditor, useLedgerCellEditor, type LedgerCellSession } from "@/components/ledger-floating-cell-editor";
import { DesignRunnerRaceCellFields } from "@/components/design-runner-race-cell-fields";
import { designFloatingCellInputClass } from "@/components/design-lab-floating-cell-editor";
import { LedgerWorkbenchHost } from "@/components/ledger-workbench-host";
import { DesignFinancialWorkbenchAside, DesignFinancialWorkbenchColumns, DesignFinancialWorkbenchContext, DesignFinancialWorkbenchPageHead, financialWorkbenchFooterClass, financialWorkbenchHeaderClass, financialWorkbenchSurfaceClass, financialWorkbenchEntryClass } from "@/components/design-financial-workbench-layout";
import labStyles from "@/components/design-lab-connected.module.css";
import { QuickSelectRail, type QuickSelectChoice } from "@/components/quick-select-rail";
import {
  LedgerEditorTabPanel,
  LedgerEditorTabRail,
} from "@/components/ledger-editor-tabs";
import { TrackerRangeCard } from "@/components/tracker-range-card";
import { apiBaseUrl } from "@/lib/api";
import { isOnlyFieldChange } from "@/lib/field-change";
import {
  findMasterAccountCatalogueEntry,
  type MasterAccountCatalogueRecord,
} from "@/lib/bookmaker-catalogue";
import { getMatchRatingPillTone } from "@/lib/ledger-calculator";
import { getRaceDateSuggestions } from "@/lib/race-date-suggestion";
import { extraPlaceBookmakerOptions, extraPlaceTypedCellEligibility } from "@/lib/extra-place-typed-cell";
import { toDateTimeLocalValue } from "@/lib/date-format";
import { formatLedgerDateTime } from "@/lib/ledger-date-display";
import { LedgerCompactDate } from "@/components/ledger-compact-date";
import { parseExtraPlaceRacePaste } from "@/lib/extra-place-race-paste";
import { getExtraPlaceRaceReadyState } from "@/lib/extra-place-race-ready";
import { getExtraPlaceLossBudgetState } from "@/lib/extra-place-loss-budget";
import {
  resolveExtraPlaceAccountAccess,
  resolveExtraPlaceAccountOptions,
  resolveExtraPlacePreferredExchange,
  filterExtraPlaceQuickAccountOptions,
  prioritiseExtraPlaceAccountOptions,
  prioritiseExtraPlaceTerms,
  type ExtraPlaceAccountAccess,
} from "@/lib/extra-place-account-options";
import type { AccountAuthorityRecord } from "@/lib/account-authorities";
import {
  extraPlacePositionChoices,
  extraPlacePositionForResult,
  extraPlaceResultChoices,
  ordinalPosition,
  resultForExtraPlacePosition,
} from "@/lib/extra-place-place-terms";
import { type LedgerEditorTabDefinition } from "@/lib/ledger-editor-tabs";
import {
  isGuidedAccessEnabled,
  useBodyScrollLock,
  useDialogFocusLifecycle,
  useProfileGuidedAccessMode,
} from "@/lib/ledger-ui";
import {
  saveTrackerDatePreset,
  type TrackerSettingsClientRecord,
} from "@/lib/tracker-settings-client";
import {
  formatResolvedDateRange,
  formatResolvedDateRangeContext,
  resolveDateRange,
  type DatePreset,
} from "@/lib/tracker-summary";
import { getTrackerPageCount, paginateTrackerRows } from "@/lib/tracker-table";
import { resolveVisibleQuickActions } from "@/lib/quick-actions";
import { useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";

type Row = Record<string, string | null> & {
  each_way_extra_place_id: string;
  mode: "Each Way" | "Extra Place";
  status: string;
  result: string;
  calculation_state: string;
};
type StepId = "calculate" | "settlement";
type Form = {
  placed_at: string;
  runner: string;
  race: string;
  bookmaker: string;
  bookmaker_account: string;
  mode: "Each Way" | "Extra Place";
  each_way_stake: string;
  back_odds: string;
  place_term_numerator: string;
  place_term_denominator: string;
  bookmaker_places: string;
  exchange_places: string;
  win_exchange: string;
  win_lay_odds: string;
  win_commission: string;
  actual_win_lay_stake: string;
  place_exchange: string;
  place_lay_odds: string;
  place_commission: string;
  actual_place_lay_stake: string;
  status: string;
  result: string;
  finishing_position: string;
  imported_historical_pnl: string;
  calculation_provenance: "native" | "imported_historical";
  user_notes: string;
};
type QuickAddLoadout = {
  preset_id: string;
  label: string;
  defaults: Record<string, string>;
  bookmaker: string;
  availability: "eligible" | "limited" | "blocked";
  availability_reason: string;
  sort_order?: number;
  is_favourite?: boolean;
  favourite_order?: number;
};
type ExtraPlaceIssueFilter =
  | "any"
  | "all-issues"
  | "calculation"
  | "outcome-needed";
type ExtraPlaceTableFilters = {
  view: "all" | "open" | "settled" | "issues";
  mode: "" | Form["mode"];
  bookmaker: string;
  place_term_denominator: string;
  win_exchange: string;
  place_exchange: string;
  status: string;
  result: string;
  issue_type: ExtraPlaceIssueFilter;
};
type ExtraPlaceVisibleColumn =
  | "back_odds"
  | "terms"
  | "place_odds"
  | "win_lay_odds"
  | "win_lay_stake"
  | "win_lay_liability"
  | "place_lay_odds"
  | "place_lay_stake"
  | "place_lay_liability"
  | "rating"
  | "implied_odds";
type ExtraPlaceVisibleColumns = Record<ExtraPlaceVisibleColumn, boolean>;
type ProviderUsageEvent = { provider: string; usedAt: string };

const newForm = (): Form => ({
  placed_at: "",
  runner: "",
  race: "",
  bookmaker: "",
  bookmaker_account: "",
  mode: "Extra Place",
  each_way_stake: "",
  back_odds: "",
  place_term_numerator: "1",
  place_term_denominator: "5",
  bookmaker_places: "5",
  exchange_places: "4",
  win_exchange: "",
  win_lay_odds: "",
  win_commission: "0",
  actual_win_lay_stake: "",
  place_exchange: "",
  place_lay_odds: "",
  place_commission: "0",
  actual_place_lay_stake: "",
  status: "Prospecting",
  result: "Pending",
  finishing_position: "",
  imported_historical_pnl: "",
  calculation_provenance: "native",
  user_notes: "",
});
const numeric = new Set<keyof Form>([
  "each_way_stake",
  "back_odds",
  "place_term_numerator",
  "place_term_denominator",
  "bookmaker_places",
  "exchange_places",
  "win_lay_odds",
  "win_commission",
  "actual_win_lay_stake",
  "place_lay_odds",
  "place_commission",
  "actual_place_lay_stake",
  "imported_historical_pnl",
]);
const emptyTableFilters: ExtraPlaceTableFilters = {
  view: "all",
  mode: "",
  bookmaker: "",
  place_term_denominator: "",
  win_exchange: "",
  place_exchange: "",
  status: "",
  result: "",
  issue_type: "any",
};
const defaultVisibleColumns: ExtraPlaceVisibleColumns = {
  back_odds: true,
  terms: true,
  place_odds: true,
  win_lay_odds: true,
  win_lay_stake: true,
  win_lay_liability: true,
  place_lay_odds: true,
  place_lay_stake: true,
  place_lay_liability: true,
  rating: true,
  implied_odds: true,
};

function asNumber(value: string | null | undefined) {
  const number = Number(value);
  return value === null ||
    value === undefined ||
    value === "" ||
    !Number.isFinite(number)
    ? null
    : number;
}
function value(value: string | null | undefined) {
  const number = asNumber(value);
  return number === null ? (
    <span className="ledger-financial-value ledger-financial-value-unavailable">
      £ -
    </span>
  ) : (
    <FinancialValue
      className="ledger-financial-value"
      label="Financial value"
      value={number}
    />
  );
}
function neutralValue(value: string | null | undefined) {
  const number = asNumber(value);
  return (
    <span className="extra-place-stake-value">
      {number === null ? "£ -" : <FinancialValue tone="inherit" value={number} />}
    </span>
  );
}
function decimalDisplay(value: string | null | undefined) {
  const number = asNumber(value);
  return number === null ? "-" : number.toFixed(2);
}
function getRowIssues(row: Row) { return extraPlaceIssueReasons(row); }
function displayedExtraPlaceIssues(row: Row, now: number) {
  return displayedExtraPlaceIssueReasons(row, now);
}
function isBlank(value: string) {
  return !value.trim();
}
function resultChoices(
  mode: Form["mode"],
  bookmakerPlaces = "5",
  exchangePlaces = "4",
) {
  return extraPlaceResultChoices(mode, bookmakerPlaces, exchangePlaces).map((result) => [
    result,
    result === "Void/NR" ? "Void / NR" : result,
  ]);
}
function isDateWithinRange(
  value: Date | null,
  range: ReturnType<typeof resolveDateRange>,
) {
  return Boolean(value && value >= range.start && value <= range.end);
}

export function EachWayExtraPlaceWorkflowShell({
  profileId,
  profileName,
  initialIssueFilter,
  initialRecordId,
  initialWarning,
  initialCreate = false,
  visualV2 = false,
}: {
  profileId: string;
  profileName?: string;
  initialIssueFilter?: string;
  initialRecordId?: string;
  initialWarning?: string;
  initialCreate?: boolean;
  visualV2?: boolean;
}) {
  const baseUrl = `${apiBaseUrl}/profiles/${profileId}/each-way-extra-places`;
  const editorRef = useRef<HTMLElement | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const warningRows = useLedgerWarningExpansion(rows.map(row => row.each_way_extra_place_id));
  const [rowsRead, setRowsRead] = useState<FinancialReadState>(null);
  const [settingsRead, setSettingsRead] = useState<FinancialReadState>(null);
  const rowsRequestRef = useRef(0);
  const [form, setForm] = useState(newForm);
  const [pristine, setPristine] = useState(newForm);
  const [preview, setPreview] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);
  const warningReturn = useLedgerWarningReturnFocus({ gridId: "extra-place.table-scroll", profileId, ready: visualV2 && !open });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedGridRowId, setSelectedGridRowId] = useState<string | null>(null);
  const [warningContext, setWarningContext] = useState<LedgerWarningTarget | null>(initialWarning ? ledgerWarningTarget("each-way-extra-places", initialWarning) : null);
  const [step, setStep] = useState<StepId>("calculate");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [mobileDetail, setMobileDetail] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [filterDialogView, setFilterDialogView] = useState<"filters" | "columns">("filters");
  const [tableFilters, setTableFilters] = useState<ExtraPlaceTableFilters>(() => ({
    ...emptyTableFilters,
    ...(initialIssueFilter && ["all-issues", "calculation", "outcome-needed"].includes(initialIssueFilter)
      ? { view: "issues" as const, issue_type: initialIssueFilter as ExtraPlaceIssueFilter }
      : {}),
  }));
  const [visibleColumns, setVisibleColumns] =
    useState<ExtraPlaceVisibleColumns>(defaultVisibleColumns);
  // The table unmounts while the page-flow Workbench is open. Keep its resize
  // state with the ledger owner so Edit and warning return restore the grid.
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(ledgerColumnWidths["each-way-extra-places"]);
  const [columnOrder, setColumnOrder] = useState(() => ledgerColumnContracts["each-way-extra-places"].map(column => column.key));
  const savedView = useLedgerSavedView("each-way-extra-places", profileId, () => ledgerSnapshot(
    "each-way-extra-places", columnOrder, columnWidths,
    new Set(ledgerColumnContracts["each-way-extra-places"].map(column => column.key).filter(key => !ledgerHideableColumns["each-way-extra-places"].has(key) || visibleColumns[({ backOdds: "back_odds", terms: "terms", placeOdds: "place_odds", winLayOdds: "win_lay_odds", winLayStake: "win_lay_stake", winLiability: "win_lay_liability", placeLayOdds: "place_lay_odds", placeLayStake: "place_lay_stake", placeLiability: "place_lay_liability", rating: "rating", impliedOdds: "implied_odds" } as Record<string, ExtraPlaceVisibleColumn>)[key]])),
    tableFilters as Record<string, string>, { key: "", direction: "asc" }, query,
  ), snapshot => {
    setColumnOrder(reconcileLedgerOrder("each-way-extra-places", snapshot.columns.order));
    setColumnWidths({ ...ledgerColumnWidths["each-way-extra-places"], ...snapshot.columns.widths });
    setVisibleColumns(Object.fromEntries(Object.keys(defaultVisibleColumns).map(key => [key, !snapshot.columns.hidden.includes(({ back_odds: "backOdds", terms: "terms", place_odds: "placeOdds", win_lay_odds: "winLayOdds", win_lay_stake: "winLayStake", win_lay_liability: "winLiability", place_lay_odds: "placeLayOdds", place_lay_stake: "placeLayStake", place_lay_liability: "placeLiability", rating: "rating", implied_odds: "impliedOdds" } as Record<string, string>)[key])])) as ExtraPlaceVisibleColumns);
    setTableFilters(snapshot.filters as ExtraPlaceTableFilters);
    setQuery(snapshot.search); setCurrentPage(1);
  }, () => !open && !cellEditor.active);

  const [guideDismissed, setGuideDismissed] = useState(false);
  const [loadouts, setLoadouts] = useState<QuickAddLoadout[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Row | null>(null);
  const [deletionReason, setDeletionReason] = useState("");
  const [tableTheme, setTableTheme] = useState<"ep" | "back-lay">("ep");
  const [trackerSettings, setTrackerSettings] =
    useState<TrackerSettingsClientRecord | null>(null);
  const [accountAuthorities, setAccountAuthorities] = useState<
    AccountAuthorityRecord[]
  >([]);
  const [otherProviderUsage, setOtherProviderUsage] = useState<ProviderUsageEvent[]>([]);
  const [savingRange, setSavingRange] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const parserOwnedDateRef = useRef<string | null>(null);
  const { catalogue: bookmakerCatalogue, providerIdsByName } = useBookmakerCatalogue(profileId);
  const [guidedAccessMode] = useProfileGuidedAccessMode(profileId);
  const cellEditor = useLedgerCellEditor();
  const isAnyDialogOpen = (!visualV2 && open && !cellEditor.active) || isFilterModalOpen || Boolean(deleteTarget);
  useBodyScrollLock(isAnyDialogOpen);
  useDialogFocusLifecycle(!visualV2 && open && !cellEditor.active, editorRef);
  const filterDialogRef = useRef<HTMLElement>(null);
  useDialogFocusLifecycle(!visualV2 && isFilterModalOpen, filterDialogRef);
  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(pristine),
    [form, pristine],
  );
  const confirmDiscardChanges = useUnsavedChangesGuard(open && isDirty, {
    message: "Choose whether to keep editing, discard this draft, or save it before closing.",
    onDiscard: () => setForm(pristine),
    onSaveAndClose: () => save(false),
  });
  const load = useCallback(async (signal?: AbortSignal) => {
    // A successful empty read is zero; a pending or failed read is not.
    const requestId = ++rowsRequestRef.current;
    const isCurrent = () => requestId === rowsRequestRef.current && !signal?.aborted;
    setRowsRead((current) => current?.profileId === profileId && current.state === "ready"
      ? current : { profileId, state: "loading" });
    try {
      const response = await fetch(baseUrl, { cache: "no-store", signal });
      if (!response.ok) throw new Error("Unable to load Extra Place rows");
      const nextRows = await response.json() as Row[];
      if (!isCurrent()) return;
      setRows(nextRows);
      setRowsRead({ profileId, state: "ready" });
    } catch {
      if (isCurrent()) setRowsRead({ profileId, state: "error" });
    }
  }, [baseUrl, profileId]);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => { void load(controller.signal); }, 0);
    return () => {
      controller.abort();
      rowsRequestRef.current += 1;
      window.clearTimeout(timeout);
    };
  }, [load]);
  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      const response = await fetch(
        `${apiBaseUrl}/fund-manager/common-bet-combos/profile-overrides/${profileId}`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const records = (await response.json()) as Array<
        QuickAddLoadout & { ledger_type: string; enabled: boolean }
      >;
      const eligible = records.filter(
        (record) =>
          record.ledger_type === "Extra Place" &&
          record.enabled &&
          record.availability !== "blocked",
      );
      if (eligible.length) setLoadouts(resolveVisibleQuickActions(eligible, "Extra Place"));
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [profileId]);
  useEffect(() => {
    let cancelled = false;
    const endpoints = ["sportsbook-bets", "free-bets", "casino-offers"];
    void Promise.allSettled(
      endpoints.map(async (endpoint) => {
        const response = await fetch(`${apiBaseUrl}/profiles/${profileId}/${endpoint}`, {
          cache: "no-store",
        });
        return response.ok ? (await response.json()) as Array<Record<string, unknown>> : [];
      }),
    ).then((results) => {
      if (cancelled) return;
      const groups = results.map((result) =>
        result.status === "fulfilled" ? result.value : [],
      );
      const planningStatuses = new Set(["", "Prospecting", "Not Placed", "Available", "Not Yet Awarded"]);
      setOtherProviderUsage(groups.flatMap((records) => records.filter(
        (record) => !planningStatuses.has(String(record.status ?? "")),
      ).flatMap((record) => {
        const usedAt = String(record.date_settled || record.date_started || record.updated_at || record.created_at || "");
        return [record.bookmaker, record.exchange_name]
          .map((provider) => String(provider ?? "").trim())
          .filter(Boolean)
          .map((provider) => ({ provider, usedAt }));
      })));
    });
    return () => { cancelled = true; };
  }, [profileId]);
  useEffect(() => {
    const interval = window.setInterval(() => setCurrentTime(Date.now()), 60_000);
    return () => window.clearInterval(interval);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`${apiBaseUrl}/profiles/${profileId}/tracker-settings`, {
          cache: "no-store", signal: controller.signal,
        });
        if (!response.ok) throw new Error("Unable to load Extra Place range");
        const nextSettings = await response.json() as TrackerSettingsClientRecord;
        if (controller.signal.aborted) return;
        setTrackerSettings(nextSettings);
        setSettingsRead({ profileId, state: "ready" });
      } catch {
        if (!controller.signal.aborted) setSettingsRead({ profileId, state: "error" });
      }
    })();
    return () => controller.abort();
  }, [profileId]);
  useEffect(() => {
    let cancelled = false;
    void fetch(`${apiBaseUrl}/profiles/${profileId}/accounts`, {
      cache: "no-store",
    }).then(async (response) => {
      if (response.ok && !cancelled) {
        setAccountAuthorities((await response.json()) as AccountAuthorityRecord[]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [profileId]);
  useEffect(() => {
    if (!open) return;
    const timeout = window.setTimeout(async () => {
      const response = await fetch(`${baseUrl}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (response.ok) setPreview(await response.json());
    }, 100);
    return () => window.clearTimeout(timeout);
  }, [baseUrl, form, open]);
  const update = (key: keyof Form, next: string) => {
    if (numeric.has(key) && next && !/^\d*(?:\.\d*)?$/.test(next)) return;
    if (key === "placed_at") parserOwnedDateRef.current = null;
    setForm((current) => {
      const nextForm = {
        ...current,
        [key]: next,
      };
      if (
        key === "finishing_position" ||
        key === "mode" ||
        key === "bookmaker_places" ||
        key === "exchange_places"
      ) {
        return {
          ...nextForm,
          result: nextForm.finishing_position
            ? resultForExtraPlacePosition(
                nextForm.mode,
                nextForm.bookmaker_places,
                nextForm.exchange_places,
                nextForm.finishing_position,
              )
            : current.result,
        };
      }
      return nextForm;
    });
  };
  const updateRace = (race: string) => {
    const suggestion = getRaceDateSuggestions(race);
    setForm((current) => {
      const mayReplaceDate =
        Boolean(suggestion) &&
        (!current.placed_at || current.placed_at === parserOwnedDateRef.current);
      const placedAt = mayReplaceDate ? suggestion!.today : current.placed_at;
      if (mayReplaceDate) parserOwnedDateRef.current = placedAt;
      return { ...current, race, placed_at: placedAt };
    });
  };
  const applyRaceDate = (placedAt: string) => {
    parserOwnedDateRef.current = placedAt;
    setForm((current) => ({ ...current, placed_at: placedAt }));
  };
  const applyRacePaste = (raw: string) => {
    const parsed = parseExtraPlaceRacePaste(raw);
    if (!parsed) return false;
    const suggestion = getRaceDateSuggestions(parsed.race);
    setForm((current) => {
      const mayReplaceDate =
        Boolean(suggestion) &&
        (!current.placed_at || current.placed_at === parserOwnedDateRef.current);
      const placedAt = mayReplaceDate ? suggestion!.today : current.placed_at;
      if (mayReplaceDate) parserOwnedDateRef.current = placedAt;
      return { ...current, ...parsed, placed_at: placedAt };
    });
    return true;
  };
  const resetEditor = (next: Form, row: Row | null, cell?: LedgerCellSession) => {
    if (cell) cellEditor.start(cell.column, cell.anchor); else cellEditor.close();
    parserOwnedDateRef.current = null;
    setForm(next);
    setPristine(next);
    setPreview(row);
    setSelectedId(row?.each_way_extra_place_id ?? null);
    setStep(extraPlaceWorkbenchEntry({
      status: row?.status ?? "Prospecting",
      calculationInputsComplete: ["runner", "race", "placed_at", "bookmaker", "each_way_stake", "back_odds", "win_lay_odds", "place_lay_odds"]
        .every(key => !isBlank(next[key as keyof Form] as string)),
    }));
    setError("");
    setGuideDismissed(false);
    setOpen(true);
  };
  const accountOptions = useMemo(
    () =>
      resolveExtraPlaceAccountOptions({
        accounts: accountAuthorities,
        currentBookmaker: form.bookmaker,
        currentPlaceExchange: form.place_exchange,
        currentWinExchange: form.win_exchange,
        rows,
      }),
    [accountAuthorities, form.bookmaker, form.place_exchange, form.win_exchange, rows],
  );
  const sameBookmakerUsage = useMemo(
    () => rows.filter((row) => row.status !== "Prospecting")
      .map((row) => ({ provider: row.bookmaker ?? "", usedAt: row.placed_at ?? "" })),
    [rows],
  );
  const sameExchangeUsage = useMemo(
    () => rows.filter((row) => row.status !== "Prospecting")
      .flatMap((row) => [row.win_exchange, row.place_exchange]
      .map((provider) => ({ provider: provider ?? "", usedAt: row.placed_at ?? "" }))),
    [rows],
  );
  const bookmakerQuickOptions = useMemo(
    () => prioritiseExtraPlaceAccountOptions(
      filterExtraPlaceQuickAccountOptions(accountOptions.bookmakers, accountAuthorities, form.bookmaker),
      form.bookmaker,
      accountAuthorities,
      sameBookmakerUsage,
      otherProviderUsage,
    ),
    [accountAuthorities, accountOptions.bookmakers, form.bookmaker, otherProviderUsage, sameBookmakerUsage],
  );
  const exchangeQuickOptions = useMemo(
    () => prioritiseExtraPlaceAccountOptions(
      filterExtraPlaceQuickAccountOptions(accountOptions.exchanges, accountAuthorities),
      "",
      accountAuthorities,
      sameExchangeUsage,
      otherProviderUsage,
    ),
    [accountAuthorities, accountOptions.exchanges, otherProviderUsage, sameExchangeUsage],
  );
  const openNew = () => {
    if (visualV2) warningReturn.captureEntry(null);
    const next = newForm();
    const preferredExchange = resolveExtraPlacePreferredExchange(
      trackerSettings?.default_exchange_name,
      accountOptions.exchanges,
    );
    next.win_exchange = preferredExchange;
    next.place_exchange = preferredExchange;
    resetEditor(next, null);
  };
  const openInitialCreate = useEffectEvent(() => openNew());
  const initialCreateOpened = useRef(false);
  useEffect(() => {
    if (!initialCreate || initialCreateOpened.current || rowsRead?.state !== "ready") return;
    initialCreateOpened.current = true;
    openInitialCreate();
  }, [initialCreate, rowsRead]);
  const openRow = (row: Row, cell?: LedgerCellSession, warningLabel?: string) => {
    if (visualV2 && !cell && !warningLabel) warningReturn.captureEntry(row.each_way_extra_place_id);
    const activeWarning = warningLabel ?? (initialRecordId === row.each_way_extra_place_id ? initialWarning : undefined);
    setWarningContext(activeWarning ? ledgerWarningTarget("each-way-extra-places", activeWarning) : null);
    const next = newForm();
    (Object.keys(next) as Array<keyof Form>).forEach((key) => {
      const saved = String(row[key] ?? next[key]);
      next[key] = (
        key === "mode"
          ? saved === "Each Way"
            ? "Each Way"
            : "Extra Place"
          : saved
      ) as never;
    });
    resetEditor(next, row, cell);
  };
  const openWarning = (row: Row, label: string) => {
    warningReturn.capture(row.each_way_extra_place_id, label);
    const target = ledgerWarningTarget("each-way-extra-places", label);
    setWarningContext(target);
    openRow(row, undefined, label);
    setStep(target.stage as StepId);
  };
  const openInitialRow = useEffectEvent((row: Row) => openRow(row));
  const initialRowOpened = useRef(false);
  useEffect(() => {
    if (!initialRecordId || initialRowOpened.current || rowsRead?.state !== "ready") return;
    const row = rows.find(item => item.each_way_extra_place_id === initialRecordId);
    if (!row) return;
    const timer = window.setTimeout(() => { initialRowOpened.current = true; openInitialRow(row); if (initialWarning) { const target = ledgerWarningTarget("each-way-extra-places", initialWarning); setStep(target.stage as StepId); } }, 0);
    return () => window.clearTimeout(timer);
  }, [initialRecordId, initialWarning, rows, rowsRead]);
  const close = async () => {
    if (saving || (isDirty && !(await confirmDiscardChanges()))) return;
    setOpen(false);
  };
  const save = async (closeOnSuccess = true): Promise<boolean> => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(
        selectedId ? `${baseUrl}/${selectedId}` : baseUrl,
        {
          method: selectedId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      if (!response.ok) {
        setError(
          formatApiErrorBody(await response.text(), "Could not save the Extra Place row."),
        );
        return false;
      }
      const saved = await response.json();
      setPreview(saved);
      setPristine(form);
      await load();
      if (closeOnSuccess) setOpen(false);
      return true;
    } catch {
      setError("Save was not confirmed. Your edits are retained; retry saving.");
      return false;
    } finally {
      setSaving(false);
    }
  };
  const requestDelete = (row: Row) => {
    setDeleteTarget(row);
    setDeletionReason("");
  };
  const confirmDelete = async () => {
    if (!deleteTarget || saving) return;
    if (deleteTarget.status === "Settled" && !deletionReason.trim()) {
      setError("Enter a deletion reason for a settled row.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(
        `${baseUrl}/${deleteTarget.each_way_extra_place_id}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deletion_reason: deletionReason.trim() }),
        },
      );
      if (!response.ok) {
        setError(
          (await response.json()).detail ||
            "Could not delete the Extra Place row.",
        );
        return;
      }
      await load();
      if (selectedId === deleteTarget.each_way_extra_place_id) setOpen(false);
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };
  const saveResult = async (row: Row, result: string) => {
    const next = newForm();
    (Object.keys(next) as Array<keyof Form>).forEach((key) => {
      const saved = String(row[key] ?? next[key]);
      next[key] = (
        key === "mode"
          ? saved === "Each Way"
            ? "Each Way"
            : "Extra Place"
          : saved
      ) as never;
    });
    next.result = result;
    next.status = result === "Void/NR" ? "Void" : "Settled";
    next.finishing_position = extraPlacePositionForResult(
      result,
      next.mode,
      String(row.bookmaker_places || "5"),
      String(row.exchange_places || "4"),
    );
    const response = await fetch(`${baseUrl}/${row.each_way_extra_place_id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    if (response.ok) await load();
  };
  const missing = useMemo(
    () => ({
      calculate: [
        "runner",
        "race",
        "placed_at",
        "bookmaker",
        "each_way_stake",
        "back_odds",
        "win_lay_odds",
        "place_lay_odds",
      ].filter((key) => isBlank(form[key as keyof Form] as string)),
      settlement:
        form.status === "Settled" && form.result === "Pending"
          ? ["result"]
          : [],
    }),
    [form],
  );
  const tabs: LedgerEditorTabDefinition[] = [
    {
      id: "calculate",
      label: "Calculate & Place",
      status: missing.calculate.length ? "invalid" : "complete",
      requiredIssueCount: missing.calculate.length,
    },
    {
      id: "settlement",
      label: "Settlement",
      status: missing.settlement.length
        ? "invalid"
        : form.status === "Settled"
          ? "complete"
          : "neutral",
      requiredIssueCount: missing.settlement.length,
    },
  ];
  const needed = (Object.entries(missing).find(
    ([, fields]) => fields.length,
  )?.[0] ?? null) as StepId | null;
  const stepIds: StepId[] = ["calculate", "settlement"];
  const stepIndex = stepIds.indexOf(step);
  const resultOptions = [
    "Pending",
    ...resultChoices(
      form.mode,
      form.bookmaker_places,
      form.exchange_places,
    ).map(
      ([result]) => result,
    ),
  ];
  const hasActiveTableControls = Object.entries(tableFilters).some(
    ([key, filter]) =>
      key === "view" ? filter !== "all" : filter !== "" && filter !== "any",
  );
  const activeTableControlCount = Object.entries(tableFilters).filter(
    ([key, filter]) =>
      key === "view" ? filter !== "all" : filter !== "" && filter !== "any",
  ).length;
  const extraPlaceFilterOptions = useMemo(
    () => ({
      bookmakers: [
        ...new Set(
          rows
            .map((row) => row.bookmaker)
            .filter((bookmaker): bookmaker is string => Boolean(bookmaker)),
        ),
      ],
      terms: [
        ...new Set(
          rows
            .map((row) => row.place_term_denominator)
            .filter((term): term is string => Boolean(term)),
        ),
      ],
      winExchanges: [
        ...new Set(
          rows
            .map((row) => row.win_exchange)
            .filter((exchange): exchange is string => Boolean(exchange)),
        ),
      ],
      placeExchanges: [
        ...new Set(
          rows
            .map((row) => row.place_exchange)
            .filter((exchange): exchange is string => Boolean(exchange)),
        ),
      ],
      statuses: [...new Set(rows.map((row) => row.status).filter(Boolean))],
      results: [...new Set(rows.map((row) => row.result).filter(Boolean))],
    }),
    [rows],
  );
  const activeDatePreset =
    (trackerSettings?.active_date_preset as DatePreset | undefined) ??
    "Week (Mon-Sun)";
  const resolvedDateRange = useMemo(
    () =>
      resolveDateRange({
        preset: activeDatePreset,
        customStart: trackerSettings?.custom_start_date,
        customEnd: trackerSettings?.custom_end_date,
        rangeBackDays: trackerSettings?.range_back_days,
        rangeForwardDays: trackerSettings?.range_forward_days,
      }),
    [activeDatePreset, trackerSettings],
  );
  const updateTrackerRange = useCallback(
    async (preset: DatePreset) => {
      if (!trackerSettings || trackerSettings.active_date_preset === preset)
        return;
      setSavingRange(true);
      try {
        setTrackerSettings(
          await saveTrackerDatePreset(profileId, trackerSettings, preset),
        );
      } finally {
        setSavingRange(false);
      }
    },
    [profileId, trackerSettings],
  );
  const rangeRows = useMemo(
    () =>
      rows.filter((row) =>
        isDateWithinRange(ledgerRangeAnchor("each-way-extra-places", row), resolvedDateRange),
      ),
    [resolvedDateRange, rows],
  );
  const weeklyBudgetRange = useMemo(
    () => resolveDateRange({ preset: "Week (Mon-Sun)" }),
    [],
  );
  const outOfRangeIssueRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          !isDateWithinRange(ledgerRangeAnchor("each-way-extra-places", row), resolvedDateRange) &&
          extraPlaceHasIssue(row),
      ),
    [resolvedDateRange, rows],
  );
  const tableRows = useMemo(
    () => [...outOfRangeIssueRows, ...rangeRows],
    [outOfRangeIssueRows, rangeRows],
  );
  const filtered = tableRows.filter((row) => {
    const text =
      `${row.runner} ${row.race} ${row.bookmaker} ${row.status} ${row.result}`.toLowerCase();
    if (query && !text.includes(query.toLowerCase())) return false;
    if (
      tableFilters.view === "open" &&
      !["Prospecting", "Placed"].includes(row.status)
    )
      return false;
    if (tableFilters.view === "settled" && row.status !== "Settled")
      return false;
    if (tableFilters.view === "issues" && !extraPlaceHasIssue(row)) return false;
    if (tableFilters.mode && row.mode !== tableFilters.mode) return false;
    if (tableFilters.bookmaker && row.bookmaker !== tableFilters.bookmaker)
      return false;
    if (
      tableFilters.place_term_denominator &&
      row.place_term_denominator !== tableFilters.place_term_denominator
    )
      return false;
    if (
      tableFilters.win_exchange &&
      row.win_exchange !== tableFilters.win_exchange
    )
      return false;
    if (
      tableFilters.place_exchange &&
      row.place_exchange !== tableFilters.place_exchange
    )
      return false;
    if (tableFilters.status && (tableFilters.status === activeLedgerStatusFilter ? !isActiveLedgerStatus("each-way-extra-places", row.status) : row.status !== tableFilters.status)) return false;
    if (tableFilters.result && row.result !== tableFilters.result) return false;
    if (tableFilters.issue_type === "all-issues" && !extraPlaceHasIssue(row))
      return false;
    if (
      tableFilters.issue_type === "calculation" &&
      row.calculation_state === "resolved"
    )
      return false;
    if (
      tableFilters.issue_type === "outcome-needed" &&
      !(row.status === "Settled" && row.result === "Pending")
    )
      return false;
    return true;
  });
  const pinnedIssueRows = useMemo(
    () =>
      filtered.filter(
        (row) =>
          !isDateWithinRange(ledgerRangeAnchor("each-way-extra-places", row), resolvedDateRange) &&
          extraPlaceHasIssue(row),
      ),
    [filtered, resolvedDateRange],
  );
  const pageableRows = useMemo(
    () =>
      filtered.filter(
        (row) =>
          isDateWithinRange(ledgerRangeAnchor("each-way-extra-places", row), resolvedDateRange) ||
          !extraPlaceHasIssue(row),
      ),
    [filtered, resolvedDateRange],
  );
  const [pageSize, setPageSize] = useState(8);
  const pageCount = getTrackerPageCount(pageableRows.length, pageSize);
  const effectivePage = Math.min(currentPage, pageCount);
  const paginatedRows = useMemo(
    () => [
      ...pinnedIssueRows,
      ...paginateTrackerRows(pageableRows, effectivePage, pageSize),
    ],
    [effectivePage, pageableRows, pageSize, pinnedIssueRows],
  );
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (selectedGridRowId && !paginatedRows.some(row => row.each_way_extra_place_id === selectedGridRowId)) setSelectedGridRowId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [paginatedRows, selectedGridRowId]);
  const openRowById = (rowId: string) => {
    const row = paginatedRows.find(item => item.each_way_extra_place_id === rowId);
    if (row) openRow(row);
  };
  const selectedRow = selectedId
    ? (rows.find((row) => row.each_way_extra_place_id === selectedId) ?? null)
    : null;
  const selectedAccountAccess = useMemo(
    () => resolveExtraPlaceAccountAccess(accountAuthorities, form.bookmaker_account),
    [accountAuthorities, form.bookmaker_account],
  );
  const isHistoricalEdit =
    selectedRow?.calculation_provenance === "imported_historical";
  const changesOperationalUse =
    !selectedRow ||
    selectedRow.bookmaker_account?.trim().toLocaleLowerCase() !==
      form.bookmaker_account.trim().toLocaleLowerCase() ||
    (selectedRow.status === "Prospecting" && form.status !== "Prospecting");
  const accountUseBlocked = Boolean(
    selectedAccountAccess &&
      !isHistoricalEdit &&
      changesOperationalUse &&
      (!selectedAccountAccess.allowsPlanning ||
        (form.status !== "Prospecting" &&
          !selectedAccountAccess.allowsOperationalUse)),
  );
  const isNotesOnlyExistingEdit = Boolean(
    selectedId &&
      isOnlyFieldChange(form, pristine, new Set<keyof Form>(["user_notes"])),
  );
  const openCount = rangeRows.filter((row) => row.status === "Placed").length;
  const issueCount = rangeRows.filter(extraPlaceHasIssue).length;
  const settledCount = rangeRows.filter(
    (row) => row.status === "Settled",
  ).length;
  const rowReadStatus = rowsRead?.profileId === profileId ? rowsRead.state : "loading";
  const settingsReadStatus = settingsRead?.profileId === profileId ? settingsRead.state : "loading";
  const summaryReadState = rowReadStatus === "error" || settingsReadStatus === "error" ? "error"
    : rowReadStatus === "ready" && settingsReadStatus === "ready" ? "ready" : "loading";
  // Readiness is per metric: imported realised P&L may be known while reference loss is not.
  const resolvedValue = useMemo(() => rangeRows.every((row) => asNumber(row.final_value ?? row.current_value) !== null)
    ? rangeRows.reduce((total, row) => total + (asNumber(row.final_value ?? row.current_value) ?? 0), 0)
    : Number.NaN, [rangeRows]);
  const qualifyingLoss = useMemo(() => rangeRows.every((row) => asNumber(row.qualifying_loss) !== null)
    ? rangeRows.reduce((total, row) => total + (asNumber(row.qualifying_loss) ?? 0), 0)
    : Number.NaN, [rangeRows]);
  const weeklyQualifyingLoss = useMemo(() => {
    const weeklyRows = rows.filter((row) => isDateWithinRange(ledgerRangeAnchor("each-way-extra-places", row), weeklyBudgetRange));
    return weeklyRows.every((row) => asNumber(row.qualifying_loss) !== null)
      ? weeklyRows.reduce((total, row) => total + (asNumber(row.qualifying_loss) ?? 0), 0)
      : Number.NaN;
  }, [rows, weeklyBudgetRange]);
  const lossBudget = useMemo(() => getExtraPlaceLossBudgetState(
    trackerSettings?.weekly_extra_place_loss_budget, weeklyQualifyingLoss,
  ), [trackerSettings?.weekly_extra_place_loss_budget, weeklyQualifyingLoss]);
  const rangeContext = formatResolvedDateRange(resolvedDateRange);
  const rangeDetail = formatResolvedDateRangeContext(resolvedDateRange);

  const quickViewPanel = (
      <section aria-busy={summaryReadState === "loading"} aria-label="Extra Place quick view" className="stat-strip">
        {!visualV2 ? <TrackerRangeCard
          activePreset={activeDatePreset}
          isSaving={savingRange}
          onPresetChange={(preset) => void updateTrackerRange(preset)}
          rangeContext={rangeContext}
          rangeDetail={rangeDetail}
        /> : null}
        <Stat
          label="Open rows"
          value={summaryReadState === "ready" ? openCount : "—"}
          detail="Placed and awaiting settlement"
        />
        <Stat
          label="Needs action"
          value={summaryReadState === "ready" ? issueCount : "—"}
          detail="Incomplete or unresolved rows"
        />
        <Stat
          label="Settled"
          value={summaryReadState === "ready" ? settledCount : "—"}
          detail="Completed race rows"
        />
        <FinancialValueReplayGroup>
        <article className="stat-card">
          <span className="eyebrow">Extra Place P&L</span>
          <strong>
            <FinancialReadValue state={summaryReadState} subject="Extra Place P&L" value={resolvedValue} />
          </strong>
          <span
            aria-label="Qualifying loss"
            className="extra-place-resolved-detail extra-place-qualifying-loss-detail"
            data-pd-id="extra-place.stat.qualifying-loss"
            title="Qualifying loss"
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              trending_down
            </span>
            <FinancialReadValue state={summaryReadState} subject="Qualifying loss" value={qualifyingLoss} />
          </span>
          <span
            aria-label="Weekly qualifying loss spend against weekly loss budget"
            className={`extra-place-resolved-detail extra-place-budget-detail${lossBudget.reached ? " is-over-budget" : ""}`}
            data-pd-id="extra-place.stat.weekly-loss-budget"
            title="Weekly qualifying loss spend / weekly loss budget"
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              savings
            </span>
            <span className="extra-place-budget-current">
              <FinancialReadValue state={summaryReadState} subject="Weekly loss spend" value={lossBudget.spent} />
            </span>
            <span aria-hidden="true">/</span>
            <span><FinancialReadValue state={summaryReadState} subject="Weekly loss budget" value={lossBudget.budget} /></span>
          </span>
        </article>
        </FinancialValueReplayGroup>
      </section>
  );

  return (
    <section
      className={`${visualV2 ? open && !cellEditor.active ? "ledger-v2-page" : "stack ledger-v2-page" : "content-panel stack"} extra-place-ledger extra-place-theme-${tableTheme}`}
      data-pd-id="extra-place.ledger"
    >
      {(!visualV2 || !open || cellEditor.active) ? <>
      {visualV2 ? <DesignPageHead><div><h1>Extra Place</h1></div><div className={designPageHeadClasses.actions}><TrackerRangeCard activePreset={activeDatePreset} isReady={Boolean(trackerSettings)} isSaving={savingRange} onPresetChange={(preset) => void updateTrackerRange(preset)} rangeContext={rangeContext} rangeDetail={rangeDetail} visualV2 /></div></DesignPageHead> : <div className="tracker-toolbar"><div className="stack"><span className="eyebrow">Horse racing</span><h1>Extra Places</h1></div></div>}
      {!visualV2 ? quickViewPanel : null}
      <DesignLedgerScreen actions={visualV2 ? <div className={designLedgerClasses.actionRow}><DesignLedgerToolbarAction dataPdId="extra-place.toolbar.open-selected" disabled={!paginatedRows.some(row => row.each_way_extra_place_id === selectedGridRowId)} onClick={() => { const row = paginatedRows.find(item => item.each_way_extra_place_id === selectedGridRowId); if (row) openRow(row); }}>Open Extra Place Workbench</DesignLedgerToolbarAction><DesignLedgerPrimaryAction dataPdId="extra-place.toolbar.add-row" onClick={openNew}>Add Extra Place</DesignLedgerPrimaryAction></div> : null} dataPdId="extra-place.design-screen" description={`${pageableRows.length} of ${tableRows.length} rows · ${activeTableControlCount ? `${activeTableControlCount} active table controls` : query.trim() ? "Search active" : "No filters"} · Current Profile`} enabled={visualV2} title="Extra Place">
      <DesignLedgerToolbar ariaLabel="Extra Place controls" className={visualV2 ? "" : "sportsbook-review-bar"} enabled={visualV2}>
        <DesignLedgerSearch dataPdId="extra-place.toolbar.search" label="Search Extra Place rows" onChange={event => { setQuery(event.target.value); setCurrentPage(1); }} placeholder="Search Extra Place rows" value={query} />
        {visualV2 ? <><DesignLabSelect dataPdId="extra-place.toolbar.view" label="View" value={tableFilters.view} options={[{ value: "recent", label: "Recent" }, { value: "issues", label: "Issues" }, { value: "all", label: "All" }]} onChange={value => { setTableFilters(current => ({ ...current, view: value as ExtraPlaceTableFilters["view"] })); setCurrentPage(1); }} compact /><DesignLabSelect compact dataPdId="extra-place.toolbar.status-filter" label="Status Filter" onChange={value => { setTableFilters(current => ({ ...current, status: value })); setCurrentPage(1); }} options={[{ value: "", label: "All statuses" }, ...activeLedgerStatusOption("each-way-extra-places"), ...extraPlaceFilterOptions.statuses.map(value => ({ value, label: value }))]} value={tableFilters.status} /><DesignLedgerToolbarAction dataPdId="extra-place.toolbar.filter" onClick={() => { setFilterDialogView("filters"); setIsFilterModalOpen(true); }}>Filters</DesignLedgerToolbarAction></> : null}
        {!visualV2 ? <div className="extra-place-toolbar-actions">
          <LedgerAddRowButton label="Add Extra Place row" onClick={openNew} />
          <span className="table-filter-button-wrap">
            <button
              aria-label="Open Extra Place filters"
              aria-pressed={isFilterModalOpen}
              className={`icon-button table-filter-button${hasActiveTableControls ? " has-active-table-controls" : ""}`}
              data-pd-id="extra-place.filter"
              onClick={() => setIsFilterModalOpen(true)}
              title="Filter Extra Place rows"
              type="button"
            >
              <span aria-hidden="true" className="material-symbols-outlined">
                filter_list
              </span>
              {hasActiveTableControls ? (
                <span
                  aria-label={`${activeTableControlCount} active Extra Place filters`}
                  className="table-filter-badge"
                >
                  {activeTableControlCount > 9 ? "9+" : activeTableControlCount}
                </span>
              ) : null}
            </button>
            {hasActiveTableControls ? (
              <button
                aria-label="Clear Extra Place filters"
                className="table-filter-clear"
                onClick={() => {
                  setTableFilters(emptyTableFilters);
                  setCurrentPage(1);
                }}
                type="button"
              >
                ×
              </button>
            ) : null}
          </span>
        </div> : null}
        {visualV2 ? <><DesignLedgerToolbarAction dataPdId="extra-place.toolbar.columns" onClick={() => { setFilterDialogView("columns"); setIsFilterModalOpen(true); }}>Columns</DesignLedgerToolbarAction><LedgerSavedViewActions id="extra-place" view={savedView} /></> : null}
      </DesignLedgerToolbar>
      <div className="extra-place-table-heading-controls">
        <div
          aria-label="Extra Place quick select loadouts"
          className="tracker-nav extra-place-loadouts"
        >
          {loadouts.map((loadout) => (
            <button
              aria-label={
                loadout.availability === "limited"
                  ? `${loadout.label}: account warning`
                  : loadout.label
              }
              className={`review-chip${loadout.availability === "limited" ? " table-chip-warning" : ""}`}
              key={loadout.preset_id}
              onClick={() => {
                openNew();
                setForm((current) => ({
                  ...current,
                  bookmaker:
                    loadout.bookmaker || loadout.defaults.bookmaker || "",
                  bookmaker_account:
                    loadout.bookmaker || loadout.defaults.bookmaker || "",
                  each_way_stake:
                    loadout.defaults.eachWayStake ??
                    loadout.defaults.default_back_stake ??
                    "",
                  place_term_denominator:
                    loadout.defaults.placeTermDenominator ?? "5",
                  bookmaker_places:
                    loadout.defaults.bookmakerPlaces ?? "5",
                  exchange_places:
                    loadout.defaults.exchangePlaces ?? "4",
                  win_exchange:
                    loadout.defaults.winExchange ?? current.win_exchange,
                  place_exchange:
                    loadout.defaults.placeExchange ?? current.place_exchange,
                  mode:
                    loadout.defaults.mode === "Each Way"
                      ? "Each Way"
                      : "Extra Place",
                }));
              }}
              title={loadout.availability_reason || undefined}
              type="button"
            >
              {loadout.label}
            </button>
          ))}
        </div>
        <div
          className="extra-place-table-preferences"
          aria-label="Extra Place table presentation"
        >
          <EachWayColourSchemeToggle onChange={setTableTheme} value={tableTheme} />
        </div>
      </div>
      {!visualV2 ? <LedgerViewContext ledger="extra-place" activeControls={Object.entries(tableFilters).filter(([key, value]) => Boolean(value) && !(key === "view" && value === "recent")).length} searchActive={query.trim().length > 0} totalRows={tableRows.length} visibleRows={pageableRows.length} /> : null}
      {visualV2 ? <DesignLedgerPagination
        currentPage={effectivePage}
        dataPdId="extra-place.pagination.top"
        label="Extra Place"
        onPageChange={setCurrentPage}
        onPageSizeChange={(nextPageSize) => { setPageSize(nextPageSize); setCurrentPage(1); }}
        pageCount={pageCount}
        pageSize={pageSize}
        totalRows={pageableRows.length}
      /> : <LedgerPagination
        ariaLabel="Extra Place pagination"
        currentPage={effectivePage}
        onPageChange={setCurrentPage}
        onPageSizeChange={(nextPageSize) => {
          setPageSize(nextPageSize);
          setCurrentPage(1);
        }}
        pageCount={pageCount}
        pageSize={pageSize}
        position="top"
        totalRows={pageableRows.length}
      />}
      {visualV2 ? <DesignLedgerNarrowToggle expanded={mobileDetail} onToggle={() => setMobileDetail(value => !value)} /> : null}
      <ExtraPlaceTable
        columnOrder={columnOrder}
        columnWidths={columnWidths}
        setColumnWidths={setColumnWidths}
        warningRows={warningRows}
        profileName={profileName ?? profileId}
        bookmakerCatalogue={bookmakerCatalogue}
        outOfRangeIssueIds={new Set(
          outOfRangeIssueRows.map((row) => row.each_way_extra_place_id),
        )}
        onDelete={requestDelete}
        onEdit={openRow}
        onWarning={openWarning}
        onSelect={setSelectedGridRowId}
        onResult={(row, result) => void saveResult(row, result)}
        providerIdsByName={providerIdsByName}
        rows={paginatedRows}
        selectedRowId={selectedGridRowId}
        currentTime={currentTime}
        visibleColumns={visibleColumns}
        visualV2={visualV2}
        narrowDetail={visualV2 && mobileDetail}
      />
      {visualV2 ? <DesignLedgerMobileRows dataPdId="extra-place.labelled-details" expanded={mobileDetail} onRowOpen={openRowById} rows={paginatedRows.map(row => ({
        id: row.each_way_extra_place_id,
        title: row.runner || row.each_way_extra_place_id,
        status: row.status,
        subtitle: row.race || "Race needed",
        fields: [
          { key: "date", label: "Date / time", value: <LedgerCompactDate value={row.placed_at} fallback="Not recorded" /> },
          { key: "runner", label: "Runner / Race", value: <><strong>{row.runner || "Runner needed"}</strong><br />{row.race || "Race needed"}</> },
          { key: "bookmaker", label: "Bookmaker", value: row.bookmaker ? <BookmakerIdentity bookmaker={row.bookmaker} catalogueId={catalogueIdForBookmaker(providerIdsByName, row.bookmaker)} catalogue={bookmakerCatalogue} mode="Brand badge" /> : "Bookmaker needed" },
          { key: "stake", label: "E/W Stake", value: neutralValue(row.each_way_stake) },
          { key: "backOdds", label: "Back Odds", value: row.back_odds || "—" },
          { key: "terms", label: "E/W Terms", value: `1 / ${row.place_term_denominator || "—"}` },
          { key: "placeOdds", label: "Place Odds", value: row.place_back_odds || "—" },
          { key: "winLayOdds", label: "Win Lay Odds", value: row.win_lay_odds || "—" },
          { key: "winLayStake", label: "Win Lay Stake", value: neutralValue(row.win_lay_stake) },
          { key: "winLiability", label: "Win Lay Liab", value: neutralValue(row.win_liability) },
          { key: "placeLayOdds", label: "Place Lay Odds", value: row.place_lay_odds || "—" },
          { key: "placeLayStake", label: "Place Lay Stake", value: neutralValue(row.place_lay_stake) },
          { key: "placeLiability", label: "Place Lay Liab", value: neutralValue(row.place_liability) },
          { key: "rating", label: "Rating %", value: <RatingPill rating={row.rating_percent} /> },
          { key: "impliedOdds", label: "Implied Odds", value: decimalDisplay(row.implied_odds) },
          { key: "qualLoss", label: "Qual Loss", value: value(row.qualifying_loss) },
          { key: "epProfit", label: "EP Profit", value: <EpProfit row={row} /> },
          { key: "status", label: "Status", value: row.status || "—" },
        ],
      }))} /> : null}
      {visualV2 ? <DesignLedgerPagination
        currentPage={effectivePage}
        dataPdId="extra-place.pagination.bottom"
        label="Extra Place"
        onPageChange={setCurrentPage}
        onPageSizeChange={(nextPageSize) => { setPageSize(nextPageSize); setCurrentPage(1); }}
        pageCount={pageCount}
        pageSize={pageSize}
        totalRows={pageableRows.length}
      /> : null}
            {!visualV2 ? <LedgerPagination
        ariaLabel="Extra Place pagination"
        currentPage={effectivePage}
        onPageChange={setCurrentPage}
        onPageSizeChange={(nextPageSize) => {
          setPageSize(nextPageSize);
          setCurrentPage(1);
        }}
        pageCount={pageCount}
        pageSize={pageSize}
        position="bottom"
        totalRows={pageableRows.length}
      /> : null}
      </DesignLedgerScreen>
      {visualV2 ? quickViewPanel : null}
      </> : null}
      {open && cellEditor.session ? <LedgerFloatingCellEditor compact commitOnTab={cellEditor.session.column !== "runner"} session={cellEditor.session} ledger="Extra Place" label={{ date: "Date / time", bookmaker: "Bookmaker", stake: "E/W Stake" }[cellEditor.session.column] ?? "Runner / Race"} dirty={isDirty} pending={saving} error={typeof error === "string" ? error : JSON.stringify(error)} onSave={async () => { const saved = await save(); if (saved) cellEditor.close(); return saved; }} onCancel={() => { setForm(pristine); setOpen(false); cellEditor.close(); }} onReview={() => cellEditor.close()}>
        {cellEditor.session.column === "runner" ? <DesignRunnerRaceCellFields dataPdId="extra-place.cell-editor.runner-race" runner={form.runner} race={form.race} onRunnerChange={value => { setError(""); update("runner", value); }} onRaceChange={value => { setError(""); update("race", value); }} /> : cellEditor.session.column === "date" ? <input aria-label="Date / time" className={designFloatingCellInputClass} data-pd-id="extra-place.cell-editor.date" onChange={event => { setError(""); update("placed_at", event.target.value); }} type="datetime-local" value={toDateTimeLocalValue(form.placed_at)} /> : cellEditor.session.column === "bookmaker" ? <select aria-label="Bookmaker" className={designFloatingCellInputClass} data-pd-id="extra-place.cell-editor.bookmaker" onChange={event => { setError(""); update("bookmaker", event.target.value); update("bookmaker_account", event.target.value); }} value={form.bookmaker}>{extraPlaceBookmakerOptions(accountAuthorities, form).map(option => <option key={option} value={option}>{option}</option>)}</select> : cellEditor.session.column === "stake" ? <input aria-label="E/W Stake" className={designFloatingCellInputClass} data-pd-id="extra-place.cell-editor.stake" inputMode="decimal" onChange={event => { setError(""); setForm(current => ({ ...current, each_way_stake: event.target.value })); }} pattern="[0-9]+(\\.[0-9]+)?" title="Enter a non-negative decimal stake" type="text" value={form.each_way_stake} /> : null}
      </LedgerFloatingCellEditor> : null}
      {typeof document !== "undefined" && open && !cellEditor.active
        ? <LedgerWorkbenchHost visualV2={visualV2} onDismiss={() => void close()} backdropClassName="modal-backdrop modal-backdrop-extra-place" portalLegacy revealEntryFocus>
              {visualV2 ? <DesignFinancialWorkbenchPageHead dataPdId="extra-place.workbench.page-head" title={selectedId ? `Edit Extra Place · ${selectedId}` : "Add Extra Place"} description="Review racing, placement and result evidence" /> : null}
              <section
                aria-label={
                  selectedId ? "Edit Extra Place row" : "Create Extra Place row"
                }
                aria-modal={visualV2 ? undefined : "true"}
                className={visualV2 ? `sportsbook-v2-workbench ${financialWorkbenchSurfaceClass} ${financialWorkbenchEntryClass}` : "content-panel stack workflow-editor-panel modal-panel workflow-editor-modal sportsbook-tabbed-editor-modal extra-place-editor-modal"}
                data-pd-id="extra-place.editor.dialog"
                onClick={(event) => event.stopPropagation()}
                ref={editorRef}
                role="dialog"
                tabIndex={-1}
              >
                <div
                  className={`workflow-panel-header workflow-editor-header${visualV2 ? ` ${financialWorkbenchHeaderClass}` : ""}`}
                  data-pd-id="extra-place.editor.header"
                >
                  {visualV2 ? <DesignFinancialWorkbenchContext eyebrow="Extra Place Workbench" title={selectedId ? "Edit Extra Place" : "Add Extra Place"} context={`${profileName || "Current Profile"} · ${form.runner || "New racing opportunity"}`} /> : <>
                  <div className="stack workflow-editor-title-stack">
                    <span className="eyebrow">
                      {selectedId
                        ? "Edit Extra Place row"
                        : "Create Extra Place row"}
                    </span>
                    <strong className="workflow-header-title">
                      {form.runner || "New racing opportunity"}
                    </strong>
                  </div>
                  <section
                    aria-label="Extra Place editor context"
                    className="editor-compact-summary"
                  >
                    <span className="table-chip">{form.mode}</span>
                    <span className="table-chip">{form.status}</span>
                    <RatingPill rating={preview?.rating_percent} />
                    <span className="table-chip">
                      Implied odds {decimalDisplay(preview?.implied_odds)}
                    </span>
                    <span className="table-chip editor-summary-value-chip">
                      {value(preview?.final_value || preview?.current_value)}
                    </span>
                  </section>
                  <HeaderActions
                    index={stepIndex}
                    onClose={() => void close()}
                    onStep={setStep}
                    steps={stepIds}
                  />
                  </>}
                  <LedgerEditorTabRail
                    activeTabId={step}
                    ariaLabel="Extra Place editor steps"
                    guidedTargetTabId={needed}
                    onActiveTabChange={(next) => setStep(next as StepId)}
                    tabs={tabs}
                    visualV2={visualV2}
                    financialWorkbench={visualV2}
                    labPageWorkbench={visualV2}
                  />
                </div>
                <div className="workflow-editor-body">
                  <DesignFinancialWorkbenchColumns dataPdId="extra-place.editor.columns" enabled={visualV2} footerInGrid={false}>
                  <div className={visualV2 ? labStyles.entryFields : undefined}>
                  {visualV2 && warningContext && selectedId ? <LedgerWarningContextNotice key={`${profileId}:${selectedId}:${warningContext.label}`} field={warningContext.field} instruction={warningContext.instruction} label={warningContext.label} /> : null}
                  {isGuidedAccessEnabled(guidedAccessMode) &&
                  !guideDismissed &&
                  needed ? (
                    <Guidance
                      onDismiss={() => setGuideDismissed(true)}
                      onGo={() => setStep(needed)}
                      step={needed}
                    />
                  ) : isGuidedAccessEnabled(guidedAccessMode) &&
                    guideDismissed &&
                    needed ? (
                    <button
                      className="button-link guided-entry-restore"
                      onClick={() => setGuideDismissed(false)}
                      type="button"
                    >
                      Show guide
                    </button>
                  ) : null}
                  {error ? (
                    <p className="editor-validation-banner" role="alert">
                      {error}
                    </p>
                  ) : null}
                  {form.calculation_provenance === "imported_historical" ? (
                    <section className="content-subpanel stack" data-pd-id="extra-place.editor.historical-mode">
                      <div><span className="eyebrow">Historical / Manual</span><h3>Imported historical outcome</h3></div>
                      <p className="field-hint">The source E/W stake, known race details and imported realised P&amp;L are preserved. Missing modern calculator inputs are not inferred.</p>
                      <div className="form-grid">
                        <Field label="Imported realised P&L" onChange={(next) => update("imported_historical_pnl", next)} value={form.imported_historical_pnl} />
                        <div className="field-control"><span>Calculation provenance</span><span className="table-chip table-chip-warning">Historical imported</span></div>
                      </div>
                    </section>
                  ) : null}
                  <div className="form-grid">
                    <LedgerEditorTabPanel activeTabId={step} tabId="calculate">
                      <Calculate
                        accountAccess={selectedAccountAccess}
                        bookmakerCatalogue={bookmakerCatalogue}
                        bookmakerOptions={accountOptions.bookmakers}
                        bookmakerQuickOptions={bookmakerQuickOptions}
                        exchangeOptions={accountOptions.exchanges}
                        exchangeQuickOptions={exchangeQuickOptions}
                        form={form}
                        onRaceDatePick={applyRaceDate}
                        onRacePaste={applyRacePaste}
                        onRaceUpdate={updateRace}
                        onUpdate={update}
                        preview={preview}
                        rows={rows}
                      />
                    </LedgerEditorTabPanel>
                    <LedgerEditorTabPanel activeTabId={step} tabId="settlement">
                      <Settlement
                        form={form}
                        onUpdate={update}
                        preview={preview}
                        results={resultOptions}
                      />
                      {selectedRow ? (
                        <FinancialHistoryPanel
                          activityId={selectedRow.each_way_extra_place_id}
                          ledger="extra_place"
                          profileId={profileId}
                        />
                      ) : null}
                    </LedgerEditorTabPanel>
                  </div>
                  </div>
                  {visualV2 ? <DesignFinancialWorkbenchAside dataPdId="extra-place.editor.financial-context" title="Recorded racing context" facts={[
                    { label: "Mode", value: form.mode || "Not recorded" },
                    { label: "Status", value: form.status || "Prospecting" },
                    { label: "Implied odds", value: decimalDisplay(preview?.implied_odds) },
                    { label: "Current / final value", value: value(preview?.final_value || preview?.current_value) },
                  ]} /> : null}
                  </DesignFinancialWorkbenchColumns>
                </div>
                <footer
                  className={`field-span-2 workflow-editor-footer${visualV2 ? ` ${financialWorkbenchFooterClass}` : ""}`}
                  data-pd-id="extra-place.editor.actions"
                >
                  <div className="tracker-nav workflow-editor-footer-primary">
                    {visualV2 ? <>
                      <details className={labStyles.footerMore}><summary>More actions</summary>
                        <button className={labStyles.secondaryButton} disabled={saving} onClick={() => setForm(pristine)} type="button">Revert draft</button>
                        {selectedRow ? <button className={labStyles.dangerButton} disabled={saving} onClick={() => requestDelete(selectedRow)} type="button">Delete record</button> : null}
                      </details>
                      <button className={labStyles.secondaryButton} disabled={saving} onClick={() => void close()} type="button">Cancel</button>
                      <button className={labStyles.primaryButton} disabled={saving || (accountUseBlocked && !isNotesOnlyExistingEdit)} onClick={() => void save()} type="button">{saving ? <><span aria-hidden="true" className="button-spinner" />Saving</> : selectedRow ? "Save Changes" : "Save"}</button>
                    </> : null}
                    {!visualV2 ? <>
                    <button
                      className={visualV2 ? labStyles.primaryButton : "modal-primary-button"}
                      disabled={saving || (accountUseBlocked && !isNotesOnlyExistingEdit)}
                      onClick={() => void save()}
                      type="button"
                    >
                      {saving ? (
                        <>
                          <span aria-hidden="true" className="button-spinner" />
                          Saving
                        </>
                      ) : (
                        "Save"
                      )}
                    </button>
                    {selectedRow ? (
                      <button
                        className={visualV2 ? labStyles.dangerButton : "review-chip review-chip-danger"}
                        disabled={saving}
                        onClick={() => requestDelete(selectedRow)}
                        type="button"
                      >
                        Delete
                      </button>
                    ) : null}
                    <button
                      className={visualV2 ? labStyles.secondaryButton : "review-chip"}
                      disabled={saving}
                      onClick={() => setForm(pristine)}
                      type="button"
                    >
                      Revert
                    </button>
                    <button
                      className={visualV2 ? labStyles.secondaryButton : "review-chip"}
                      disabled={saving}
                      onClick={() => void close()}
                      type="button"
                    >
                      {visualV2 ? "Cancel" : "Close"}
                    </button>
                    </> : null}
                  </div>
                  {!visualV2 ? <div className="tracker-nav workflow-editor-footer-nav">
                    <button
                      className="review-chip review-chip-action-previous"
                      disabled={stepIndex === 0}
                      onClick={() => setStep(stepIds[stepIndex - 1])}
                      type="button"
                    >
                      Previous
                    </button>
                    <button
                      className="review-chip review-chip-action-next"
                      disabled={stepIndex === stepIds.length - 1}
                      onClick={() => setStep(stepIds[stepIndex + 1])}
                      type="button"
                    >
                      Next
                    </button>
                  </div> : null}
                </footer>
              </section>
            </LedgerWorkbenchHost>
        : null}
      {typeof document !== "undefined" && deleteTarget
        ? createPortal(
            <div
              className="modal-backdrop modal-backdrop-elevated"
              onClick={() => !saving && setDeleteTarget(null)}
            >
              <section
                aria-label="Confirm Extra Place deletion"
                aria-modal="true"
                className="content-panel stack modal-panel extra-place-delete-dialog"
                onClick={(event) => event.stopPropagation()}
                role="dialog"
              >
                <div className="stack">
                  <span className="eyebrow">Delete Extra Place row</span>
                  <h2>{deleteTarget.runner || "This racing row"}</h2>
                  <p>
                    {deleteTarget.status === "Settled"
                      ? "This settled row requires a deletion reason for the audit log."
                      : "This removes the row from this profile ledger."}
                  </p>
                  {deleteTarget.status === "Settled" ? (
                    <label className="field-control">
                      <span>Deletion reason</span>
                      <textarea
                        autoFocus
                        onChange={(event) =>
                          setDeletionReason(event.target.value)
                        }
                        value={deletionReason}
                      />
                    </label>
                  ) : null}
                </div>
                <div className="dialog-actions">
                  <button
                    className="button-link"
                    disabled={saving}
                    onClick={() => setDeleteTarget(null)}
                    type="button"
                  >
                    Cancel
                  </button>
                  <button
                    className="review-chip review-chip-destructive"
                    disabled={
                      saving ||
                      (deleteTarget.status === "Settled" &&
                        !deletionReason.trim())
                    }
                    onClick={() => void confirmDelete()}
                    type="button"
                  >
                    {saving ? (
                      <>
                        <span aria-hidden="true" className="button-spinner" />
                        Deleting
                      </>
                    ) : (
                      "Delete row"
                    )}
                  </button>
                </div>
              </section>
            </div>,
            document.body,
          )
        : null}
      {typeof document !== "undefined" && isFilterModalOpen
        ? createPortal(
            <ExtraPlaceFilterDialog
              dialogRef={filterDialogRef}
              columnOrder={columnOrder}
              columnWidths={columnWidths}
              onColumnOrderChange={setColumnOrder}
              onColumnWidthChange={(key, width) => setColumnWidths(current => ({ ...current, [key]: width }))}
              filters={tableFilters}
              view={filterDialogView}
              visualV2={visualV2}
              onChange={(key, next) => {
                setTableFilters((current) => ({ ...current, [key]: next }));
                setCurrentPage(1);
              }}
              onClear={() => {
                setTableFilters(emptyTableFilters);
                setCurrentPage(1);
              }}
              onRestoreColumns={() => { setVisibleColumns(defaultVisibleColumns); setColumnOrder(ledgerColumnContracts["each-way-extra-places"].map(column => column.key)); setColumnWidths({ ...ledgerColumnWidths["each-way-extra-places"] }); }}
              onClose={() => setIsFilterModalOpen(false)}
              onToggleColumn={(key) =>
                setVisibleColumns((current) => ({
                  ...current,
                  [key]: !current[key],
                }))
              }
              options={extraPlaceFilterOptions}
              visibleColumns={visibleColumns}
            />,
            document.body,
          )
        : null}
    </section>
  );
}

function Stat({
  label,
  value: statValue,
  detail,
}: {
  label: string;
  value: number | string;
  detail: string;
}) {
  return (
    <article className="stat-card">
      <span className="eyebrow">{label}</span>
      <strong>{statValue}</strong>
      <span>{detail}</span>
    </article>
  );
}
function ExtraPlaceFilterDialog({
  dialogRef,
  columnOrder,
  columnWidths,
  onColumnOrderChange,
  onColumnWidthChange,
  filters,
  view,
  visualV2,
  onChange,
  onClear,
  onRestoreColumns,
  onClose,
  onToggleColumn,
  options,
  visibleColumns,
}: {
  dialogRef: RefObject<HTMLElement | null>;
  columnOrder: string[];
  columnWidths: Record<string, number>;
  onColumnOrderChange: (order: string[]) => void;
  onColumnWidthChange: (key: string, width: number) => void;
  filters: ExtraPlaceTableFilters;
  view: "filters" | "columns";
  visualV2: boolean;
  onChange: <TKey extends keyof ExtraPlaceTableFilters>(
    key: TKey,
    value: ExtraPlaceTableFilters[TKey],
  ) => void;
  onClear: () => void;
  onRestoreColumns: () => void;
  onClose: () => void;
  onToggleColumn: (key: ExtraPlaceVisibleColumn) => void;
  options: {
    bookmakers: string[];
    terms: string[];
    winExchanges: string[];
    placeExchanges: string[];
    statuses: string[];
    results: string[];
  };
  visibleColumns: ExtraPlaceVisibleColumns;
}) {
  const columns: Array<[ExtraPlaceVisibleColumn, string]> = [
    ["back_odds", "Back Odds"],
    ["terms", "E/W Terms"],
    ["place_odds", "Place Odds"],
    ["win_lay_odds", "Win Lay Odds"],
    ["win_lay_stake", "Win Lay Stake"],
    ["win_lay_liability", "Win Lay Liability"],
    ["place_lay_odds", "Place Lay Odds"],
    ["place_lay_stake", "Place Lay Stake"],
    ["place_lay_liability", "Place Lay Liability"],
    ["rating", "Rating"],
    ["implied_odds", "Implied Odds"],
  ];
  const visibleKey: Record<string, ExtraPlaceVisibleColumn> = { backOdds: "back_odds", terms: "terms", placeOdds: "place_odds", winLayOdds: "win_lay_odds", winLayStake: "win_lay_stake", winLiability: "win_lay_liability", placeLayOdds: "place_lay_odds", placeLayStake: "place_lay_stake", placeLiability: "place_lay_liability", rating: "rating", impliedOdds: "implied_odds" };
  return (
    <LedgerControlOverlay anchorId={view === "columns" ? "extra-place.toolbar.columns" : "extra-place.toolbar.filter"} label={view === "columns" ? "Columns" : "Filters"} onClose={onClose} visualV2={visualV2}>
      <section
        aria-label={visualV2 && view === "columns" ? "Extra Place column controls" : "Extra Place filter controls"}
        aria-modal={visualV2 ? undefined : "true"}
        className="modal-panel stack extra-place-filter-dialog"
        data-pd-id="extra-place.filter.dialog"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onClose();
          }
        }}
        ref={dialogRef}
        role={visualV2 ? undefined : "dialog"}
        tabIndex={-1}
      >
        <div className="workflow-panel-header">
          <div className="stack">
            <span className="eyebrow">Table controls</span>
            <strong>{visualV2 && view === "columns" ? "Extra Place columns" : "Filter Extra Place rows"}</strong>
          </div>
          <button
            aria-label={visualV2 && view === "columns" ? "Close Extra Place column controls" : "Close Extra Place filter controls"}
            className="modal-close-button"
            data-initial-focus
            onClick={onClose}
            type="button"
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              close
            </span>
          </button>
        </div>
        {(!visualV2 || view === "filters") ? <div className="form-grid">
          <ChoiceField
            label="View"
            onChange={(next) =>
              onChange("view", next as ExtraPlaceTableFilters["view"])
            }
            options={["all", "open", "settled", "issues"]}
            value={filters.view}
          />
          <ChoiceField
            label="Bookmaker"
            onChange={(next) => onChange("bookmaker", next)}
            options={options.bookmakers}
            value={filters.bookmaker}
          />
          <ChoiceField
            label="Bet type"
            onChange={(next) =>
              onChange("mode", next as ExtraPlaceTableFilters["mode"])
            }
            options={["Each Way", "Extra Place"]}
            value={filters.mode}
          />
          <ChoiceField
            label="E/W terms"
            onChange={(next) => onChange("place_term_denominator", next)}
            options={options.terms}
            value={filters.place_term_denominator}
          />
          <ChoiceField
            label="Win exchange"
            onChange={(next) => onChange("win_exchange", next)}
            options={options.winExchanges}
            value={filters.win_exchange}
          />
          <ChoiceField
            label="Place exchange"
            onChange={(next) => onChange("place_exchange", next)}
            options={options.placeExchanges}
            value={filters.place_exchange}
          />
          <ChoiceField
            label="Status"
            onChange={(next) => onChange("status", next)}
            options={options.statuses}
            value={filters.status}
          />
          <ChoiceField
            label="Result"
            onChange={(next) => onChange("result", next)}
            options={options.results}
            value={filters.result}
          />
          <ChoiceField
            label="Issue type"
            onChange={(next) =>
              onChange("issue_type", next as ExtraPlaceIssueFilter)
            }
            options={["any", "all-issues", "calculation", "outcome-needed"]}
            value={filters.issue_type}
          />
        </div> : null}
        {visualV2 && view === "columns" ? <LedgerColumnOrderControls module="each-way-extra-places" order={columnOrder} onChange={onColumnOrderChange} presentation={{ isVisible: key => !visibleKey[key] || visibleColumns[visibleKey[key]], onToggleVisibility: key => { if (visibleKey[key]) onToggleColumn(visibleKey[key]); }, widthOf: key => columnWidths[key] ?? ledgerColumnWidths["each-way-extra-places"][key], onWidthChange: onColumnWidthChange, onRestore: onRestoreColumns, restoreId: "extra-place.toolbar.restore-columns" }} /> : null}
        {!visualV2 ? <section
          aria-label="Visible columns"
          className="extra-place-filter-columns"
        >
          <strong>Visible columns</strong>
                  {visualV2 ? <DesignLedgerToolbarAction dataPdId="extra-place.toolbar.restore-columns" onClick={onRestoreColumns}>Restore Default Columns</DesignLedgerToolbarAction> : null}
          <LedgerColumnOrderControls module="each-way-extra-places" order={columnOrder} onChange={onColumnOrderChange} />
          <div className="extra-place-quick-choice-row">
            {columns.map(([key, label]) => (
              <button
                aria-pressed={visibleColumns[key]}
                className={`review-chip${visibleColumns[key] ? " review-chip-action-positive" : ""}`}
                key={key}
                onClick={() => onToggleColumn(key)}
                type="button"
              >
                {visibleColumns[key] ? `Hide ${label}` : `Show ${label}`}
              </button>
            ))}
          </div>
          <small>
            Date/time, runner/race, bookmaker, E/W stake, qualifying loss, Extra
            Place profit and actions always remain visible.
          </small>
        </section> : null}
        <div className="modal-sticky-footer">
          {(!visualV2 || view === "filters") ? <button
            aria-label="Clear Extra Place filters"
            className="modal-close-button filter-dialog-clear-button"
            onClick={onClear}
            title="Clear filters"
            type="button"
          >
            <span aria-hidden="true" className="material-symbols-outlined">close</span>
          </button> : null}
          {!visualV2 ? <button
            className="modal-primary-button"
            onClick={onClose}
            type="button"
          >
            Done
          </button> : null}
        </div>
      </section>
    </LedgerControlOverlay>
  );
}
function ExtraPlaceTable({
  columnOrder,
  columnWidths,
  setColumnWidths,
  warningRows,
  profileName,
  bookmakerCatalogue,
  currentTime,
  outOfRangeIssueIds,
  providerIdsByName,
  rows,
  visibleColumns,
  visualV2,
  narrowDetail,
  onDelete,
  onEdit,
  onWarning,
  onSelect,
  onResult,
  selectedRowId,
}: {
  columnOrder: string[];
  columnWidths: Record<string, number>;
  setColumnWidths: Dispatch<SetStateAction<Record<string, number>>>;
  warningRows: ReturnType<typeof useLedgerWarningExpansion>;
  profileName: string;
  bookmakerCatalogue: MasterAccountCatalogueRecord[];
  currentTime: number;
  outOfRangeIssueIds: Set<string>;
  providerIdsByName: Record<string, string>;
  rows: Row[];
  visibleColumns: ExtraPlaceVisibleColumns;
  visualV2: boolean;
  narrowDetail: boolean;
  onDelete: (row: Row) => void;
  onEdit: (row: Row, cell?: LedgerCellSession) => void;
  onWarning: (row: Row, label: string) => void;
  onSelect: (rowId: string) => void;
  onResult: (row: Row, result: string) => void;
  selectedRowId: string | null;
}) {
  const columns = ledgerColumnContracts["each-way-extra-places"].map(column => column.key);
  const visible = (key: (typeof columns)[number]) =>
    !["backOdds", "terms", "placeOdds", "winLayOdds", "winLayStake", "winLiability", "placeLayOdds", "placeLayStake", "placeLiability", "rating", "impliedOdds"].includes(key) ||
    visibleColumns[
      ({ backOdds: "back_odds", terms: "terms", placeOdds: "place_odds", winLayOdds: "win_lay_odds", winLayStake: "win_lay_stake", winLiability: "win_lay_liability", placeLayOdds: "place_lay_odds", placeLayStake: "place_lay_stake", placeLiability: "place_lay_liability", rating: "rating", impliedOdds: "implied_odds" } as Record<string, ExtraPlaceVisibleColumn>)[key]
    ];
  const activeColumns = ledgerOrderedColumns(columns.filter(visible).map(key => ({ key })), visualV2 ? columnOrder : []).map(column => column.key);
  const startResize = (
    event: React.MouseEvent<HTMLSpanElement>,
    key: (typeof columns)[number],
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const initial = columnWidths[key];
    const start = event.clientX;
    const move = (next: MouseEvent) =>
      setColumnWidths((current) => ({
        ...current,
        [key]: Math.max(96, Math.round(initial + next.clientX - start)),
      }));
    const stop = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", stop);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop);
  };
  return (
    <LedgerTableScroll dataPdId="extra-place.table-scroll" visualV2={visualV2} narrowDetail={narrowDetail} cellNavigation={{ label: "Extra Place", onSelect, onActivate: (rowId, column, anchor) => { const row = rows.find(item => item.each_way_extra_place_id === rowId); if (!row) return; if (column === "runner" || (["date", "bookmaker", "stake"] as string[]).includes(column) && !extraPlaceTypedCellEligibility(row, column)) { onEdit(row, { column, anchor }); return; } return { reason: (["date", "bookmaker", "stake"] as string[]).includes(column) ? extraPlaceTypedCellEligibility(row, column)! : ledgerCellDecision("each-way-extra-places", column, (row ?? {}) as unknown as Record<string, unknown>, false).reason, onReview: () => onEdit(row) }; } }}>
      <table className="data-table extra-place-data-table">
        <colgroup>
          {activeColumns.map((key) => <col key={key} style={{ width: `${columnWidths[key]}px` }} />)}
        </colgroup>
        <thead>
          <tr>
            {activeColumns.map(key => <ResizableHeader
              className={key === "bookmaker" || key === "stake" || ["backOdds", "terms", "placeOdds"].includes(key) ? "extra-place-column-back" : ["winLayOdds", "winLayStake", "winLiability"].includes(key) ? "extra-place-column-win-lay" : ["placeLayOdds", "placeLayStake", "placeLiability"].includes(key) ? "extra-place-column-place-lay" : undefined}
              key={key}
              label={ledgerColumnContracts["each-way-extra-places"].find(column => column.key === key)?.label ?? key}
              onResize={event => startResize(event, key)}
            />)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => <Fragment key={row.each_way_extra_place_id}>
            <LedgerRow
              profileName={profileName}
              bookmakerCatalogue={bookmakerCatalogue}
              currentTime={currentTime}
              warningCount={displayedExtraPlaceIssues(row, currentTime).length}
              warningOpen={warningRows.expandedId === row.each_way_extra_place_id}
              onToggleWarnings={() => warningRows.toggle(row.each_way_extra_place_id)}
              warningTriggerRef={warningRows.triggerRef(row.each_way_extra_place_id)}
              onDelete={() => onDelete(row)}
              onEdit={() => onEdit(row)}
              onResult={(result) => onResult(row, result)}
              outsideTrackerRange={outOfRangeIssueIds.has(
                row.each_way_extra_place_id,
              )}
              providerIdsByName={providerIdsByName}
              row={row}
              selected={selectedRowId === row.each_way_extra_place_id}
              visualV2={visualV2}
              visibleColumns={visibleColumns}
              columnOrder={columnOrder}
            />
            {visualV2 ? <LedgerWarningDetailsRow identity={row.each_way_extra_place_id} colSpan={activeColumns.length} open={warningRows.expandedId === row.each_way_extra_place_id} record={row.runner || row.race || row.each_way_extra_place_id} profile={profileName} warnings={displayedExtraPlaceIssues(row, currentTime).map(label => ({ ...ledgerWarningPresentation("each-way-extra-places", label), tone: /^(result needed|outcome needed)$/i.test(label) ? "danger" as const : "warning" as const }))} onClose={() => warningRows.close(row.each_way_extra_place_id)} onReview={warning => onWarning(row, warning.label)} /> : null}
          </Fragment>)}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={activeColumns.length}>
                No Extra Place rows match this view.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </LedgerTableScroll>
  );
}
function ResizableHeader({ className = "", label, onResize }: { className?: string; label: string; onResize: (event: React.MouseEvent<HTMLSpanElement>) => void }) {
  return <th className={className} scope="col"><div className="table-header-cell"><span className="table-header-label">{label}</span><span aria-hidden="true" className="table-column-resize-handle" onMouseDown={onResize} /></div></th>;
}
function LedgerRow({
  profileName,
  bookmakerCatalogue,
  currentTime,
  outsideTrackerRange,
  providerIdsByName,
  row,
  selected,
  visualV2,
  visibleColumns,
  columnOrder,
  onDelete,
  onEdit,
  onResult,
  warningCount,
  warningOpen,
  onToggleWarnings,
  warningTriggerRef,
}: {
  profileName: string;
  bookmakerCatalogue: MasterAccountCatalogueRecord[];
  currentTime: number;
  outsideTrackerRange: boolean;
  providerIdsByName: Record<string, string>;
  row: Row;
  selected: boolean;
  visualV2: boolean;
  visibleColumns: ExtraPlaceVisibleColumns;
  columnOrder: string[];
  onDelete: () => void;
  onEdit: () => void;
  onResult: (result: string) => void;
  warningCount: number;
  warningOpen: boolean;
  onToggleWarnings: () => void;
  warningTriggerRef: (node: HTMLButtonElement | null) => void;
}) {
  const rowIssues = getRowIssues(row);
  const issueCount = rowIssues.length;
  const issue = !["resolved", "historical_imported"].includes(row.calculation_state) || issueCount > 0;
  const outcomes = resultChoices(
    row.mode,
    row.bookmaker_places ?? undefined,
    row.exchange_places ?? undefined,
  );
  const raceReady = getExtraPlaceRaceReadyState({
    now: currentTime,
    placedAt: row.placed_at,
    status: row.status,
  });
  // Result due is an operational cue, not an additional data-completeness issue.
  const displayIssues = displayedExtraPlaceIssues(row, currentTime);
  const visibleIssues = displayIssues.slice(0, 4);
  const cell = (column: string) => ({ "data-ledger-row": row.each_way_extra_place_id, "data-ledger-column": column, "data-pd-id": `extra-place.cell.${row.each_way_extra_place_id}.${column}` });
  return (
    <FinancialValueReplayGroup>
    <tr
      className={`${selected ? "is-selected-row " : ""}${issue ? issueCount > 4 ? "row-state-issue-danger" : "row-state-issue-warning" : ""}${raceReady?.tone === "due" ? " extra-place-row-result-due" : ""}${outsideTrackerRange ? " extra-place-row-outside-range" : ""}`}
      onClick={visualV2 ? undefined : onEdit}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onEdit();
        }
      }}
      tabIndex={0}
    >
      <ExtraPlaceOrderedCells order={visualV2 ? columnOrder : []}>
      <td {...cell("date")}>
        {!visualV2 && (row.calculation_state === "historical_imported" ? <div className="row-issue-overlay"><span className="table-chip table-chip-warning">Historical / Manual</span></div> : displayIssues.length > 0 ? (
          <div aria-label={`Issues for ${row.runner || "Extra Place row"}`} className="row-issue-overlay">
            {visibleIssues.map((label) => (
              <span
                className={`table-chip${label === "Result Needed" ? " table-chip-result-needed" : " table-chip-warning"}`}
                key={label}
              >
                {label}
              </span>
            ))}
            {displayIssues.length > visibleIssues.length ? (
              <span className="table-chip table-chip-muted">
                {displayIssues.length - visibleIssues.length}+ Issues
              </span>
            ) : null}
          </div>
        ) : null)}
        {visualV2 ? <div className="ledger-warning-date"><LedgerCompactDate value={row.placed_at} fallback="Not recorded" /><LedgerWarningTrigger identity={row.each_way_extra_place_id} count={warningCount} tone={highestLedgerWarningTone(displayedExtraPlaceIssues(row, currentTime).map(label => ({ tone: /^(result needed|outcome needed)$/i.test(label) ? "danger" : "warning" })))} open={warningOpen} record={row.runner || row.race || row.each_way_extra_place_id} profile={profileName} onToggle={onToggleWarnings} triggerRef={warningTriggerRef} /></div> : formatLedgerDateTime(row.placed_at)}
      </td>
      <td {...cell("runner")}>
        <strong>{row.runner || "Runner needed"}</strong>
        <br />
        {row.race || "Race needed"}
      </td>
      <td {...cell("bookmaker")}>
        {row.bookmaker ? (
          <BookmakerIdentity
            bookmaker={row.bookmaker}
            catalogueId={catalogueIdForBookmaker(providerIdsByName, row.bookmaker)}
            catalogue={bookmakerCatalogue}
            mode="Brand badge"
          />
        ) : (
          "Bookmaker needed"
        )}
      </td>
      <td {...cell("stake")}>
        <span className="extra-place-stake-stack">
          {neutralValue(row.each_way_stake)}
          <small>
            {neutralValue(row.each_way_stake)} each way,{" "}
            {neutralValue(String((asNumber(row.each_way_stake) ?? 0) * 2))}{" "}
            total
          </small>
        </span>
      </td>
      {visibleColumns.back_odds ? <td {...cell("backOdds")}>{row.back_odds || "-"}</td> : null}
      {visibleColumns.terms ? (
        <td {...cell("terms")}>1 / {row.place_term_denominator || "-"}</td>
      ) : null}
      {visibleColumns.place_odds ? <td {...cell("placeOdds")}>{row.place_back_odds || "-"}</td> : null}
      {visibleColumns.win_lay_odds ? <td {...cell("winLayOdds")}><strong>{row.win_lay_odds || "-"}</strong><small>{row.win_exchange || "Unselected"}</small></td> : null}
      {visibleColumns.win_lay_stake ? (
        <td {...cell("winLayStake")}>{neutralValue(row.win_lay_stake)}</td>
      ) : null}
      {visibleColumns.win_lay_liability ? (
        <td {...cell("winLiability")}>{neutralValue(row.win_liability)}</td>
      ) : null}
      {visibleColumns.place_lay_odds ? (
        <td {...cell("placeLayOdds")}><strong>{row.place_lay_odds || "-"}</strong><small>{row.place_exchange || "Unselected"}</small></td>
      ) : null}
      {visibleColumns.place_lay_stake ? (
        <td {...cell("placeLayStake")}>{neutralValue(row.place_lay_stake)}</td>
      ) : null}
      {visibleColumns.place_lay_liability ? (
        <td {...cell("placeLiability")}>{neutralValue(row.place_liability)}</td>
      ) : null}
      {visibleColumns.rating ? <td {...cell("rating")}><RatingPill rating={row.rating_percent} /></td> : null}
      {visibleColumns.implied_odds ? <td {...cell("impliedOdds")}>{decimalDisplay(row.implied_odds)}</td> : null}
      <td {...cell("qualLoss")}>{value(row.qualifying_loss)}</td>
      <td {...cell("epProfit")}><EpProfit row={row} /></td>
      <td {...cell("status")}><StatusDisplay outsideTrackerRange={outsideTrackerRange} raceReady={raceReady} row={row} /></td>
      <td>
        {visualV2 ? <DesignLedgerRowActions label={row.runner || row.each_way_extra_place_id} onOpen={onEdit} secondary={[
          ...outcomes.map(([result, label]) => ({ label: `Record result: ${label}`, onClick: () => onResult(result) })),
          { label: "Delete Extra Place row", onClick: onDelete, destructive: true },
        ]} /> : <div
          className="table-action-row extra-place-table-actions"
          onClick={(event) => event.stopPropagation()}
        >
          <ResultAction outcomes={outcomes} onResult={onResult} row={row} />
          <button
            aria-label={`Delete ${row.runner || "Extra Place row"}`}
            className="icon-button icon-button-destructive table-action-button"
            onClick={onDelete}
            type="button"
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              delete
            </span>
          </button>
        </div>}
      </td>
      </ExtraPlaceOrderedCells>
    </tr>
    </FinancialValueReplayGroup>
  );
}
function ExtraPlaceOrderedCells({ children, order }: { children: ReactNode; order: string[] }) {
  if (!order.length) return <>{children}</>;
  const positions = new Map(order.map((key, index) => [key, index]));
  const keyOf = (child: ReactNode) => isValidElement<{ "data-ledger-column"?: string }>(child) ? child.props["data-ledger-column"] ?? "actions" : "actions";
  return <>{Children.toArray(children).sort((left, right) => (positions.get(keyOf(left)) ?? Number.MAX_SAFE_INTEGER) - (positions.get(keyOf(right)) ?? Number.MAX_SAFE_INTEGER))}</>;
}
function RatingPill({ rating }: { rating: string | null | undefined }) {
  const numericRating = asNumber(rating);
  const tone = numericRating === null ? "neutral" : getMatchRatingPillTone(numericRating);
  return (
    <span className={`table-chip calculator-match-rating-pill extra-place-rating-pill calculator-match-rating-pill-${tone}${numericRating === null ? " extra-place-rating-pill-neutral" : ""}`}>
      Rating {numericRating === null ? "—" : `${numericRating.toFixed(2)}%`}
    </span>
  );
}
function EpProfit({ row }: { row: Row }) {
  if (row.mode !== "Extra Place") return <span className="extra-place-profit-neutral">-</span>;
  const hit = row.status === "Settled" && row.result === "Extra Place";
  const missed = row.status === "Settled" && !hit && row.result !== "Pending";
  const profit = asNumber(row.extra_place_profit);
  return (
    <span className={`extra-place-profit-value${hit ? " is-hit" : ""}${missed ? " is-missed" : ""}`}>
      {profit === null ? "£ -" : <FinancialValue value={profit} />}
    </span>
  );
}
function StatusDisplay({
  row,
  outsideTrackerRange = false,
  raceReady,
}: {
  row: Row;
  outsideTrackerRange?: boolean;
  raceReady: ReturnType<typeof getExtraPlaceRaceReadyState>;
}) {
  const position = row.finishing_position
    ? ordinalPosition(row.finishing_position)
    : row.status === "Settled"
      ? "Position needed"
      : "Pending";
  const statusCue = raceReady
    ? { label: raceReady.label, tone: raceReady.tone }
    : outsideTrackerRange
      ? { label: "Needs action · outside range", tone: "outside-range" }
      : null;
  return (
    <span className="extra-place-status-display">
      <strong>{position}</strong>
      <small className={row.result === "Extra Place" ? "extra-place-status-extra" : ""}>{row.result || "Pending"}</small>
      <small
        aria-hidden={statusCue ? undefined : true}
        className={statusCue ? `extra-place-race-ready extra-place-race-ready-${statusCue.tone}` : "extra-place-status-cue-placeholder"}
      >
        {statusCue?.label ?? "\u00a0"}
      </small>
    </span>
  );
}
function ResultAction({
  row,
  outcomes,
  onResult,
}: {
  row: Row;
  outcomes: string[][];
  onResult: (result: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => {
    setExpanded(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);
  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) closeMenu();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [closeMenu, expanded]);
  const openMenu = () => {
    const nextAnchor = triggerRef.current?.getBoundingClientRect() ?? null;
    setAnchor(nextAnchor);
    if (expanded) closeMenu();
    else setExpanded(true);
  };
  return (
    <div className="extra-place-result-action">
      <button
        aria-expanded={expanded}
        aria-haspopup="listbox"
        aria-label={`Update result for ${row.runner || "Extra Place row"}`}
        className="icon-button table-action-button"
        onClick={openMenu}
        ref={triggerRef}
        type="button"
      >
        <span aria-hidden="true" className="material-symbols-outlined">
          flag
        </span>
      </button>
      {expanded && anchor && typeof document !== "undefined" ? createPortal(
        <div
          aria-label={`Results for ${row.runner || "Extra Place row"}`}
          className="extra-place-result-menu"
          onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeMenu(); } }}
          ref={menuRef}
          role="listbox"
          style={{ top: anchor.bottom + 6, left: Math.max(8, anchor.right - 208) }}
        >
          {outcomes.map(([result, label]) => (
            <button
              aria-selected={false}
              key={result}
              onClick={() => {
                onResult(result);
                closeMenu();
              }}
              role="option"
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      , document.body) : null}
    </div>
  );
}
function HeaderActions({
  index,
  onClose,
  onStep,
  steps,
}: {
  index: number;
  onClose: () => void;
  onStep: (step: StepId) => void;
  steps: StepId[];
}) {
  return (
    <div className="tracker-nav workflow-editor-header-actions">
      <div className="workflow-editor-header-nav">
        <button
          className="review-chip review-chip-action-previous"
          disabled={index === 0}
          onClick={() => onStep(steps[index - 1])}
          type="button"
        >
          Previous
        </button>
        <button
          className="review-chip review-chip-action-next"
          disabled={index === steps.length - 1}
          onClick={() => onStep(steps[index + 1])}
          type="button"
        >
          Next
        </button>
      </div>
      <button
        aria-label="Close Extra Place editor"
        className="workflow-editor-cancel-button"
        onClick={onClose}
        type="button"
      >
        <span aria-hidden="true" className="material-symbols-outlined">
          close
        </span>
      </button>
    </div>
  );
}
function Guidance({
  step,
  onGo,
  onDismiss,
}: {
  step: StepId;
  onGo: () => void;
  onDismiss: () => void;
}) {
  const copy =
    step === "calculate"
      ? "Add the runner, race, date, bookmaker, stake, and lay odds."
      : "Select the settlement result.";
  return (
    <section
      className="guided-entry-banner guided-entry-banner-next_required"
      data-pd-id="extra-place.guided-entry"
      role="status"
    >
      <button className="guided-entry-action" onClick={onGo} type="button">
        <span className="eyebrow">Next required</span>
        <strong>
          {step === "calculate"
            ? copy
            : `Go to Settlement and ${copy.charAt(0).toLowerCase()}${copy.slice(1)}`}
        </strong>
      </button>
      <button
        aria-label="Dismiss Extra Place guide"
        className="icon-button guided-entry-dismiss"
        onClick={onDismiss}
        type="button"
      >
        <span aria-hidden="true" className="material-symbols-outlined">
          close
        </span>
      </button>
    </section>
  );
}
function Field({
  label,
  value: fieldValue,
  onChange,
  onBlur,
  onPaste,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: (value: string) => void;
  onPaste?: (value: string) => boolean;
  type?: string;
}) {
  const numericField = type === "number";
  return (
    <label className="field-control">
      <span>{label}</span>
      <input
        inputMode={numericField ? "decimal" : undefined}
        onBlur={(event) => onBlur?.(event.target.value)}
        onChange={(event) => onChange(event.target.value)}
        onPaste={(event) => {
          if (onPaste?.(event.clipboardData.getData("text"))) {
            event.preventDefault();
          }
        }}
        type={numericField ? "text" : type}
        value={fieldValue}
      />
    </label>
  );
}
function ChoiceField({
  label,
  value: fieldValue,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="field-control">
      <span>{label}</span>
      <select
        onChange={(event) => onChange(event.target.value)}
        value={fieldValue}
      >
        <option value="">Select {label.toLowerCase()}</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}
function Chips({
  labels,
  onPick,
  selected = [],
  className = "extra-place-quick-choice-row",
}: {
  labels: string[];
  onPick: (value: string) => void;
  selected?: string[];
  className?: string;
}) {
  return <div className={className}><QuickSelectRail ariaLabel="quick choices" choices={labels.map((label) => ({ label, value: label }))} onSelect={onPick} selectedValues={selected} /></div>;
}
function BookmakerChips({
  catalogue,
  labels,
  onPick,
  selected,
}: {
  catalogue: MasterAccountCatalogueRecord[];
  labels: string[];
  onPick: (value: string) => void;
  selected: string;
}) {
  const choices: QuickSelectChoice[] = labels.map((label) => {
        const entry = findMasterAccountCatalogueEntry(catalogue, { accountName: label });
        return { label: entry?.brand_name ?? label, value: label, style: entry ? { backgroundColor: entry.background_colour, color: entry.foreground_colour } : undefined };
  });
  return <div className="extra-place-account-option-rail"><QuickSelectRail ariaLabel="Account quick selections" choices={choices} onSelect={onPick} selectedValues={[selected]} /></div>;
}
function Calculate({
  accountAccess,
  bookmakerCatalogue,
  bookmakerOptions,
  bookmakerQuickOptions,
  exchangeOptions,
  exchangeQuickOptions,
  form,
  onUpdate,
  onRaceUpdate,
  onRaceDatePick,
  onRacePaste,
  preview,
  rows,
}: {
  accountAccess: ExtraPlaceAccountAccess | null;
  bookmakerCatalogue: MasterAccountCatalogueRecord[];
  bookmakerOptions: string[];
  bookmakerQuickOptions: string[];
  exchangeOptions: string[];
  exchangeQuickOptions: string[];
  form: Form;
  onUpdate: (key: keyof Form, value: string) => void;
  onRaceUpdate: (value: string) => void;
  onRaceDatePick: (value: string) => void;
  onRacePaste: (value: string) => boolean;
  preview: Row | null;
  rows: Row[];
}) {
  const raceDates = getRaceDateSuggestions(form.race);
  return (
    <section className="stack">
      <section className="extra-place-race-details" aria-label="Racing details">
        <div className="form-grid">
          <Field
            label="Runner / Horse"
            onChange={(next) => onUpdate("runner", next)}
            onPaste={onRacePaste}
            value={form.runner}
          />
          <Field
            label="Race"
            onChange={onRaceUpdate}
            onPaste={onRacePaste}
            value={form.race}
          />
          <div className="extra-place-field-with-chips">
            <Field
              label="Date / Time"
              onChange={(next) => onUpdate("placed_at", next)}
              type="datetime-local"
              value={form.placed_at}
            />
            {raceDates ? (
              <Chips
                labels={[
                  `Today, ${raceDates.time}`,
                  `Tomorrow, ${raceDates.time}`,
                ]}
                onPick={(choice) =>
                  onRaceDatePick(
                    choice.startsWith("Today")
                      ? raceDates.today
                      : raceDates.tomorrow,
                  )
                }
              />
            ) : null}
          </div>
        </div>
      </section>
      <EachWayModeToggle mode={form.mode} onChange={(mode) => onUpdate("mode", mode)} />
      <EachWayBackBetSection
        placeTerms={
          <EachWayPlaceTermsSection
            summary={form.mode === "Extra Place"
              ? `Paying ${form.bookmaker_places || "—"} instead of ${form.exchange_places || "—"}.`
              : `Paying ${form.bookmaker_places || "—"} places.`}
            quickChoices={<Chips
              labels={prioritiseExtraPlaceTerms([
                "Paying 4 instead of 3",
                "Paying 5 instead of 4",
                "Paying 6 instead of 4",
                "Paying 6 instead of 5",
                "Paying 8 instead of 5",
                "Paying 10 instead of 8",
              ], rows, `Paying ${form.bookmaker_places || ""} instead of ${form.exchange_places || ""}`)}
              onPick={(next) => {
                const match = next.match(/Paying (\d+) instead of (\d+)/);
                if (!match) return;
                onUpdate("bookmaker_places", match[1]);
                onUpdate("exchange_places", match[2]);
              }}
              selected={[`Paying ${form.bookmaker_places || ""} instead of ${form.exchange_places || ""}`]}
            />}
          >
            <Field label="Bookmaker Pays" onChange={(next) => onUpdate("bookmaker_places", next)} type="number" value={form.bookmaker_places} />
            <Field label="Exchange Pays" onChange={(next) => onUpdate("exchange_places", next)} type="number" value={form.exchange_places} />
          </EachWayPlaceTermsSection>
        }
      >
          <div className="extra-place-field-with-chips">
            <ChoiceField
              label="Bookmaker"
              onChange={(next) => {
                onUpdate("bookmaker", next);
                onUpdate("bookmaker_account", next);
              }}
              options={bookmakerOptions}
              value={form.bookmaker}
            />
            <BookmakerChips
              catalogue={bookmakerCatalogue}
              labels={bookmakerQuickOptions}
              onPick={(next) => {
                onUpdate("bookmaker", next);
                onUpdate("bookmaker_account", next);
              }}
              selected={form.bookmaker}
            />
            {accountAccess ? (
              <p
                className={
                  accountAccess.state === "blocked"
                    ? "field-validation-text"
                    : "field-help-text"
                }
                data-pd-id="extra-place.account-health"
                role="status"
              >
                {accountAccess.reason}
              </p>
            ) : null}
          </div>
          <div className="extra-place-field-with-chips">
            <Field
              label="E/W Stake (each way)"
              onChange={(next) => onUpdate("each_way_stake", next)}
              type="number"
              value={form.each_way_stake}
            />
            <EachWayStakeSummary stake={form.each_way_stake} />
            <Chips
              labels={["£ 2.50", "£ 5.00", "£ 10.00"]}
              onPick={(next) =>
                onUpdate("each_way_stake", next.replace(/[^\d.]/g, ""))
              }
            />
          </div>
          <Field
            label="Back Odds"
            onChange={(next) => onUpdate("back_odds", next)}
            type="number"
            value={form.back_odds}
          />
          <EachWayTermField
            inputId="extra-place-term-denominator"
            onChange={(next) => onUpdate("place_term_denominator", next)}
            quickChoices={<Chips
              labels={["1/4", "1/5", "1/6"]}
              onPick={(next) =>
                onUpdate("place_term_denominator", next.split("/")[1])
              }
            />}
            value={form.place_term_denominator}
          />
      </EachWayBackBetSection>
      <LaySegment
        actualStake="actual_win_lay_stake"
        exchange="win_exchange"
        exchangeOptions={exchangeOptions}
        exchangeQuickOptions={exchangeQuickOptions}
        kind="win"
        label="Lay The Win"
        odds="win_lay_odds"
        form={form}
        onUpdate={onUpdate}
        stake={preview?.win_lay_stake}
        liability={preview?.win_liability}
      />
      <LaySegment
        actualStake="actual_place_lay_stake"
        exchange="place_exchange"
        exchangeOptions={exchangeOptions}
        exchangeQuickOptions={exchangeQuickOptions}
        kind="place"
        label="Lay The Place"
        odds="place_lay_odds"
        form={form}
        onUpdate={onUpdate}
        stake={preview?.place_lay_stake}
        liability={preview?.place_liability}
      />
      <Outcome preview={preview} mode={form.mode} result={form.result} />
    </section>
  );
}
function LaySegment({
  label,
  kind,
  actualStake,
  exchange,
  exchangeOptions,
  exchangeQuickOptions,
  odds,
  form,
  onUpdate,
  stake,
  liability,
}: {
  label: string;
  kind: "win" | "place";
  actualStake: keyof Form;
  exchange: keyof Form;
  exchangeOptions: string[];
  exchangeQuickOptions: string[];
  odds: keyof Form;
  form: Form;
  onUpdate: (key: keyof Form, value: string) => void;
  stake: string | null | undefined;
  liability: string | null | undefined;
}) {
  return (
    <EachWayLaySection
      kind={kind}
      label={label}
      liability={liability}
      quickChoices={<div className="extra-place-account-option-rail"><QuickSelectRail ariaLabel={`${label} Account quick selections`} choices={[...new Set([form[exchange] as string, ...exchangeQuickOptions])].filter(Boolean).map((value) => ({ label: value, value }))} onSelect={(next) => onUpdate(exchange, next)} selectedValues={[form[exchange] as string]} /></div>}
      stake={stake}
    >
        <ChoiceField
          label="Exchange"
          onChange={(next) => onUpdate(exchange, next)}
          options={exchangeOptions}
          value={form[exchange] as string}
        />
        <Field
          label="Lay Odds"
          onChange={(next) => onUpdate(odds, next)}
          type="number"
          value={form[odds] as string}
        />
        <Field
          label="Actual matched stake"
          onChange={(next) => onUpdate(actualStake, next)}
          type="number"
          value={form[actualStake] as string}
        />
    </EachWayLaySection>
  );
}
function Settlement({
  form,
  onUpdate,
  preview,
  results,
}: {
  form: Form;
  onUpdate: (key: keyof Form, value: string) => void;
  preview: Row | null;
  results: string[];
}) {
  const positions = extraPlacePositionChoices(
    form.mode,
    form.bookmaker_places,
    form.exchange_places,
  );
  const applyResult = (result: string) => {
    onUpdate("status", result === "Void/NR" ? "Void" : "Settled");
    onUpdate("result", result);
    onUpdate(
      "finishing_position",
      extraPlacePositionForResult(
        result,
        form.mode,
        form.bookmaker_places,
        form.exchange_places,
      ),
    );
  };
  const applyPosition = (position: string) => {
    const normalized = ordinalPosition(position);
    onUpdate("finishing_position", normalized);
    onUpdate("status", "Settled");
    onUpdate(
      "result",
      resultForExtraPlacePosition(
        form.mode,
        form.bookmaker_places,
        form.exchange_places,
        normalized,
      ),
    );
  };
  const normalizedPosition = ordinalPosition(form.finishing_position);
  return (
    <section className="stack">
      <div className="form-grid">
        <div className="extra-place-field-with-chips">
          <ChoiceField
            label="Status"
            onChange={(next) => onUpdate("status", next)}
            options={["Prospecting", "Placed", "Settled", "Void"]}
            value={form.status}
          />
          <Chips
            labels={["Placed", "Settled", "Void"]}
            onPick={(next) => onUpdate("status", next)}
            selected={[form.status]}
          />
        </div>
        <div className="extra-place-field-with-chips">
          <ChoiceField
            label="Result"
            onChange={applyResult}
            options={results}
            value={form.result}
          />
          <Chips
            labels={results.filter((result) => result !== "Pending")}
            onPick={applyResult}
            selected={[form.result]}
          />
        </div>
        <div className="extra-place-field-with-chips">
          <Field
            label="Finishing Position"
            onBlur={(next) =>
              onUpdate("finishing_position", ordinalPosition(next))
            }
            onChange={(next) =>
              onUpdate(
                "finishing_position",
                /^\d$/.test(next) ? ordinalPosition(next) : next,
              )
            }
            type="text"
            value={form.finishing_position}
          />
          <Chips
            labels={positions.map(ordinalPosition)}
            onPick={(next) => applyPosition(next)}
            selected={normalizedPosition ? [normalizedPosition] : []}
          />
        </div>
      </div>
      <details className="section-stack extra-place-advanced">
        <summary>Advanced</summary>
        <label className="field-control">
          <span>Notes</span>
          <textarea
            onChange={(event) => onUpdate("user_notes", event.target.value)}
            value={form.user_notes}
          />
        </label>
      </details>
      <Outcome preview={preview} mode={form.mode} result={form.result} />
    </section>
  );
}
function Outcome({
  preview,
  mode,
  result,
}: {
  preview: Row | null;
  mode: "Each Way" | "Extra Place";
  result: string;
}) {
  const outcomes: EachWayOutcomeRow[] = [
    {
      key: "win",
      label: "First Place",
      bookmaker: [
        preview?.first_place_bookie_win_pnl,
        preview?.first_place_bookie_place_pnl,
      ],
      exchange: [
        preview?.first_place_exchange_win_pnl,
        preview?.first_place_exchange_place_pnl,
      ],
      total: preview?.first_place_pnl,
      result: "Win",
    },
    {
      key: "standard",
      label: "Standard Place",
      bookmaker: [
        preview?.standard_place_bookie_win_pnl,
        preview?.standard_place_bookie_place_pnl,
      ],
      exchange: [
        preview?.standard_place_exchange_win_pnl,
        preview?.standard_place_exchange_place_pnl,
      ],
      total: preview?.standard_place_pnl,
      result: "Standard Place",
    },
    ...(mode === "Extra Place"
      ? [
          {
            key: "extra",
            label: "Extra Place",
            bookmaker: [
              preview?.extra_place_bookie_win_pnl,
              preview?.extra_place_bookie_place_pnl,
            ],
            exchange: [
              preview?.extra_place_exchange_win_pnl,
              preview?.extra_place_exchange_place_pnl,
            ],
            total: preview?.extra_place_pnl,
            result: "Extra Place",
          },
        ]
      : []),
    {
      key: "unplaced",
      label: "Doesn't Place",
      bookmaker: [
        preview?.unplaced_bookie_win_pnl,
        preview?.unplaced_bookie_place_pnl,
      ],
      exchange: [
        preview?.unplaced_exchange_win_pnl,
        preview?.unplaced_exchange_place_pnl,
      ],
      total: preview?.unplaced_pnl,
      result: "Unplaced",
    },
  ];
  return <EachWayOutcomeMatrix outcomes={outcomes} qualifyingLoss={preview?.qualifying_loss} selectedResult={result} />;
}
