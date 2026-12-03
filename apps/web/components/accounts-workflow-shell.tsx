"use client";

import { LedgerControlOverlay } from "@/components/ledger-control-overlay";

import { Fragment, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useTransition } from "react";
import { createPortal, flushSync } from "react-dom";
import { LedgerColumnOrderControls, LedgerSavedViewActions, ledgerOrderedColumns, ledgerSnapshot, reconcileLedgerOrder, useLedgerSavedView } from "@/components/ledger-saved-view";
import { apiBaseUrl } from "@/lib/api";
import { ledgerColumnContracts, ledgerColumnWidths } from "@/lib/ledger-column-contracts";
import { AccountFinancialSummary, AccountReviewButton } from "@/components/account-review-panel";
import { AccountCapabilityHistory } from "@/components/account-capability-history";
import { AccountProviderIdentity } from "@/components/account-provider-identity";
import { LedgerWorkbenchHost } from "@/components/ledger-workbench-host";
import { DesignFinancialWorkbenchAside, DesignFinancialWorkbenchColumns, DesignFinancialWorkbenchContext, DesignFinancialWorkbenchFooter, DesignFinancialWorkbenchPageHead, financialWorkbenchSurfaceClass } from "@/components/design-financial-workbench-layout";
import { ProfileOpportunityQueue } from "@/components/profile-opportunity-queue";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { FinancialValue, FinancialValueReplayRow } from "@/components/financial-value";
import { FinancialReadValue, type FinancialReadState } from "@/components/financial-read-value";
import { financialColumnWidth } from "@/lib/financial-column-width";
import { formatFinancialValue } from "@/lib/financial-display";
import { MotionReplayGroup } from "@/components/motion-replay-group";
import { FinancialTextInput } from "@/components/financial-text-input";
import { AccountMoneyStatus } from "@/components/account-money-status";
import { accountMoneyDisplayValue, accountMoneyError, normalizeAccountMoney, sumAccountMoney } from "@/lib/account-money";
import { accountAttentionReasons } from "@/lib/ledger-operational-issues";
import { LedgerAddRowButton } from "@/components/ledger-add-row-button";
import { DesignLedgerSearch } from "@/components/design-ledger-search";
import { DesignLedgerScreen, DesignLedgerToolbar, DesignLedgerToolbarAction, DesignLedgerPrimaryAction, DesignLedgerPagination, DesignPageHead, DesignLedgerNarrowToggle, DesignLedgerMobileRows, DesignLedgerRowAction, designLedgerClasses } from "@/components/design-ledger-screen";
import { DesignLabSelect } from "@/components/design-lab-select";
import { LedgerLoadingIndicator } from "@/components/ledger-loading-indicator";
import { LedgerPagination } from "@/components/ledger-pagination";
import { LedgerViewContext } from "@/components/ledger-view-context";
import { LedgerTableScroll } from "@/components/ledger-table-scroll";
import { LedgerWarningContextNotice, LedgerWarningDetailsRow, LedgerWarningTrigger, useLedgerWarningExpansion } from "@/components/ledger-row-warnings";
import { ledgerWarningPresentation, ledgerWarningTarget, type LedgerWarningTarget } from "@/lib/ledger-warning-target";
import { ledgerCellDecision } from "@/lib/ledger-cell-capabilities";
import { accountAccessChannelOptions } from "@/lib/account-access-channels";
import { LedgerFloatingCellEditor, useLedgerCellEditor, type LedgerCellSession } from "@/components/ledger-floating-cell-editor";
import labStyles from "@/components/design-lab-connected.module.css";

