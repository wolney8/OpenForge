"use client";

import { LedgerControlOverlay } from "@/components/ledger-control-overlay";
import { LedgerCompactDate } from "@/components/ledger-compact-date";
import { ledgerDateSortValue } from "@/lib/ledger-compact-date";

import type { MouseEvent as ReactMouseEvent } from "react";
import { Fragment, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useTransition } from "react";
import { LedgerColumnOrderControls, LedgerSavedViewActions, ledgerOrderedColumns, ledgerSnapshot, reconcileLedgerOrder, useLedgerSavedView } from "@/components/ledger-saved-view";
import { apiBaseUrl } from "@/lib/api";
import { ledgerColumnContracts, ledgerColumnWidths } from "@/lib/ledger-column-contracts";
import { formatUkLedgerDateTime } from "@/lib/ledger-row-presentation";
import { isOnlyFieldChange } from "@/lib/field-change";
import { formatApiErrorBody } from "@/lib/api-error";
import { getCashAdjustmentIssueBadges } from "@/lib/ledger-operational-issues";
import {
  fetchJsonAndCache,
  invalidateCachedJson,
  readCachedJson,
  TRACKER_STALE_WHILE_REFRESH_MS,
} from "@/lib/client-json-cache";
import { dispatchTrackerDataUpdated } from "@/lib/tracker-data-events";
import { getAllAccountNames, type AccountAuthorityRecord } from "@/lib/account-authorities";
import { FinancialValue, FinancialValueReplayRow } from "@/components/financial-value";
import { FinancialReadValue, type FinancialReadState } from "@/components/financial-read-value";
import { MotionReplayGroup } from "@/components/motion-replay-group";
import { FinancialHistoryPanel } from "@/components/financial-history-panel";
import { StatusToast } from "@/components/status-toast";
import { EditorSection } from "@/components/editor-section";
import { EditorValidationBanner } from "@/components/editor-validation-banner";
import { LedgerLoadingIndicator } from "@/components/ledger-loading-indicator";
import { LedgerAddRowButton } from "@/components/ledger-add-row-button";
import { DesignLedgerSearch } from "@/components/design-ledger-search";
import { DesignLedgerScreen, DesignLedgerToolbar, DesignLedgerToolbarAction, DesignLedgerPrimaryAction, DesignLedgerPagination, DesignPageHead, DesignLedgerNarrowToggle, DesignLedgerMobileRows, designPageHeadClasses, designLedgerClasses } from "@/components/design-ledger-screen";
import { DesignLabSelect } from "@/components/design-lab-select";
import { ledgerRangeAnchor } from "@/lib/ledger-range-anchor";
import { DesignLedgerRowActions } from "@/components/design-ledger-row-actions";
import { LedgerViewContext } from "@/components/ledger-view-context";
import { LedgerPagination } from "@/components/ledger-pagination";
import { LedgerTableScroll } from "@/components/ledger-table-scroll";
import { highestLedgerWarningTone, LedgerWarningContextNotice, LedgerWarningDetailsRow, LedgerWarningTrigger, useLedgerWarningExpansion, useLedgerWarningReturnFocus } from "@/components/ledger-row-warnings";
import { focusLedgerWarningField, ledgerWarningPresentation, ledgerWarningTarget, type LedgerWarningTarget } from "@/lib/ledger-warning-target";
import { ledgerCellDecision } from "@/lib/ledger-cell-capabilities";
import { LedgerFloatingCellEditor, useLedgerCellEditor, type LedgerCellSession } from "@/components/ledger-floating-cell-editor";
import { designFloatingCellInputClass } from "@/components/design-lab-floating-cell-editor";