import { MaterialDateField, MaterialDateTimeField } from "@/components/material-date-time-field";
import { StatusToast } from "@/components/status-toast";
import { SearchableCombobox, type OptionListMode } from "@/components/selection-controls";
import { fromDateTimeLocalValue, toDateTimeLocalValue } from "@/lib/date-format";
import {
  scrollToElementTopAfterRender,
  useBodyScrollLock,
  useDialogFocusLifecycle,
  useToastDismiss,
  useTrackerRouteReselect,
} from "@/lib/ledger-ui";
import type { TableColumn } from "@/lib/tracker-modules";
import { formatDisplayDate } from "@/lib/tracker-summary";
import { accountAuditSummary, formatAccountAuditTime } from "@/lib/account-audit-summary";
import { LedgerCompactDate } from "@/components/ledger-compact-date";
import { filterTrackerRows, getTrackerPageCount, paginateTrackerRows } from "@/lib/tracker-table";
import type { TrackerRow } from "@/lib/tracker-types";
import { useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";
import {
  accountLifecycleOptions,
  accountRestrictionOptions,
  dedupeOptions,
} from "@/lib/workbook-options";
import type {
  BookmakerCatalogueRecord,
  MasterAccountCatalogue,
  MasterAccountCatalogueRecord,
  MasterAccountOperatingContext,
} from "@/lib/bookmaker-catalogue";
import {
  findMasterAccountCatalogueEntry,
  isMasterAccountAvailable,
  masterAccountProfileType,
} from "@/lib/bookmaker-catalogue";

const inlineCellFields = {"channel": {"key": "channel", "label": "Access channels"}} as const;

const canEditAccessChannels = (record: { catalogue_id?: string | null; type?: string; signup_offer_status?: string } | null | undefined) => Boolean(record?.catalogue_id) && record?.type !== "Exchange" && record?.signup_offer_status !== "Yes";

type AccountRecord = {
  account_id: string;
  profile_id: string;
  catalogue_id: string | null;
  bookmaker_id: string | null;
  account: string;
  type: string;
  counts_in_cash_total: boolean;
  channel: string;
  access_channels: string[];
  status: string;
  lifecycle_status: string;
  signup_offer_status: "Unknown" | "Yes" | "No";
  restrictions: string[];
  stake_access: "Normal" | "Limited" | "Severely Limited" | "Blocked" | "Not Checked";
  promo_access: "Full" | "Restricted" | "None" | "Not Checked";
  restriction_details: {
    fixed_maximum_stake: string;
    stake_restriction_type: "" | "fixed_maximum" | "odds_dependent" | "market_specific" | "bookmaker_selected";
    stake_restriction_note: string;
    available_promotion_types: string[];
    promotion_restriction_note: string;
  };
  access_evidence_note: string;
  access_source: string;
  access_observed_at: string;
  current_balance: string;
  pending_withdrawal_amount: string;
  last_balance_update: string;
  group_name: string;
  platform: string;
  sign_up_date: string;
  notes: string;
  created_at: string;
  updated_at: string;
};

type AccountFormState = {
  account_id?: string;
  catalogue_id: string;
  bookmaker_id: string;
  account: string;
  type: string;
  counts_in_cash_total: boolean;
  channel: string;
  access_channels: string[];
  status: string;
  lifecycle_status: string;
  signup_offer_status: "Unknown" | "Yes" | "No";
  restrictions: string[];
  stake_access: AccountRecord["stake_access"];
  promo_access: AccountRecord["promo_access"];
  restriction_details: AccountRecord["restriction_details"];
  access_evidence_note: string;
  access_source: string;
  access_observed_at: string;
  current_balance: string;
  pending_withdrawal_amount: string;
  last_balance_update: string;
  group_name: string;
  platform: string;
  sign_up_date: string;
  notes: string;
  commission_rate: string;
};

type ExchangeCommissionRecord = {
  exchange_name: string;
  commission_rate: string;
};

type AccountAuditRecord = {
  audit_id: string;
  action: string;
  changed_at: string;
  payload: Record<string, unknown>;
};

type ProfileOfferAction = {
  preset_id: string;
  label: string;
  ledger_type: string;
  bookmaker: string;
  availability: "eligible" | "limited" | "blocked";
  availability_reason: string;
  enabled: boolean;
  archived: boolean;
  defaults: Record<string, string>;
  source: "fund_manager" | "profile";
};

type SignupOfferDraft = {
  offerName: string;
  offerType: string;
  qualifyingRequirement: string;
  rewardValue: string;
  expiry: string;
  notes: string;
  active: boolean;
};

function createBlankSignupOfferDraft(): SignupOfferDraft {
  return {
    offerName: "",
    offerType: "Welcome Offer",
    qualifyingRequirement: "",
    rewardValue: "",
    expiry: "",
    notes: "",
    active: true,
  };
}

function AccountHistory({ accountId, profileId }: { accountId: string; profileId: string }) {
  const [entries, setEntries] = useState<AccountAuditRecord[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function load() {
    if (loading || entries) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `${apiBaseUrl}/profiles/${profileId}/accounts/${accountId}/history`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("Account history could not be loaded.");
      setEntries((await response.json()) as AccountAuditRecord[]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Account history could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <details
      className="content-subpanel stack-tight financial-history-panel"
      data-pd-id="accounts.editor.history"
      onToggle={(event) => { if (event.currentTarget.open) void load(); }}
    >
      <summary>
        <span>History</span>
        {entries ? <span className="table-chip">{entries.length}</span> : null}
      </summary>
      {loading ? <LedgerLoadingIndicator label="Loading Account history" /> : null}
      {error ? <p className="field-validation-text" role="alert">{error}</p> : null}
      {entries?.length === 0 ? <p className="compact-empty-state">No Account changes have been recorded yet.</p> : null}
      {entries?.length ? (
        <ol className="financial-history-list">
          {entries.map((entry) => (
            <li className="financial-history-event" key={entry.audit_id}>
              <div className="financial-history-event-heading">
                <strong>{entry.action === "updated" ? "Updated" : entry.action}</strong>
                <time dateTime={entry.changed_at} title={entry.changed_at}>{formatAccountAuditTime(entry.changed_at)}</time>
              </div>
              <p>{accountAuditSummary(entry)}</p>
            </li>
          ))}
        </ol>
      ) : null}
    </details>
  );
}

function sameAccountMoneyDraft(left: string, right: string): boolean {
  return left === right || (!accountMoneyError(left) && !accountMoneyError(right) && normalizeAccountMoney(left) === normalizeAccountMoney(right));
}

function AccountContextMoneyEditor({ field, label, value, savedValue, onApply, onUnappliedChange }: {
  field: "current_balance" | "pending_withdrawal_amount";
  label: string;
  value: string;
  savedValue: string;
  onApply: (value: string) => void;
  onUnappliedChange: (field: "current_balance" | "pending_withdrawal_amount", value: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  const editStartValueRef = useRef(value);
  const valueButtonRef = useRef<HTMLButtonElement>(null);
  const sessionActiveRef = useRef(false);
  const inputId = `account-context-${field.replaceAll("_", "-")}`;
  const begin = () => {
    if (sessionActiveRef.current) return;
    editStartValueRef.current = value;
    sessionActiveRef.current = true;
    setDraft(value);
    setError("");
    setEditing(true);
  };
  useEffect(() => {
    if (!editing) return;
    const frame = requestAnimationFrame(() => document.getElementById(inputId)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [editing, inputId]);
  const complete = (returnFocus: boolean) => {
    if (!sessionActiveRef.current) return;
    const initial = editStartValueRef.current;
    if (sameAccountMoneyDraft(draft, initial)) {
      sessionActiveRef.current = false;
      onUnappliedChange(field, null);
      setEditing(false);
      setError("");
      if (returnFocus) requestAnimationFrame(() => valueButtonRef.current?.focus());
      return;
    }
    const problem = accountMoneyError(draft);
    if (problem) { setError(problem); return; }
    sessionActiveRef.current = false;
    // The footer may be the click-away target. Flush the draft update before
    // its submit handler reads the native Account form state.
    flushSync(() => onApply(normalizeAccountMoney(draft)));
    onUnappliedChange(field, null);
    setEditing(false);
    setError("");
    if (returnFocus) requestAnimationFrame(() => valueButtonRef.current?.focus());
  };
  const cancel = () => {
    if (!sessionActiveRef.current) return;
    sessionActiveRef.current = false;
    setDraft(editStartValueRef.current);
    setError("");
    setEditing(false);
    onUnappliedChange(field, null);
    requestAnimationFrame(() => valueButtonRef.current?.focus());
  };
  return <span className="account-context-money" data-pd-id={`accounts.editor.context.${field}`} onKeyDown={event => {
    if (!editing) return;
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) { event.preventDefault(); event.stopPropagation(); complete(true); }
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancel(); }
  }}>
    {editing ? <>
      <FinancialTextInput ariaLabel={label} ariaInvalid={Boolean(error)} ariaDescribedBy={error ? `${inputId}-error` : undefined} dataPdId={`accounts.editor.context.${field}.input`} id={inputId} onBlur={() => complete(false)} onChange={next => { setDraft(next); setError(""); onUnappliedChange(field, sameAccountMoneyDraft(next, editStartValueRef.current) ? null : next); }} sanitizeInput={false} value={draft} valueTone={financialInputTone(draft)} />
      {error ? <small className="error-text" id={`${inputId}-error`} role="alert">{error}</small> : null}
    </> : <>
      <button aria-label={`Edit ${label}`} aria-describedby={`${inputId}-hint`} className="account-context-money-value" data-unsaved={!sameAccountMoneyDraft(value, savedValue)} onDoubleClick={begin} onKeyDown={event => { if (["Enter", " ", "F2"].includes(event.key)) { event.preventDefault(); begin(); } }} onPointerUp={event => { if (event.pointerType === "touch") begin(); }} ref={valueButtonRef} title={`Double-click to edit ${label}`} type="button">{accountMoneyDisplayValue(value) === "Unavailable" ? "Unavailable" : <FinancialValue tone="inherit" value={accountMoneyDisplayValue(value)} />}</button>
      <span className="sr-only" id={`${inputId}-hint`}>{!sameAccountMoneyDraft(value, savedValue) ? "Unsaved draft. Use Workbench Save to persist." : "Press Enter to edit; double-click with a pointer or tap on touch."}</span>
    </>}
  </span>;
}

type AccountTableMode =
  | "All"
  | "Recent"
  | "Active"
  | "Not Signed Up"
  | "Limited / Gubbed"
  | "Bookie"
  | "Exchange"
  | "Bank"
  | "Cash total";

type AccountTableFilters = {
  type: "" | "Bookie" | "Exchange" | "Bank";
  status: string;
  restriction: string;
  channel: string;
  issue: "" | "needs-attention" | "all-issues" | "not-signed-up" | "restricted";
  cashTotal: "" | "yes" | "no";
};

const accountTableModes: Array<{ label: string; value: AccountTableMode }> = [
  { label: "Recent", value: "Recent" },
  { label: "All", value: "All" },
  { label: "Active", value: "Active" },
  { label: "Not Signed Up", value: "Not Signed Up" },
  { label: "Restricted / Gubbed", value: "Limited / Gubbed" },
  { label: "Bookie", value: "Bookie" },
  { label: "Exchange", value: "Exchange" },
  { label: "Bank", value: "Bank" },
  { label: "Cash total", value: "Cash total" },
];

type AccountColumnKey =
  | "account_id"
  | "account"
  | "type"
  | "status"
  | "counts_in_cash_total"
  | "current_balance"
  | "pending_withdrawal_amount"
  | "last_balance_update"
  | "channel"
  | "group_name"
  | "platform"
  | "actions";

type AccountSortKey = Exclude<AccountColumnKey, "actions">;
type AccountSort = { key: AccountSortKey; direction: "asc" | "desc" };

const tableColumns: Array<TableColumn & { key: AccountColumnKey }> = ledgerColumnContracts.accounts as Array<TableColumn & { key: AccountColumnKey }>;

const lockedAccountColumns = new Set<AccountColumnKey>([
  "account",
  "current_balance",
  "pending_withdrawal_amount",
  "actions",
]);

const defaultVisibleAccountColumns = tableColumns.map((column) => column.key);

const defaultAccountColumnWidths: Record<AccountColumnKey, number> = ledgerColumnWidths["accounts"] as Record<AccountColumnKey, number>;

const emptyAccountTableFilters: AccountTableFilters = {
  type: "",
  status: "",
  restriction: "",
  channel: "",
  issue: "",
  cashTotal: "",
};

function createBlankForm(): AccountFormState {
  return {
    catalogue_id: "",
    bookmaker_id: "",
    account: "",
    type: "",
    counts_in_cash_total: true,
    channel: "Unknown",
    access_channels: [],
    status: "Not Signed Up",
    lifecycle_status: "Not Signed Up",
    signup_offer_status: "Unknown",
    restrictions: [],
    stake_access: "Not Checked",
    promo_access: "Not Checked",
    restriction_details: { fixed_maximum_stake: "", stake_restriction_type: "", stake_restriction_note: "", available_promotion_types: [], promotion_restriction_note: "" },
    access_evidence_note: "",
    access_source: "",
    access_observed_at: "",
    current_balance: "",
    pending_withdrawal_amount: "",
    last_balance_update: "",
    group_name: "",
    platform: "",
    sign_up_date: "",
    notes: "",
    commission_rate: "",
  };
}

function recordToForm(record: AccountRecord, commissionRate = ""): AccountFormState {
  return {
    account_id: record.account_id,
    catalogue_id: record.catalogue_id ?? "",
    bookmaker_id: record.bookmaker_id ?? "",
    account: record.account,
    type: record.type,
    counts_in_cash_total: record.counts_in_cash_total,
    channel: record.channel,
    access_channels: record.access_channels,
    status: record.status,
    lifecycle_status: record.lifecycle_status,
    signup_offer_status: record.signup_offer_status,
    restrictions: record.restrictions,
    stake_access: record.stake_access ?? "Not Checked",
    promo_access: record.promo_access ?? "Not Checked",
    restriction_details: record.restriction_details ?? { fixed_maximum_stake: "", stake_restriction_type: "", stake_restriction_note: "", available_promotion_types: [], promotion_restriction_note: "" },
    access_evidence_note: record.access_evidence_note ?? "",
    access_source: record.access_source ?? "",
    access_observed_at: toDateTimeLocalValue(record.access_observed_at ?? ""),
    current_balance: record.current_balance,
    pending_withdrawal_amount: record.pending_withdrawal_amount,
    last_balance_update: toDateTimeLocalValue(record.last_balance_update),
    group_name: record.group_name,
    platform: record.platform,
    sign_up_date: record.sign_up_date,
    notes: record.notes,
    commission_rate: commissionRate,
  };
}

function parseAmount(value: string) {
  const parsed = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizedFinancialInput(value: string) {
  return normalizeAccountMoney(value);
}

function financialInputTone(value: string): "positive" | "negative" | "neutral" {
  const amount = parseAmount(value);
  return amount > 0 ? "positive" : amount < 0 ? "negative" : "neutral";
}

function accountTypeChipClass(type: string) {
  if (type === "Exchange") return "table-chip-info";
  if (type === "Bank") return "table-chip-offer";
  return "table-chip-strategy-standard";
}

function accountStatusChipClass(status: string) {
  if (status === "Active") return "table-chip-lay-full";
  if (["Restricted", "Gubbed", "Inactive", "Bonus Restricted", "Limited"].includes(status)) {
    return "table-chip-danger";
  }
  if (["Pending Sign Up", "Verification Pending"].includes(status)) return "table-chip-lay-partial";
  return "table-chip-muted";
}

function inheritGlobalProviderMetadata(
  record: AccountRecord,
  catalogue: MasterAccountCatalogueRecord[]
): AccountRecord {
  const provider = findMasterAccountCatalogueEntry(catalogue, {
    catalogueId: record.catalogue_id,
    accountName: record.account,
  });
  if (!provider) return record;
  return {
    ...record,
    catalogue_id: provider.catalogue_id,
    account: provider.brand_name,
    type: masterAccountProfileType(provider),
    group_name: provider.operator_group,
    platform: provider.platform,
  };
}

function parseChannels(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function exchangeCommissionError(value: string): string | undefined {
  const normalized = value.trim();
  if (!normalized) return undefined;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1
    ? undefined
    : "Enter the Exchange commission as a decimal fraction from 0 to 1, or leave it blank when unknown.";
}

async function readApiError(response: Response, fallback: string) {
  const body = await response.json().catch(() => null) as { detail?: string } | null;
  return typeof body?.detail === "string" ? body.detail : fallback;
}

function hasAccountIssue(row: AccountRecord) {
  return accountAttentionReasons(row).length > 0;
}

function sortAccountRows(rows: TrackerRow[], sort: AccountSort | null) {
  if (!sort) return rows;
  return [...rows].sort((left, right) => {
    const leftValue = String(left[sort.key] ?? "");
    const rightValue = String(right[sort.key] ?? "");
    const numericKeys: AccountSortKey[] = ["current_balance", "pending_withdrawal_amount"];
    const comparison = numericKeys.includes(sort.key)
      ? parseAmount(leftValue) - parseAmount(rightValue)
      : leftValue.localeCompare(rightValue, undefined, { numeric: true, sensitivity: "base" });
    return sort.direction === "asc" ? comparison : -comparison;
  });
}

export function AccountsWorkflowShell({ profileId, profileName, initialRecordId, initialWarning, initialCreate = false, initialIssueFilter, visualV2 = false }: { profileId: string; profileName?: string; initialRecordId?: string; initialWarning?: string; initialCreate?: boolean; initialIssueFilter?: string; visualV2?: boolean }) {
  const initialRecordOpenedRef = useRef("");
  const [rows, setRows] = useState<AccountRecord[]>([]);
  const [bookmakerCatalogue, setBookmakerCatalogue] = useState<BookmakerCatalogueRecord[]>([]);
  const [masterAccountCatalogue, setMasterAccountCatalogue] = useState<MasterAccountCatalogueRecord[]>([]);
  const [exchangeCommissions, setExchangeCommissions] = useState<ExchangeCommissionRecord[]>([]);
  const [offerActions, setOfferActions] = useState<ProfileOfferAction[]>([]);
  const [signupOfferDraft, setSignupOfferDraft] = useState<SignupOfferDraft>(createBlankSignupOfferDraft);
  const [signupOfferSourceId, setSignupOfferSourceId] = useState("");
  const exchangeCommissionsRef = useRef<ExchangeCommissionRecord[]>([]);
  const [masterAccountContext, setMasterAccountContext] = useState<MasterAccountOperatingContext>({
    jurisdiction: "",
    subdivision: "",
    channels: [],
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedGridRowId, setSelectedGridRowId] = useState<string | null>(null);
  const [warningContext, setWarningContext] = useState<LedgerWarningTarget | null>(initialWarning ? ledgerWarningTarget("accounts", initialWarning) : null);
  const [workflowVisible, setWorkflowVisible] = useState(false);
  const [activeAccountStage, setActiveAccountStage] = useState<"overview" | "access" | "balances" | "commission" | "history">(
    initialWarning ? ledgerWarningTarget("accounts", initialWarning).stage === "balance" ? "balances" : "access" : "overview"
  );
  const editorReturnFocusRef = useRef<HTMLElement | null>(null);
  const workbenchReturnRef = useRef<{ rowId: string | null; pageY: number; tableX: number; focusLabel?: string } | null>(null);
  const wasPageWorkbenchOpen = useRef(false);
  const cellEditor = useLedgerCellEditor();
  const inlineField = cellEditor.session ? inlineCellFields[cellEditor.session.column as keyof typeof inlineCellFields] : undefined;
  const [formState, setFormState] = useState<AccountFormState>(createBlankForm);
  const [unappliedContextMoney, setUnappliedContextMoney] = useState<Partial<Record<"current_balance" | "pending_withdrawal_amount", string>>>({});
  const [contextMoneyResetEpoch, setContextMoneyResetEpoch] = useState(0);
  const onUnappliedContextMoneyChange = useCallback((field: "current_balance" | "pending_withdrawal_amount", value: string | null) => {
    setUnappliedContextMoney(current => {
      const next = { ...current };
      if (value === null) delete next[field]; else next[field] = value;
      return next;
    });
  }, []);
  const resetContextMoneyEditors = useCallback(() => {
    setUnappliedContextMoney({});
    setContextMoneyResetEpoch(current => current + 1);
  }, []);
  const [accessChannelMode, setAccessChannelMode] = useState<OptionListMode>("CLOSED");
  const [pristineFormState, setPristineFormState] = useState<AccountFormState>(createBlankForm);
  const [tableMode, setTableMode] = useState<AccountTableMode>("All");
  const [tableFilters, setTableFilters] = useState<AccountTableFilters>(() => ({
    ...emptyAccountTableFilters,
    issue: initialIssueFilter === "needs-attention" || initialIssueFilter === "all-issues" ? "needs-attention" : "",
  }));
  const [visibleColumnKeys, setVisibleColumnKeys] = useState<Set<AccountColumnKey>>(
    () => new Set(defaultVisibleAccountColumns)
  );
  const [columnWidths, setColumnWidths] = useState<Record<AccountColumnKey, number>>(
    defaultAccountColumnWidths
  );
  const [tableSort, setTableSort] = useState<AccountSort | null>(null);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [filterDialogView, setFilterDialogView] = useState<"filters" | "columns">("filters");
  const [query, setQuery] = useState("");
  const [mobileDetail, setMobileDetail] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [columnOrder, setColumnOrder] = useState<string[]>(() => ledgerColumnContracts["accounts"].map(column => column.key));
  const savedView = useLedgerSavedView("accounts", profileId, () => ledgerSnapshot(
    "accounts", columnOrder, columnWidths as Record<string, number>, visibleColumnKeys as Set<string>,
    { ...tableFilters, __mode: tableMode } as Record<string, string>,
    tableSort ?? { key: "", direction: "asc" }, query,
  ), snapshot => {
    setColumnOrder(reconcileLedgerOrder("accounts", snapshot.columns.order));
    setColumnWidths({ ...ledgerColumnWidths["accounts"], ...snapshot.columns.widths } as typeof columnWidths);
    setVisibleColumnKeys(new Set(ledgerColumnContracts["accounts"].map(column => column.key).filter(key => !snapshot.columns.hidden.includes(key))) as Set<AccountColumnKey>);
    const { __mode, ...filters } = snapshot.filters;
    setTableFilters(filters as AccountTableFilters);
    if (__mode) setTableMode(__mode as AccountTableMode);
    setTableSort(snapshot.sort.key ? snapshot.sort as AccountSort : null);
    setQuery(snapshot.search);
    setCurrentPage(1);
  }, () => !workflowVisible && !cellEditor.active);

  const [pageSize, setPageSize] = useState(8);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [financialReadState, setFinancialReadState] = useState<FinancialReadState>(null);
  const financialReadRequestRef = useRef(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isArchiveConfirmationOpen, setIsArchiveConfirmationOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const editorRef = useRef<HTMLElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const filterDialogRef = useRef<HTMLElement | null>(null);
  const isCreatingDraftRef = useRef(false);
  const saveInFlightRef = useRef(false);
  const isDirty = useMemo(
    () => JSON.stringify(formState) !== JSON.stringify(pristineFormState) || Object.keys(unappliedContextMoney).length > 0,
    [formState, pristineFormState, unappliedContextMoney]
  );
  const confirmDiscardChanges = useUnsavedChangesGuard(workflowVisible && isDirty, {
    message: "Your unsaved changes will be lost.",
    title: "Discard changes?",
  });
  useBodyScrollLock((!visualV2 && workflowVisible && !cellEditor.active) || isFilterModalOpen);
  useDialogFocusLifecycle(!visualV2 && workflowVisible && !cellEditor.active, editorRef);
  useDialogFocusLifecycle(!visualV2 && isFilterModalOpen, filterDialogRef);
  const clearStatusMessage = useCallback(() => setStatusMessage(""), []);

  useToastDismiss(statusMessage, clearStatusMessage);

  const revealEditor = useCallback(() => {
    scrollToElementTopAfterRender(() => editorRef.current);
  }, []);

  useTrackerRouteReselect(() => {
    scrollToElementTopAfterRender(() => editorRef.current);
  });

  const loadRows = useCallback(
    async (preferredSelection?: string | null) => {
      const requestId = ++financialReadRequestRef.current;
      setFinancialReadState((current) => current?.profileId === profileId && current.state === "ready"
        ? current : { profileId, state: "loading" });
      try {
        const response = await fetch(`${apiBaseUrl}/profiles/${profileId}/accounts`, {
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error("Unable to load account rows");
        }

        const nextRows = (await response.json()) as AccountRecord[];
        if (requestId !== financialReadRequestRef.current) return;
        startTransition(() => {
          setFinancialReadState({ profileId, state: "ready" });
          setRows(nextRows);
          const selected =
            preferredSelection && nextRows.some((row) => row.account_id === preferredSelection)
              ? preferredSelection
              : null;
          setSelectedId(selected);
          if (selected) {
            isCreatingDraftRef.current = false;
            const activeRecord = nextRows.find((row) => row.account_id === selected);
            if (activeRecord) {
              const nextFormState = recordToForm(
                activeRecord,
                exchangeCommissionsRef.current.find(
                  (commission) => commission.exchange_name === activeRecord.account
                )?.commission_rate ?? ""
              );
              setFormState(nextFormState);
              setPristineFormState(nextFormState);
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

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void Promise.all([
        loadRows(),
        fetch(`${apiBaseUrl}/bookmaker-catalogue`, { cache: "no-store" }).then(
          async (response) => {
            if (!response.ok) {
              throw new Error("Unable to load bookmaker catalogue");
            }
            setBookmakerCatalogue((await response.json()) as BookmakerCatalogueRecord[]);
          }
        ),
        fetch(`${apiBaseUrl}/account-catalogue/source`, { cache: "no-store" }).then(
          async (response) => {
            if (!response.ok) {
              throw new Error("Unable to load the master account catalogue");
            }
            const catalogue = (await response.json()) as MasterAccountCatalogue;
            setMasterAccountCatalogue(catalogue.records);
            setMasterAccountContext({
              jurisdiction: catalogue.default_operating_context.jurisdiction || "GB",
              subdivision: catalogue.default_operating_context.subdivision,
              channels: catalogue.default_operating_context.channels.length
                ? catalogue.default_operating_context.channels
                : ["web", "mobile", "retail"],
            });
          }
        ),
        fetch(`${apiBaseUrl}/profiles/${profileId}/exchange-commissions`, {
          cache: "no-store",
        }).then(async (response) => {
          if (!response.ok) {
            throw new Error("Unable to load Profile Exchange commissions");
          }
          const commissions = (await response.json()) as ExchangeCommissionRecord[];
          exchangeCommissionsRef.current = commissions;
          setExchangeCommissions(commissions);
        }),
        fetch(
          `${apiBaseUrl}/fund-manager/common-bet-combos/profile-overrides/${profileId}?include_hidden=true`,
          { cache: "no-store" }
        ).then(async (response) => {
          if (!response.ok) return;
          setOfferActions((await response.json()) as ProfileOfferAction[]);
        }),
      ])
        .catch((error: Error) => {
          setErrorMessage(error.message);
        })
        .finally(() => setIsInitialLoading(false));
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadRows, profileId]);

  const summaryReadState = financialReadState?.profileId === profileId ? financialReadState.state : "loading";

  const resolvedRows = useMemo(
    () => rows.map((row) => inheritGlobalProviderMetadata(row, masterAccountCatalogue)),
    [masterAccountCatalogue, rows]
  );
  const moneyColumnWidths = useMemo(() => Object.fromEntries(
    (["current_balance", "pending_withdrawal_amount"] as const).map((key) => [key,
      financialColumnWidth(columnWidths[key], resolvedRows.map((row) => {
        const value = accountMoneyDisplayValue(String(row[key] ?? ""));
        return value === "Unavailable" ? value : formatFinancialValue(Number(value));
      }), 10), // Existing 7.5rem Account badge plus table-cell padding.
    ])
  ), [columnWidths, resolvedRows]);

  const selectedRow = useMemo(
    () => resolvedRows.find((row) => row.account_id === selectedId) ?? null,
    [resolvedRows, selectedId]
  );

  const selectedProvider = useMemo(
    () => findMasterAccountCatalogueEntry(masterAccountCatalogue, {
      catalogueId: formState.catalogue_id,
      accountName: formState.account,
    }),
    [formState.account, formState.catalogue_id, masterAccountCatalogue]
  );
  const resolvedAccountType = selectedProvider
    ? masterAccountProfileType(selectedProvider)
    : formState.type;
  const isBankAccount = resolvedAccountType === "Bank";

  const availableMasterAccounts = useMemo(
    () => masterAccountCatalogue
      .filter((record) => isMasterAccountAvailable(
        record,
        masterAccountContext.jurisdiction,
        masterAccountContext.channels,
        masterAccountContext.subdivision
      ))
      .filter((record) => !rows.some((row) => {
        const expectedType = record.account_type === "Bookmaker" ? "Bookie" : record.account_type;
        return row.catalogue_id === record.catalogue_id || (
          row.type === expectedType && row.account.toLocaleLowerCase() === record.brand_name.toLocaleLowerCase()
        );
      }))
      .sort((left, right) =>
        left.account_type.localeCompare(right.account_type, "en-GB") ||
        left.brand_name.localeCompare(right.brand_name, "en-GB", { numeric: true })
      ),
    [masterAccountCatalogue, masterAccountContext, rows]
  );

  const selectedOfferActions = useMemo(() => {
    const accountName = formState.account.trim().toLocaleLowerCase();
    if (!accountName) return [];
    const unique = new Map<string, ProfileOfferAction>();
    for (const action of offerActions) {
      if (
        action.enabled &&
        !action.archived &&
        action.availability !== "blocked" &&
        action.bookmaker.trim().toLocaleLowerCase() === accountName
      ) {
        unique.set(`${action.ledger_type}:${action.label}`, action);
      }
    }
    return [...unique.values()].sort((left, right) =>
      left.ledger_type.localeCompare(right.ledger_type) || left.label.localeCompare(right.label)
    );
  }, [formState.account, offerActions]);

  const selectedSignupOfferActions = useMemo(
    () => selectedOfferActions.filter((action) =>
      action.source === "profile"
      && action.defaults.opportunityEnabled?.toLocaleLowerCase() === "true"
      && action.defaults.opportunityKind === "Signup"
    ),
    [selectedOfferActions]
  );

  const relatedRestrictionWarnings = useMemo(() => {
    if (!selectedProvider) return [];
    const warnings: string[] = [];
    for (const account of resolvedRows) {
      if (!account.catalogue_id || account.catalogue_id === selectedProvider.catalogue_id) continue;
      if (!account.restrictions.length && !/(restricted|gubbed|limited)/i.test(account.status)) continue;
      const related = masterAccountCatalogue.find((record) => record.catalogue_id === account.catalogue_id);
      if (!related) continue;
      const relationships: Array<[string, string, string]> = [
        ["Risk Team", selectedProvider.risk_team, related.risk_team],
        ["Operator Group", selectedProvider.operator_group, related.operator_group],
        ["Platform", selectedProvider.platform, related.platform],
      ];
      for (const [label, candidateValue, existingValue] of relationships) {
        const normalized = candidateValue.trim().toLocaleLowerCase();
        if (!normalized || ["proprietary", "unknown", "n/a", "none"].includes(normalized)) continue;
        if (normalized === existingValue.trim().toLocaleLowerCase()) {
          warnings.push(`This provider shares ${label} ${candidateValue} with ${account.account}, which is restricted on this Profile.`);
        }
      }
    }
    return [...new Set(warnings)];
  }, [masterAccountCatalogue, resolvedRows, selectedProvider]);

  const accountQuickView = useMemo(() => {
    const activeAccounts = resolvedRows.filter((row) => row.status === "Active").length;
    const restrictedAccounts = resolvedRows.filter((row) =>
      ["Bonus Restricted", "Limited", "Gubbed", "Inactive"].includes(row.status)
    ).length;
    const cashTotalAccounts = resolvedRows.filter((row) => row.counts_in_cash_total);
    const cash=sumAccountMoney(cashTotalAccounts,"current_balance");
    const pending=sumAccountMoney(resolvedRows,"pending_withdrawal_amount");
    const cashIncludedBalance=cash.value;
    const pendingWithdrawals=pending.value;
    const bookieCount = resolvedRows.filter((row) => row.type === "Bookie").length;
    const exchangeCount = resolvedRows.filter((row) => row.type === "Exchange").length;
    const bankCount = resolvedRows.filter((row) => row.type === "Bank").length;

    return {
      activeAccounts,
      restrictedAccounts,
      cashIncludedBalance,
      cashTotalCount: cashTotalAccounts.length,
      pendingWithdrawals,
      moneyIssues:[...cash.issues,...pending.issues],
      knownSubtotal:cash.knownSubtotal,
      bookieCount,
      exchangeCount,
      bankCount,
    };
  }, [resolvedRows]);

  const reviewRows = useMemo(() => {
    switch (tableMode) {
      case "Active":
        return resolvedRows.filter((row) => row.status === "Active");
      case "Not Signed Up":
        return resolvedRows.filter(
          (row) => row.status === "Not Signed Up" || row.lifecycle_status === "Not Signed Up"
        );
      case "Limited / Gubbed":
        return resolvedRows.filter((row) =>
          ["Bonus Restricted", "Limited", "Gubbed", "Inactive"].includes(row.status)
        );
      case "Bookie":
      case "Exchange":
      case "Bank":
        return resolvedRows.filter((row) => row.type === tableMode);
      case "Cash total":
        return resolvedRows.filter((row) => row.counts_in_cash_total);
      case "Recent":
        return [...resolvedRows].sort((left, right) =>
          Date.parse(right.updated_at || right.created_at) - Date.parse(left.updated_at || left.created_at)
        );
      case "All":
      default:
        return resolvedRows;
    }
  }, [resolvedRows, tableMode]);

  const accountFilterOptions = useMemo(
    () => ({
      statuses: dedupeOptions(resolvedRows.flatMap((row) => [row.status, row.lifecycle_status])),
      restrictions: dedupeOptions(resolvedRows.flatMap((row) => row.restrictions)),
      channels: dedupeOptions(resolvedRows.map((row) => row.channel)),
    }),
    [resolvedRows]
  );

  const filterRows = useCallback(
    (sourceRows: AccountRecord[]) =>
      sourceRows.filter((row) => {
        if (tableFilters.type && row.type !== tableFilters.type) return false;
        if (tableFilters.status && row.status !== tableFilters.status && row.lifecycle_status !== tableFilters.status) return false;
        if (
          tableFilters.restriction &&
          !row.restrictions.includes(tableFilters.restriction)
        ) {
          return false;
        }
        if (tableFilters.channel && !parseChannels(row.channel).includes(tableFilters.channel)) return false;
        if ((tableFilters.issue === "all-issues" || tableFilters.issue === "needs-attention") && !hasAccountIssue(row)) return false;
        if (
          tableFilters.issue === "not-signed-up" &&
          row.status !== "Not Signed Up" &&
          row.lifecycle_status !== "Not Signed Up"
        ) {
          return false;
        }
        if (tableFilters.issue === "restricted" && row.restrictions.length === 0) return false;
        if (
          tableFilters.cashTotal &&
          String(row.counts_in_cash_total) !== String(tableFilters.cashTotal === "yes")
        ) {
          return false;
        }
        return true;
      }),
    [tableFilters]
  );

  const filteredRows = useMemo(() => {
    const tableRows: TrackerRow[] = filterRows(reviewRows).map((row) => ({
      account_id: row.account_id,
      account: row.account,
      type: row.type,
      status: row.status,
      counts_in_cash_total: row.counts_in_cash_total ? "Yes" : "No",
      current_balance: row.current_balance,
      pending_withdrawal_amount: row.pending_withdrawal_amount,
      last_balance_update: formatDisplayDate(row.last_balance_update),
      channel: row.channel,
      group_name: row.group_name,
      platform: row.platform,
      actions: "",
    }));
    return sortAccountRows(filterTrackerRows(tableRows, tableColumns, query), tableSort);
  }, [filterRows, query, reviewRows, tableSort]);

  const visibleTableColumns = useMemo(
    () => ledgerOrderedColumns(tableColumns.filter((column) => visibleColumnKeys.has(column.key)), columnOrder),
    [visibleColumnKeys, columnOrder]
  );

  const activeFilterCount = useMemo(
    () =>
      [
        tableFilters.type,
        tableFilters.status,
        tableFilters.restriction,
        tableFilters.channel,
        tableFilters.issue,
        tableFilters.cashTotal,
      ].filter(Boolean).length,
    [tableFilters]
  );
  const hiddenColumnCount = tableColumns.length - visibleTableColumns.length;
  const attentionCount = useMemo(() => reviewRows.filter(hasAccountIssue).length, [reviewRows]);
  const hasActiveTableControls =
    tableMode !== "All" || activeFilterCount > 0 || hiddenColumnCount > 0;
  const activeTableControlCount =
    (tableMode !== "All" ? 1 : 0) + activeFilterCount + hiddenColumnCount;
  const visibleFilterCount = (query.trim() ? 1 : 0) + (tableMode !== "All" ? 1 : 0) + activeFilterCount;
  const clearViewFilters = () => {
    setQuery("");
    setTableMode("All");
    setTableFilters(emptyAccountTableFilters);
    setCurrentPage(1);
  };

  const toggleTableSort = useCallback((key: AccountSortKey) => {
    setTableSort((current) =>
      current?.key === key
        ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" }
    );
  }, []);

  const startColumnResize = useCallback((event: React.MouseEvent<HTMLSpanElement>, key: AccountColumnKey, headerCell: HTMLTableCellElement | null) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const initialWidth = headerCell?.getBoundingClientRect().width ?? columnWidths[key];
    const onMove = (moveEvent: MouseEvent) => {
      setColumnWidths((current) => ({ ...current, [key]: Math.max(96, Math.round(initialWidth + moveEvent.clientX - startX)) }));
    };
    const onEnd = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onEnd);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onEnd);
  }, [columnWidths]);

  const pageCount = getTrackerPageCount(filteredRows.length, pageSize);
  const effectivePage = Math.min(currentPage, pageCount);
  const pagedRows = useMemo(
    () => paginateTrackerRows(filteredRows, effectivePage, pageSize),
    [effectivePage, filteredRows, pageSize]
  );
  const warningRows = useLedgerWarningExpansion(pagedRows.map(row => String(row.account_id)));
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (selectedGridRowId && !pagedRows.some(row => row.account_id === selectedGridRowId)) setSelectedGridRowId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pagedRows, selectedGridRowId]);

  async function selectRow(rowId: string, cell?: LedgerCellSession, returnFocus?: HTMLElement, warningLabel?: string) {
    if (workflowVisible && isDirty && !(await confirmDiscardChanges())) {
      return;
    }
    const record = resolvedRows.find((entry) => entry.account_id === rowId);
    if (!record) {
      return;
    }
    const activeWarning = warningLabel ?? (initialRecordId === rowId ? initialWarning : undefined);
    setWarningContext(activeWarning ? ledgerWarningTarget("accounts", activeWarning) : null);
    setActiveAccountStage(activeWarning ? ledgerWarningTarget("accounts", activeWarning).stage === "balance" ? "balances" : "access" : "overview");
    editorReturnFocusRef.current = returnFocus ?? cell?.anchor ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    if (visualV2 && !cell) workbenchReturnRef.current = { rowId, pageY: window.scrollY, tableX: document.querySelector<HTMLElement>('[data-pd-id="accounts.table-scroll"]')?.scrollLeft ?? 0, focusLabel: activeWarning ? `warning:${activeWarning}` : editorReturnFocusRef.current?.getAttribute("aria-label") ?? undefined };
    if (cell) cellEditor.start(cell.column, cell.anchor); else cellEditor.close();
    resetContextMoneyEditors();
    setSelectedId(rowId);
    isCreatingDraftRef.current = false;
    setWorkflowVisible(true);
    const provider = findMasterAccountCatalogueEntry(masterAccountCatalogue, {
      catalogueId: record.catalogue_id,
      accountName: record.account,
    });
    const nextFormState = {
      ...recordToForm(
      record,
      exchangeCommissions.find(
        (commission) => commission.exchange_name === record.account
      )?.commission_rate ?? ""
      ),
      ...(provider ? {
        catalogue_id: provider.catalogue_id,
        account: provider.brand_name,
        type: masterAccountProfileType(provider),
        group_name: provider.operator_group,
        platform: provider.platform,
      } : {}),
    };
    setFormState(nextFormState);
    setPristineFormState(nextFormState);
    setSignupOfferDraft(createBlankSignupOfferDraft());
    setSignupOfferSourceId("");
    setErrorMessage("");
    revealEditor();
    setStatusMessage("");
  }

  const openInitialRecord = useEffectEvent((recordId: string) => {
    if (!resolvedRows.some(row => row.account_id === recordId)) {
      setErrorMessage("The requested Account is no longer available in this Profile.");
      return;
    }
    void selectRow(recordId);
  });
  useEffect(() => {
    const key = `${profileId}:${initialRecordId}`;
    if (!isInitialLoading && initialRecordId && initialRecordOpenedRef.current !== key) {
      initialRecordOpenedRef.current = key;
      openInitialRecord(initialRecordId);
    }
  }, [profileId, initialRecordId, isInitialLoading]);
  useEffect(() => {
    if (!workflowVisible || !initialRecordId || initialIssueFilter !== "needs-attention") return;
    const frame = requestAnimationFrame(() => document.getElementById("account-current-balance")?.focus());
    return () => cancelAnimationFrame(frame);
  }, [initialIssueFilter, initialRecordId, workflowVisible]);
  useEffect(() => {
    if (isInitialLoading || (initialIssueFilter !== "needs-attention" && initialIssueFilter !== "all-issues")) return;
    const frame = requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      resultsRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [initialIssueFilter, isInitialLoading]);

  async function startNewRow() {
    cellEditor.close();
    if (isDirty && !(await confirmDiscardChanges())) {
      return;
    }
    resetContextMoneyEditors();
    setSelectedId(null);
    setActiveAccountStage("overview");
    if (visualV2) workbenchReturnRef.current = { rowId: null, pageY: window.scrollY, tableX: document.querySelector<HTMLElement>('[data-pd-id="accounts.table-scroll"]')?.scrollLeft ?? 0 };
    isCreatingDraftRef.current = true;
    setWorkflowVisible(true);
    const blankForm = createBlankForm();
    setFormState(blankForm);
    setPristineFormState(blankForm);
    setSignupOfferDraft(createBlankSignupOfferDraft());
    setSignupOfferSourceId("");
    setErrorMessage("");
    revealEditor();
    setStatusMessage("");
  }
  const openInitialCreate = useEffectEvent(() => { void startNewRow(); });
  const initialCreateOpened = useRef(false);
  useEffect(() => {
    if (!initialCreate || isInitialLoading || initialCreateOpened.current) return;
    initialCreateOpened.current = true;
    openInitialCreate();
  }, [initialCreate, isInitialLoading]);

  function handleResetForm() {
    resetContextMoneyEditors();
    if (selectedRow) {
      const nextFormState = recordToForm(
        selectedRow,
        exchangeCommissions.find(
          (commission) => commission.exchange_name === selectedRow.account
        )?.commission_rate ?? ""
      );
      setFormState(nextFormState);
      setPristineFormState(nextFormState);
      setErrorMessage("");
      setStatusMessage(`Reverted unsaved changes for account ${selectedRow.account_id}.`);
      return;
    }

    const blankForm = createBlankForm();
    setFormState(blankForm);
    setPristineFormState(blankForm);
    setErrorMessage("");
    setWorkflowVisible(false);
    isCreatingDraftRef.current = false;
    setStatusMessage("Cleared the unsaved account draft.");
  }

  async function closeEditor() {
    if (isDirty && !(await confirmDiscardChanges())) {
      return;
    }
    resetContextMoneyEditors();
    isCreatingDraftRef.current = false;
    setSelectedId(null);
    setWorkflowVisible(false);
    setIsArchiveConfirmationOpen(false);
    setErrorMessage("");
    if (visualV2 && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("record")) {
        url.searchParams.delete("record");
        url.searchParams.delete("warning");
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      }
    }
  }

  useEffect(() => {
    if (!visualV2) return;
    if (workflowVisible && !cellEditor.active) {
      wasPageWorkbenchOpen.current = true;
      return;
    }
    if (!wasPageWorkbenchOpen.current) return;
    wasPageWorkbenchOpen.current = false;
    const frame = requestAnimationFrame(() => {
      const saved = workbenchReturnRef.current;
      if (!saved) return;
      const table = document.querySelector<HTMLElement>('[data-pd-id="accounts.table-scroll"]');
      if (table) table.scrollLeft = saved.tableX;
      window.scrollTo({ top: saved.pageY, behavior: "instant" });
      const prior = editorReturnFocusRef.current;
      const matchingCell = [...document.querySelectorAll<HTMLElement>('td[data-ledger-row]')].find(cell => cell.dataset.ledgerRow === saved.rowId);
      const matchingAction = saved.focusLabel ? [...(matchingCell?.closest("tr")?.querySelectorAll<HTMLElement>("button[aria-label]") ?? [])].find(button => button.getAttribute("aria-label") === saved.focusLabel) : null;
      const warningTrigger = saved.focusLabel?.startsWith("warning:") ? [...document.querySelectorAll<HTMLButtonElement>('[data-pd-id="accounts.table-scroll"] button[aria-controls^="ledger-warnings-"]')].find(button => button.getAttribute("aria-controls") === `ledger-warnings-${encodeURIComponent(`${profileId}:${saved.rowId}`)}`) : null;
      (warningTrigger ?? (prior?.isConnected ? prior : matchingAction ?? matchingCell) ?? document.querySelector<HTMLElement>('[data-pd-id="accounts.toolbar.add-row"]'))?.focus({ preventScroll: true });
      workbenchReturnRef.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [visualV2, workflowVisible, cellEditor.active, profileId]);

  async function handleSubmit(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (saveInFlightRef.current || isSaving || isArchiving) return false;
    setErrorMessage("");
    const isEditing = Boolean(selectedId);
    const activeContextInput = editorRef.current?.querySelector<HTMLInputElement>(".account-context-money input");
    let submitFormState = formState;
    if (activeContextInput) {
      const problem = accountMoneyError(activeContextInput.value);
      if (problem) {
        setErrorMessage(`Correct ${activeContextInput.getAttribute("aria-label") ?? "the Account context amount"} before saving.`);
        activeContextInput.focus();
        return false;
      }
      // The input normally commits on blur before the footer submit event.
      // Keep a synchronous fallback for keyboard/programmatic form submission.
      const context = activeContextInput.closest<HTMLElement>('[data-pd-id^="accounts.editor.context."]');
      const field = context?.dataset.pdId?.split(".").at(-1);
      if (field === "current_balance" || field === "pending_withdrawal_amount") {
        submitFormState = { ...submitFormState, [field]: normalizeAccountMoney(activeContextInput.value) };
      }
      activeContextInput.blur();
    }
    if(accountMoneyError(submitFormState.current_balance)||accountMoneyError(submitFormState.pending_withdrawal_amount)) {
      setActiveAccountStage("balances");
      setErrorMessage("Correct the Account money fields before saving.");
      requestAnimationFrame(() => document.getElementById(accountMoneyError(submitFormState.current_balance) ? "account-current-balance" : "account-pending-withdrawal")?.focus());
      return false;
    }
    if (!isEditing && !submitFormState.catalogue_id) {
      setActiveAccountStage("overview");
      setErrorMessage("Select an account from the Fund Manager Account Catalogue.");
      requestAnimationFrame(() => editorRef.current?.querySelector<HTMLSelectElement>('select[aria-label="Account"]')?.focus());
      return false;
    }
    const commissionError = submitFormState.type === "Exchange"
      ? exchangeCommissionError(submitFormState.commission_rate)
      : undefined;
    if (commissionError) {
      setActiveAccountStage("commission");
      setErrorMessage(commissionError);
      requestAnimationFrame(() => {
        document.getElementById("account-commission-input")?.scrollIntoView({ block: "center" });
        document.getElementById("account-commission-input")?.focus();
      });
      return false;
    }
    const needsSignupDefinition = submitFormState.type === "Bookie"
      && submitFormState.signup_offer_status === "Yes"
      && selectedSignupOfferActions.length === 0;
    const linkedSignupOffer = selectedOfferActions.find(
      (action) => `${action.source}:${action.preset_id}` === signupOfferSourceId
    );
    if (needsSignupDefinition && !linkedSignupOffer && !signupOfferDraft.offerName.trim()) {
      setActiveAccountStage("access");
      setErrorMessage("Enter an offer name or link an existing Account offer before saving Yes.");
      requestAnimationFrame(() => editorRef.current?.querySelector<HTMLInputElement>('[data-pd-id="accounts.editor.signup-offer-name"]')?.focus());
      return false;
    }
    const url = isEditing
      ? `${apiBaseUrl}/profiles/${profileId}/accounts/${selectedId}`
      : `${apiBaseUrl}/profiles/${profileId}/accounts`;
    const method = isEditing ? "PUT" : "POST";

    saveInFlightRef.current = true;
    setIsSaving(true);
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...submitFormState,
          restrictions: isBankAccount ? [] : submitFormState.restrictions,
          commission_rate:
            submitFormState.type === "Exchange"
              ? submitFormState.commission_rate
              : undefined,
          status: submitFormState.lifecycle_status,
          expected_updated_at: isEditing ? selectedRow?.updated_at : undefined,
          access_observed_at: fromDateTimeLocalValue(submitFormState.access_observed_at),
        }),
      });

      if (!response.ok) {
        setErrorMessage(await readApiError(response, "Account could not be saved."));
        return false;
      }

      const saved = (await response.json()) as AccountRecord;
      if (submitFormState.type === "Exchange") {
        const commission = {
          exchange_name: saved.account,
          commission_rate: submitFormState.commission_rate,
        };
        const nextCommissions = [
          ...exchangeCommissionsRef.current.filter(
            (entry) => entry.exchange_name !== saved.account,
          ),
          commission,
        ];
        exchangeCommissionsRef.current = nextCommissions;
        setExchangeCommissions(nextCommissions);
      }
      if (needsSignupDefinition) {
        const linkedDefaults = linkedSignupOffer?.defaults ?? {};
        const offerName = linkedSignupOffer?.label || signupOfferDraft.offerName.trim();
        const definitionResponse = await fetch(
          `${apiBaseUrl}/fund-manager/common-bet-combos/profile-actions/${profileId}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ledger_type: "Sportsbook",
              label: offerName,
              enabled_fields: linkedSignupOffer?.ledger_type === "Free Bets"
                ? ["bookmaker", "offerName", "offerType", "freeBetValue"]
                : ["bookmaker", "offerName", "offerType"],
              defaults: {
                ...linkedDefaults,
                bookmaker: saved.account,
                offerName,
                offerType: linkedDefaults.offerType || signupOfferDraft.offerType.trim() || "Welcome Offer",
                opportunityEnabled: "true",
                opportunityKind: "Signup",
                opportunityRecurrence: "One Off",
                opportunityQualifyingRequirement: linkedDefaults.opportunityQualifyingRequirement || signupOfferDraft.qualifyingRequirement.trim(),
                opportunityRewardValue: linkedDefaults.opportunityRewardValue || linkedDefaults.freeBetValue || signupOfferDraft.rewardValue.trim(),
                opportunityExpiry: linkedDefaults.opportunityExpiry || signupOfferDraft.expiry,
                opportunityNotes: linkedDefaults.opportunityNotes || signupOfferDraft.notes.trim(),
                opportunityReminderEnabled: "true",
              },
              enabled: linkedSignupOffer ? linkedSignupOffer.enabled : signupOfferDraft.active,
              is_favourite: false,
              favourite_order: 0,
              sort_order: 0,
            }),
          },
        );
        if (!definitionResponse.ok) {
          setRows((current) => isEditing
            ? current.map((row) => row.account_id === saved.account_id ? saved : row)
            : [...current, saved]);
          const nextForm = recordToForm(saved);
          setFormState(nextForm);
          setPristineFormState(nextForm);
          setErrorMessage(await readApiError(definitionResponse, "Account saved, but the signup opportunity could not be created."));
          return false;
        }
        const definition = (await definitionResponse.json()) as ProfileOfferAction;
        setOfferActions((current) => [...current, definition]);
      }
      isCreatingDraftRef.current = false;
      setRows((current) => isEditing
        ? current.map((row) => row.account_id === saved.account_id ? saved : row)
        : [...current, saved]);
      let refreshed = true;
      try { await loadRows(); } catch { refreshed = false; }
      setSelectedId(null);
      setWorkflowVisible(false);
      setSignupOfferDraft(createBlankSignupOfferDraft());
      setSignupOfferSourceId("");
      setStatusMessage(
        !refreshed
          ? "Account saved. The latest row is shown while the full table refresh retries."
          : isEditing
          ? `Updated account ${saved.account_id}.`
          : `Created account ${saved.account_id}.`
      );
      return true;
    } catch {
      setErrorMessage("Account could not be saved. Please try again.");
      return false;
    } finally {
      saveInFlightRef.current = false;
      setIsSaving(false);
    }
  }

  async function archiveSelectedAccount() {
    if (!selectedRow || isSaving || isArchiving) return;
    setErrorMessage("");
    setIsArchiving(true);
    try {
      const response = await fetch(
        `${apiBaseUrl}/profiles/${profileId}/accounts/${selectedRow.account_id}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        setErrorMessage(await readApiError(response, "Account could not be removed from the Profile."));
        return;
      }
      isCreatingDraftRef.current = false;
      await loadRows(null);
      setWorkflowVisible(false);
      setStatusMessage(`${selectedRow.account} was removed from this Profile.`);
      setIsArchiveConfirmationOpen(false);
    } finally {
      setIsArchiving(false);
    }
  }

  const quickViewPanel = (
<section aria-busy={summaryReadState === "loading"} className="stat-strip" aria-label="Account quick view">
          <article className="stat-card">
            <span className="eyebrow">Active accounts</span>
            <strong>{summaryReadState === "ready" ? accountQuickView.activeAccounts : "—"}</strong>
            <p className="lede">{summaryReadState === "ready" ? `Restricted ${accountQuickView.restrictedAccounts}` : summaryReadState === "loading" ? "Loading Account counts…" : "Account counts unavailable"}</p>
          </article>
          <MotionReplayGroup><article className="stat-card">
            <span className="eyebrow">Bankroll</span>
            <strong><FinancialReadValue state={summaryReadState} subject="Balance" value={accountQuickView.cashIncludedBalance} /></strong>
            <p className="lede">{summaryReadState !== "ready" ? "Included Account balances" : Number.isNaN(accountQuickView.cashIncludedBalance) ? <>Incomplete · Known subtotal <FinancialReadValue state={summaryReadState} subject="Balance" value={accountQuickView.knownSubtotal} /></> : `${accountQuickView.cashTotalCount} accounts included`}</p>
          </article></MotionReplayGroup>
          <MotionReplayGroup><article className="stat-card">
            <span className="eyebrow">Bookmaker balances</span>
            <strong><FinancialReadValue state={summaryReadState} subject="Balance" value={sumAccountMoney(resolvedRows.filter((row) => row.type === "Bookie"),"current_balance").value} /></strong>
            <p className="lede">Profile bookmaker cash</p>
          </article></MotionReplayGroup>
          <MotionReplayGroup><article className="stat-card">
            <span className="eyebrow">Exchange balances</span>
            <strong><FinancialReadValue state={summaryReadState} subject="Balance" value={sumAccountMoney(resolvedRows.filter((row) => row.type === "Exchange"),"current_balance").value} /></strong>
            <p className="lede">Profile exchange cash</p>
          </article></MotionReplayGroup>
          <MotionReplayGroup><article className="stat-card">
            <span className="eyebrow">Pending withdrawals</span>
            <strong><FinancialReadValue state={summaryReadState} subject="Pending withdrawals" value={accountQuickView.pendingWithdrawals} /></strong>
            <p className="lede">Across all tracked account rows for this profile.</p>
          </article></MotionReplayGroup>
        </section>
  );
  const opportunityQueue = <div id="profile-opportunities"><ProfileOpportunityQueue profileId={profileId} /></div>;

  return (
    <section className={visualV2 && workflowVisible && !cellEditor.active ? "accounts-page-shell" : "stack accounts-page-shell"}>
      <StatusToast message={statusMessage} onDismiss={clearStatusMessage} />
      {(!visualV2 || !workflowVisible || cellEditor.active) ? <section
        aria-busy={isInitialLoading}
        className={visualV2 ? "stack sportsbook-page-shell ledger-v2-page" : "content-panel stack sportsbook-page-shell"}
      >
        {visualV2 ? <DesignPageHead><div><h1>Accounts</h1></div></DesignPageHead> : <div className="sportsbook-page-header accounts-page-header">
          <h1 className="sportsbook-page-title">Accounts</h1>
        </div>}
        {isInitialLoading ? (
          <LedgerLoadingIndicator
            dataPdId="profile-accounts.loading"
            label="Loading Profile Accounts"
          />
        ) : null}
        {!visualV2 ? quickViewPanel : null}
        {summaryReadState === "ready" ? <AccountMoneyStatus issues={accountQuickView.moneyIssues} /> : null}
        {!visualV2 ? opportunityQueue : null}
        <DesignLedgerScreen actions={visualV2 ? <div className={designLedgerClasses.actionRow}><DesignLedgerToolbarAction dataPdId="accounts.toolbar.open-selected" disabled={!selectedGridRowId || !pagedRows.some(row => row.account_id === selectedGridRowId)} onClick={() => { if (selectedGridRowId) void selectRow(selectedGridRowId); }}>Open Account Workbench</DesignLedgerToolbarAction><DesignLedgerPrimaryAction dataPdId="accounts.toolbar.add-row" onClick={startNewRow}>Add Account</DesignLedgerPrimaryAction></div> : null} dataPdId="accounts.design-screen" description={visualV2 && summaryReadState !== "ready" ? `${summaryReadState === "error" ? "Account rows unavailable" : "Loading Account rows"} · Current Profile` : `${filteredRows.length} of ${resolvedRows.length} rows · ${visibleFilterCount ? `${visibleFilterCount} active filter${visibleFilterCount === 1 ? "" : "s"}` : "No filters"} · Current Profile`} enabled={visualV2} title="Accounts">
        <>
            <DesignLedgerToolbar
              ariaLabel="Accounts controls"
              className={visualV2 ? "" : "sportsbook-review-bar accounts-table-toolbar"}
              dataPdId="accounts.table-toolbar"
              enabled={visualV2}
            >
              <DesignLedgerSearch dataPdId="accounts.toolbar.search" label="Search accounts" onChange={event => { setQuery(event.target.value); setCurrentPage(1); }} placeholder={visualV2 ? "Search This Ledger" : "Search account rows"} value={query} />
              {visualV2 ? <>
                <DesignLabSelect dataPdId="accounts.toolbar.status" label="Status Filter" value={tableFilters.status} options={[{ value: "", label: "All statuses" }, ...accountFilterOptions.statuses.map(value => ({ value, label: value }))]} onChange={value => { setTableFilters(current => ({ ...current, status: value })); setCurrentPage(1); }} compact />
                <DesignLedgerToolbarAction ariaExpanded={isFilterModalOpen && filterDialogView === "filters"} dataPdId="accounts.toolbar.filter" onClick={() => { setFilterDialogView("filters"); setIsFilterModalOpen(true); }}>Filters</DesignLedgerToolbarAction>
                {visibleFilterCount ? <DesignLedgerToolbarAction dataPdId="accounts.toolbar.clear-filters" onClick={clearViewFilters}>Clear Filters</DesignLedgerToolbarAction> : null}
                <DesignLedgerToolbarAction ariaExpanded={isFilterModalOpen && filterDialogView === "columns"} dataPdId="accounts.toolbar.columns" onClick={() => { setFilterDialogView("columns"); setIsFilterModalOpen(true); }}>Columns</DesignLedgerToolbarAction>
                <LedgerSavedViewActions id="accounts" view={savedView} />
              </> : <div className="table-filter-button-wrap">
                <button
                  aria-haspopup="dialog"
                  aria-label="Filter accounts"
                  className={`icon-button table-filter-button${hasActiveTableControls ? " has-active-table-controls" : ""}`}
                  data-pd-id="accounts.toolbar.filter"
                  onClick={() => setIsFilterModalOpen(true)}
                  title="Filter accounts"
                  type="button"
                >
                  <span aria-hidden="true" className="material-symbols-outlined">filter_alt</span>
                  {hasActiveTableControls ? (
                    <span aria-label={`${activeTableControlCount} active account table controls`} className="table-filter-badge">
                      {activeTableControlCount > 9 ? "9+" : activeTableControlCount}
                    </span>
                  ) : null}
                </button>
                {hasActiveTableControls ? (
                  <button
                    aria-label="Clear active account filters and visible columns"
                    className="table-filter-clear"
                    onClick={() => {
                      setTableFilters(emptyAccountTableFilters);
                      setTableMode("All");
                      setVisibleColumnKeys(new Set(defaultVisibleAccountColumns));
                      setCurrentPage(1);
                    }}
                    type="button"
                  >
                    ×
                  </button>
                ) : null}
              </div>}
              {!visualV2 ? <div className="extra-place-toolbar-actions">
                <LedgerAddRowButton label="Add Account" onClick={startNewRow} />
              </div> : null}
            </DesignLedgerToolbar>
            {!visualV2 ? <div className="extra-place-table-heading-controls" data-pd-id="accounts.table-loadouts">
              <div className="tracker-nav extra-place-loadouts" role="group" aria-label="Accounts review modes">
                <button aria-pressed={tableFilters.issue === "needs-attention"} className={`review-chip${tableFilters.issue === "needs-attention" ? " is-active" : ""}`} data-pd-id="accounts.filter.needs-attention" onClick={() => { setTableFilters((current) => ({ ...current, issue: current.issue === "needs-attention" ? "" : "needs-attention" })); setCurrentPage(1); }} type="button">Needs attention{attentionCount ? ` (${attentionCount})` : ""}</button>
                {accountTableModes.filter((mode) => ["Active", "Not Signed Up", "Limited / Gubbed", "Bookie", "Exchange"].includes(mode.value)).map((mode) => (
                  <button
                    aria-pressed={tableMode === mode.value}
                    className={`review-chip${tableMode === mode.value ? " is-active" : ""}`}
                    key={mode.value}
                    onClick={() => {
                      setTableMode(mode.value);
                      setCurrentPage(1);
                    }}
                    type="button"
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div> : null}
            {errorMessage ? (
              <p className="error-text" role="alert">
                {errorMessage}
              </p>
            ) : null}
            <div ref={resultsRef} tabIndex={-1} data-pd-id="accounts.filtered-results">
            {visualV2 && summaryReadState !== "ready" ? summaryReadState === "error" ? <div className="compact-empty-state" data-pd-id="accounts.read-error" role="alert"><strong>Account rows are unavailable.</strong><p>No result count can be shown until the Profile read succeeds.</p><DesignLedgerToolbarAction onClick={() => { setIsInitialLoading(true); setErrorMessage(""); void loadRows().catch((error: Error) => setErrorMessage(error.message)).finally(() => setIsInitialLoading(false)); }}>Retry Accounts read</DesignLedgerToolbarAction></div> : <p data-pd-id="accounts.read-loading" role="status">Loading Account rows…</p> : <>
            {!visualV2 ? <LedgerViewContext
              activeControls={activeTableControlCount}
              ledger="accounts"
              searchActive={query.trim().length > 0}
              totalRows={resolvedRows.length}
              visibleRows={filteredRows.length}
            /> : null}
            {visualV2 ? <DesignLedgerNarrowToggle expanded={mobileDetail} onToggle={() => setMobileDetail(value => !value)} /> : null}
            {visualV2 ? <DesignLedgerPagination
              currentPage={effectivePage}
              dataPdId="accounts.pagination.top"
              label="Accounts"
              onPageChange={setCurrentPage}
              onPageSizeChange={(nextPageSize) => { setPageSize(nextPageSize); setCurrentPage(1); }}
              pageCount={pageCount}
              pageSize={pageSize}
              totalRows={filteredRows.length}
            /> : <LedgerPagination
              ariaLabel="Accounts"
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
            <LedgerTableScroll dataPdId="accounts.table-scroll" visualV2={visualV2} narrowDetail={visualV2 && mobileDetail} cellNavigation={{ label: "Accounts", onSelect: setSelectedGridRowId, onActivate: (rowId, column, anchor) => { const record = resolvedRows.find(row => row.account_id === rowId); if (column in inlineCellFields && canEditAccessChannels(record)) { void selectRow(rowId, { column, anchor }); return; } return { reason: ledgerCellDecision("accounts", column, (record ?? {}) as unknown as Record<string, unknown>, false).reason, onReview: () => void selectRow(rowId, undefined, anchor) }; } }}>
              <table className="data-table accounts-data-table">
                <colgroup>
                  {visibleTableColumns.map((column) => (
                    <col key={column.key} style={{ width: moneyColumnWidths[column.key] ?? `${columnWidths[column.key]}px` }} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    {visibleTableColumns.map((column) => {
                      const sortable = column.key !== "actions";
                      const activeSort = tableSort?.key === column.key;
                      const marker = activeSort ? tableSort.direction === "asc" ? "▲" : "▼" : "↕";
                      return (
                      <th
                        aria-sort={sortable ? activeSort ? tableSort.direction === "asc" ? "ascending" : "descending" : "none" : undefined}
                        className={column.align === "end" ? "align-end" : undefined}
                        key={column.key}
                        scope="col"
                      >
                        <div className="table-header-cell">
                          {sortable ? (
                            <button className={`table-sort-button${activeSort ? " is-active" : ""}`} onClick={() => toggleTableSort(column.key as AccountSortKey)} type="button">
                              <span>{column.label}</span><span aria-hidden="true">{marker}</span>
                            </button>
                          ) : <span className="table-header-label">{column.label}</span>}
                          <span
                            aria-hidden="true"
                            className="table-column-resize-handle"
                            onMouseDown={(event) =>
                              startColumnResize(event, column.key, event.currentTarget.closest("th"))
                            }
                          />
                        </div>
                      </th>
                    );})}
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.length === 0 ? (
                    <tr>
                      <td className="empty-cell" colSpan={visibleTableColumns.length}>
                        No account rows match the current filter.
                      </td>
                    </tr>
                  ) : (
                    pagedRows.map((row) => {
                      const rowId = String(row.account_id);
                      const accountRecord = resolvedRows.find((entry) => entry.account_id === rowId);
                      const provider = findMasterAccountCatalogueEntry(masterAccountCatalogue, {
                        catalogueId: accountRecord?.catalogue_id,
                        accountName: String(row.account ?? ""),
                      });
                      const warningReasons = accountRecord ? accountAttentionReasons(accountRecord) : null;
                      const warningSlot = visibleTableColumns.some(column => column.key === "last_balance_update") ? "last_balance_update" : "account";
                      return (
                        <Fragment key={rowId}>
                        <FinancialValueReplayRow
                          className={selectedId === rowId || selectedGridRowId === rowId ? "is-selected-row" : undefined}
                          key={rowId}
                          onClick={visualV2 ? undefined : () => void selectRow(rowId)}
                        >
                          {visibleTableColumns.map((column) => (
                            <td
                              data-ledger-row={column.key !== "actions" ? rowId : undefined}
                              data-ledger-column={column.key !== "actions" ? column.key : undefined}
                              data-ledger-editable={column.key === "channel" ? String(canEditAccessChannels(accountRecord)) : undefined}
                              data-pd-id={column.key !== "actions" ? `accounts.cell.${rowId}.${column.key}` : undefined}
                              className={`${column.align === "end" ? "align-end" : ""}${column.key === "account_id" ? " accounts-id-cell" : ""}`.trim() || undefined}
                              key={column.key}
                              onClick={column.key === "actions" ? event => event.stopPropagation() : undefined}
                            >
                              {visualV2 && column.key === warningSlot ? <div className="ledger-warning-date">{column.key === "last_balance_update" ? <LedgerCompactDate value={accountRecord?.last_balance_update} fallback="Not confirmed" /> : <AccountProviderIdentity fallbackName={String(row.account ?? "")} provider={provider} />}{warningReasons === null ? <span aria-label="Warning classification unavailable" className="ledger-warning-unavailable">?</span> : <LedgerWarningTrigger identity={`${profileId}:${rowId}`} count={warningReasons.length} open={warningRows.expandedId === rowId} record={String(row.account || rowId)} profile={profileName ?? profileId} onToggle={() => warningRows.toggle(rowId)} triggerRef={warningRows.triggerRef(rowId)} />}</div> : column.key === "account" ? (
                                <span className="table-cell-stack accounts-provider-cell"><AccountProviderIdentity fallbackName={String(row.account ?? "")} provider={provider} /></span>
                              ) : column.key === "account_id" ? (
                                <span className="accounts-id-value" title={rowId}>{rowId}</span>
                              ) : column.key === "type" ? (
                                <span className={`table-chip ${accountTypeChipClass(provider ? masterAccountProfileType(provider) : String(row.type))}`}>
                                  {provider ? masterAccountProfileType(provider) : String(row.type || "—")}
                                </span>
                              ) : column.key === "status" ? (
                                <span className={`table-chip ${accountStatusChipClass(String(row.status))}`}>{String(row.status || "—")}</span>
                              ) : column.key === "channel" ? (
                                <span className="table-chip-stack table-chip-stack-centered">
                                  {parseChannels(String(row.channel)).map((channel) => (
                                    <span className="table-chip table-chip-info" key={channel}>{channel}</span>
                                  ))}
                                </span>
                              ) : column.key === "current_balance" || column.key === "pending_withdrawal_amount" ? (
                                <span className="table-chip accounts-financial-chip"><FinancialValue value={accountMoneyDisplayValue(String(row[column.key] ?? ""))} /></span>
                              ) : column.key === "last_balance_update" && visualV2 ? (
                                <LedgerCompactDate value={accountRecord?.last_balance_update} fallback="Not confirmed" />
                              ) : column.key === "actions" ? (
                                visualV2 ? <DesignLedgerRowAction label={`${accountRecord && hasAccountIssue(accountRecord) ? "Review attention for" : "Edit"} ${String(row.account ?? "account")}`} onClick={() => void selectRow(rowId)} /> :
                                <button
                                  aria-label={`${accountRecord && hasAccountIssue(accountRecord) ? "Review attention for" : "Edit"} ${String(row.account ?? "account")}`}
                                  className="icon-button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    void selectRow(rowId);
                                  }}
                                  title="Edit account"
                                  type="button"
                                >
                                  <span aria-hidden="true" className="material-symbols-outlined">edit</span>
                                </button>
                              ) : (row[column.key] || "—")}
                            </td>
                          ))}
                        </FinancialValueReplayRow>
                        {visualV2 ? <LedgerWarningDetailsRow identity={`${profileId}:${rowId}`} colSpan={visibleTableColumns.length} open={warningRows.expandedId === rowId} record={String(row.account || rowId)} profile={profileName ?? profileId} warnings={(warningReasons ?? []).map(label => ledgerWarningPresentation("accounts", label))} onClose={() => warningRows.close(rowId)} onReview={warning => void selectRow(rowId, undefined, document.activeElement instanceof HTMLElement ? document.activeElement : undefined, warning.label)} /> : null}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </LedgerTableScroll>
            {visualV2 ? <DesignLedgerMobileRows dataPdId="accounts.labelled-details" expanded={mobileDetail} rows={pagedRows.map(row => {
              const rowId = String(row.account_id ?? "");
              const record = resolvedRows.find(entry => entry.account_id === rowId);
              const provider = findMasterAccountCatalogueEntry(masterAccountCatalogue, { catalogueId: record?.catalogue_id, accountName: String(row.account ?? "") });
              return {
                id: rowId,
                title: String(row.account ?? "").trim() || rowId,
                status: String(row.status ?? ""),
                subtitle: provider ? masterAccountProfileType(provider) : String(row.type ?? ""),
                fields: tableColumns.filter(column => column.key !== "actions").map(column => ({
                  key: column.key,
                  label: column.label,
                  value: column.key === "account" ? <AccountProviderIdentity fallbackName={String(row.account ?? "")} provider={provider} />
                    : column.key === "type" ? <span className={`table-chip ${accountTypeChipClass(provider ? masterAccountProfileType(provider) : String(row.type))}`}>{provider ? masterAccountProfileType(provider) : String(row.type || "—")}</span>
                    : column.key === "status" ? <span className={`table-chip ${accountStatusChipClass(String(row.status))}`}>{String(row.status || "—")}</span>
                    : column.key === "last_balance_update" ? <LedgerCompactDate value={record?.last_balance_update} fallback="Not confirmed" />
                    : column.key === "current_balance" || column.key === "pending_withdrawal_amount" ? <FinancialValue value={accountMoneyDisplayValue(String(row[column.key] ?? ""))} />
                    : column.key === "channel" ? <span className="table-chip-stack">{parseChannels(String(row.channel)).map(channel => <span className="table-chip table-chip-info" key={channel}>{channel}</span>)}</span>
                    : String(row[column.key] ?? "").trim() || "—",
                })),
                onOpen: () => void selectRow(rowId),
              };
            })} /> : null}
            <div className="accounts-card-list" data-pd-id="accounts.card-list">
              {pagedRows.length === 0 ? <div className="compact-empty-state"><strong>No account rows match the current filter.</strong></div> : pagedRows.map((row) => {
                const rowId = String(row.account_id);
                const accountRecord = resolvedRows.find((entry) => entry.account_id === rowId);
                const provider = findMasterAccountCatalogueEntry(masterAccountCatalogue, {
                  catalogueId: accountRecord?.catalogue_id,
                  accountName: String(row.account ?? ""),
                });
                return <article className="account-responsive-card" data-pd-id={`accounts.card.${rowId}`} key={rowId}>
                  <div className="account-responsive-card-header">
                    <AccountProviderIdentity fallbackName={String(row.account ?? "")} provider={provider} />
                    <button aria-label={`Edit ${String(row.account ?? "account")}`} className="table-action-button" onClick={() => void selectRow(rowId)} title="Edit account" type="button"><span aria-hidden="true" className="material-symbols-outlined">edit</span></button>
                  </div>
                  <dl className="account-responsive-card-details">
                    <div><dt>Status</dt><dd><span className={`table-chip ${accountStatusChipClass(String(row.status))}`}>{String(row.status || "—")}</span></dd></div>
                    <div><dt>Type</dt><dd><span className={`table-chip ${accountTypeChipClass(provider ? masterAccountProfileType(provider) : String(row.type))}`}>{provider ? masterAccountProfileType(provider) : String(row.type || "—")}</span></dd></div>
                    <div><dt>Balance</dt><dd><FinancialValue value={accountMoneyDisplayValue(String(row.current_balance ?? ""))} /></dd></div>
                  </dl>
                </article>;
              })}
            </div>
            {visualV2 ? <DesignLedgerPagination
              currentPage={effectivePage}
              dataPdId="accounts.pagination.bottom"
              label="Accounts"
              onPageChange={setCurrentPage}
              onPageSizeChange={(nextPageSize) => { setPageSize(nextPageSize); setCurrentPage(1); }}
              pageCount={pageCount}
              pageSize={pageSize}
              totalRows={filteredRows.length}
            /> : null}
            {!visualV2 ? <LedgerPagination
              ariaLabel="Accounts"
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
            </>}
            </div>
        </>
        </DesignLedgerScreen>
        {visualV2 ? quickViewPanel : null}
        {visualV2 ? opportunityQueue : null}
      </section> : null}

      {isFilterModalOpen && typeof document !== "undefined"
        ? createPortal(
            <LedgerControlOverlay anchorId={filterDialogView === "columns" ? "accounts.toolbar.columns" : "accounts.toolbar.filter"} label={filterDialogView === "columns" ? "Columns" : "Filters"} onClose={() => setIsFilterModalOpen(false)} visualV2={visualV2}>
              <section aria-labelledby="accounts-filter-title" aria-modal={visualV2 ? undefined : "true"} className="modal-panel accounts-filter-modal" ref={filterDialogRef} role={visualV2 ? undefined : "dialog"} tabIndex={-1}>
                <header className="modal-sticky-header sportsbook-page-header">
                  <div>
                    <span className="eyebrow">Table controls</span>
                    <h2 id="accounts-filter-title">{visualV2 && filterDialogView === "columns" ? "Account columns" : "Filter accounts"}</h2>
                  </div>
                  <button aria-label={visualV2 && filterDialogView === "columns" ? "Close account columns" : "Close account filters"} className="modal-close-button" data-initial-focus onClick={() => setIsFilterModalOpen(false)} type="button">
                    <span aria-hidden="true" className="material-symbols-outlined">close</span>
                  </button>
                </header>
                {(!visualV2 || filterDialogView === "filters") ? <div className="form-grid accounts-filter-form-grid">
                  <label className="field-control"><span>View</span><select value={tableMode} onChange={(event) => { setTableMode(event.target.value as AccountTableMode); setCurrentPage(1); }}>
                    {accountTableModes.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
                  </select></label>
                  <label className="field-control"><span>Account type</span><select value={tableFilters.type} onChange={(event) => setTableFilters((current) => ({ ...current, type: event.target.value as AccountTableFilters["type"] }))}><option value="">All</option><option value="Bookie">Bookie</option><option value="Exchange">Exchange</option><option value="Bank">Bank</option></select></label>
                  <label className="field-control"><span>Lifecycle / status</span><select value={tableFilters.status} onChange={(event) => setTableFilters((current) => ({ ...current, status: event.target.value }))}><option value="">All</option>{accountFilterOptions.statuses.map((option) => <option key={option}>{option}</option>)}</select></label>
                  <label className="field-control"><span>Restriction</span><select value={tableFilters.restriction} onChange={(event) => setTableFilters((current) => ({ ...current, restriction: event.target.value }))}><option value="">All</option>{accountFilterOptions.restrictions.map((option) => <option key={option}>{option}</option>)}</select></label>
                  <label className="field-control"><span>Access</span><select value={tableFilters.channel} onChange={(event) => setTableFilters((current) => ({ ...current, channel: event.target.value }))}><option value="">All</option>{accountFilterOptions.channels.map((option) => <option key={option}>{option}</option>)}</select></label>
                  <label className="field-control"><span>Issues</span><select value={tableFilters.issue} onChange={(event) => setTableFilters((current) => ({ ...current, issue: event.target.value as AccountTableFilters["issue"] }))}><option value="">All rows</option><option value="needs-attention">Needs attention</option><option value="not-signed-up">Not signed up</option><option value="restricted">Restricted</option></select></label>
                  <label className="field-control"><span>Cash total</span><select value={tableFilters.cashTotal} onChange={(event) => setTableFilters((current) => ({ ...current, cashTotal: event.target.value as AccountTableFilters["cashTotal"] }))}><option value="">All</option><option value="yes">Included</option><option value="no">Excluded</option></select></label>
                </div> : null}
                {visualV2 && filterDialogView === "columns" ? <LedgerColumnOrderControls module="accounts" order={columnOrder} onChange={setColumnOrder} presentation={{ isVisible: key => visibleColumnKeys.has(key as AccountColumnKey), onToggleVisibility: key => setVisibleColumnKeys(current => { const next = new Set(current); if (next.has(key as AccountColumnKey)) next.delete(key as AccountColumnKey); else next.add(key as AccountColumnKey); return next; }), widthOf: key => columnWidths[key as AccountColumnKey] ?? defaultAccountColumnWidths[key as AccountColumnKey], onWidthChange: (key, width) => setColumnWidths(current => ({ ...current, [key]: width })), onRestore: () => { setVisibleColumnKeys(new Set(defaultVisibleAccountColumns)); setColumnOrder(ledgerColumnContracts["accounts"].map(column => column.key)); setColumnWidths(defaultAccountColumnWidths); }, restoreId: "accounts.toolbar.restore-columns" }} /> : null}
            {!visualV2 ? <section className="stack-tight" aria-label="Visible account columns">
                  <strong>Visible columns</strong>
                  {visualV2 ? <DesignLedgerToolbarAction dataPdId="accounts.toolbar.restore-columns" onClick={() => { setVisibleColumnKeys(new Set(defaultVisibleAccountColumns)); setColumnOrder(ledgerColumnContracts["accounts"].map(column => column.key)); setColumnWidths(defaultAccountColumnWidths); }}>Restore Default Columns</DesignLedgerToolbarAction> : null}
              <LedgerColumnOrderControls module="accounts" order={columnOrder} onChange={setColumnOrder} />
                  <div className="review-chip-row">
                    {tableColumns.map((column) => {
                      const locked = lockedAccountColumns.has(column.key);
                      const visible = visibleColumnKeys.has(column.key);
                      return (
                        <button
                          aria-pressed={visible}
                          className={`review-chip${visible ? " is-active" : ""}`}
                          disabled={locked}
                          key={column.key}
                          onClick={() => setVisibleColumnKeys((current) => {
                            if (locked) return current;
                            const next = new Set(current);
                            if (next.has(column.key)) next.delete(column.key); else next.add(column.key);
                            return next;
                          })}
                          type="button"
                        >
                          {locked ? column.label : `${visible ? "Hide" : "Show"} ${column.label}`}
                        </button>
                      );
                    })}
                  </div>
                </section> : null}
                <div className="tracker-nav">
                  {(!visualV2 || filterDialogView === "filters") ? <button className="review-chip" onClick={() => { if (visualV2) clearViewFilters(); else { setTableFilters(emptyAccountTableFilters); setTableMode("All"); setVisibleColumnKeys(new Set(defaultVisibleAccountColumns)); setCurrentPage(1); } }} type="button">Clear filters</button> : null}
                  {!visualV2 ? <button className="review-chip review-chip-copy" onClick={() => { setCurrentPage(1); setIsFilterModalOpen(false); }} type="button">Done</button> : null}
                </div>
              </section>
            </LedgerControlOverlay>,
            document.body,
          )
        : null}

      {workflowVisible && cellEditor.session && inlineField ? <LedgerFloatingCellEditor compact commitOnTab={false} session={cellEditor.session} ledger="Accounts" label={inlineField.label} dirty={isDirty} pending={isSaving || isArchiving} error={errorMessage || statusMessage} onSave={async () => { const saved = await handleSubmit(); if (saved) cellEditor.close(); return saved; }} onCancel={() => { handleResetForm(); setWorkflowVisible(false); setSelectedId(null); cellEditor.close(); }} onReview={() => { cellEditor.close(); revealEditor(); }}>
        <SearchableCombobox floatingOptions dataPdId="accounts.cell.access-channels" id="account-cell-access-channels" label="Access channels" mode={accessChannelMode} onChange={(accessChannels) => { setErrorMessage(""); setFormState(current => ({ ...current, access_channels: accessChannels, channel: accessChannels.join(", ") || "Unknown" })); }} onModeChange={setAccessChannelMode} options={accountAccessChannelOptions} values={formState.access_channels} />
        <button className={labStyles.secondaryButton} type="submit">Apply access channels</button>
      </LedgerFloatingCellEditor> : null}
      {workflowVisible && !cellEditor.active && typeof document !== "undefined"
        ? <LedgerWorkbenchHost visualV2={visualV2} onDismiss={() => void closeEditor()} returnFocusRef={editorReturnFocusRef} portalLegacy>
      {visualV2 ? <DesignFinancialWorkbenchPageHead dataPdId="accounts.workbench.page-head" title={selectedId ? `Edit Account · ${selectedId}` : "Add Account"} description="Review access, balances and Account history" /> : null}
      <section aria-label={selectedId ? "Edit account" : "Create account"} aria-modal={visualV2 ? undefined : "true"} className={visualV2 ? `${financialWorkbenchSurfaceClass} ${labStyles.entry} account-v2-workbench` : "content-panel stack workflow-editor-panel modal-panel workflow-editor-modal accounts-editor-modal"} data-pd-id={visualV2 ? "accounts.editor.workbench-surface" : "accounts.editor.dialog"} onMouseDown={(event) => event.stopPropagation()} ref={editorRef} role="dialog" tabIndex={-1}>
        {visualV2 ? <DesignFinancialWorkbenchContext eyebrow="Account Workbench" title={selectedId ? formState.account || "Account" : "New Account"} context={`${profileName || "Profile"} · ${selectedId ? "Edit Account" : "Add Account"}`} /> : <div className="workflow-panel-header">
          <div className="stack">
            <span className="eyebrow">{selectedId ? "Edit account" : "Create account"}</span>
            {selectedId ? <AccountProviderIdentity fallbackName={formState.account} provider={selectedProvider} /> : <strong>New account row</strong>}
          </div>
          <button
            aria-label="Close account editor"
            className="modal-close-button"
            data-initial-focus
            onClick={() => void closeEditor()}
            title="Close account editor"
            type="button"
          >
            <span aria-hidden="true" className="material-symbols-outlined">close</span>
          </button>
        </div>}
          <div className={visualV2 ? "account-v2-workbench-body" : "workflow-editor-body"}>
            <nav aria-label="Account editor sections" className={visualV2 ? labStyles.stepper : "analytics-tab-list account-editor-section-nav"} data-pd-id="accounts.editor.sections">
              {([['overview','Overview'],['access','Access'],['balances','Balances'],['commission','Commission'],['history','History / Notes']] as const).filter(([id]) => id !== 'commission' || resolvedAccountType === 'Exchange').map(([id,label], index) => <button aria-controls={visualV2 ? `account-editor-panel-${id}` : undefined} aria-current={visualV2 && activeAccountStage === id ? "step" : undefined} className={visualV2 ? activeAccountStage === id ? labStyles.stepActive : undefined : "analytics-tab"} data-pd-id={`accounts.editor.stage.${id}`} key={id} onClick={() => visualV2 ? setActiveAccountStage(id) : document.getElementById(id === "history" ? "account-history-notes" : id === "access" ? "account-access-title" : id === "balances" ? "account-balances" : id === "commission" ? "account-commission" : "account-overview")?.scrollIntoView({ block:'start', behavior:'smooth' })} type="button">{visualV2 ? <span aria-hidden="true">{index + 1}</span> : null}{label}</button>)}
            </nav>
            {!visualV2 && selectedRow ? (
              <><AccountFinancialSummary account={selectedRow} /><AccountReviewButton profileId={profileId} accounts={[selectedRow]} accountId={selectedRow.account_id} accountName={selectedRow.account} /></>
            ) : null}
            <DesignFinancialWorkbenchColumns dataPdId="accounts.editor.columns" enabled={visualV2} footerInGrid={false}>
            <div className={visualV2 ? labStyles.entryFields : undefined}>
            <form className="form-grid" id="profile-account-editor-form" noValidate={visualV2} onSubmit={(event) => void handleSubmit(event)}>
          {visualV2 && warningContext && selectedId ? <LedgerWarningContextNotice key={`${profileId}:${selectedId}:${warningContext.label}`} field={warningContext.field} instruction={warningContext.instruction} label={warningContext.label} /> : null}
          <div className="account-stage-panel form-grid" data-pd-id="accounts.editor.panel.overview" hidden={visualV2 && activeAccountStage !== "overview"} inert={visualV2 && activeAccountStage !== "overview" ? true : undefined} id="account-editor-panel-overview">
          {visualV2 ? <h3>Overview</h3> : null}
          <span aria-hidden="true" id="account-overview" />
          <label className="field-control">
            <span>Account</span>
            {selectedId ? (
              <input aria-readonly="true" readOnly value={formState.account} />
            ) : (
              <select
                aria-label="Account"
                onChange={(event) => {
                  const entry = availableMasterAccounts.find(
                    (record) => record.catalogue_id === event.target.value
                  );
                  const bookmaker = entry?.account_type === "Bookmaker"
                    ? bookmakerCatalogue.find(
                        (record) => record.brand_name === entry.brand_name
                      )
                    : undefined;
                  setFormState((current) => ({
                    ...current,
                    catalogue_id: entry?.catalogue_id ?? "",
                    bookmaker_id: bookmaker?.bookmaker_id ?? "",
                    account: entry?.brand_name ?? "",
                    type: entry?.account_type === "Bookmaker" ? "Bookie" : entry?.account_type ?? "",
                    channel: entry
                      ? entry.operating_channels.map((channel) => ({
                          web: "Online",
                          mobile: "Mobile",
                          retail: "Retail",
                        })[channel]).join(", ") || "Unknown"
                      : "Unknown",
                    access_channels: entry
                      ? entry.operating_channels.map((channel) => ({
                          web: "Online",
                          mobile: "Mobile",
                          retail: "Retail",
                        })[channel])
                      : [],
                    group_name: entry?.operator_group ?? "",
                    platform: entry?.platform ?? "",
                    commission_rate: entry?.account_type === "Exchange"
                      ? exchangeCommissions.find(
                          (commission) => commission.exchange_name === entry.brand_name
                        )?.commission_rate ?? ""
                      : "",
                  }));
                }}
                required
                value={formState.catalogue_id}
              >
                <option value="">Select account</option>
                {(["Bookmaker", "Exchange", "Bank"] as const).map((accountType) => (
                  <optgroup key={accountType} label={`${accountType}s`}>
                    {availableMasterAccounts
                      .filter((option) => option.account_type === accountType)
                      .map((option) => (
                        <option key={option.catalogue_id} value={option.catalogue_id}>
                          {option.brand_name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            )}
          </label>
          <label className="field-control">
            <span>Type</span>
            <input aria-readonly="true" placeholder="Inherited from Account Catalogue" readOnly value={resolvedAccountType} />
          </label>
          <label className="field-control">
            <span>Group</span>
            <input aria-readonly="true" readOnly value={selectedProvider?.operator_group || formState.group_name || "Inherited from account catalogue"} />
          </label>
          <label className="field-control">
            <span>Platform</span>
            <input aria-readonly="true" readOnly value={selectedProvider?.platform || formState.platform || "Inherited from account catalogue"} />
          </label>
          </div>
          <div className="account-stage-panel form-grid" data-pd-id="accounts.editor.panel.access" hidden={visualV2 && activeAccountStage !== "access"} inert={visualV2 && activeAccountStage !== "access" ? true : undefined} id="account-editor-panel-access">
          {visualV2 ? <h3>Access</h3> : null}
          <div className="field-span-2">
            <SearchableCombobox
              dataPdId="accounts.editor.access-channels"
              id="account-access-channels"
              label="Access channels"
              mode={accessChannelMode}
              onChange={(accessChannels) => setFormState((current) => ({
                ...current,
                access_channels: accessChannels,
                channel: accessChannels.join(", ") || "Unknown",
              }))}
              onModeChange={setAccessChannelMode}
              options={accountAccessChannelOptions}
              values={formState.access_channels}
            />
          </div>
          <label className="field-control">
            <span>Signup / lifecycle</span>
            <select
              onChange={(event) =>
                setFormState((current) => ({
                  ...current,
                  status: event.target.value,
                  lifecycle_status: event.target.value,
                }))
              }
              value={formState.lifecycle_status}
            >
              {accountLifecycleOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          {resolvedAccountType === "Bookie" ? <section className="field-span-2 account-editor-choice-section stack-tight" aria-labelledby="account-signup-offer-title">
            <div>
              <span className="field-label" id="account-signup-offer-title">Sign-up offer available?</span>
              <p className="field-support-text">Account lifecycle records whether signup is complete. Offer availability controls the reusable Opportunity queue only.</p>
            </div>
            <label className="field-control">
              <span>Offer availability</span>
              <select
                onChange={(event) => setFormState((current) => ({
                  ...current,
                  signup_offer_status: event.target.value as AccountFormState["signup_offer_status"],
                }))}
                value={formState.signup_offer_status}
              >
                <option>Unknown</option>
                <option>Yes</option>
                <option>No</option>
              </select>
            </label>
            {relatedRestrictionWarnings.length ? <aside className="account-related-risk-warning" role="status">
              <strong><span aria-hidden="true" className="material-symbols-outlined">warning</span>Potential related restriction</strong>
              {relatedRestrictionWarnings.map((warning) => <p key={warning}>{warning}</p>)}
            </aside> : null}
            {formState.signup_offer_status === "Yes" ? selectedSignupOfferActions.length ? (
              <div className="stack-tight">
                <span className="field-label">Linked offer definitions</span>
                <div className="review-chip-row">{selectedSignupOfferActions.map((action) => <span className="review-chip is-active" key={`${action.preset_id}:${action.ledger_type}`}>{action.label}</span>)}</div>
              </div>
            ) : <fieldset className="account-signup-offer-draft">
              <legend>Draft signup opportunity</legend>
              {selectedOfferActions.length ? <label className="field-control">
                <span>Existing offer definition</span>
                <select onChange={(event) => setSignupOfferSourceId(event.target.value)} value={signupOfferSourceId}>
                  <option value="">Create a new draft</option>
                  {selectedOfferActions.map((action) => <option key={`${action.source}:${action.preset_id}`} value={`${action.source}:${action.preset_id}`}>{action.label}</option>)}
                </select>
              </label> : null}
              {!signupOfferSourceId ? (
              <div className="form-grid">
                <label className="field-control"><span>Offer name</span><input data-pd-id="accounts.editor.signup-offer-name" maxLength={80} onChange={(event) => setSignupOfferDraft((current) => ({ ...current, offerName: event.target.value }))} value={signupOfferDraft.offerName} /></label>
                <label className="field-control"><span>Offer type</span><input maxLength={120} onChange={(event) => setSignupOfferDraft((current) => ({ ...current, offerType: event.target.value }))} value={signupOfferDraft.offerType} /></label>
                <label className="field-control"><span>Qualifying requirement</span><input maxLength={240} onChange={(event) => setSignupOfferDraft((current) => ({ ...current, qualifyingRequirement: event.target.value }))} value={signupOfferDraft.qualifyingRequirement} /></label>
                <label className="field-control"><span>Reward / Free Bet value</span><FinancialTextInput ariaLabel="Signup opportunity reward value" dataPdId="accounts.editor.signup-reward" id="account-signup-reward" onBlur={() => setSignupOfferDraft((current) => ({ ...current, rewardValue: normalizedFinancialInput(current.rewardValue) }))} onChange={(value) => setSignupOfferDraft((current) => ({ ...current, rewardValue: value }))} value={signupOfferDraft.rewardValue} /></label>
                <MaterialDateField dataPdId="accounts.editor.signup-offer-expiry" label="Expiry / validity" onChange={(value) => setSignupOfferDraft((current) => ({ ...current, expiry: value }))} value={signupOfferDraft.expiry} />
                <label className="field-control"><span>Status</span><select onChange={(event) => setSignupOfferDraft((current) => ({ ...current, active: event.target.value === "active" }))} value={signupOfferDraft.active ? "active" : "inactive"}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
                <label className="field-control field-span-2"><span>Notes</span><textarea maxLength={1000} onChange={(event) => setSignupOfferDraft((current) => ({ ...current, notes: event.target.value }))} rows={2} value={signupOfferDraft.notes} /></label>
              </div>
              ) : <p className="field-support-text">The selected definition will be linked to this Profile and added to the Opportunity Queue.</p>}
            </fieldset> : null}
          </section> : null}
          {!isBankAccount ? <section className="field-span-2 account-editor-choice-section" aria-labelledby="account-restrictions-title">
            <span className="field-label" id="account-restrictions-title">Restrictions</span>
            <div className="review-chip-row account-restriction-choices" role="group" aria-label="Account restrictions">
              {accountRestrictionOptions.map((option) => (
                <button
                  aria-pressed={formState.restrictions.includes(option)}
                  className={`review-chip${formState.restrictions.includes(option) ? " is-active" : ""}`}
                  key={option}
                  onClick={() =>
                      setFormState((current) => ({
                        ...current,
                        restrictions: current.restrictions.includes(option)
                          ? current.restrictions.filter((value) => value !== option)
                          : [...current.restrictions, option],
                      }))
                  }
                  type="button"
                >
                  {option}
                </button>
              ))}
            </div>
          </section> : null}
          {!isBankAccount ? <section className="field-span-2 account-editor-choice-section" aria-labelledby="account-access-title" data-pd-id="accounts.editor.access">
            <span className="field-label" id="account-access-title">Account access</span>
            <div className="form-grid">
              <label className="field-control"><span>Stake access</span><select onChange={(event) => setFormState((current) => ({ ...current, stake_access: event.target.value as AccountFormState["stake_access"] }))} value={formState.stake_access}>{["Normal", "Limited", "Severely Limited", "Blocked", "Not Checked"].map((value) => <option key={value}>{value}</option>)}</select></label>
              <label className="field-control"><span>Promo access</span><select onChange={(event) => setFormState((current) => ({ ...current, promo_access: event.target.value as AccountFormState["promo_access"] }))} value={formState.promo_access}>{["Full", "Restricted", "None", "Not Checked"].map((value) => <option key={value}>{value}</option>)}</select></label>
              <label className="field-control"><span>Stake restriction type</span><select onChange={(event) => setFormState((current) => ({ ...current, restriction_details: { ...current.restriction_details, stake_restriction_type: event.target.value as AccountFormState["restriction_details"]["stake_restriction_type"] } }))} value={formState.restriction_details.stake_restriction_type}><option value="">None recorded</option><option value="fixed_maximum">Fixed maximum</option><option value="odds_dependent">Odds-dependent</option><option value="market_specific">Market-specific</option><option value="bookmaker_selected">Bookmaker-selected amount</option></select></label>
              <label className="field-control"><span>Fixed maximum stake</span><FinancialTextInput allowNegative={false} ariaLabel="Fixed maximum stake" dataPdId="accounts.editor.fixed-maximum-stake" id="account-fixed-maximum-stake" onBlur={() => setFormState((current) => ({ ...current, restriction_details: { ...current.restriction_details, fixed_maximum_stake: normalizeAccountMoney(current.restriction_details.fixed_maximum_stake) } }))} onChange={(value) => setFormState((current) => ({ ...current, restriction_details: { ...current.restriction_details, fixed_maximum_stake: value } }))} value={formState.restriction_details.fixed_maximum_stake} /></label>
              <label className="field-control"><span>Evidence source</span><input maxLength={120} onChange={(event) => setFormState((current) => ({ ...current, access_source: event.target.value }))} value={formState.access_source} /></label>
              <MaterialDateTimeField dataPdId="accounts.editor.access-observed-at" label="Last checked" onChange={(value) => setFormState((current) => ({ ...current, access_observed_at: value }))} value={formState.access_observed_at} />
              <fieldset className="field-span-2 account-editor-choice-section">
                <legend className="field-label">Promotion availability</legend>
                <div className="review-chip-row">
                  {["Boosts", "Free Bets", "Reloads", "Selected promotions"].map((promotionType) => {
                    const selected = formState.restriction_details.available_promotion_types.includes(promotionType);
                    return <button aria-pressed={selected} className={`review-chip${selected ? " is-active" : ""}`} key={promotionType} onClick={() => setFormState((current) => ({ ...current, restriction_details: { ...current.restriction_details, available_promotion_types: selected ? current.restriction_details.available_promotion_types.filter((value) => value !== promotionType) : [...current.restriction_details.available_promotion_types, promotionType] } }))} type="button">{promotionType}</button>;
                  })}
                </div>
              </fieldset>
              <label className="field-control"><span>Stake restriction notes</span><textarea maxLength={500} onChange={(event) => setFormState((current) => ({ ...current, restriction_details: { ...current.restriction_details, stake_restriction_note: event.target.value } }))} rows={2} value={formState.restriction_details.stake_restriction_note} /></label>
              <label className="field-control"><span>Promotion restriction notes</span><textarea maxLength={500} onChange={(event) => setFormState((current) => ({ ...current, restriction_details: { ...current.restriction_details, promotion_restriction_note: event.target.value } }))} rows={2} value={formState.restriction_details.promotion_restriction_note} /></label>
              <label className="field-control field-span-2"><span>Access evidence notes</span><textarea maxLength={1000} onChange={(event) => setFormState((current) => ({ ...current, access_evidence_note: event.target.value }))} rows={2} value={formState.access_evidence_note} /></label>
            </div>
          </section> : null}
          {!isBankAccount ? <section className="field-span-2 account-editor-choice-section" aria-labelledby="account-offers-title">
            <span className="field-label" id="account-offers-title">Available Offers</span>
            {selectedOfferActions.length ? (
              <div className="review-chip-row" aria-label="Available account offers">
                {selectedOfferActions.map((action) => (
                  <span
                    className={`review-chip${action.availability === "limited" ? " is-warning" : " is-active"}`}
                    key={`${action.preset_id}:${action.ledger_type}`}
                    title={action.availability_reason || `${action.ledger_type} Quick Action`}
                  >
                    {action.label}
                  </span>
                ))}
              </div>
            ) : (
              <p className="field-support-text">No configured offer actions currently target this account.</p>
            )}
          </section> : null}
          </div>
          <div className="account-stage-panel form-grid" data-pd-id="accounts.editor.panel.commission" hidden={visualV2 && activeAccountStage !== "commission"} inert={visualV2 && activeAccountStage !== "commission" ? true : undefined} id="account-editor-panel-commission">
          {visualV2 ? <h3>Commission</h3> : null}
          {formState.type === "Exchange" ? (
            <label className="field-control" id="account-commission">
              <span>Base commission</span>
              <input
                aria-describedby={exchangeCommissionError(formState.commission_rate) ? "account-commission-error" : undefined}
                aria-invalid={Boolean(exchangeCommissionError(formState.commission_rate))}
                aria-label="Base Exchange commission"
                id="account-commission-input"
                inputMode="decimal"
                max="1"
                min="0"
                onChange={(event) =>
                  setFormState((current) => ({
                    ...current,
                    commission_rate: event.target.value,
                  }))
                }
                placeholder="0.02"
                step="0.001"
                type="number"
                value={formState.commission_rate}
              />
              {exchangeCommissionError(formState.commission_rate) ? <span className="field-validation-text" id="account-commission-error" role="alert">{exchangeCommissionError(formState.commission_rate)}</span> : <span className="field-support-text">Leave blank when the base commission is not yet authoritative.</span>}
            </label>
          ) : null}
          </div>
          <div className="account-stage-panel form-grid" data-pd-id="accounts.editor.panel.balances" hidden={visualV2 && activeAccountStage !== "balances"} inert={visualV2 && activeAccountStage !== "balances" ? true : undefined} id="account-editor-panel-balances">
          {visualV2 ? <h3>Balances</h3> : null}
          <section className="field-span-2 form-grid account-editor-section" id="account-balances" aria-label="Balances">
          <label className="field-control">
            <span>Current balance</span>
            <FinancialTextInput
              ariaLabel="Current balance"
              sanitizeInput={false}
              ariaInvalid={Boolean(accountMoneyError(formState.current_balance))}
              ariaDescribedBy={accountMoneyError(formState.current_balance)?"account-current-balance-error":undefined}
              dataPdId="accounts.editor.current-balance"
              id="account-current-balance"
              onBlur={() => setFormState((current) => ({ ...current, current_balance: normalizedFinancialInput(current.current_balance) }))}
              onChange={(value) => setFormState((current) => ({ ...current, current_balance: value }))}
              value={formState.current_balance}
              valueTone={financialInputTone(formState.current_balance)}
            />
            {accountMoneyError(formState.current_balance)?<span className="error-text" id="account-current-balance-error" role="alert">{accountMoneyError(formState.current_balance)}</span>:null}
          </label>
          <label className="field-control">
            <span>Pending withdrawal</span>
            <FinancialTextInput
              ariaLabel="Pending withdrawal"
              sanitizeInput={false}
              ariaInvalid={Boolean(accountMoneyError(formState.pending_withdrawal_amount))}
              ariaDescribedBy={accountMoneyError(formState.pending_withdrawal_amount)?"account-pending-withdrawal-error":undefined}
              dataPdId="accounts.editor.pending-withdrawal"
              id="account-pending-withdrawal"
              onBlur={() => setFormState((current) => ({ ...current, pending_withdrawal_amount: normalizedFinancialInput(current.pending_withdrawal_amount) }))}
              onChange={(value) => setFormState((current) => ({ ...current, pending_withdrawal_amount: value }))}
              value={formState.pending_withdrawal_amount}
              valueTone={financialInputTone(formState.pending_withdrawal_amount)}
            />
            {accountMoneyError(formState.pending_withdrawal_amount)?<span className="error-text" id="account-pending-withdrawal-error" role="alert">{accountMoneyError(formState.pending_withdrawal_amount)}</span>:null}
          </label>
          <div className="field-control"><span>Last balance update</span><span>{selectedRow?.last_balance_update ? formatDisplayDate(selectedRow.last_balance_update) : "Not confirmed"}</span><small>Recorded by the server when the balance changes or is confirmed.</small></div>
          <MaterialDateField
            dataPdId="accounts.editor.sign-up-date"
            label="Sign-up date"
            onChange={(value) => setFormState((current) => ({ ...current, sign_up_date: value }))}
            value={formState.sign_up_date}
          />
          <label className="field-control">
            <span>Counts in cash total</span>
            <select
              onChange={(event) =>
                setFormState((current) => ({
                  ...current,
                  counts_in_cash_total: event.target.value === "true",
                }))
              }
              value={String(formState.counts_in_cash_total)}
            >
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </label>
          </section>
          </div>
          <div className="account-stage-panel form-grid" data-pd-id="accounts.editor.panel.history" hidden={visualV2 && activeAccountStage !== "history"} inert={visualV2 && activeAccountStage !== "history" ? true : undefined} id="account-editor-panel-history">
          {visualV2 ? <h3>History / Notes</h3> : null}
          <section className="field-span-2 stack-tight account-editor-section" id="account-history-notes" aria-label="History and notes">
            {selectedId ? process.env.NEXT_PUBLIC_OPENFORGE_ACCOUNT_CAPABILITY_HISTORY_ENABLED === "true"
              ? <AccountCapabilityHistory accountId={selectedId} key={selectedId} profileId={profileId} visualV2={visualV2} />
              : <AccountHistory accountId={selectedId} profileId={profileId} /> : null}
            <label className="field-control">
              <span>Notes</span>
              <textarea
                onChange={(event) =>
                  setFormState((current) => ({ ...current, notes: event.target.value }))
                }
                rows={3}
                value={formState.notes}
              />
            </label>
          </section>
          </div>
              {errorMessage ? <p className="field-span-2 error-text" role="alert">{errorMessage}</p> : null}
            </form>
            </div>
            {visualV2 ? <DesignFinancialWorkbenchAside dataPdId="accounts.editor.summary" title="Account context" facts={selectedRow ? [
              { label: "Profile", value: profileName || "Current Profile" },
              { label: "Status", value: selectedRow.status },
              { label: "Type", value: selectedRow.type },
              { label: "Current balance", value: <AccountContextMoneyEditor field="current_balance" key={`${selectedId}:current_balance:${contextMoneyResetEpoch}`} label="Current balance" onApply={value => setFormState(current => ({ ...current, current_balance: value }))} onUnappliedChange={onUnappliedContextMoneyChange} savedValue={pristineFormState.current_balance} value={formState.current_balance} /> },
              { label: "Pending withdrawal", value: <AccountContextMoneyEditor field="pending_withdrawal_amount" key={`${selectedId}:pending_withdrawal_amount:${contextMoneyResetEpoch}`} label="Pending withdrawal" onApply={value => setFormState(current => ({ ...current, pending_withdrawal_amount: value }))} onUnappliedChange={onUnappliedContextMoneyChange} savedValue={pristineFormState.pending_withdrawal_amount} value={formState.pending_withdrawal_amount} /> },
              { label: "Cash total", value: selectedRow.counts_in_cash_total ? "Included" : "Excluded" },
              { label: "Last update", value: selectedRow.last_balance_update ? formatDisplayDate(selectedRow.last_balance_update) : "Not recorded" },
            ] : [
              { label: "Profile", value: profileName || "Current Profile" },
              { label: "Current balance", value: <AccountContextMoneyEditor field="current_balance" key={`new:current_balance:${contextMoneyResetEpoch}`} label="Current balance" onApply={value => setFormState(current => ({ ...current, current_balance: value }))} onUnappliedChange={onUnappliedContextMoneyChange} savedValue={pristineFormState.current_balance} value={formState.current_balance} /> },
              { label: "Pending withdrawal", value: <AccountContextMoneyEditor field="pending_withdrawal_amount" key={`new:pending_withdrawal_amount:${contextMoneyResetEpoch}`} label="Pending withdrawal" onApply={value => setFormState(current => ({ ...current, pending_withdrawal_amount: value }))} onUnappliedChange={onUnappliedContextMoneyChange} savedValue={pristineFormState.pending_withdrawal_amount} value={formState.pending_withdrawal_amount} /> },
            ]}>
              {selectedRow ? <AccountReviewButton className={labStyles.secondaryButton} profileId={profileId} accounts={[selectedRow]} accountId={selectedRow.account_id} accountName={selectedRow.account} /> : <p>Select an Account and record its known access and balance evidence.</p>}
            </DesignFinancialWorkbenchAside> : null}
            </DesignFinancialWorkbenchColumns>
          </div>
              <DesignFinancialWorkbenchFooter className="workflow-editor-footer" data-pd-id="accounts.editor.footer" enabled={visualV2}>
                <div className="workflow-editor-footer-primary">
                {visualV2 ? (
                  <>
                    <details className={labStyles.footerMore}>
                      <summary>More actions</summary>
                      <button className={labStyles.secondaryButton} disabled={isPending || isSaving || isArchiving} onClick={handleResetForm} type="button">Revert draft</button>
                      {selectedRow ? <button className={labStyles.dangerButton} disabled={isPending || isSaving || isArchiving} onClick={() => setIsArchiveConfirmationOpen(true)} type="button">Remove from Profile</button> : null}
                    </details>
                    <button className={labStyles.secondaryButton} disabled={isPending || isSaving || isArchiving} onClick={() => void closeEditor()} type="button">Cancel</button>
                  </>
                ) : null}
                <button className={visualV2 ? labStyles.primaryButton : "modal-primary-button"} disabled={isPending || isSaving || isArchiving || Boolean(accountMoneyError(formState.current_balance)) || Boolean(accountMoneyError(formState.pending_withdrawal_amount))} form="profile-account-editor-form" type="submit">
                  {isSaving ? <span aria-hidden="true" className="button-spinner" /> : null}
                  <span>{isSaving ? "Saving" : selectedId ? "Save" : "Create"}</span>
                </button>
                {!visualV2 && selectedRow ? (
                  <button className={visualV2 ? `${labStyles.secondaryButton} destructive-action` : "button-link destructive-action"} disabled={isPending || isSaving || isArchiving} onClick={() => setIsArchiveConfirmationOpen(true)} type="button">
                    <span aria-hidden="true" className="material-symbols-outlined">archive</span>
                    <span>Remove from Profile</span>
                  </button>
                ) : null}
                {!visualV2 ? <button className="review-chip" disabled={isPending || isSaving || isArchiving} onClick={handleResetForm} type="button">Revert</button> : null}
                {!visualV2 ? <button className="review-chip" disabled={isPending || isSaving || isArchiving} onClick={() => void closeEditor()} type="button">Cancel</button> : null}
                </div>
              </DesignFinancialWorkbenchFooter>
      </section>
            </LedgerWorkbenchHost>
        : null}
      <ConfirmationDialog
        busy={isArchiving}
        confirmLabel="Remove from Profile"
        description={`${selectedRow?.account ?? "This account"} will be archived for this Profile. Historical records will be retained.`}
        onCancel={() => setIsArchiveConfirmationOpen(false)}
        onConfirm={() => void archiveSelectedAccount()}
        open={isArchiveConfirmationOpen}
        title="Remove Account?"
      />
    </section>
  );
}