import { LedgerQuickActions, type LedgerQuickAction } from "@/components/ledger-quick-actions";
import { LedgerEditorTabPanel, LedgerEditorTabRail } from "@/components/ledger-editor-tabs";
import { LedgerSettledDeleteGuard } from "@/components/ledger-settled-delete-guard";
import { LedgerWorkbenchHost } from "@/components/ledger-workbench-host";
import { DesignFinancialWorkbenchAside, DesignFinancialWorkbenchColumns, DesignFinancialWorkbenchFooter, DesignFinancialWorkbenchContext, DesignFinancialWorkbenchPageHead, financialWorkbenchHeaderClass, financialWorkbenchSurfaceClass, financialWorkbenchFieldClass, financialWorkbenchEntryClass } from "@/components/design-financial-workbench-layout";
import labStyles from "@/components/design-lab-connected.module.css";
import { TrackerRangeCard } from "@/components/tracker-range-card";
import {
  scrollToElementTopAfterRender,
  isGuidedAccessEnabled,
  useBodyScrollLock,
  useDialogFocusLifecycle,
  usePersistedBoolean,
  usePersistedState,
  useProfileGuidedAccessMode,
  useToastDismiss,
  useTrackerRouteReselect,
} from "@/lib/ledger-ui";
import type { TableColumn } from "@/lib/tracker-modules";
import { saveTrackerDatePreset } from "@/lib/tracker-settings-client";
import { formatFinancialValue } from "@/lib/financial-display";
import { financialColumnWidth } from "@/lib/financial-column-width";
import {
  formatResolvedDateRange,
  formatResolvedDateRangeContext,
  resolveDateRange,
  type DatePreset,
} from "@/lib/tracker-summary";
import { filterTrackerRows, getTrackerPageCount, paginateTrackerRows } from "@/lib/tracker-table";
import type { TrackerRow } from "@/lib/tracker-types";
import { confirmDestructiveAction, useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";
import { sortIssueBadgesByPriority } from "@/lib/issue-priority";
import {
  cashAdjustmentDirectionOptions,
  cashAdjustmentTypeOptions,
  dedupeOptions,
} from "@/lib/workbook-options";
import { type LedgerEditorTabDefinition } from "@/lib/ledger-editor-tabs";

const inlineCellFields = {"description": {"key": "description", "label": "Description"}} as const;

type CashAdjustmentRecord = {
  cash_adjustment_id: string;
  profile_id: string;
  adjustment_date: string;
  direction: string;
  amount: string;
  adjustment_type: string;
  affects_investment: boolean;
  affects_cash_snapshot: boolean;
  linked_account: string;
  description: string;
  created_at: string;
  updated_at: string;
  signed_amount: string | null;
  week_label: string;
  calculation_state: string;
  calculation_notes: string[];
};

const lockedFeeWithdrawalTypes = new Set([
  "Management Fee Withdrawal",
  "Investment Fee Withdrawal",
]);

type CashAdjustmentFormState = {
  cash_adjustment_id?: string;
  adjustment_date: string;
  direction: string;
  amount: string;
  adjustment_type: string;
  affects_investment: boolean;
  affects_cash_snapshot: boolean;
  linked_account: string;
  description: string;
};

type TrackerSettingsRecord = {
  profile_id: string;
  active_date_preset: string;
  custom_start_date: string;
  custom_end_date: string;
  range_back_days: number;
  range_forward_days: number;
  mug_bet_frequency_days: number;
  free_bet_expiry_alert_window_days: number;
  use_global_date_range_toggle: boolean;
  this_month_mode: string;
  default_free_bet_underlay_factor: string;
  default_free_bet_overlay_factor: string;
  default_bonus_retention_percent: string;
  default_exchange_name?: string;
  created_at: string;
  updated_at: string;
};

type CashAdjustmentTableMode =
  | "recent"
  | "withdrawals"
  | "costs"
  | "investment"
  | "cash-snapshot";
type CashAdjustmentEditorTabId = "details" | "scope" | "notes" | "advanced";
type CashAdjustmentGuidedFieldKey =
  | "adjustment_date"
  | "amount"
  | "adjustment_type"
  | "direction"
  | "linked_account"
  | "scope";
type CashAdjustmentGuidedEntry = {
  state: "next_required" | "review_required" | "complete";
  nextRequiredField: CashAdjustmentGuidedFieldKey | null;
  message: string;
};

type CashAdjustmentIssueFilter = "any" | "no-account" | "no-scope";
type CashAdjustmentSortKey = "adjustment_date" | "adjustment_type" | "signed_amount" | "calculation_state";
type CashAdjustmentSortDirection = "asc" | "desc";
type CashAdjustmentTableSort = {
  key: CashAdjustmentSortKey;
  direction: CashAdjustmentSortDirection;
};
type CashAdjustmentTableFilterState = {
  direction: string;
  adjustment_type: string;
  affects_investment: string;
  affects_cash_snapshot: string;
  calculation_state: string;
  issue_type: CashAdjustmentIssueFilter;
  min_value: string;
  max_value: string;
};

type CashAdjustmentColumnKey =
  | "cash_adjustment_id"
  | "adjustment_date"
  | "direction"
  | "adjustment_type"
  | "amount"
  | "signed_amount"
  | "affects_investment"
  | "affects_cash_snapshot"
  | "linked_account"
  | "description"
  | "week_label"
  | "calculation_state"
  | "actions";

const cashAdjustmentTableColumns: TableColumn[] = ledgerColumnContracts["cash-adjustments"];

const defaultVisibleCashAdjustmentColumns = new Set<CashAdjustmentColumnKey>([
  "cash_adjustment_id",
  "adjustment_date",
  "direction",
  "adjustment_type",
  "amount",
  "signed_amount",
  "affects_investment",
  "affects_cash_snapshot",
  "linked_account",
  "description",
  "week_label",
  "calculation_state",
  "actions",
]);

const hideableCashAdjustmentColumnKeys = new Set<CashAdjustmentColumnKey>([
  "cash_adjustment_id",
  "adjustment_date",
  "direction",
  "adjustment_type",
  "affects_investment",
  "affects_cash_snapshot",
  "linked_account",
  "description",
  "week_label",
  "calculation_state",
]);

const defaultCashAdjustmentColumnWidths: Record<CashAdjustmentColumnKey, number> = ledgerColumnWidths["cash-adjustments"] as Record<CashAdjustmentColumnKey, number>;

const positiveDirectionTypes = new Set(["Deposit", "TopUp"]);
const negativeDirectionTypes = new Set(["Withdrawal", "Deduction", "Subscription"]);
const costAdjustmentTypes = new Set(["Deduction", "Subscription", "Costs"]);
const cashAdjustmentTableModes: Array<{ value: CashAdjustmentTableMode; label: string }> = [
  { value: "recent", label: "Recent" },
  { value: "withdrawals", label: "Withdrawals" },
  { value: "costs", label: "Costs" },
  { value: "investment", label: "Investment" },
  { value: "cash-snapshot", label: "Cash snapshot" },
];

const emptyTableFilters: CashAdjustmentTableFilterState = {
  direction: "",
  adjustment_type: "",
  affects_investment: "",
  affects_cash_snapshot: "",
  calculation_state: "",
  issue_type: "any",
  min_value: "",
  max_value: "",
};

const cashAdjustmentGuidedFieldTabMap: Record<
  CashAdjustmentGuidedFieldKey,
  CashAdjustmentEditorTabId
> = {
  adjustment_date: "details",
  amount: "details",
  adjustment_type: "details",
  direction: "details",
  linked_account: "scope",
  scope: "scope",
};

const cashAdjustmentGuidedTabLabels: Record<CashAdjustmentEditorTabId, string> = {
  details: "Details",
  scope: "Scope",
  notes: "Notes",
  advanced: "Advanced",
};

function getCashAdjustmentIssueFilterMatch(
  row: CashAdjustmentRecord,
  issueType: CashAdjustmentIssueFilter
): boolean {
  if (issueType === "any") {
    return true;
  }
  const labels = new Set(getCashAdjustmentIssueBadges(row).map((badge) => badge.label));
  if (issueType === "no-account") {
    return labels.has("No Account");
  }
  if (issueType === "no-scope") {
    return labels.has("No Scope");
  }
  return true;
}

function isSortableCashAdjustmentColumn(columnKey: string): columnKey is CashAdjustmentSortKey {
  return (
    columnKey === "adjustment_date" ||
    columnKey === "adjustment_type" ||
    columnKey === "signed_amount" ||
    columnKey === "calculation_state"
  );
}
function toDateTimeInputValue(value: string): string {
  const normalized = value.trim();
  if (!normalized) {
    return "";
  }

  const [datePart, timePart = "00:00:00"] = normalized.replace("T", " ").split(" ");
  return `${datePart}T${timePart.slice(0, 5)}`;
}

function formatMoneyValue(value: string | null | undefined): string {
  const normalized = value?.trim();
  if (!normalized) {
    return "—";
  }

  const numeric = Number(normalized.replace(/,/g, ""));
  if (!Number.isFinite(numeric)) {
    return normalized;
  }

  return formatFinancialValue(numeric);
}

function isDateWithinResolvedRange(
  candidate: Date | null,
  resolvedRange: ReturnType<typeof resolveDateRange>
): boolean {
  if (!candidate) {
    return false;
  }

  return candidate >= resolvedRange.start && candidate <= resolvedRange.end;
}

function parseCurrencyLikeValue(value: string): number | null {
  const normalized = value.trim();
  if (!normalized) {
    return null;
  }
  const parsed = Number(normalized.replace(/[£,\s]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function getSignedAmountPreview(direction: string, amount: string): string {
  const normalized = amount.trim();
  if (!normalized) {
    return "—";
  }

  const numeric = Number(normalized.replace(/,/g, ""));
  if (!Number.isFinite(numeric)) {
    return normalized;
  }

  const signedNumeric = direction === "In" ? numeric : -Math.abs(numeric);
  return formatFinancialValue(signedNumeric);
}

function getSignedAmountNumericPreview(direction: string, amount: string): number | null {
  const normalized = amount.trim();
  if (!normalized) {
    return null;
  }

  const numeric = Number(normalized.replace(/,/g, ""));
  if (!Number.isFinite(numeric)) {
    return null;
  }

  return direction === "In" ? numeric : -Math.abs(numeric);
}

function getAdjustmentScopeLabel(
  affectsInvestment: boolean,
  affectsCashSnapshot: boolean
): string {
  if (affectsInvestment && affectsCashSnapshot) {
    return "Investment and cash";
  }
  if (affectsInvestment) {
    return "Investment only";
  }
  if (affectsCashSnapshot) {
    return "Cash snapshot only";
  }
  return "Audit only";
}

function getAllowedAdjustmentTypes(direction: string): string[] {
  return cashAdjustmentTypeOptions.filter((option) => {
    if (direction === "In") {
      return !negativeDirectionTypes.has(option);
    }
    if (direction === "Out") {
      return !positiveDirectionTypes.has(option);
    }
    return true;
  });
}

function hasInvalidDirectionTypeCombination(formState: CashAdjustmentFormState): boolean {
  if (formState.direction === "In" && negativeDirectionTypes.has(formState.adjustment_type)) {
    return true;
  }
  if (formState.direction === "Out" && positiveDirectionTypes.has(formState.adjustment_type)) {
    return true;
  }
  return false;
}

function getMissingRequiredFields(formState: CashAdjustmentFormState): string[] {
  const missing: string[] = [];
  if (!formState.adjustment_date.trim()) {
    missing.push("Adjustment date");
  }
  if (!formState.amount.trim()) {
    missing.push("Amount");
  }
  return missing;
}

function getCashAdjustmentGuidedEntry(
  formState: CashAdjustmentFormState
): CashAdjustmentGuidedEntry {
  if (!formState.adjustment_date.trim()) {
    return {
      state: "next_required",
      nextRequiredField: "adjustment_date",
      message: "Set The Adjustment Date.",
    };
  }
  if (!formState.amount.trim()) {
    return {
      state: "next_required",
      nextRequiredField: "amount",
      message: "Add The Amount.",
    };
  }
  if (hasInvalidDirectionTypeCombination(formState)) {
    return {
      state: "review_required",
      nextRequiredField: "adjustment_type",
      message: "Choose A Workbook-Safe Adjustment Type.",
    };
  }
  if (!formState.linked_account.trim()) {
    return {
      state: "review_required",
      nextRequiredField: "linked_account",
      message: "Choose The Linked Account.",
    };
  }
  if (!formState.affects_investment && !formState.affects_cash_snapshot) {
    return {
      state: "review_required",
      nextRequiredField: "scope",
      message: "Choose At Least One Reporting Scope.",
    };
  }
  return {
    state: "complete",
    nextRequiredField: null,
    message: "Cash Adjustment Ready.",
  };
}

function createBlankForm(): CashAdjustmentFormState {
  return {
    adjustment_date: "",
    direction: "Out",
    amount: "",
    adjustment_type: "Withdrawal",
    affects_investment: true,
    affects_cash_snapshot: true,
    linked_account: "",
    description: "",
  };
}

function recordToForm(record: CashAdjustmentRecord): CashAdjustmentFormState {
  return {
    cash_adjustment_id: record.cash_adjustment_id,
    adjustment_date: toDateTimeInputValue(record.adjustment_date),
    direction: record.direction,
    amount: record.amount,
    adjustment_type: record.adjustment_type,
    affects_investment: record.affects_investment,
    affects_cash_snapshot: record.affects_cash_snapshot,
    linked_account: record.linked_account,
    description: record.description,
  };
}

function applyDirectionDefaults(
  current: CashAdjustmentFormState,
  nextDirection: string
): CashAdjustmentFormState {
  const nextAllowedTypes = getAllowedAdjustmentTypes(nextDirection);
  return {
    ...current,
    direction: nextDirection,
    adjustment_type: nextAllowedTypes.includes(current.adjustment_type)
      ? current.adjustment_type
      : nextAllowedTypes[0] ?? "Correction",
  };
}

function applyAdjustmentTypeDefaults(
  current: CashAdjustmentFormState,
  nextAdjustmentType: string
): CashAdjustmentFormState {
  if (nextAdjustmentType === "Deposit" || nextAdjustmentType === "TopUp") {
    return {
      ...current,
      adjustment_type: nextAdjustmentType,
      direction: "In",
      affects_cash_snapshot: true,
    };
  }

  if (
    nextAdjustmentType === "Withdrawal" ||
    nextAdjustmentType === "Deduction" ||
    nextAdjustmentType === "Subscription"
  ) {
    return {
      ...current,
      adjustment_type: nextAdjustmentType,
      direction: "Out",
      affects_cash_snapshot: true,
    };
  }

  return {
    ...current,
    adjustment_type: nextAdjustmentType,
  };
}

function sortCashAdjustmentsByDate(rows: CashAdjustmentRecord[]): CashAdjustmentRecord[] {
  return [...rows].sort((left, right) => {
    const rightDate = ledgerDateSortValue(right.adjustment_date);
    const leftDate = ledgerDateSortValue(left.adjustment_date);

    if (rightDate !== null && leftDate !== null) {
      return rightDate - leftDate;
    }

    if (rightDate !== null) {
      return 1;
    }

    if (leftDate !== null) {
      return -1;
    }

    return right.created_at.localeCompare(left.created_at);
  });
}

export function CashAdjustmentWorkflowShell({ profileId, profileName, initialRecordId, initialWarning, initialCreate = false, visualV2 = false }: { profileId: string; profileName?: string; initialRecordId?: string; initialWarning?: string; initialCreate?: boolean; visualV2?: boolean }) {
  const [guidedAccessMode] = useProfileGuidedAccessMode(profileId);
  const guidedAccessEnabled = isGuidedAccessEnabled(guidedAccessMode);
  const [rows, setRows] = useState<CashAdjustmentRecord[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [financialReadState, setFinancialReadState] = useState<FinancialReadState>(null);
  const [rangeReadState, setRangeReadState] = useState<FinancialReadState>(null);
  const rangeReadRequestRef = useRef(0);
  const financialReadRequestRef = useRef(0);
  const [accountAuthorities, setAccountAuthorities] = useState<AccountAuthorityRecord[]>([]);
  const [trackerSettings, setTrackerSettings] = useState<TrackerSettingsRecord | null>(null);
  const [isTrackerRangeSaving, setIsTrackerRangeSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedGridRowId, setSelectedGridRowId] = useState<string | null>(null);
  const [warningContext, setWarningContext] = useState<LedgerWarningTarget | null>(initialWarning ? ledgerWarningTarget("cash-adjustments", initialWarning) : null);
  const [workflowVisible, setWorkflowVisible] = useState(false);
  const cellEditor = useLedgerCellEditor();
  const inlineField = cellEditor.session ? inlineCellFields[cellEditor.session.column as keyof typeof inlineCellFields] : undefined;
  const [tableCollapsed, setTableCollapsed] = usePersistedBoolean(
    `openforge-ledger-collapsed:${profileId}:cash-adjustments`,
    false
  );
  useEffect(() => {
    if (visualV2 && !initialRecordId && !initialCreate && !workflowVisible && tableCollapsed) setTableCollapsed(false);
  }, [visualV2, initialRecordId, initialCreate, workflowVisible, tableCollapsed, setTableCollapsed]);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [filterDialogView, setFilterDialogView] = useState<"filters" | "columns">("filters");
  const [visibleColumnKeys, setVisibleColumnKeys] = useState<Set<CashAdjustmentColumnKey>>(
    () => new Set(defaultVisibleCashAdjustmentColumns)
  );
  const [columnWidths, setColumnWidths] = useState<
    Partial<Record<CashAdjustmentColumnKey, number>>
  >(defaultCashAdjustmentColumnWidths);
  const [tableFilters, setTableFilters] = usePersistedState<CashAdjustmentTableFilterState>(
    `openforge-ledger-table-filters:${profileId}:cash-adjustments`,
    emptyTableFilters
  );
  const [tableSort, setTableSort] = useState<CashAdjustmentTableSort | null>(null);
  const [formState, setFormState] = useState<CashAdjustmentFormState>(createBlankForm);
  const [pristineFormState, setPristineFormState] =
    useState<CashAdjustmentFormState>(createBlankForm);
  const [tableMode, setTableMode] = usePersistedState<CashAdjustmentTableMode>(
    `openforge-ledger-table-mode:${profileId}:cash-adjustments`,
    "recent"
  );
  const [query, setQuery] = useState("");
  const [mobileDetail, setMobileDetail] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [columnOrder, setColumnOrder] = useState<string[]>(() => ledgerColumnContracts["cash-adjustments"].map(column => column.key));
  const savedView = useLedgerSavedView("cash-adjustments", profileId, () => ledgerSnapshot(
    "cash-adjustments", columnOrder, columnWidths as Record<string, number>, visibleColumnKeys as Set<string>,
    { ...tableFilters, __mode: tableMode } as Record<string, string>,
    tableSort ?? { key: "", direction: "asc" }, query,
  ), snapshot => {
    setColumnOrder(reconcileLedgerOrder("cash-adjustments", snapshot.columns.order));
    setColumnWidths({ ...ledgerColumnWidths["cash-adjustments"], ...snapshot.columns.widths } as typeof columnWidths);
    setVisibleColumnKeys(new Set(ledgerColumnContracts["cash-adjustments"].map(column => column.key).filter(key => !snapshot.columns.hidden.includes(key))) as Set<CashAdjustmentColumnKey>);
    const { __mode, ...filters } = snapshot.filters;
    setTableFilters(filters as CashAdjustmentTableFilterState);
    if (__mode) setTableMode(__mode as CashAdjustmentTableMode);
    setTableSort(snapshot.sort.key ? snapshot.sort as CashAdjustmentTableSort : null);
    setQuery(snapshot.search);
    setCurrentPage(1);
  }, () => !workflowVisible && !cellEditor.active);

  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [settledDeleteGuardRowId, setSettledDeleteGuardRowId] = useState<string | null>(null);
  const [settledDeleteReason, setSettledDeleteReason] = useState("");
  const [resolvedEditEnabled, setResolvedEditEnabled] = useState(false);
  const [showAdjustmentValidation, setShowAdjustmentValidation] = useState(false);
  const [activeEditorTabId, setActiveEditorTabId] =
    useState<CashAdjustmentEditorTabId>("details");
  const [guidedEntryDismissed, setGuidedEntryDismissed] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isPersisting, setIsPersisting] = useState(false);
  const editorRef = useRef<HTMLElement | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const workflowVisibleRef = useRef(workflowVisible);
  const activeEditorTabIdRef = useRef<CashAdjustmentEditorTabId>(activeEditorTabId);
  const isCreatingDraftRef = useRef(false);

  const isPersistingRef = useRef(false);
  const pendingSaveOperationRef = useRef<{ key: string; fingerprint: string } | null>(null);
  const [pageSize, setPageSize] = useState(8);
  const isDirty = useMemo(
    () => JSON.stringify(formState) !== JSON.stringify(pristineFormState),
    [formState, pristineFormState]
  );
  const confirmDiscardChanges = useUnsavedChangesGuard(workflowVisible && isDirty, {
    message: "Choose whether to keep editing, discard this draft, or save it before closing.",
    onDiscard: () => setFormState(pristineFormState),
    onSaveAndClose: () => persistForm(formState, { returnToLedgerOnSuccess: false }),
  });
  const clearStatusMessage = useCallback(() => setStatusMessage(""), []);
  const tableColumns = useMemo(
    () => ledgerOrderedColumns(
      cashAdjustmentTableColumns.filter((column) => visibleColumnKeys.has(column.key as CashAdjustmentColumnKey)), columnOrder
    ),
    [visibleColumnKeys, columnOrder]
  );
  const hiddenColumnCount = useMemo(
    () =>
      Array.from(hideableCashAdjustmentColumnKeys).filter(
        (columnKey) => !visibleColumnKeys.has(columnKey)
      ).length,
    [visibleColumnKeys]
  );
  const activeFilterCount = useMemo(
    () =>
      Object.entries(tableFilters).filter(([key, value]) => {
        if (key === "issue_type") {
          return value !== "any";
        }
        return Boolean(String(value).trim());
      }).length,
    [tableFilters]
  );
  const hasActiveTableControls = hiddenColumnCount > 0 || tableMode !== "recent" || activeFilterCount > 0;
  const activeTableControlCount = hiddenColumnCount + activeFilterCount + (tableMode !== "recent" ? 1 : 0);

  const hasOpenModal = (!visualV2 && workflowVisible && !cellEditor.active) || (!visualV2 && isFilterModalOpen);

  useToastDismiss(statusMessage, clearStatusMessage);
  useBodyScrollLock(hasOpenModal);
  useDialogFocusLifecycle(!visualV2 && workflowVisible && !cellEditor.active, editorRef);

  const revealEditor = useCallback(
    (options?: { expandLedger?: boolean }) => {
      if (options?.expandLedger ?? true) {
        setTableCollapsed(false);
      }
      scrollToElementTopAfterRender(() => editorRef.current);
    },
    [setTableCollapsed]
  );

  useTrackerRouteReselect(() => {
    setTableCollapsed(false);
    if (workflowVisible) {
      scrollToElementTopAfterRender(() => editorRef.current);
    }
  });

  useEffect(() => {
    workflowVisibleRef.current = workflowVisible;
  }, [workflowVisible]);

  useEffect(() => {
    activeEditorTabIdRef.current = activeEditorTabId;
  }, [activeEditorTabId]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const loadRows = useCallback(
    async (preferredSelection?: string | null) => {
      const requestId = ++financialReadRequestRef.current;
      setFinancialReadState((current) => current?.profileId === profileId && current.state === "ready"
        ? current : { profileId, state: "loading" });
      try {
        const url = `${apiBaseUrl}/profiles/${profileId}/cash-adjustments`;
        const cachedRows = readCachedJson<CashAdjustmentRecord[]>(
          url,
          TRACKER_STALE_WHILE_REFRESH_MS
        );
        if (cachedRows) {
          setRows(cachedRows);
          setFinancialReadState({ profileId, state: "ready" });
          setIsInitialLoading(false);
        }

        const nextRows = await fetchJsonAndCache<CashAdjustmentRecord[]>(url);
        if (requestId !== financialReadRequestRef.current) return;
        startTransition(() => {
          setFinancialReadState({ profileId, state: "ready" });
          setRows(nextRows);
          setIsInitialLoading(false);
          const nextSelectedCandidate =
            preferredSelection === undefined ? selectedIdRef.current : preferredSelection;
          const selected =
            nextSelectedCandidate &&
            nextRows.some((row) => row.cash_adjustment_id === nextSelectedCandidate)
              ? nextSelectedCandidate
              : null;
          setSelectedId(selected);
          if (selected) {
            isCreatingDraftRef.current = false;
            const activeRecord = nextRows.find((row) => row.cash_adjustment_id === selected);
            if (activeRecord) {
              const nextFormState = recordToForm(activeRecord);
              const isReloadingCurrentEditor =
                workflowVisibleRef.current &&
                selectedIdRef.current === selected;
              if (!isReloadingCurrentEditor) {
                setFormState(nextFormState);
                setPristineFormState(nextFormState);
              }
              setShowAdjustmentValidation(false);
              setGuidedEntryDismissed(false);
              if (!isReloadingCurrentEditor) {
                setActiveEditorTabId("details");
              } else {
                setActiveEditorTabId(activeEditorTabIdRef.current);
              }
            }
            setWorkflowVisible(true);
          } else {
            if (isCreatingDraftRef.current) {
              setWorkflowVisible(true);
              return;
            }
            const blankForm = createBlankForm();
            setFormState(blankForm);
            setPristineFormState(blankForm);
            setShowAdjustmentValidation(false);
            setGuidedEntryDismissed(false);
            setWorkflowVisible(false);
          }
        });
      } catch (error) {
        if (requestId === financialReadRequestRef.current) setFinancialReadState({ profileId, state: "error" });
        throw error;
      }
    },
    [profileId, startTransition]
  );

  const loadAccountAuthorities = useCallback(async () => {
    const response = await fetch(`${apiBaseUrl}/profiles/${profileId}/accounts`, {
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("Unable to load account authorities");
    }
    const nextRows = (await response.json()) as AccountAuthorityRecord[];
    setAccountAuthorities(nextRows);
  }, [profileId]);

  const loadTrackerSettings = useCallback(async () => {
    const requestId = ++rangeReadRequestRef.current;
    setRangeReadState((current) => current?.profileId === profileId && current.state === "ready"
      ? current : { profileId, state: "loading" });
    try {
    const response = await fetch(`${apiBaseUrl}/profiles/${profileId}/tracker-settings`, {
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("Unable to load tracker settings");
    }
    const nextSettings = (await response.json()) as TrackerSettingsRecord;
    if (requestId !== rangeReadRequestRef.current) return;
    setTrackerSettings(nextSettings);
    setRangeReadState({ profileId, state: "ready" });
    } catch (error) {
      if (requestId === rangeReadRequestRef.current) setRangeReadState({ profileId, state: "error" });
      throw error;
    }
  }, [profileId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void Promise.all([loadRows(initialRecordId), loadAccountAuthorities(), loadTrackerSettings()]).catch((error: Error) => {
        setIsInitialLoading(false);
        setErrorMessage(error.message);
      });
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [initialRecordId, loadAccountAuthorities, loadRows, loadTrackerSettings]);

  const selectedRow = useMemo(
    () => rows.find((row) => row.cash_adjustment_id === selectedId) ?? null,
    [rows, selectedId]
  );
  const isResolvedReadOnly = Boolean(
    selectedRow?.calculation_state?.toLowerCase() === "resolved" && !resolvedEditEnabled
  );

  const accountOptions = useMemo(
    () =>
      dedupeOptions([
        ...getAllAccountNames(accountAuthorities),
        ...rows.map((row) => row.linked_account),
        formState.linked_account,
      ]),
    [accountAuthorities, formState.linked_account, rows]
  );

  const allowedAdjustmentTypes = useMemo(
    () => getAllowedAdjustmentTypes(formState.direction),
    [formState.direction]
  );

  const reviewRows = useMemo(() => {
    if (tableMode === "withdrawals") {
      return sortCashAdjustmentsByDate(
        rows.filter((row) => row.adjustment_type === "Withdrawal")
      );
    }

    if (tableMode === "costs") {
      return sortCashAdjustmentsByDate(
        rows.filter((row) => costAdjustmentTypes.has(row.adjustment_type))
      );
    }

    if (tableMode === "investment") {
      return sortCashAdjustmentsByDate(rows.filter((row) => row.affects_investment));
    }

    if (tableMode === "cash-snapshot") {
      return sortCashAdjustmentsByDate(rows.filter((row) => row.affects_cash_snapshot));
    }

    return sortCashAdjustmentsByDate(rows);
  }, [rows, tableMode]);

  const toggleColumnVisibility = useCallback(
    (columnKey: CashAdjustmentColumnKey) => {
      if (!hideableCashAdjustmentColumnKeys.has(columnKey)) {
        return;
      }
      setVisibleColumnKeys((current) => {
        const next = new Set(current);
        if (next.has(columnKey)) {
          next.delete(columnKey);
        } else {
          next.add(columnKey);
        }
        return next;
      });
    },
    []
  );

  const startColumnResize = useCallback(
    (
      event: ReactMouseEvent,
      columnKey: CashAdjustmentColumnKey,
      headerCell: HTMLTableCellElement | null
    ) => {
      event.preventDefault();
      event.stopPropagation();
      const startingWidth =
        headerCell?.getBoundingClientRect().width ??
        columnWidths[columnKey] ??
        defaultCashAdjustmentColumnWidths[columnKey];
      const startX = event.clientX;
      const handlePointerMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        const nextWidth = Math.max(96, Math.round(startingWidth + delta));
        setColumnWidths((current) => ({ ...current, [columnKey]: nextWidth }));
      };
      const handlePointerUp = () => {
        window.removeEventListener("mousemove", handlePointerMove);
        window.removeEventListener("mouseup", handlePointerUp);
      };
      window.addEventListener("mousemove", handlePointerMove);
      window.addEventListener("mouseup", handlePointerUp);
    },
    [columnWidths]
  );

  const autosizeColumn = useCallback(
    (
      columnKey: CashAdjustmentColumnKey,
      headerCell: HTMLTableCellElement | null,
      tableElement: HTMLTableElement | null
    ) => {
      if (!tableElement || !headerCell) {
        return;
      }
      const columnIndex = tableColumns.findIndex((column) => column.key === columnKey);
      if (columnIndex < 0) {
        return;
      }
      const candidates: number[] = [headerCell.scrollWidth + 32];
      const rowElements = Array.from(tableElement.tBodies[0]?.rows ?? []);
      rowElements.forEach((row) => {
        const cell = row.cells.item(columnIndex);
        if (!cell) {
          return;
        }
        const childWidth = cell.firstElementChild?.scrollWidth ?? 0;
        candidates.push(Math.max(cell.scrollWidth + 28, childWidth + 28));
      });
      const nextWidth = Math.max(96, Math.min(420, Math.ceil(Math.max(...candidates))));
      setColumnWidths((current) => ({ ...current, [columnKey]: nextWidth }));
    },
    [tableColumns]
  );

  const updateTableFilter = useCallback(
    <TKey extends keyof CashAdjustmentTableFilterState>(
      key: TKey,
      value: CashAdjustmentTableFilterState[TKey]
    ) => {
      setTableFilters((current) => ({
        ...current,
        [key]: value,
      }));
      setCurrentPage(1);
    },
    [setTableFilters]
  );

  const clearTableFilters = useCallback(() => {
    setTableMode("recent");
    setTableFilters(emptyTableFilters);
    setCurrentPage(1);
  }, [setTableFilters, setTableMode]);

  const toggleTableSort = useCallback((key: CashAdjustmentSortKey) => {
    setTableSort((current) => {
      if (!current || current.key !== key) {
        return { key, direction: "asc" };
      }
      return { key, direction: current.direction === "asc" ? "desc" : "asc" };
    });
  }, []);

  const sortedReviewRows = useMemo(() => {
    if (!tableSort) {
      return reviewRows;
    }

    const nextRows = [...reviewRows];
    nextRows.sort((left, right) => {
      const direction = tableSort.direction === "asc" ? 1 : -1;

      if (tableSort.key === "adjustment_date") {
        const leftValue = ledgerDateSortValue(left.adjustment_date);
        const rightValue = ledgerDateSortValue(right.adjustment_date);
        return ((leftValue ?? 0) - (rightValue ?? 0)) * direction;
      }

      if (tableSort.key === "signed_amount") {
        const leftValue = Number((left.signed_amount ?? "").replace(/,/g, ""));
        const rightValue = Number((right.signed_amount ?? "").replace(/,/g, ""));
        return ((Number.isFinite(leftValue) ? leftValue : 0) - (Number.isFinite(rightValue) ? rightValue : 0)) * direction;
      }

      const leftValue = String(left[tableSort.key] ?? "").toLowerCase();
      const rightValue = String(right[tableSort.key] ?? "").toLowerCase();
      return leftValue.localeCompare(rightValue, "en-GB") * direction;
    });
    return nextRows;
  }, [reviewRows, tableSort]);

  const cashAdjustmentRowsById = useMemo(
    () => new Map(rows.map((row) => [row.cash_adjustment_id, row])),
    [rows]
  );

  const cashAdjustmentFilterOptions = useMemo(
    () => ({
      directions: dedupeOptions(rows.map((row) => row.direction)),
      adjustmentTypes: dedupeOptions(rows.map((row) => row.adjustment_type)),
      calculationStates: dedupeOptions(rows.map((row) => row.calculation_state)),
    }),
    [rows]
  );

  const resolvedDateRange = useMemo(
    () =>
      resolveDateRange({
        preset: (trackerSettings?.active_date_preset as DatePreset | undefined) ?? "Week (Mon-Sun)",
        customStart: trackerSettings?.custom_start_date,
        customEnd: trackerSettings?.custom_end_date,
        rangeBackDays: trackerSettings?.range_back_days,
        rangeForwardDays: trackerSettings?.range_forward_days,
      }),
    [trackerSettings]
  );

  const filteredSourceRows = useMemo(() => {
    return sortedReviewRows.filter((row) => {
      if (!isDateWithinResolvedRange(ledgerRangeAnchor("cash-adjustments", row), resolvedDateRange)) {
        return false;
      }
      if (tableFilters.direction && row.direction !== tableFilters.direction) {
        return false;
      }
      if (tableFilters.adjustment_type && row.adjustment_type !== tableFilters.adjustment_type) {
        return false;
      }
      if (tableFilters.affects_investment && (row.affects_investment ? "Yes" : "No") !== tableFilters.affects_investment) {
        return false;
      }
      if (tableFilters.affects_cash_snapshot && (row.affects_cash_snapshot ? "Yes" : "No") !== tableFilters.affects_cash_snapshot) {
        return false;
      }
      if (tableFilters.calculation_state && row.calculation_state !== tableFilters.calculation_state) {
        return false;
      }
      if (!getCashAdjustmentIssueFilterMatch(row, tableFilters.issue_type)) {
        return false;
      }
      const rowValue = Number((row.signed_amount ?? "").replace(/,/g, ""));
      const minValue = parseCurrencyLikeValue(tableFilters.min_value);
      const maxValue = parseCurrencyLikeValue(tableFilters.max_value);
      if (minValue !== null && Number.isFinite(rowValue) && rowValue < minValue) {
        return false;
      }
      if (maxValue !== null && Number.isFinite(rowValue) && rowValue > maxValue) {
        return false;
      }
      return true;
    });
  }, [resolvedDateRange, sortedReviewRows, tableFilters]);

  const filteredRows = useMemo(() => {
    const tableRows: TrackerRow[] = filteredSourceRows.map((row) => ({
      cash_adjustment_id: row.cash_adjustment_id,
      adjustment_date: formatUkLedgerDateTime(row.adjustment_date),
      direction: row.direction,
      adjustment_type: row.adjustment_type,
      amount: formatMoneyValue(row.amount),
      signed_amount: formatMoneyValue(row.signed_amount),
      affects_investment: row.affects_investment ? "Yes" : "No",
      affects_cash_snapshot: row.affects_cash_snapshot ? "Yes" : "No",
      linked_account: row.linked_account,
      description: row.description,
      week_label: row.week_label,
      calculation_state: row.calculation_state,
      actions: "Actions",
    }));
    return filterTrackerRows(tableRows, cashAdjustmentTableColumns, query);
  }, [filteredSourceRows, query]);

  const pageCount = getTrackerPageCount(filteredRows.length, pageSize);
  const effectivePage = Math.min(currentPage, pageCount);
  const pagedRows = useMemo(
    () => paginateTrackerRows(filteredRows, effectivePage, pageSize),
    [effectivePage, filteredRows, pageSize]
  );
  const warningRows = useLedgerWarningExpansion(pagedRows.map(row => row.cash_adjustment_id));
  const warningReturn = useLedgerWarningReturnFocus({ gridId: "cash-adjustments.table-scroll", profileId, ready: visualV2 && !workflowVisible && !tableCollapsed });
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (selectedGridRowId && !pagedRows.some(row => row.cash_adjustment_id === selectedGridRowId)) setSelectedGridRowId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pagedRows, selectedGridRowId]);
  const signedAmountPreview = useMemo(
    () => getSignedAmountPreview(formState.direction, formState.amount),
    [formState.amount, formState.direction]
  );
  const signedAmountNumericPreview = useMemo(
    () => getSignedAmountNumericPreview(formState.direction, formState.amount),
    [formState.amount, formState.direction]
  );
  const scopePreview = useMemo(
    () => getAdjustmentScopeLabel(formState.affects_investment, formState.affects_cash_snapshot),
    [formState.affects_cash_snapshot, formState.affects_investment]
  );
  const missingAdjustmentFields = useMemo(
    () => getMissingRequiredFields(formState),
    [formState]
  );
  const adjustmentValidationActive = showAdjustmentValidation;
  const amountServerError = errorMessage.toLowerCase().includes("amount:");
  const amountInvalid =
    (adjustmentValidationActive && !formState.amount.trim()) || amountServerError;
  const hasInvalidAdjustmentCombination = useMemo(
    () => hasInvalidDirectionTypeCombination(formState),
    [formState]
  );
  const adjustmentRuleItems = useMemo(() => {
    const items = [
      "Deposit and TopUp stay with In.",
      "Withdrawal, Deduction, and Subscription stay with Out.",
    ];

    if (hasInvalidAdjustmentCombination) {
      items.unshift("Current direction and type do not match the workbook-safe combination.");
    }

    return items;
  }, [hasInvalidAdjustmentCombination]);
  const cashAdjustmentEditorTabs = useMemo<LedgerEditorTabDefinition[]>(() => {
    const detailsIssueCount =
      missingAdjustmentFields.length + (hasInvalidAdjustmentCombination ? 1 : 0);
    const scopeComplete =
      Boolean(formState.linked_account.trim()) ||
      formState.affects_cash_snapshot ||
      formState.affects_investment;
    const notesComplete = Boolean(formState.description.trim());
    const advancedWarningCount = selectedRow?.calculation_notes.length ? 1 : 0;

    return [
      {
        id: "details",
        label: "Details",
        status: detailsIssueCount > 0 && adjustmentValidationActive ? "invalid" : detailsIssueCount === 0 ? "complete" : "neutral",
        requiredIssueCount: detailsIssueCount,
      },
      {
        id: "scope",
        label: "Scope",
        status: scopeComplete ? "complete" : "neutral",
      },
      {
        id: "notes",
        label: "Notes",
        status: notesComplete ? "complete" : "neutral",
      },
      {
        id: "advanced",
        label: "Advanced",
        status: advancedWarningCount > 0 ? "warning" : "neutral",
        warningIssueCount: advancedWarningCount,
      },
    ];
  }, [
    adjustmentValidationActive,
    formState.affects_cash_snapshot,
    formState.affects_investment,
    formState.description,
    formState.linked_account,
    hasInvalidAdjustmentCombination,
    missingAdjustmentFields.length,
    selectedRow?.calculation_notes.length,
  ]);
  const safeActiveEditorTabId = useMemo<CashAdjustmentEditorTabId>(() => {
    const activeTab = cashAdjustmentEditorTabs.find((tab) => tab.id === activeEditorTabId);
    if (activeTab && activeTab.status !== "locked") return activeTab.id as CashAdjustmentEditorTabId;
    return "details";
  }, [activeEditorTabId, cashAdjustmentEditorTabs]);
  const navigableCashAdjustmentTabs = useMemo(
    () => cashAdjustmentEditorTabs.filter((tab) => tab.status !== "locked"),
    [cashAdjustmentEditorTabs]
  );
  const warningStageAvailable = Boolean(warningContext && navigableCashAdjustmentTabs.some(tab => tab.id === warningContext.stage));
  const consumedWarningEntryRef = useRef<{ recordId: string; context: LedgerWarningTarget } | null>(null);
  useEffect(() => {
    if (!workflowVisible || !selectedId || !warningContext) return;
    const consumed = consumedWarningEntryRef.current;
    if (consumed?.recordId === selectedId && consumed.context === warningContext) return;
    consumedWarningEntryRef.current = { recordId: selectedId, context: warningContext };
    if (!warningStageAvailable) return;
    const frame = requestAnimationFrame(() => setActiveEditorTabId(warningContext.stage as CashAdjustmentEditorTabId));
    return () => cancelAnimationFrame(frame);
  }, [workflowVisible, selectedId, warningContext, warningStageAvailable]);
  const focusedResolvedWarningRef = useRef<{ recordId: string; context: LedgerWarningTarget } | null>(null);
  useEffect(() => {
    if (!workflowVisible || !selectedId || !warningContext || !isResolvedReadOnly) return;
    const focused = focusedResolvedWarningRef.current;
    if (focused?.recordId === selectedId && focused.context === warningContext) return;
    focusedResolvedWarningRef.current = { recordId: selectedId, context: warningContext };
    const timer = window.setTimeout(() => {
      document.querySelector<HTMLElement>(visualV2
        ? '[data-pd-id="cash-adjustments.editor.review-correction"]'
        : '[data-pd-id="cash-adjustments.editor.dialog"] button[aria-label="Edit cash-adjustment row"]')?.focus({ preventScroll: true });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [workflowVisible, selectedId, warningContext, isResolvedReadOnly, visualV2]);
  useEffect(() => {
    if (!workflowVisible || !selectedId || !warningContext || !resolvedEditEnabled) return;
    const timer = window.setTimeout(() => {
      if (selectedIdRef.current !== selectedId) return;
      const context = document.querySelector<HTMLElement>('[data-pd-id="cash-adjustments.editor.dialog"] [data-ledger-warning-context]');
      if (context) focusLedgerWarningField(warningContext.field, context);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [workflowVisible, selectedId, warningContext, resolvedEditEnabled]);
  const currentCashAdjustmentTabIndex = Math.max(
    0,
    navigableCashAdjustmentTabs.findIndex((tab) => tab.id === safeActiveEditorTabId)
  );
  const previousCashAdjustmentTab =
    currentCashAdjustmentTabIndex > 0
      ? navigableCashAdjustmentTabs[currentCashAdjustmentTabIndex - 1]
      : null;
  const nextCashAdjustmentTab =
    currentCashAdjustmentTabIndex >= 0 &&
    currentCashAdjustmentTabIndex < navigableCashAdjustmentTabs.length - 1
      ? navigableCashAdjustmentTabs[currentCashAdjustmentTabIndex + 1]
      : null;

  const activateCashAdjustmentEditorTab = useCallback((tabId: string) => {
    const targetTab = cashAdjustmentEditorTabs.find((tab) => tab.id === tabId);
    if (!targetTab || targetTab.status === "locked") return;
    setActiveEditorTabId(targetTab.id as CashAdjustmentEditorTabId);
  }, [cashAdjustmentEditorTabs]);

  const guidedEntry = useMemo(
    () => getCashAdjustmentGuidedEntry(formState),
    [formState]
  );
  const cashGuidedFallbackMessages = useMemo<Record<CashAdjustmentGuidedFieldKey, string>>(
    () => ({
      adjustment_date: "Choose The Adjustment Date.",
      adjustment_type: "Choose The Adjustment Type.",
      amount: "Enter The Amount.",
      direction: "Choose The Direction.",
      linked_account: "Choose The Linked Account.",
      scope: "Choose The Reporting Scope.",
    }),
    []
  );
  const safeGuidedEntry = useMemo(() => {
    if (guidedEntry.state === "complete") {
      return guidedEntry;
    }
    const nextRequiredField = guidedEntry.nextRequiredField ?? "adjustment_type";
    return {
      ...guidedEntry,
      nextRequiredField,
      message:
        guidedEntry.message.trim() ||
        cashGuidedFallbackMessages[nextRequiredField] ||
        "Continue The Guided Workflow.",
    };
  }, [cashGuidedFallbackMessages, guidedEntry]);
  const guidedEntryVisible =
    workflowVisible && guidedAccessEnabled && !guidedEntryDismissed && safeGuidedEntry.state !== "complete";
  const guidedEntryMessageId = "cash-adjustment-guided-entry-message";
  const guidedEntryTargetTabId = safeGuidedEntry.nextRequiredField
    ? cashAdjustmentGuidedFieldTabMap[safeGuidedEntry.nextRequiredField]
    : null;
  const guidedEntryNeedsTabJump =
    guidedEntryTargetTabId !== null && guidedEntryTargetTabId !== safeActiveEditorTabId;
  const guidedEntryTargetTabIndex = guidedEntryTargetTabId
    ? cashAdjustmentEditorTabs.findIndex((tab) => tab.id === guidedEntryTargetTabId)
    : -1;
  const guidedEntryTargetTabLabel = guidedEntryTargetTabId
    ? cashAdjustmentGuidedTabLabels[guidedEntryTargetTabId]
    : "";
  const guidedEntryMessageText =
    safeGuidedEntry.message.trim() ||
    (safeGuidedEntry.nextRequiredField
      ? cashGuidedFallbackMessages[safeGuidedEntry.nextRequiredField]
      : "Continue The Guided Workflow.");
  const guidedEntryActionMessage = guidedEntryNeedsTabJump
    ? `Go to ${guidedEntryTargetTabLabel} and ${guidedEntryMessageText}`
    : guidedEntryMessageText;
  const getGuidedFieldClass = useCallback(
    (field: CashAdjustmentGuidedFieldKey, extraClass = "") => {
      const classes = ["field-control"];
      if (extraClass) {
        classes.push(extraClass);
      }
      if (guidedEntryVisible && safeGuidedEntry.nextRequiredField === field) {
        classes.push("is-guided-next");
      }
      return classes.join(" ");
    },
    [guidedEntryVisible, safeGuidedEntry.nextRequiredField]
  );
  const getGuidedFieldData = useCallback(
    (field: CashAdjustmentGuidedFieldKey) => ({
      "data-guided-field": field,
    }),
    []
  );
  const getGuidedDescribedBy = useCallback(
    (field: CashAdjustmentGuidedFieldKey) =>
      guidedEntryVisible && safeGuidedEntry.nextRequiredField === field ? guidedEntryMessageId : undefined,
    [guidedEntryMessageId, guidedEntryVisible, safeGuidedEntry.nextRequiredField]
  );
  const focusGuidedEntryTarget = useCallback(() => {
    const nextField = safeGuidedEntry.nextRequiredField;
    if (!nextField) return;
    const nextTab = cashAdjustmentGuidedFieldTabMap[nextField];
    activateCashAdjustmentEditorTab(nextTab);
    window.setTimeout(() => {
      const target = editorRef.current?.querySelector<HTMLElement>(
        `[data-guided-field="${nextField}"]`
      );
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      const focusTarget = target?.matches("input, select, textarea, button")
        ? target
        : target?.querySelector<HTMLElement>("input, select, textarea, button");
      focusTarget?.focus({ preventScroll: true });
    }, 80);
  }, [activateCashAdjustmentEditorTab, safeGuidedEntry.nextRequiredField]);
  const renderGuidedEntryMessage = useCallback((message: string) => {
    const safeMessage = message.trim() || "Continue The Guided Workflow.";
    const targetTerms = [
      "Adjustment Date",
      "Amount",
      "Adjustment Type",
      "Direction",
      "Linked Account",
      "Reporting Scope",
      "Scope",
      "Details",
    ];
    const pattern = new RegExp(`(${targetTerms.join("|")})`, "gi");
    const parts = safeMessage.split(pattern).filter(Boolean);
    if (parts.length === 0) {
      return <>{safeMessage}</>;
    }
    return parts.map((part, index) => {
      if (!part) return null;
      const isTarget = targetTerms.some((term) => term.toLowerCase() === part.toLowerCase());
      if (!isTarget) {
        return part;
      }
      return (
        <span className="guided-entry-token guided-entry-token-field" key={`${part}-${index}`}>
          {part}
        </span>
      );
    });
  }, []);
  const renderGuidedEntryInstruction = useCallback(() => {
    if (!guidedEntryNeedsTabJump) {
      return (
        <span className="guided-entry-instruction-text">
          {renderGuidedEntryMessage(guidedEntryMessageText)}
        </span>
      );
    }
    return (
      <span className="guided-entry-instruction-text">
        <span>Go to </span>
        <span className="guided-entry-step-reference">
          {guidedEntryTargetTabIndex >= 0 ? (
            <span aria-hidden="true" className="guided-entry-step-marker">
              {guidedEntryTargetTabIndex + 1}
            </span>
          ) : null}
          <span>{guidedEntryTargetTabLabel}</span>
        </span>
        <span> and </span>
        {renderGuidedEntryMessage(guidedEntryMessageText)}
      </span>
    );
  }, [
    guidedEntryMessageText,
    guidedEntryNeedsTabJump,
    guidedEntryTargetTabIndex,
    guidedEntryTargetTabLabel,
    renderGuidedEntryMessage,
  ]);

  const updateTrackerDatePreset = useCallback(
    async (preset: DatePreset) => {
      if (!trackerSettings || trackerSettings.active_date_preset === preset) return;
      setIsTrackerRangeSaving(true);
      setErrorMessage("");
      try {
        const savedSettings = await saveTrackerDatePreset(profileId, trackerSettings, preset);
        setTrackerSettings(savedSettings);
        setRangeReadState({ profileId, state: "ready" });
        setStatusMessage(`Tracker range set to ${preset}.`);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "Unable to save tracker range.");
      } finally {
        setIsTrackerRangeSaving(false);
      }
    },
    [profileId, trackerSettings]
  );
  const rowReadStatus = financialReadState?.profileId === profileId ? financialReadState.state : "loading";
  const rangeReadStatus = rangeReadState?.profileId === profileId ? rangeReadState.state : "loading";
  const summaryReadState = rowReadStatus === "error" || rangeReadStatus === "error" ? "error"
    : rowReadStatus === "ready" && rangeReadStatus === "ready" ? "ready" : "loading";

  const quickView = useMemo(() => {
    const rangeRows = rows.filter((row) =>
      isDateWithinResolvedRange(ledgerRangeAnchor("cash-adjustments", row), resolvedDateRange)
    );
    const withdrawals = rangeRows.filter((row) => row.adjustment_type === "Withdrawal");
    const costs = rangeRows.filter((row) => costAdjustmentTypes.has(row.adjustment_type));
    const investmentRows = rangeRows.filter((row) => row.affects_investment);
    const cashSnapshotRows = rangeRows.filter((row) => row.affects_cash_snapshot);

    const signedTotal = rangeRows.reduce((sum, row) => {
      const parsed = Number((row.signed_amount ?? "").replace(/,/g, "").trim());
      return sum + (Number.isFinite(parsed) ? parsed : 0);
    }, 0);

    return {
      withdrawalCount: withdrawals.length,
      withdrawalTotal: withdrawals.reduce((sum, row) => {
        const parsed = Number((row.signed_amount ?? "").replace(/,/g, "").trim());
        return sum + (Number.isFinite(parsed) ? parsed : 0);
      }, 0),
      costCount: costs.length,
      costTotal: costs.reduce((sum, row) => {
        const parsed = Number((row.signed_amount ?? "").replace(/,/g, "").trim());
        return sum + (Number.isFinite(parsed) ? parsed : 0);
      }, 0),
      investmentCount: investmentRows.length,
      cashSnapshotCount: cashSnapshotRows.length,
      signedTotal,
    };
  }, [resolvedDateRange, rows]);
  const moneyColumnWidths = useMemo(() => Object.fromEntries(
    (["amount", "signed_amount"] as const).map((key) => [key,
      financialColumnWidth(columnWidths[key] ?? defaultCashAdjustmentColumnWidths[key],
        rows.map((row) => formatMoneyValue(row[key]))),
    ])
  ), [columnWidths, rows]);

  const quickViewRangeContext = formatResolvedDateRange(resolvedDateRange);
  const quickViewRangeDetail = formatResolvedDateRangeContext(resolvedDateRange);

  async function selectRow(rowId: string, options?: { collapseTable?: boolean; cell?: LedgerCellSession; warning?: string }) {
    if (rowId !== selectedId && isDirty && !(await confirmDiscardChanges())) {
      return;
    }
    const record = rows.find((entry) => entry.cash_adjustment_id === rowId);
    if (!record) {
      return;
    }
    if (lockedFeeWithdrawalTypes.has(record.adjustment_type)) {
      setStatusMessage(
        "Confirmed fee withdrawals are read-only here. Use the monthly fee review correction workflow to make a change."
      );
      return;
    }
    if (visualV2 && !options?.warning && !options?.cell) warningReturn.captureEntry(rowId);
    setWarningContext(options?.warning ? ledgerWarningTarget("cash-adjustments", options.warning) : null);
    if (options?.cell) cellEditor.start(options?.cell.column, options?.cell.anchor); else cellEditor.close();
    setSelectedId(rowId);
    selectedIdRef.current = rowId;
    isCreatingDraftRef.current = false;
    const nextFormState = recordToForm(record);
    setFormState(nextFormState);
    setPristineFormState(nextFormState);
    setWorkflowVisible(true);
    workflowVisibleRef.current = true;
    setErrorMessage("");
    setShowAdjustmentValidation(false);
    setGuidedEntryDismissed(false);
    setResolvedEditEnabled(false);
    setActiveEditorTabId(options?.warning ? ledgerWarningTarget("cash-adjustments", options.warning).stage as CashAdjustmentEditorTabId : "details");
    setTableCollapsed(Boolean(options?.collapseTable));
    revealEditor({ expandLedger: !options?.collapseTable });
    setStatusMessage("");
  }

  async function startNewRow() {
    cellEditor.close();
    if (isDirty && !(await confirmDiscardChanges())) {
      return;
    }
    if (visualV2) warningReturn.captureEntry(null);
    setSelectedId(null);
    selectedIdRef.current = null;
    isCreatingDraftRef.current = true;
    setWorkflowVisible(true);
    workflowVisibleRef.current = true;
    setTableCollapsed(false);
    const blankForm = createBlankForm();
    setFormState(blankForm);
    setPristineFormState(blankForm);
    setErrorMessage("");
    setShowAdjustmentValidation(false);
    setGuidedEntryDismissed(false);
    setResolvedEditEnabled(false);
    setActiveEditorTabId("details");
    revealEditor({ expandLedger: true });
    setStatusMessage("");
  }
  const openInitialCreate = useEffectEvent(() => { void startNewRow(); });
  const initialCreateOpened = useRef(false);
  useEffect(() => {
    if (!initialCreate || isInitialLoading || initialCreateOpened.current) return;
    initialCreateOpened.current = true;
    openInitialCreate();
  }, [initialCreate, isInitialLoading]);

  async function closeEditor() {
    if (isPersistingRef.current) {
      return;
    }
    if (isDirty && !(await confirmDiscardChanges())) {
      return;
    }
    setWorkflowVisible(false);
    workflowVisibleRef.current = false;
    setSelectedId(null);
    selectedIdRef.current = null;
    isCreatingDraftRef.current = false;
    setResolvedEditEnabled(false);
    setTableCollapsed(false);
    setStatusMessage("");
  }

  function canPersistForm(nextFormState: CashAdjustmentFormState): boolean {
    return (
      getMissingRequiredFields(nextFormState).length === 0 &&
      !hasInvalidDirectionTypeCombination(nextFormState)
    );
  }

  async function persistForm(
    nextFormState: CashAdjustmentFormState,
    options?: {
      autosaveLabel?: string;
      suppressMissingRequiredMessage?: boolean;
      returnToLedgerOnSuccess?: boolean;
    }
  ): Promise<boolean> {
    if (isPersistingRef.current) {
      return false;
    }

    setErrorMessage("");
    const activeRowId = nextFormState.cash_adjustment_id ?? selectedId;
    const isEditing = Boolean(activeRowId);
    const isNotesOnlyExistingEdit =
      isEditing &&
      isOnlyFieldChange(
        nextFormState,
        pristineFormState,
        new Set<keyof CashAdjustmentFormState>(["description"]),
      );
    if (!isNotesOnlyExistingEdit && !canPersistForm(nextFormState)) {
      setShowAdjustmentValidation(true);
      if (!options?.suppressMissingRequiredMessage) {
        const missing = getMissingRequiredFields(nextFormState);
        if (missing.length > 0) {
          setStatusMessage(
            `Complete required cash-adjustment fields before saving: ${missing.join(", ")}.`
          );
        } else {
          setStatusMessage(
            "Direction and adjustment type do not match the workbook-safe combination."
          );
        }
      }
      return false;
    }

    isPersistingRef.current = true;
    setIsPersisting(true);

    try {
      const url = isEditing
        ? `${apiBaseUrl}/profiles/${profileId}/cash-adjustments/${activeRowId}`
        : `${apiBaseUrl}/profiles/${profileId}/cash-adjustments`;
      const method = isEditing ? "PUT" : "POST";
      const operationFingerprint = JSON.stringify(nextFormState);
      const pendingOperation = pendingSaveOperationRef.current;
      const operationId =
        pendingOperation?.fingerprint === operationFingerprint
          ? pendingOperation.key
          : crypto.randomUUID();
      pendingSaveOperationRef.current = { key: operationId, fingerprint: operationFingerprint };

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": operationId,
        },
        body: JSON.stringify(nextFormState),
      });

      if (!response.ok) {
        setErrorMessage(
          formatApiErrorBody(await response.text(), "Unable to save the cash adjustment.")
        );
        return false;
      }

      const saved = (await response.json()) as CashAdjustmentRecord;
      pendingSaveOperationRef.current = null;
      const savedFormState = recordToForm(saved);
      invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/cash-adjustments`);
      dispatchTrackerDataUpdated({ ledger: "cash-adjustments", profileId });
      const returnToLedger = options?.returnToLedgerOnSuccess ?? !options?.autosaveLabel;
      setFormState(savedFormState);
      setPristineFormState(savedFormState);
      setResolvedEditEnabled(false);
      await loadRows(returnToLedger ? null : saved.cash_adjustment_id);
      setShowAdjustmentValidation(false);
      if (returnToLedger) {
        const blankFormState = createBlankForm();
        setSelectedId(null);
        selectedIdRef.current = null;
        setFormState(blankFormState);
        setPristineFormState(blankFormState);
        setWorkflowVisible(false);
        setTableCollapsed(false);
        setStatusMessage("");
      } else if (!workflowVisible) {
        setStatusMessage(
          options?.autosaveLabel
            ? `${options.autosaveLabel} autosaved for ${saved.cash_adjustment_id}.`
            : isEditing
              ? `Updated cash adjustment ${saved.cash_adjustment_id}.`
              : `Created cash adjustment ${saved.cash_adjustment_id}.`
        );
      } else {
        setStatusMessage("");
      }
      return true;
    } finally {
      isPersistingRef.current = false;
      setIsPersisting(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await persistForm(formState);
  }

  async function applyDropdownChange(
    updater: (current: CashAdjustmentFormState) => CashAdjustmentFormState,
    _autosaveLabel: string
  ) {
    const nextFormState = updater(formState);
    setFormState(nextFormState);
  }

  function handleResetForm() {
    if (isPersistingRef.current) {
      return;
    }
    if (selectedRow) {
      const nextFormState = recordToForm(selectedRow);
      setFormState(nextFormState);
      setPristineFormState(nextFormState);
      setErrorMessage("");
      setShowAdjustmentValidation(false);
      setGuidedEntryDismissed(false);
      setResolvedEditEnabled(false);
      setSettledDeleteGuardRowId(null);
      setSettledDeleteReason("");
      setActiveEditorTabId("details");
      setStatusMessage(
        `Reverted unsaved changes for cash adjustment ${selectedRow.cash_adjustment_id}.`
      );
      return;
    }

    const blankForm = createBlankForm();
    setFormState(blankForm);
    setPristineFormState(blankForm);
    setErrorMessage("");
    setShowAdjustmentValidation(false);
    setGuidedEntryDismissed(false);
    setResolvedEditEnabled(false);
    setSettledDeleteGuardRowId(null);
    setSettledDeleteReason("");
    setActiveEditorTabId("details");
    setStatusMessage("Cleared the unsaved cash-adjustment draft.");
  }

  async function handleDeleteSelectedRow(
    rowId = selectedId,
    options?: { confirmedSettledReason?: string }
  ) {
    if (!rowId || isPersistingRef.current) {
      return;
    }

    const rowForDelete =
      selectedRow?.cash_adjustment_id === rowId
        ? selectedRow
        : rows.find((row) => row.cash_adjustment_id === rowId);
    const isResolvedDelete = rowForDelete?.calculation_state?.toLowerCase() === "resolved";
    const settledReason = options?.confirmedSettledReason?.trim() ?? "";

    if (isResolvedDelete && !settledReason) {
      setSettledDeleteGuardRowId(rowId);
      setSettledDeleteReason("");
      setErrorMessage("");
      return;
    }

    if (!isResolvedDelete) {
      const confirmed = await confirmDestructiveAction({
        confirmLabel: "Delete Row",
        message: `Delete cash-adjustment row ${rowId}? This will remove it from this profile tracker.`,
        title: "Delete cash-adjustment row?",
      });
      if (!confirmed) {
        return;
      }
    }

    isPersistingRef.current = true;
    setIsPersisting(true);
    setErrorMessage("");
    try {
    const response = await fetch(
      `${apiBaseUrl}/profiles/${profileId}/cash-adjustments/${rowId}`,
      {
        method: "DELETE",
      }
    );

    if (!response.ok) {
      setErrorMessage((await response.text()) || "Unable to delete cash-adjustment row");
      return;
    }

    invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/cash-adjustments`);
    dispatchTrackerDataUpdated({ ledger: "cash-adjustments", profileId });
    await loadRows(null);
    if (selectedId === rowId) setWorkflowVisible(false);
    setStatusMessage(`Deleted cash adjustment ${rowId}.`);
    } catch {
      setErrorMessage("Unable to delete cash-adjustment row");
    } finally {
    isPersistingRef.current = false;
    setIsPersisting(false);
    }
  }

  function handleCancelResolvedEdit() {
    if (!selectedRow) {
      setResolvedEditEnabled(false);
      return;
    }

    const nextFormState = recordToForm(selectedRow);
    setFormState(nextFormState);
    setPristineFormState(nextFormState);
    setResolvedEditEnabled(false);
    setErrorMessage("");
    setShowAdjustmentValidation(false);
    setGuidedEntryDismissed(false);
    setSettledDeleteGuardRowId(null);
    setSettledDeleteReason("");
    setStatusMessage(`Restored cash adjustment ${selectedRow.cash_adjustment_id}.`);
  }

  function renderTableCell(row: TrackerRow, column: TableColumn) {
    const rowId = String(row.cash_adjustment_id ?? "");
    const sourceRow = cashAdjustmentRowsById.get(rowId);
    const value = String(row[column.key] ?? "").trim() || "—";

    if (visualV2 && column.key === "adjustment_date") return <LedgerCompactDate value={sourceRow?.adjustment_date} fallback="Not recorded" />;

    if (
      column.key === "direction" ||
      column.key === "adjustment_type" ||
      column.key === "affects_investment" ||
      column.key === "affects_cash_snapshot" ||
      column.key === "calculation_state"
    ) {
      return <span className="table-chip">{value}</span>;
    }

    if ((column.key === "amount" || column.key === "signed_amount") && sourceRow) {
      const numericValue = Number(String(sourceRow[column.key] ?? "").replace(/,/g, ""));
      return Number.isFinite(numericValue)
        ? <FinancialValue className="ledger-financial-value" value={numericValue} />
        : <span className="table-cell-text">{value}</span>;
    }

    if (column.key === "actions" && sourceRow) {
      if (visualV2) {
        const locked = lockedFeeWithdrawalTypes.has(sourceRow.adjustment_type);
        return <DesignLedgerRowActions label={sourceRow.cash_adjustment_id} onOpen={() => void selectRow(sourceRow.cash_adjustment_id)} openDisabled={locked} openHint={locked ? "Confirmed fee withdrawals are managed from monthly fee review" : undefined} secondary={[{ label: "Delete cash-adjustment row", onClick: () => void handleDeleteSelectedRow(sourceRow.cash_adjustment_id), disabled: locked, destructive: true }]} />;
      }
      return (
        <div
          className="table-action-row"
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <button
            aria-label={`Edit ${sourceRow.cash_adjustment_id}`}
            className="icon-button table-action-button"
            disabled={lockedFeeWithdrawalTypes.has(sourceRow.adjustment_type)}
            onClick={() => void selectRow(sourceRow.cash_adjustment_id)}
            title={
              lockedFeeWithdrawalTypes.has(sourceRow.adjustment_type)
                ? "Confirmed fee withdrawals are managed from monthly fee review"
                : `Edit ${sourceRow.cash_adjustment_id}`
            }
            type="button"
          >
            <span aria-hidden="true">✎</span>
          </button>
          <button
            aria-label={`Delete cash-adjustment row ${sourceRow.cash_adjustment_id}`}
            className="icon-button icon-button-destructive table-action-button"
            disabled={lockedFeeWithdrawalTypes.has(sourceRow.adjustment_type)}
            onClick={() => void handleDeleteSelectedRow(sourceRow.cash_adjustment_id)}
            title={
              lockedFeeWithdrawalTypes.has(sourceRow.adjustment_type)
                ? "Confirmed fee withdrawals cannot be deleted directly"
                : `Delete ${sourceRow.cash_adjustment_id}`
            }
            type="button"
          >
            <span aria-hidden="true" className="material-symbols-outlined">delete</span>
          </button>
        </div>
      );
    }

    return <span className="table-cell-text">{value}</span>;
  }

  const quickViewPanel = (
        <section aria-busy={summaryReadState === "loading"} className="stat-strip" aria-label="Cash-adjustment quick view">
          {!visualV2 ? <TrackerRangeCard activePreset={trackerSettings?.active_date_preset ?? "Week (Mon-Sun)"} isSaving={isTrackerRangeSaving} onPresetChange={(preset) => void updateTrackerDatePreset(preset)} rangeDetail={quickViewRangeDetail} rangeContext={quickViewRangeContext} /> : null}
          <MotionReplayGroup><article className="stat-card"><span className="eyebrow">Withdrawals</span><strong>{summaryReadState === "ready" ? quickView.withdrawalCount : "—"}</strong><span><FinancialReadValue state={summaryReadState} subject="Cash value" value={quickView.withdrawalTotal} /></span></article></MotionReplayGroup>
          <MotionReplayGroup><article className="stat-card"><span className="eyebrow">Costs</span><strong>{summaryReadState === "ready" ? quickView.costCount : "—"}</strong><span><FinancialReadValue state={summaryReadState} subject="Cash value" value={quickView.costTotal} /></span></article></MotionReplayGroup>
          <article className="stat-card"><span className="eyebrow">Cash impact</span><strong>{summaryReadState === "ready" ? `${quickView.investmentCount} / ${quickView.cashSnapshotCount}` : "—"}</strong><span>Investment rows • Account-cash rows</span></article>
          <MotionReplayGroup><article className="stat-card"><span className="eyebrow">Cash Adjustment Net</span><strong><FinancialReadValue state={summaryReadState} subject="Cash value" value={quickView.signedTotal} /></strong><span>Selected-range cash movement</span></article></MotionReplayGroup>
        </section>
  );

  return (
    <section className={visualV2 && workflowVisible && !cellEditor.active ? undefined : "stack"}>
      {!workflowVisible || cellEditor.active ? (
        <StatusToast message={statusMessage} onDismiss={clearStatusMessage} />
      ) : null}
      {(!visualV2 || !workflowVisible || cellEditor.active) ? <section
        aria-busy={isInitialLoading}
        className={visualV2 ? "stack sportsbook-page-shell ledger-v2-page" : "content-panel stack sportsbook-page-shell"}
      >
        {visualV2 ? <DesignPageHead><div><h1>Cash Adjustments</h1></div><div className={designPageHeadClasses.actions}><TrackerRangeCard activePreset={trackerSettings?.active_date_preset ?? "Week (Mon-Sun)"} isReady={Boolean(trackerSettings)} isSaving={isTrackerRangeSaving} onPresetChange={(preset) => void updateTrackerDatePreset(preset)} rangeDetail={quickViewRangeDetail} rangeContext={quickViewRangeContext} visualV2 /></div></DesignPageHead> : <div className="sportsbook-page-header">
          <h1 className="sportsbook-page-title">Cash Adjustments</h1>
        </div>}
        {isInitialLoading ? (
          <LedgerLoadingIndicator label="Loading cash-adjustment ledger" />
        ) : null}
        {!visualV2 ? quickViewPanel : null}
        <DesignLedgerScreen actions={visualV2 ? <div className={designLedgerClasses.actionRow}><DesignLedgerToolbarAction dataPdId="cash-adjustments.toolbar.open-selected" disabled={!selectedGridRowId || !pagedRows.some(row => row.cash_adjustment_id === selectedGridRowId)} onClick={() => { if (selectedGridRowId) void selectRow(selectedGridRowId); }}>Open Cash Adjustment Workbench</DesignLedgerToolbarAction><DesignLedgerPrimaryAction dataPdId="cash-adjustments.toolbar.add-row" onClick={() => void startNewRow()}>Add Cash Adjustment</DesignLedgerPrimaryAction></div> : null} dataPdId="cash-adjustments.design-screen" description={`${filteredRows.length} of ${rows.length} rows · ${activeTableControlCount ? `${activeTableControlCount} active table controls` : query.trim() ? "Search active" : "No filters"} · Current Profile`} enabled={visualV2} title="Cash Adjustments">
        <DesignLedgerToolbar ariaLabel="Cash-adjustment ledger controls" className={visualV2 ? "" : "sportsbook-review-bar"} enabled={visualV2}>
          <DesignLedgerSearch dataPdId="cash-adjustments.toolbar.search" label="Search cash-adjustment rows" onChange={event => { setQuery(event.target.value); setCurrentPage(1); }} placeholder="Search cash-adjustment rows" value={query} />
          {!visualV2 ? <LedgerAddRowButton label="Add cash adjustment" onClick={() => void startNewRow()} /> : null}
          {visualV2 ? <>
            <DesignLabSelect dataPdId="cash-adjustments.toolbar.status" label="Calculation state" value={tableFilters.calculation_state} options={[{ value: "", label: "All states" }, ...cashAdjustmentFilterOptions.calculationStates.map(value => ({ value, label: value }))]} onChange={value => updateTableFilter("calculation_state", value)} compact />
            <DesignLedgerToolbarAction dataPdId="cash-adjustments.toolbar.filter" onClick={() => { setFilterDialogView("filters"); setIsFilterModalOpen(true); }}>Filters</DesignLedgerToolbarAction>
          </> : null}
          {!visualV2 ? <div className="table-filter-button-wrap">
            <button aria-label="Open cash-adjustment filter and column controls" className={`icon-button table-filter-button${hasActiveTableControls ? " has-active-table-controls" : ""}`} onClick={() => setIsFilterModalOpen(true)} title="Filter and columns" type="button"><svg aria-hidden="true" className="table-filter-icon" fill="none" viewBox="0 0 24 24"><path d="M4 6h16l-6.5 7.3v4.9l-3 1.8v-6.7L4 6Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>{hasActiveTableControls ? <span aria-label={`${activeTableControlCount} active table controls`} className="table-filter-badge">{activeTableControlCount > 9 ? "9+" : activeTableControlCount}</span> : null}</button>
            {hasActiveTableControls ? <button aria-label="Clear active cash-adjustment filters and hidden-column states" className="table-filter-clear" onClick={() => { clearTableFilters(); setVisibleColumnKeys(new Set(defaultVisibleCashAdjustmentColumns)); }} type="button">×</button> : null}
          </div> : null}
          {visualV2 ? <><DesignLedgerToolbarAction dataPdId="cash-adjustments.toolbar.columns" onClick={() => { setFilterDialogView("columns"); setIsFilterModalOpen(true); }}>Columns</DesignLedgerToolbarAction><LedgerSavedViewActions id="cash-adjustments" view={savedView} /></> : null}
        </DesignLedgerToolbar>
        <LedgerQuickActions
          ledgerType="Cash Adjustments"
          onSelect={async (action: LedgerQuickAction) => {
            await startNewRow();
            const defaults = action.defaults;
            setFormState((current) => ({
              ...current,
              adjustment_type: defaults.adjustmentType ?? current.adjustment_type,
              linked_account: defaults.linkedAccount ?? current.linked_account,
              amount: defaults.amount ?? current.amount,
              direction: defaults.direction ?? current.direction,
              adjustment_date: defaults.adjustmentDate ?? current.adjustment_date,
              description: defaults.notes ?? current.description,
            }));
          }}
          profileId={profileId}
        />
        {!tableCollapsed ? (
          <>
            {!visualV2 ? <LedgerViewContext ledger="cash-adjustments" activeControls={activeTableControlCount} searchActive={query.trim().length > 0} totalRows={rows.length} visibleRows={filteredRows.length} /> : null}
            {visualV2 ? <DesignLedgerPagination
              currentPage={effectivePage}
              dataPdId="cash-adjustments.pagination.top"
              label="Cash Adjustments"
              onPageChange={setCurrentPage}
              onPageSizeChange={(nextPageSize) => { setPageSize(nextPageSize); setCurrentPage(1); }}
              pageCount={pageCount}
              pageSize={pageSize}
              totalRows={filteredRows.length}
            /> : <LedgerPagination
              ariaLabel="Cash Adjustment pagination"
              currentPage={effectivePage}
              onPageChange={setCurrentPage}
              onPageSizeChange={(nextPageSize) => {
                setPageSize(nextPageSize);
                setCurrentPage(1);
              }}
              pageCount={pageCount}
              pageSize={pageSize}
              position="top"
              totalRows={filteredRows.length}
            />}
            {visualV2 ? <DesignLedgerNarrowToggle expanded={mobileDetail} onToggle={() => setMobileDetail(value => !value)} /> : null}
            <LedgerTableScroll dataPdId="cash-adjustments.table-scroll" visualV2={visualV2} narrowDetail={visualV2 && mobileDetail} cellNavigation={{ label: "Cash Adjustments", onSelect: setSelectedGridRowId, onActivate: (rowId, column, anchor) => { const record = rows.find(row => row.cash_adjustment_id === rowId); const editable = column in inlineCellFields && record && record.calculation_state.toLowerCase() !== "resolved" && !lockedFeeWithdrawalTypes.has(record.adjustment_type); if (editable) { void selectRow(rowId, { cell: { column, anchor } }); return; } return { reason: ledgerCellDecision("cash-adjustments", column, (record ?? {}) as unknown as Record<string, unknown>, false).reason, onReview: () => void selectRow(rowId) }; } }}>
              <table className="data-table sportsbook-data-table">
                <colgroup>
                  {tableColumns.map((column) => {
                    const key = column.key as CashAdjustmentColumnKey;
                    const width = columnWidths[key] ?? defaultCashAdjustmentColumnWidths[key];
                    return <col key={column.key} style={{ width: moneyColumnWidths[key] ?? `${width}px` }} />;
                  })}
                </colgroup>
                <thead>
                  <tr>
                    {tableColumns.map((column) => {
                      const sortable = isSortableCashAdjustmentColumn(column.key);
                      const sortableKey = sortable ? (column.key as CashAdjustmentSortKey) : null;
                      const isActiveSort = sortable && tableSort?.key === column.key;
                      const sortDirection = isActiveSort ? tableSort?.direction : null;
                      const sortMarker =
                        sortDirection === "asc" ? "▲" : sortDirection === "desc" ? "▼" : "↕";
                      const sortLabel =
                        sortDirection === "asc"
                          ? "ascending"
                          : sortDirection === "desc"
                            ? "descending"
                            : "none";

                      return (
                        <th
                          aria-sort={sortable ? sortLabel : undefined}
                          className="align-center"
                          data-column-key={column.key}
                          key={column.key}
                          scope="col"
                        >
                          <div className="table-header-cell">
                            {sortable ? (
                              <button
                                className={`table-sort-button${isActiveSort ? " is-active" : ""}`}
                                onClick={() => {
                                  if (sortableKey) {
                                    toggleTableSort(sortableKey);
                                  }
                                }}
                                type="button"
                              >
                                <span>{column.label}</span>
                                <span aria-hidden="true">{sortMarker}</span>
                              </button>
                            ) : (
                              <span className="table-header-label">{column.label}</span>
                            )}
                            <span
                              aria-hidden="true"
                              className="table-column-resize-handle"
                              onDoubleClick={(event) => {
                                event.stopPropagation();
                                const headerCell = event.currentTarget.closest("th");
                                const tableElement = event.currentTarget.closest("table");
                                autosizeColumn(
                                  column.key as CashAdjustmentColumnKey,
                                  headerCell,
                                  tableElement
                                );
                              }}
                              onMouseDown={(event) => {
                                const headerCell = event.currentTarget.closest("th");
                                startColumnResize(
                                  event,
                                  column.key as CashAdjustmentColumnKey,
                                  headerCell
                                );
                              }}
                            />
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.length === 0 ? (
                    <tr>
                      <td className="empty-cell" colSpan={tableColumns.length}>
                        No cash-adjustment rows match the current filter.
                      </td>
                    </tr>
                  ) : (
                    pagedRows.map((row, index) => {
                      const rowId = String(row.cash_adjustment_id);
                      const sourceRow = cashAdjustmentRowsById.get(rowId);
                      const rowIssueBadges = sourceRow
                        ? sortIssueBadgesByPriority(getCashAdjustmentIssueBadges(sourceRow))
                        : [];
                      return (
                        <Fragment key={`${rowId}-${index}`}>
                        <FinancialValueReplayRow
                          className={[
                            selectedId === rowId || selectedGridRowId === rowId ? "is-selected-row" : "",
                            rowIssueBadges.length > 0 ? "row-state-issue-warning" : "",
                          ]
                            .filter(Boolean)
                            .join(" ") || undefined}
                          key={`${rowId}-${index}`}
                          onClick={visualV2 ? undefined : () => void selectRow(rowId)}
                          onDoubleClick={visualV2 ? undefined : () => void selectRow(rowId, { collapseTable: true })}
                        >
                          {tableColumns.map((column) => (
                            <td className="align-center" key={column.key} data-ledger-row={column.key !== "actions" ? rowId : undefined} data-ledger-column={column.key !== "actions" ? column.key : undefined} data-pd-id={column.key !== "actions" ? `cash-adjustments.cell.${rowId}.${column.key}` : undefined}>
                              {!visualV2 && column.key === "adjustment_date" && rowIssueBadges.length > 0 ? (
                                <div className="row-issue-overlay" aria-hidden="true">
                                  {rowIssueBadges.map((badge) => (
                                    <span className="table-chip table-chip-lay-partial" key={badge.label}>
                                      {badge.label}
                                    </span>
                                  ))}
                                </div>
                              ) : null}
                              {visualV2 && column.key === "adjustment_date" ? <div className="ledger-warning-date">{renderTableCell(row, column)}{!sourceRow ? <span aria-label="Warning classification unavailable" className="ledger-warning-unavailable">?</span> : <LedgerWarningTrigger identity={`${profileId}:${rowId}`} count={rowIssueBadges.length} tone={highestLedgerWarningTone(rowIssueBadges)} open={warningRows.expandedId === rowId} record={String(row.description || rowId)} profile={profileName ?? profileId} onToggle={() => warningRows.toggle(rowId)} triggerRef={warningRows.triggerRef(rowId)} />}</div> : renderTableCell(row, column)}
                            </td>
                          ))}
                        </FinancialValueReplayRow>
                        {visualV2 ? <LedgerWarningDetailsRow identity={`${profileId}:${rowId}`} colSpan={tableColumns.length} open={warningRows.expandedId === rowId} record={String(row.description || rowId)} profile={profileName ?? profileId} warnings={rowIssueBadges.map(badge => ({ ...badge, ...ledgerWarningPresentation("cash-adjustments", badge.label) }))} onClose={() => warningRows.close(rowId)} onReview={warning => { warningReturn.capture(rowId, warning.label); void selectRow(rowId, { collapseTable: true, warning: warning.label }); }} /> : null}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </LedgerTableScroll>
            {visualV2 ? <DesignLedgerMobileRows dataPdId="cash-adjustments.labelled-details" expanded={mobileDetail} rows={pagedRows.map(row => {
              const rowId = String(row.cash_adjustment_id ?? "");
              return { id: rowId, title: String(row.description ?? "").trim() || rowId, status: String(row.status ?? ""), subtitle: String(row.adjustment_type ?? "").trim(), fields: cashAdjustmentTableColumns.filter(column => column.key !== "actions").map(column => ({ key: column.key, label: column.label, value: renderTableCell(row, column) })), onOpen: () => void selectRow(rowId) };
            })} /> : null}
            {visualV2 ? <DesignLedgerPagination
              currentPage={effectivePage}
              dataPdId="cash-adjustments.pagination.bottom"
              label="Cash Adjustments"
              onPageChange={setCurrentPage}
              onPageSizeChange={(nextPageSize) => { setPageSize(nextPageSize); setCurrentPage(1); }}
              pageCount={pageCount}
              pageSize={pageSize}
              totalRows={filteredRows.length}
            /> : null}
            {!visualV2 ? <LedgerPagination
              ariaLabel="Cash Adjustment pagination"
              currentPage={effectivePage}
              onPageChange={setCurrentPage}
              onPageSizeChange={(nextPageSize) => {
                setPageSize(nextPageSize);
                setCurrentPage(1);
              }}
              pageCount={pageCount}
              pageSize={pageSize}
              position="bottom"
              totalRows={filteredRows.length}
            /> : null}
          </>
        ) : null}
        </DesignLedgerScreen>
        {visualV2 ? quickViewPanel : null}
      </section> : null}
      {isFilterModalOpen ? (
        <LedgerControlOverlay anchorId={filterDialogView === "columns" ? "cash-adjustments.toolbar.columns" : "cash-adjustments.toolbar.filter"} label={filterDialogView === "columns" ? "Columns" : "Filters"} onClose={() => setIsFilterModalOpen(false)} visualV2={visualV2}>
          <section
            aria-label={visualV2 && filterDialogView === "columns" ? "Cash Adjustment column controls" : "Cash Adjustment filter controls"}
            aria-modal={visualV2 ? undefined : "true"}
            className={visualV2 ? "modal-panel stack ledger-controls-native" : "modal-panel stack"}
            onClick={(event) => event.stopPropagation()}
            role={visualV2 ? undefined : "dialog"}
          >
            <div className="workflow-panel-header">
              <div className="stack">
                <span className="eyebrow">Table controls</span>
                <strong>{visualV2 && filterDialogView === "columns" ? "Cash Adjustment columns" : "Filter cash-adjustment rows"}</strong>
              </div>
              <button
                aria-label={visualV2 && filterDialogView === "columns" ? "Close Cash Adjustment column controls" : "Close cash-adjustment filter controls"}
                className="modal-close-button"
                onClick={() => setIsFilterModalOpen(false)}
                type="button"
              >
                ×
              </button>
            </div>
            {(!visualV2 || filterDialogView === "filters") ? <div className="form-grid">
              <label className="field-control">
                <span>View</span>
                <select
                  aria-label="Cash-adjustment review mode"
                  onChange={(event) => {
                    setTableMode(event.target.value as CashAdjustmentTableMode);
                    setCurrentPage(1);
                  }}
                  value={tableMode}
                >
                  {cashAdjustmentTableModes.map((mode) => (
                    <option key={mode.value} value={mode.value}>
                      {mode.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Direction</span>
                <select
                  onChange={(event) => updateTableFilter("direction", event.target.value)}
                  value={tableFilters.direction}
                >
                  <option value="">All</option>
                  {cashAdjustmentFilterOptions.directions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Type</span>
                <select
                  onChange={(event) => updateTableFilter("adjustment_type", event.target.value)}
                  value={tableFilters.adjustment_type}
                >
                  <option value="">All</option>
                  {cashAdjustmentFilterOptions.adjustmentTypes.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Investment</span>
                <select
                  onChange={(event) => updateTableFilter("affects_investment", event.target.value)}
                  value={tableFilters.affects_investment}
                >
                  <option value="">All</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </label>
              <label className="field-control">
                <span>Cash snapshot</span>
                <select
                  onChange={(event) => updateTableFilter("affects_cash_snapshot", event.target.value)}
                  value={tableFilters.affects_cash_snapshot}
                >
                  <option value="">All</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </label>
              <label className="field-control">
                <span>Calc state</span>
                <select
                  onChange={(event) => updateTableFilter("calculation_state", event.target.value)}
                  value={tableFilters.calculation_state}
                >
                  <option value="">All</option>
                  {cashAdjustmentFilterOptions.calculationStates.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Issue type</span>
                <select
                  onChange={(event) =>
                    updateTableFilter("issue_type", event.target.value as CashAdjustmentIssueFilter)
                  }
                  value={tableFilters.issue_type}
                >
                  <option value="any">All</option>
                  <option value="no-account">No Account</option>
                  <option value="no-scope">No Scope</option>
                </select>
              </label>
              <label className="field-control">
                <span>Signed min</span>
                <input
                  inputMode="decimal"
                  onChange={(event) => updateTableFilter("min_value", event.target.value)}
                  placeholder="0"
                  value={tableFilters.min_value}
                />
              </label>
              <label className="field-control">
                <span>Signed max</span>
                <input
                  inputMode="decimal"
                  onChange={(event) => updateTableFilter("max_value", event.target.value)}
                  placeholder="0"
                  value={tableFilters.max_value}
                />
              </label>
            </div> : null}
            {visualV2 && filterDialogView === "columns" ? <LedgerColumnOrderControls module="cash-adjustments" order={columnOrder} onChange={setColumnOrder} presentation={{ isVisible: key => visibleColumnKeys.has(key as CashAdjustmentColumnKey), onToggleVisibility: key => toggleColumnVisibility(key as CashAdjustmentColumnKey), widthOf: key => columnWidths[key as CashAdjustmentColumnKey] ?? defaultCashAdjustmentColumnWidths[key as CashAdjustmentColumnKey], onWidthChange: (key, width) => setColumnWidths(current => ({ ...current, [key]: width })), onRestore: () => { setVisibleColumnKeys(new Set(defaultVisibleCashAdjustmentColumns)); setColumnOrder(ledgerColumnContracts["cash-adjustments"].map(column => column.key)); setColumnWidths(defaultCashAdjustmentColumnWidths); }, restoreId: "cash-adjustments.toolbar.restore-columns" }} /> : null}
            {!visualV2 ? <section className="stack">
              <strong>Visible columns</strong>
                  {visualV2 ? <DesignLedgerToolbarAction dataPdId="cash-adjustments.toolbar.restore-columns" onClick={() => { setVisibleColumnKeys(new Set(defaultVisibleCashAdjustmentColumns)); setColumnOrder(ledgerColumnContracts["cash-adjustments"].map(column => column.key)); setColumnWidths(defaultCashAdjustmentColumnWidths); }}>Restore Default Columns</DesignLedgerToolbarAction> : null}
              <LedgerColumnOrderControls module="cash-adjustments" order={columnOrder} onChange={setColumnOrder} />
              <div className="review-chip-row">
                {cashAdjustmentTableColumns.map((column) => {
                  const key = column.key as CashAdjustmentColumnKey;
                  const hideable = hideableCashAdjustmentColumnKeys.has(key);
                  const isVisible = visibleColumnKeys.has(key);
                  if (!hideable) {
                    return (
                      <span className="review-chip review-chip-state-muted" key={key}>
                        {column.label}
                      </span>
                    );
                  }
                  return (
                    <button
                      aria-pressed={isVisible}
                      className={`review-chip${
                        isVisible ? " review-chip-action-positive" : " review-chip-action-negative"
                      }`}
                      key={key}
                      onClick={() => toggleColumnVisibility(key)}
                      type="button"
                    >
                      {isVisible ? `Hide ${column.label}` : `${column.label} hidden`}
                    </button>
                  );
                })}
              </div>
            </section> : null}
            <div className="tracker-nav">
              {(!visualV2 || filterDialogView === "filters") ? <button
                className="button-link"
                onClick={() => {
                  clearTableFilters();
                  if (!visualV2) setVisibleColumnKeys(new Set(defaultVisibleCashAdjustmentColumns));
                }}
                type="button"
              >
                Clear filters
              </button> : null}
              {!visualV2 ? <button className="modal-primary-button" onClick={() => setIsFilterModalOpen(false)} type="button">
                Done
              </button> : null}
            </div>
          </section>
        </LedgerControlOverlay>
      ) : null}

      {workflowVisible && cellEditor.session && inlineField ? <LedgerFloatingCellEditor compact={!isResolvedReadOnly} session={cellEditor.session} ledger="Cash Adjustments" label={inlineField.label} readOnly={isResolvedReadOnly} enableEditingLabel="Edit cash-adjustment row" onEnableEditing={() => setResolvedEditEnabled(true)} dirty={isDirty} pending={isPersisting} error={errorMessage || statusMessage} onSave={async () => { const saved = await persistForm(formState); if (saved) cellEditor.close(); return saved; }} onCancel={() => { handleResetForm(); setWorkflowVisible(false); setSelectedId(null); workflowVisibleRef.current = false; selectedIdRef.current = null; cellEditor.close(); }} onReview={() => { cellEditor.close(); revealEditor(); }}>
        <label><span className="sr-only">{inlineField.label}</span><textarea className={designFloatingCellInputClass} data-pd-id="cash-adjustments.cell-editor.description" aria-label={inlineField.label} value={formState[inlineField.key]} onChange={event => { setErrorMessage(""); setFormState(current => ({ ...current, [inlineField.key]: event.target.value })); }} rows={3} /></label>
      </LedgerFloatingCellEditor> : null}
      {workflowVisible && !cellEditor.active ? (
        <LedgerWorkbenchHost visualV2={visualV2} onDismiss={() => void closeEditor()}>
      {visualV2 ? <DesignFinancialWorkbenchPageHead dataPdId="cash-adjustments.workbench.page-head" title={selectedId ? `Edit Cash Adjustment · ${selectedId}` : "Add Cash Adjustment"} description="Review the adjustment, scope and recorded evidence" /> : null}
      <section
        aria-label={selectedId ? "Edit cash adjustment" : "Create cash adjustment"}
        aria-busy={isPersisting}
        aria-modal={visualV2 ? undefined : "true"}
        className={visualV2 ? `sportsbook-v2-workbench ${financialWorkbenchSurfaceClass} ${financialWorkbenchEntryClass}` : "content-panel stack workflow-editor-panel modal-panel workflow-editor-modal"}
        data-pd-id="cash-adjustments.editor.dialog"
        onClick={(event) => event.stopPropagation()}
        ref={editorRef}
        role="dialog"
      >
          <div className={`workflow-panel-header workflow-editor-header${visualV2 ? ` ${financialWorkbenchHeaderClass}` : ""}`} data-pd-id="cash-adjustments.editor.header">
            {visualV2 ? <DesignFinancialWorkbenchContext eyebrow="Cash Adjustment Workbench" title={selectedId ? "Edit Cash Adjustment" : "Add Cash Adjustment"} context={`${profileName || "Current Profile"} · ${formState.description || "New adjustment"}`} /> : <>
            <div className="stack workflow-editor-title-stack">
            <span className="eyebrow">{selectedId ? "Edit cash adjustment" : "Create cash adjustment"}</span>
            <strong>{selectedId ?? "New cash adjustment"}</strong>
            </div>
            <section
              aria-label="Cash-adjustment editor context"
              className="editor-compact-summary"
              data-pd-id="cash-adjustments.editor.compact-summary"
            >
              <span
                className="table-chip editor-summary-value-chip"
                title={`Signed preview: ${signedAmountPreview}`}
              >
                {signedAmountNumericPreview === null ? (
                  <span className="ledger-financial-value ledger-financial-value-unavailable">
                    £ -
                  </span>
                ) : (
                  <FinancialValue
                    className="ledger-financial-value editor-summary-financial-value"
                    label="Signed preview"
                    value={signedAmountNumericPreview}
                  />
                )}
              </span>
              <span className="table-chip">{formState.adjustment_type || "Type pending"}</span>
              <span
                className={`table-chip${
                  formState.direction === "In" ? " table-chip-lay-full" : " table-chip-danger"
                }`}
              >
                {formState.direction || "Out"}
              </span>
              <span className="table-chip table-chip-muted">{scopePreview}</span>
              <span className="table-chip table-chip-muted">
                {selectedRow?.calculation_state || "Draft"}
              </span>
            </section>
            <div
              className="tracker-nav workflow-editor-header-actions"
              data-pd-id="cash-adjustments.editor.tab-actions"
            >
              <div
                aria-label="Cash-adjustment editor tab navigation"
                className="workflow-editor-header-nav"
                role="group"
              >
                <button
                  className="review-chip review-chip-action-previous"
                  disabled={!previousCashAdjustmentTab}
                  onClick={() => {
                    if (previousCashAdjustmentTab) {
                      activateCashAdjustmentEditorTab(previousCashAdjustmentTab.id);
                    }
                  }}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="review-chip review-chip-action-next"
                  disabled={!nextCashAdjustmentTab}
                  onClick={() => {
                    if (nextCashAdjustmentTab) {
                      activateCashAdjustmentEditorTab(nextCashAdjustmentTab.id);
                    }
                  }}
                  type="button"
                >
                  Next
                </button>
              </div>
              <button
                aria-label="Close cash-adjustment editor"
                className="workflow-editor-cancel-button"
                disabled={isPersisting}
                onClick={() => void closeEditor()}
                title="Close editor"
                type="button"
              >
                <span aria-hidden="true" className="material-symbols-outlined">close</span>
              </button>
            </div>
            </>}
            <LedgerEditorTabRail
              activeTabId={safeActiveEditorTabId}
              ariaLabel="Cash-adjustment editor steps"
              guidedTargetTabId={guidedEntryVisible ? guidedEntryTargetTabId : null}
              onActiveTabChange={activateCashAdjustmentEditorTab}
              tabs={cashAdjustmentEditorTabs}
              visualV2={visualV2}
              financialWorkbench={visualV2}
              labPageWorkbench={visualV2}
            />
        </div>
        {!visualV2 && (guidedEntryVisible ? (
          <section
            aria-label="Cash-adjustment guided entry"
            className={`guided-entry-banner guided-entry-banner-${safeGuidedEntry.state}`}
            data-pd-id="cash-adjustments.guided-entry"
            key={`${safeGuidedEntry.state}:${safeGuidedEntry.nextRequiredField ?? "none"}:${guidedEntryActionMessage}`}
            role="status"
          >
            <button className="guided-entry-action" onClick={focusGuidedEntryTarget} type="button">
              <span className="eyebrow">
                {safeGuidedEntry.state === "review_required" ? "Review required" : "Next required"}
              </span>
              <strong id={guidedEntryMessageId}>
                {renderGuidedEntryInstruction()}
              </strong>
            </button>
            <button
              aria-label="Dismiss cash-adjustment guided entry"
              className="icon-button guided-entry-dismiss"
              onClick={() => setGuidedEntryDismissed(true)}
              title="Dismiss guided entry"
              type="button"
            >
              <span aria-hidden="true" className="material-symbols-outlined">
                close
              </span>
            </button>
          </section>
        ) : guidedAccessEnabled && guidedEntryDismissed && safeGuidedEntry.state !== "complete" ? (
          <button
            className="button-link guided-entry-restore"
            data-pd-id="cash-adjustments.guided-entry.restore"
            onClick={() => setGuidedEntryDismissed(false)}
            type="button"
          >
            Show guide
          </button>
        ) : null)}
          <div className="workflow-editor-body">
            <DesignFinancialWorkbenchColumns dataPdId="cash-adjustments.editor.columns" enabled={visualV2}>
            {!visualV2 && errorMessage ? (
              <p className="editor-validation-banner" id="cash-adjustment.editor-save-error" role="alert" style={visualV2 ? { gridColumn: "1 / -1" } : undefined}>
                {errorMessage}
              </p>
            ) : null}
            <form className={visualV2 ? `form-grid ${financialWorkbenchFieldClass}` : "form-grid"} data-pd-native-workbench-fields={visualV2 ? "true" : undefined} id="cash-workbench-form" onSubmit={(event) => void handleSubmit(event)}>
            {visualV2 && errorMessage ? <p className="editor-validation-banner" id="cash-adjustment.editor-save-error" role="alert">{errorMessage}</p> : null}
        {visualV2 && (guidedEntryVisible ? (
          <section
            aria-label="Cash-adjustment guided entry"
            className={`guided-entry-banner guided-entry-banner-${safeGuidedEntry.state}`}
            data-pd-id="cash-adjustments.guided-entry"
            key={`${safeGuidedEntry.state}:${safeGuidedEntry.nextRequiredField ?? "none"}:${guidedEntryActionMessage}`}
            role="status"
          >
            <button className="guided-entry-action" onClick={focusGuidedEntryTarget} type="button">
              <span className="eyebrow">
                {safeGuidedEntry.state === "review_required" ? "Review required" : "Next required"}
              </span>
              <strong id={guidedEntryMessageId}>
                {renderGuidedEntryInstruction()}
              </strong>
            </button>
            <button
              aria-label="Dismiss cash-adjustment guided entry"
              className="icon-button guided-entry-dismiss"
              onClick={() => setGuidedEntryDismissed(true)}
              title="Dismiss guided entry"
              type="button"
            >
              <span aria-hidden="true" className="material-symbols-outlined">
                close
              </span>
            </button>
          </section>
        ) : guidedAccessEnabled && guidedEntryDismissed && safeGuidedEntry.state !== "complete" ? (
          <button
            className="button-link guided-entry-restore"
            data-pd-id="cash-adjustments.guided-entry.restore"
            onClick={() => setGuidedEntryDismissed(false)}
            type="button"
          >
            Show guide
          </button>
        ) : null)}
            {visualV2 && warningContext && selectedId ? <LedgerWarningContextNotice key={`${profileId}:${selectedId}:${warningContext.label}`} field={warningContext.field} label={warningContext.label} instruction={isResolvedReadOnly ? "Choose Edit to change this resolved adjustment." : undefined} /> : null}
          <LedgerEditorTabPanel activeTabId={safeActiveEditorTabId} tabId="details">
          <EditorSection
            visualV2={visualV2}
            collapsible={!visualV2}
            labFieldset={visualV2}
            invalid={
              adjustmentValidationActive &&
              (missingAdjustmentFields.length > 0 || hasInvalidAdjustmentCombination)
            }
            title="Adjustment setup"
          >
            <fieldset className="section-fieldset" disabled={isResolvedReadOnly}>
            {adjustmentValidationActive && missingAdjustmentFields.length > 0 ? (
              <EditorValidationBanner
                dismissKey={`cash-adjustment-setup:${selectedId ?? formState.cash_adjustment_id ?? "new"}:${missingAdjustmentFields.join("|")}`}
                id="cash-adjustment.editor.setup-validation"
                message={`Complete these fields before saving: ${missingAdjustmentFields.join(", ")}.`}
                title="Adjustment setup incomplete"
              />
            ) : null}
            {adjustmentValidationActive && hasInvalidAdjustmentCombination ? (
              <EditorValidationBanner
                dismissKey={`cash-adjustment-combination:${selectedId ?? formState.cash_adjustment_id ?? "new"}:${formState.direction}:${formState.adjustment_type}`}
                id="cash-adjustment.editor.combination-validation"
                message="Direction and adjustment type must stay in a workbook-safe combination."
                title="Workbook-safe combination required"
              />
            ) : null}
            <div className="form-grid">
              <label
                className={`${getGuidedFieldClass("adjustment_date")}${
                  adjustmentValidationActive && !formState.adjustment_date.trim() ? " is-invalid" : ""
                }`}
                {...getGuidedFieldData("adjustment_date")}
              >
                <span>Adjustment date</span>
                <input
                  aria-describedby={getGuidedDescribedBy("adjustment_date")}
                  aria-invalid={adjustmentValidationActive && !formState.adjustment_date.trim()}
                  lang="en-GB"
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      adjustment_date: event.target.value,
                    }))
                  }
                  required
                  type="datetime-local"
                  value={formState.adjustment_date}
                />
              </label>
              <label
                className={`${getGuidedFieldClass("amount")}${
                  amountInvalid ? " is-invalid" : ""
                }`}
                {...getGuidedFieldData("amount")}
              >
                <span>Amount</span>
                <input
                  aria-describedby={[
                    getGuidedDescribedBy("amount"),
                    amountServerError ? "cash-adjustment.editor-save-error" : "",
                  ].filter(Boolean).join(" ") || undefined}
                  aria-invalid={amountInvalid}
                  inputMode="decimal"
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, amount: event.target.value }))
                  }
                  required
                  value={formState.amount}
                />
              </label>
              <label
                className={`${getGuidedFieldClass("adjustment_type")}${
                  adjustmentValidationActive && hasInvalidAdjustmentCombination ? " is-invalid" : ""
                }`}
                {...getGuidedFieldData("adjustment_type")}
              >
                <span>Adjustment type</span>
                <select
                  aria-describedby={getGuidedDescribedBy("adjustment_type")}
                  aria-invalid={adjustmentValidationActive && hasInvalidAdjustmentCombination}
                  onChange={(event) =>
                    void applyDropdownChange(
                      (current) => applyAdjustmentTypeDefaults(current, event.target.value),
                      "Adjustment type change"
                    )
                  }
                  value={formState.adjustment_type}
                >
                  {allowedAdjustmentTypes.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label
                className={`${getGuidedFieldClass("direction")}${
                  adjustmentValidationActive && hasInvalidAdjustmentCombination ? " is-invalid" : ""
                }`}
                {...getGuidedFieldData("direction")}
              >
                <span>Direction</span>
                <select
                  aria-describedby={getGuidedDescribedBy("direction")}
                  aria-invalid={adjustmentValidationActive && hasInvalidAdjustmentCombination}
                  onChange={(event) =>
                    void applyDropdownChange(
                      (current) => applyDirectionDefaults(current, event.target.value),
                      "Direction change"
                    )
                  }
                  value={formState.direction}
                >
                  {cashAdjustmentDirectionOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <div className="calculator-rule-row field-span-2" role="list" aria-label="Cash-adjustment rules">
                {adjustmentRuleItems.map((item) => (
                  <span className="calculator-rule-chip" key={item} role="listitem">
                    {item}
                  </span>
                ))}
              </div>
            </div>
            </fieldset>
          </EditorSection>
          {selectedRow ? (
            <FinancialHistoryPanel
              activityId={selectedRow.cash_adjustment_id}
              ledger="cash_adjustment"
              profileId={profileId}
            />
          ) : null}
          </LedgerEditorTabPanel>
          <LedgerEditorTabPanel activeTabId={safeActiveEditorTabId} tabId="scope">
          <EditorSection title="Reporting scope" visualV2={visualV2} collapsible={!visualV2} labFieldset={visualV2}>
            <fieldset className="section-fieldset" disabled={isResolvedReadOnly}>
            <div className="form-grid">
              <label
                className={getGuidedFieldClass("linked_account")}
                {...getGuidedFieldData("linked_account")}
              >
                <span>Linked account</span>
                <select
                  aria-describedby={getGuidedDescribedBy("linked_account")}
                  onChange={(event) =>
                    void applyDropdownChange(
                      (current) => ({ ...current, linked_account: event.target.value }),
                      "Linked account change"
                    )
                  }
                  value={formState.linked_account}
                >
                  <option value="">Select linked account</option>
                  {accountOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className={getGuidedFieldClass("scope")} {...getGuidedFieldData("scope")}>
                <span>Affects investment</span>
                <select
                  aria-describedby={getGuidedDescribedBy("scope")}
                  onChange={(event) =>
                    void applyDropdownChange(
                      (current) => ({
                        ...current,
                        affects_investment: event.target.value === "true",
                      }),
                      "Investment inclusion change"
                    )
                  }
                  value={String(formState.affects_investment)}
                >
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              </label>
              <label className={getGuidedFieldClass("scope")} {...getGuidedFieldData("scope")}>
                <span>Affects cash snapshot</span>
                <select
                  aria-describedby={getGuidedDescribedBy("scope")}
                  onChange={(event) =>
                    void applyDropdownChange(
                      (current) => ({
                        ...current,
                        affects_cash_snapshot: event.target.value === "true",
                      }),
                      "Cash snapshot inclusion change"
                    )
                  }
                  value={String(formState.affects_cash_snapshot)}
                >
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              </label>
              <label className="field-control">
                <span>Signed value preview</span>
                <input readOnly value={signedAmountPreview} />
              </label>
            </div>
            </fieldset>
          </EditorSection>
          </LedgerEditorTabPanel>
          <LedgerEditorTabPanel activeTabId={safeActiveEditorTabId} tabId="notes">
          <EditorSection title="Audit note" visualV2={visualV2} collapsible={!visualV2} labFieldset={visualV2}>
            <fieldset className="section-fieldset" disabled={isResolvedReadOnly}>
            <label className="field-control">
              <span>Description</span>
              <textarea
                onChange={(event) =>
                  setFormState((current) => ({ ...current, description: event.target.value }))
                }
                rows={5}
                value={formState.description}
              />
            </label>
            </fieldset>
          </EditorSection>
          </LedgerEditorTabPanel>
          <LedgerEditorTabPanel activeTabId={safeActiveEditorTabId} tabId="advanced">
          <EditorSection defaultOpen={false} title="Advanced controls" visualV2={visualV2}>
            {selectedRow?.calculation_notes.length ? (
              <section className="stack">
                <span className="eyebrow">Calculation notes</span>
                {selectedRow.calculation_notes.map((note) => (
                  <p className="lede" key={note}>
                    {note}
                  </p>
                ))}
              </section>
            ) : null}
          </EditorSection>
          </LedgerEditorTabPanel>
              <DesignFinancialWorkbenchFooter className="field-span-2 workflow-editor-footer" data-pd-id="cash-adjustments.editor.actions" enabled={visualV2} portalToGrid={visualV2}>
                {selectedId && settledDeleteGuardRowId === selectedId ? (
                  <LedgerSettledDeleteGuard
                    disabled={isPersisting}
                    ledgerLabel="cash-adjustments"
                    onCancel={() => {
                      setSettledDeleteGuardRowId(null);
                      setSettledDeleteReason("");
                    }}
                    onConfirm={() =>
                      void handleDeleteSelectedRow(selectedId, {
                        confirmedSettledReason: settledDeleteReason,
                      })
                    }
                    onReasonChange={setSettledDeleteReason}
                    reason={settledDeleteReason}
                    rowLabel={selectedId}
                  />
                ) : null}
                <div className="tracker-nav workflow-editor-footer-primary">
                  {visualV2 ? <>
                    {!isResolvedReadOnly ? <details className={labStyles.footerMore}><summary>More actions</summary>
                      <button className={labStyles.secondaryButton} disabled={isPersisting} onClick={handleResetForm} type="button">Revert draft</button>
                      {resolvedEditEnabled ? <button className={labStyles.secondaryButton} disabled={isPersisting} onClick={handleCancelResolvedEdit} type="button">Cancel correction</button> : null}
                      {selectedId ? <button className={labStyles.dangerButton} disabled={isPersisting} onClick={() => void handleDeleteSelectedRow()} type="button">Delete record</button> : null}
                    </details> : null}
                    <button className={labStyles.secondaryButton} disabled={isPersisting} onClick={() => void closeEditor()} type="button">Cancel</button>
                    {isResolvedReadOnly ? <button className={labStyles.primaryButton} data-pd-id="cash-adjustments.editor.review-correction" disabled={isPersisting} onClick={() => setResolvedEditEnabled(true)} type="button">Review correction</button> : <button className={labStyles.primaryButton} disabled={isPending || isPersisting || !isDirty} form="cash-workbench-form" type="submit">{isPending || isPersisting ? <span aria-hidden="true" className="button-spinner" /> : null}{isPending || isPersisting ? "Saving" : resolvedEditEnabled ? "Save Edits" : selectedId ? "Save Changes" : "Save"}</button>}
                  </> : null}
                  {!visualV2 ? <>
                  {isResolvedReadOnly ? (
                    <button
                      aria-label="Edit cash-adjustment row"
                      className="review-chip"
                      disabled={isPersisting}
                      onClick={() => setResolvedEditEnabled(true)}
                      type="button"
                    >
                      Edit
                    </button>
                  ) : (
                    <>
                      <button
                        className={visualV2 ? labStyles.primaryButton : "review-chip review-chip-copy"}
                        disabled={isPending || isPersisting || !isDirty}
                        form={visualV2 ? "cash-workbench-form" : undefined} type="submit"
                      >
                        {isPending || isPersisting ? <span aria-hidden="true" className="button-spinner" /> : null}
                        {isPending || isPersisting ? "Saving" : resolvedEditEnabled ? "Save Edits" : "Save"}
                      </button>
                      {resolvedEditEnabled ? (
                        <button
                          className="review-chip"
                          disabled={isPersisting}
                          onClick={handleCancelResolvedEdit}
                          type="button"
                        >
                          Cancel
                        </button>
                      ) : null}
                      {selectedId ? (
                        <button
                          className="review-chip review-chip-danger"
                          disabled={isPersisting}
                          onClick={() => void handleDeleteSelectedRow()}
                          type="button"
                        >
                          {isPersisting ? <span aria-hidden="true" className="button-spinner" /> : null}
                          {isPersisting ? "Deleting" : "Delete"}
                        </button>
                      ) : null}
                      <button className="review-chip" disabled={isPersisting} onClick={handleResetForm} type="button">
                        Revert
                      </button>
                    </>
                  )}
                  </> : null}
                </div>
                {!visualV2 ? <div
                  className="tracker-nav workflow-editor-footer-nav"
                  data-pd-id="cash-adjustments.editor.footer-tab-actions"
                >
                  <button
                    className="review-chip review-chip-action-previous"
                    disabled={!previousCashAdjustmentTab}
                    onClick={() => {
                      if (previousCashAdjustmentTab) {
                        activateCashAdjustmentEditorTab(previousCashAdjustmentTab.id);
                      }
                    }}
                    type="button"
                  >
                    Previous
                  </button>
                  <button
                    className="review-chip review-chip-action-next"
                    disabled={!nextCashAdjustmentTab}
                    onClick={() => {
                      if (nextCashAdjustmentTab) {
                        activateCashAdjustmentEditorTab(nextCashAdjustmentTab.id);
                      }
                    }}
                    type="button"
                  >
                    Next
                  </button>
                </div> : null}
              </DesignFinancialWorkbenchFooter>
            </form>
            {visualV2 ? <DesignFinancialWorkbenchAside dataPdId="cash-adjustments.editor.financial-context" title="Recorded adjustment context" facts={[
              { label: "Profile", value: profileName || "Current Profile" },
              { label: "Direction", value: formState.direction || "Not selected" },
              { label: "Scope", value: scopePreview },
              { label: "Signed preview", value: signedAmountPreview },
            ]} /> : null}
            </DesignFinancialWorkbenchColumns>
          </div>
      </section>
      </LedgerWorkbenchHost>
      ) : null}
    </section>
  );
}
