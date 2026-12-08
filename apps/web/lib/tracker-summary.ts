import { formatFinancialValue } from "./financial-display";
import { sumAccountMoney, type AccountMoneyIssue } from "./account-money";
import {
  aggregateFinancialValues,
  combineFinancialAggregates,
  type FinancialAggregateResult,
} from "./financial-aggregate";
import {
  financialMembership,
  isCommittedExposure,
  isFinanciallyRecognised,
} from "./exposure-membership";

export type DatePreset =
  | "Today"
  | "Yesterday"
  | "This Week"
  | "Week (Mon-Sun)"
  | "Last Week"
  | "Past 7 Days"
  | "Past 8 Days"
  | "Fortnight"
  | "This Month"
  | "Last Month"
  | "This Year"
  | "All Dates"
  | "Custom";

export type AccountSummaryRecord = {
  account_id: string;
  account: string;
  type: string;
  counts_in_cash_total: boolean;
  status: string;
  lifecycle_status?: string;
  current_balance: string;
  pending_withdrawal_amount: string;
  last_balance_update: string;
  group_name: string;
  platform: string;
};

export type SportsbookSummaryRecord = {
  bet_type?: string;
  fixture_type?: string;
  multi_lay_actual?: { exchange_exposure: string } | null;
  calculation_state?: string;
  calculation_notes?: string[];
  sportsbook_bet_id: string;
  bookmaker: string;
  event_name: string;
  offer_type: string;
  offer_name: string;
  status: string;
  result: string;
  date_settled: string;
  exchange_name: string;
  match_strategy: string;
  calculated_liability_1: string | null;
  projected_current_pnl: string | null;
  final_net_pnl: string | null;
  reporting_value: string | null;
  lay_status: string;
  counts_as_open: boolean;
  is_overdue: boolean;
  created_at?: string | null;
  partial_lay_reminder_state?: string;
  partial_lay_reminder_due_at?: string;
};

export type FreeBetSummaryRecord = {
  bet_type?: string;
  offer_type?: string;
  fixture_type?: string;
  calculation_state?: string;
  calculation_notes?: string[];
  free_bet_id: string;
  bookmaker: string;
  event_name: string;
  status: string;
  result: string;
  retention_mode: string;
  date_settled: string;
  expiry_datetime: string;
  exchange_name: string;
  calculated_liability_1: string | null;
  projected_current_pnl: string | null;
  final_net_pnl: string | null;
  reporting_value: string | null;
  lay_status: string;
  counts_as_open: boolean;
  is_overdue: boolean;
  created_at?: string | null;
};

export type CasinoSummaryRecord = {
  offer_type?: string;
  casino_offer_id: string;
  bookmaker: string;
  offer_name: string;
  status: string;
  result: string;
  date_started: string;
  date_settling: string;
  expiry_datetime: string;
  resolved_net_pnl: string | null;
  counts_as_open: boolean;
  is_overdue: boolean;
  week_label: string;
};

export type CashAdjustmentSummaryRecord = {
  cash_adjustment_id: string;
  adjustment_date: string;
  direction: string;
  amount: string;
  adjustment_type: string;
  linked_account: string;
  description: string;
  signed_amount: string | null;
  week_label: string;
};

export type FtpPrizeSummaryRecord = {
  prize_id: string;
  profile_id: string;
  bookmaker: string;
  game_round: string;
  prize_type: "withdrawable_cash" | "free_bet_token" | "restricted_bonus" | "unknown";
  amount: string | null;
  award_date: string;
  credit_status: "pending" | "unverified" | "credited" | "retracted";
  credit_date: string | null;
};

export type FtpPrizeReversalSummaryRecord = {
  reversal_id: string;
  prize_id: string;
  profile_id: string;
  bookmaker: string;
  game_round: string;
  amount: string;
  reversal_date: string;
};

export type EachWayExtraPlaceSummaryRecord = {
  each_way_extra_place_id: string;
  placed_at: string;
  runner: string;
  race: string;
  bookmaker: string;
  mode: "Each Way" | "Extra Place";
  status: string;
  result: string;
  current_value: string | null;
  final_value: string | null;
  win_liability?: string | null;
  place_liability?: string | null;
};

export type BalanceSnapshotSummaryRecord = {
  balance_snapshot_id: string;
  profile_id: string;
  snapshot_at: string;
  snapshot_type: string;
  account_id: string | null;
  balance_amount: string;
  notes: string;
  created_at: string;
};

export type TrackerSummaryDataset = {
  currentCashSnapshot?: string;
  accounts: AccountSummaryRecord[];
  sportsbookBets: SportsbookSummaryRecord[];
  freeBets: FreeBetSummaryRecord[];
  casinoOffers: CasinoSummaryRecord[];
  cashAdjustments: CashAdjustmentSummaryRecord[];
  ftpPrizes?: FtpPrizeSummaryRecord[];
  ftpPrizeReversals?: FtpPrizeReversalSummaryRecord[];
  eachWayExtraPlaces?: EachWayExtraPlaceSummaryRecord[];
  balanceSnapshots?: BalanceSnapshotSummaryRecord[];
};

export function formatTrackingTenure(value: string, asOf = new Date()): string {
  const started = parseDateInput(value);
  if (!started) return "Unknown";
  const elapsedDays = Math.max(
    0,
    Math.floor((startOfDay(asOf).getTime() - startOfDay(started).getTime()) / 86_400_000)
  );
  if (elapsedDays < 31) return "< 1 month";
  const elapsedMonths = Math.max(1, Math.floor(elapsedDays / 30.4375));
  if (elapsedMonths < 24) return `+${elapsedMonths} ${elapsedMonths === 1 ? "month" : "months"}`;
  const elapsedYears = Math.max(2, Math.floor(elapsedMonths / 12));
  return `+${elapsedYears} years`;
}

export function countTrueOpenPositions(
  dataset: TrackerSummaryDataset,
  asOf = new Date()
): number {
  void asOf;
  return (
    dataset.sportsbookBets.filter((row) => isCommittedExposure("sportsbook", row)).length +
    dataset.freeBets.filter((row) => isCommittedExposure("free-bet", row)).length +
    dataset.casinoOffers.filter((row) => isCommittedExposure("casino", row)).length +
    (dataset.eachWayExtraPlaces ?? []).filter((row) => isCommittedExposure("extra-place", row)).length
  );
}

export type TrackerSummarySettings = {
  mugBetFrequencyDays?: number;
  freeBetExpiryAlertWindowDays?: number;
  useGlobalDateRangeToggle?: boolean;
};

export type ResolvedDateRange = {
  preset: DatePreset;
  start: Date;
  end: Date;
  rangeBackDays: number;
  rangeForwardDays: number;
  customStart?: string;
  customEnd?: string;
};

type ModuleMetric = {
  count: number;
  reportingValue: number;
  currentValue: number;
  finalValue: number;
};

type ActivityItem = {
  id: string;
  module: "sportsbook" | "free-bet" | "casino" | "each-way-extra-place" | "cash-adjustment";
  label: string;
  bookmakerOrAccount: string;
  status: string;
  date: string;
  value: number;
};

type AccountHealthItem = {
  accountId: string;
  accountName: string;
  accountStatus: string;
  lastOfferActivityAt: string;
  lastMugBetAt: string;
  daysSinceMugBet: string;
  suggestedAction: string;
  lastOfferType: string;
  lastOfferName: string;
  lastOfferResult: string;
};

export type ReportRow = {
  periodKey: string;
  periodLabel: string;
  sportsbookPnl: number;
  freeBetPnl: number;
  casinoPnl: number;
  eachWayExtraPlacePnl: number;
  promotionalWins?: number;
  totalPnl: number;
  withdrawals: number;
  costs: number;
  retainedProfit: number;
};

export type ModuleBreakdownRow = {
  moduleKey: "sportsbook" | "free-bets" | "casino" | "each-way-extra-places" | "cash-adjustments" | "promotional-wins";
  label: string;
  rowCount: number;
  reportingValue: number;
  reportingAggregate: FinancialAggregateResult;
};

export type BookmakerBreakdownRow = {
  bookmaker: string;
  sportsbookPnl: number;
  freeBetPnl: number;
  casinoPnl: number;
  eachWayExtraPlacePnl: number;
  promotionalWins?: number;
  totalPnl: number;
  openRowCount: number;
  sportsbookOpenRowCount: number;
  freeBetOpenRowCount: number;
  casinoOpenRowCount: number;
  extraPlaceOpenRowCount: number;
};

export type TrackerSummaryResult = {
  financialReadinessIssues?: FinancialReadinessIssue[];
  freeBetFinancialIssues?: string[];
  sportsbookFinancialIssues?: string[];
  sportsbookCommittedFinancialIssues?: string[];
  sportsbookHistoricalFinancialIssues?: string[];
  resolvedDateRange: ResolvedDateRange;
  accountQuickView: {
    bookieBalance: number;
    exchangeBalance: number;
    bankBalance: number;
    pendingWithdrawals: number;
    cashSnapshot: number;
    moneyIssues?: AccountMoneyIssue[];
    knownCashSubtotal?: string;
    bookieKnownBalance?: string;
    exchangeKnownBalance?: string;
    bankKnownBalance?: string;
  };
  profitQuickView: {
    sportsbook: ModuleMetric;
    freeBets: ModuleMetric;
    casino: ModuleMetric;
    eachWayExtraPlaces: ModuleMetric;
    openCurrentValue: number;
    settledFinalValue: number;
    overallPnl: number;
    promotionalWins?: number;
  };
  betsQuickView: {
    openBets: number;
    overdueBets: number;
    partLaidBets: number;
    currentLiability: number;
    selectedRangeCashAdjustments: number;
    expiringFreeBetCount: number;
    accountsNeedingMugReview: number;
  };
  accountHealthQuickView: {
    placeMugBetCount: number;
    reviewMugCadenceCount: number;
    noActionCount: number;
  };
  activityQuickView: {
    sportsbookCount: number;
    freeBetCount: number;
    casinoCount: number;
    eachWayExtraPlaceCount: number;
    cashAdjustmentCount: number;
    latestActivityDate: string;
  };
  cashAdjustmentBreakdown: {
    topUps: number;
    deposits: number;
    withdrawals: number;
    deductionsAndSubscriptions: number;
    retainedProfit: number;
  };
  reportingModel: {
    selectedRange: {
      grossBettingPnl: number;
      promotionalWins?: number;
      realisedPnl?: number;
      grossBettingPnlAggregate: FinancialAggregateResult;
      cashAdjustments: number;
      retainedProfit: number;
      retainedProfitAggregate: FinancialAggregateResult;
      openCurrentValue: number;
      settledFinalValue: number;
    };
    formalReports: {
      weeklyPeriods: number;
      monthlyPeriods: number;
      yearlyPeriods: number;
      latestWeeklyLabel: string;
      latestMonthlyLabel: string;
      latestYearlyLabel: string;
      latestWeeklyRetainedProfit: number;
      latestMonthlyRetainedProfit: number;
      latestYearlyRetainedProfit: number;
    };
  };
  accountHealth: AccountHealthItem[];
  expiringFreeBets: FreeBetSummaryRecord[];
  recentActivity: ActivityItem[];
  recentBalanceSnapshots: BalanceSnapshotSummaryRecord[];
  moduleBreakdown: ModuleBreakdownRow[];
  bookmakerBreakdown: BookmakerBreakdownRow[];
  weeklyReports: ReportRow[];
  monthlyReports: ReportRow[];
  yearlyReports: ReportRow[];
};

export type FinancialReadinessIssue = {
  module: "sportsbook-bets" | "free-bets" | "casino-offers" | "each-way-extra-places";
  recordId: string;
  kind: "pnl" | "liability";
  field: string;
  reason: string;
};

const cashAdjustmentTypesForDashboard = new Set([
  "Deduction",
  "Subscription",
  "TopUp",
  "Withdrawal",
]);
const accountHealthStatuses = new Set(["Active", "Bonus Restricted", "Limited"]);
const defaultMugFrequencyDays = 14;
const defaultFreeBetExpiryAlertWindowDays = 3;
const costAdjustmentTypes = new Set(["Deduction", "Subscription", "Costs"]);
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
});

function ordinalSuffix(day: number): string {
  const remainder = day % 100;
  if (remainder >= 11 && remainder <= 13) {
    return "th";
  }
  switch (day % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

function formatHumanDate(value: Date, includeTime: boolean): string {
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(value);
  const month = new Intl.DateTimeFormat("en-GB", { month: "long" }).format(value);
  const date = `${weekday} ${value.getDate()}${ordinalSuffix(value.getDate())} ${month} ${value.getFullYear()}`;
  if (!includeTime || (value.getHours() === 0 && value.getMinutes() === 0)) {
    return date;
  }
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(value);
  return `${date}, ${time}`;
}

function parseMoney(value: string | null | undefined): number {
  if (!value) {
    return 0;
  }

  const normalized = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(normalized) ? normalized : 0;
}

// Required authoritative read outputs: absent/invalid is unavailable, never a zero subtotal.
// This leaves optional calculator inputs and all record/type/date membership unchanged.
export function readSummaryMoney(value: string | null | undefined): number {
  if (value == null || value.trim() === "") return NaN;
  const parsed = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? parsed : NaN;
}

export type SportsbookFinancialReadiness = {
  realisedPnlKnown: boolean;
  scenarioRecalculationReady: boolean;
  currentFinancialReady: boolean | null;
};

function sportsbookAuthoritativeValue(row: SportsbookSummaryRecord): number {
  const value = [row.reporting_value, row.final_net_pnl, row.projected_current_pnl]
    .find((item) => item != null && item.trim() !== "");
  return readSummaryMoney(value);
}

/**
 * Keep accepted historical results separate from the ability to reconstruct
 * their Back/Lay scenarios. Imported history can have authoritative realised
 * P&L while an unavailable historic commission prevents recalculation.
 */
export function sportsbookFinancialReadiness(
  row: SportsbookSummaryRecord,
): SportsbookFinancialReadiness {
  const membership = financialMembership("sportsbook", row);
  const authoritativeValue = sportsbookAuthoritativeValue(row);
  const scenarioRecalculationReady = row.calculation_state === "resolved";
  const currentFinancialReady = membership === "COMMITTED"
    ? scenarioRecalculationReady && Number.isFinite(authoritativeValue)
    : null;
  return {
    realisedPnlKnown: membership === "REALISED" && Number.isFinite(authoritativeValue),
    scenarioRecalculationReady,
    currentFinancialReady,
  };
}

function sportsbookDisplayValue(row: SportsbookSummaryRecord): number {
  const authority = sportsbookAuthoritativeValue(row);
  if (financialMembership("sportsbook", row) === "REALISED") {
    return authority;
  }
  if (row.calculation_state === "review_required") return NaN;
  return authority;
}

export function freeBetDisplayValue(row: FreeBetSummaryRecord): number {
  const value = [row.reporting_value, row.final_net_pnl, row.projected_current_pnl]
    .find((item) => item != null && item.trim() !== "");
  if (value != null) return Number.isFinite(Number(value)) ? Number(value) : NaN;
  // Unknown is not zero. Empty drafts retain their governed zero reference;
  // historical reasoned overrides remain known.
  return row.calculation_state === "review_required"
    || row.status === "Placed" || row.status === "Settled" ? NaN : 0;
}

function eachWayExtraPlaceDisplayValue(row: EachWayExtraPlaceSummaryRecord): number {
  return readSummaryMoney([row.final_value, row.current_value].find((value) => value != null && value.trim() !== ""));
}

export type FormalReportRecord = {
  id: string;
  module: "sportsbook-bets" | "free-bets" | "casino-offers" | "each-way-extra-places" | "cash-adjustments" | "ftp-prizes";
  label: string;
  date: Date;
  weekKey: string;
  value: number;
  component: "sportsbookPnl" | "freeBetPnl" | "casinoPnl" | "eachWayExtraPlacePnl" | "promotionalWins" | "withdrawals" | "costs" | "funding";
};

// One projection feeds both the formal tables and their source-record drilldown.
// It deliberately preserves the workbook's dates and current-value inclusion.
export function buildFormalReportRecords(dataset: TrackerSummaryDataset): FormalReportRecord[] {
  const records: FormalReportRecord[] = [];
  const add = (id: string, module: FormalReportRecord["module"], label: string,
    rawDate: string, value: number, component: FormalReportRecord["component"]) => {
    const date = parseDateInput(rawDate);
    if (date) records.push({ id, module, label, date, weekKey: getWeekKey(toPeriodDate(date)), value, component });
  };
  for (const row of dataset.sportsbookBets) {
    if (isFinanciallyRecognised("sportsbook", row)) add(row.sportsbook_bet_id, "sportsbook-bets",
      row.event_name || row.offer_name || "Sportsbook activity", row.date_settled, sportsbookDisplayValue(row), "sportsbookPnl");
  }
  for (const row of dataset.freeBets) {
    if (isFinanciallyRecognised("free-bet", row)) add(row.free_bet_id, "free-bets",
      row.event_name || "Free Bet", row.date_settled, freeBetDisplayValue(row), "freeBetPnl");
  }
  for (const row of dataset.casinoOffers) {
    if (isFinanciallyRecognised("casino", row)) add(row.casino_offer_id, "casino-offers",
      row.offer_name || "Casino activity", row.date_settling, readSummaryMoney(row.resolved_net_pnl), "casinoPnl");
  }
  for (const row of dataset.eachWayExtraPlaces ?? []) {
    if (isFinanciallyRecognised("extra-place", row)) add(row.each_way_extra_place_id, "each-way-extra-places",
      row.runner || row.race || "Extra Place activity", row.placed_at, eachWayExtraPlaceDisplayValue(row), "eachWayExtraPlacePnl");
  }
  for (const row of dataset.cashAdjustments) add(row.cash_adjustment_id, "cash-adjustments",
    row.description || row.adjustment_type, row.adjustment_date, readSummaryMoney(row.signed_amount),
    row.adjustment_type === "Withdrawal" ? "withdrawals" : costAdjustmentTypes.has(row.adjustment_type) ? "costs" : "funding");
  for (const row of dataset.ftpPrizes ?? []) {
    if (row.prize_type === "withdrawable_cash" && row.credit_status === "credited" && row.credit_date && row.amount) {
      add(row.prize_id, "ftp-prizes", row.game_round, row.credit_date,
        readSummaryMoney(row.amount), "promotionalWins");
    }
  }
  for (const row of dataset.ftpPrizeReversals ?? []) {
    add(row.prize_id, "ftp-prizes", `${row.game_round} · clawback`, row.reversal_date,
      -readSummaryMoney(row.amount), "promotionalWins");
  }
  return records;
}

function parseDateInput(value: string | null | undefined): Date | null {
  if (!value?.trim()) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function startOfDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function endOfDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 23, 59, 59, 999);
}

function addDays(value: Date, days: number): Date {
  const next = new Date(value);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfWeekMonday(value: Date): Date {
  return addDays(startOfDay(value), 1 - ((value.getDay() + 6) % 7 + 1));
}

function endOfWeekSunday(value: Date): Date {
  return endOfDay(addDays(startOfWeekMonday(value), 6));
}

function startOfMonth(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), 1);
}

function endOfMonth(value: Date): Date {
  return endOfDay(new Date(value.getFullYear(), value.getMonth() + 1, 0));
}

function toPeriodDate(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function toLocalDateKey(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(
    value.getDate()
  ).padStart(2, "0")}`;
}

function dateWithinRange(value: Date | null, range: ResolvedDateRange): boolean {
  if (!value) {
    return false;
  }
  return value >= range.start && value <= range.end;
}

export function formatMoney(value: number): string {
  return formatFinancialValue(value);
}

export function formatDisplayDate(value: string): string {
  const parsed = parseDateInput(value);
  if (!parsed) {
    return "Unscheduled";
  }
  return dateFormatter.format(parsed);
}

export function formatHumanDisplayDate(value: string, includeTime = false): string {
  const parsed = parseDateInput(value);
  if (!parsed) {
    return "Unscheduled";
  }
  return formatHumanDate(parsed, includeTime);
}

function formatCompactRangeDate(value: Date): string {
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" }).format(value);
  const month = new Intl.DateTimeFormat("en-GB", { month: "short" }).format(value);
  const day = value.getDate();
  return `${weekday} ${day}${ordinalSuffix(day)} ${month}`;
}

export function formatResolvedDateRange(range: ResolvedDateRange): string {
  return `${formatCompactRangeDate(range.start)} to ${formatCompactRangeDate(range.end)}`;
}

export function formatResolvedDateRangeContext(
  range: ResolvedDateRange,
  label = "Tracker range"
): string {
  return `${label}: ${range.preset} • ${formatResolvedDateRange(range)}`;
}

export function getDatePresetOptions(): DatePreset[] {
  return [
    "Today",
    "Yesterday",
    "This Week",
    "Week (Mon-Sun)",
    "Last Week",
    "Past 7 Days",
    "Past 8 Days",
    "Fortnight",
    "This Month",
    "Last Month",
    "This Year",
    "All Dates",
    "Custom",
  ];
}

export function resolveDateRange({
  preset,
  today,
  rangeBackDays,
  rangeForwardDays,
  customStart,
  customEnd,
}: {
  preset: DatePreset;
  today?: Date;
  rangeBackDays?: number;
  rangeForwardDays?: number;
  customStart?: string;
  customEnd?: string;
}): ResolvedDateRange {
  const baseToday = startOfDay(today ?? new Date());
  const backDays = Number.isFinite(rangeBackDays) ? Math.max(0, rangeBackDays ?? 0) : 0;
  const forwardDays = Number.isFinite(rangeForwardDays)
    ? Math.max(0, rangeForwardDays ?? 0)
    : 0;
  let baseStart = baseToday;
  let baseEnd = endOfDay(baseToday);

  switch (preset) {
    case "Today":
      break;
    case "Yesterday":
      baseStart = addDays(baseToday, -1);
      baseEnd = endOfDay(baseStart);
      break;
    case "This Week":
    case "Week (Mon-Sun)":
      baseStart = startOfWeekMonday(baseToday);
      baseEnd = preset === "This Week" ? endOfDay(baseToday) : endOfWeekSunday(baseToday);
      break;
    case "Last Week": {
      const thisWeekStart = startOfWeekMonday(baseToday);
      baseStart = addDays(thisWeekStart, -7);
      baseEnd = endOfDay(addDays(thisWeekStart, -1));
      break;
    }
    case "Past 7 Days":
      baseStart = addDays(baseToday, -6);
      baseEnd = endOfDay(baseToday);
      break;
    case "Past 8 Days":
      baseStart = addDays(baseToday, -7);
      baseEnd = endOfDay(baseToday);
      break;
    case "Fortnight":
      baseStart = addDays(baseToday, -13);
      baseEnd = endOfDay(baseToday);
      break;
    case "This Month":
      baseStart = startOfMonth(baseToday);
      baseEnd = endOfMonth(baseToday);
      break;
    case "Last Month": {
      const lastMonthDate = new Date(baseToday.getFullYear(), baseToday.getMonth() - 1, 1);
      baseStart = startOfMonth(lastMonthDate);
      baseEnd = endOfMonth(lastMonthDate);
      break;
    }
    case "This Year":
      baseStart = new Date(baseToday.getFullYear(), 0, 1);
      baseEnd = endOfDay(new Date(baseToday.getFullYear(), 11, 31));
      break;
    case "All Dates":
      baseStart = new Date(2000, 0, 1);
      baseEnd = endOfDay(new Date(2100, 11, 31));
      break;
    case "Custom":
      baseStart = startOfDay(parseDateInput(customStart) ?? baseToday);
      baseEnd = endOfDay(parseDateInput(customEnd) ?? baseStart);
      break;
  }

  return {
    preset,
    start: addDays(baseStart, -backDays),
    end: endOfDay(addDays(baseEnd, forwardDays)),
    rangeBackDays: backDays,
    rangeForwardDays: forwardDays,
    customStart,
    customEnd,
  };
}

function buildReportAccumulator() {
  return {
    sportsbookPnl: 0,
    freeBetPnl: 0,
    casinoPnl: 0,
    eachWayExtraPlacePnl: 0,
    promotionalWins: 0,
    totalPnl: 0,
    withdrawals: 0,
    costs: 0,
    retainedProfit: 0,
  };
}

function getWeekKey(value: Date): string {
  return toLocalDateKey(startOfWeekMonday(value));
}

export function formalReportWeekKey(value: string | null | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = parseDateInput(value + "T12:00:00");
  return parsed && toLocalDateKey(parsed) === value ? getWeekKey(parsed) : null;
}

function getWeekLabel(value: Date): string {
  return `Week commencing; ${formatHumanDate(startOfWeekMonday(value), false)}`;
}

function getMonthKey(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}`;
}

function getMonthLabel(value: Date): string {
  return monthFormatter.format(value);
}

function getYearKey(value: Date): string {
  return String(value.getFullYear());
}

function getYearLabel(value: Date): string {
  return String(value.getFullYear());
}

function pushOrAdd(
  store: Map<string, ReportRow>,
  key: string,
  label: string,
  updater: (row: ReportRow) => void
) {
  const existing =
    store.get(key) ??
    ({
      periodKey: key,
      periodLabel: label,
      ...buildReportAccumulator(),
    } satisfies ReportRow);

  updater(existing);
  existing.totalPnl =
    existing.sportsbookPnl +
    existing.freeBetPnl +
    existing.casinoPnl +
    existing.eachWayExtraPlacePnl + (existing.promotionalWins ?? 0);
  existing.retainedProfit = existing.totalPnl + existing.withdrawals + existing.costs;
  store.set(key, existing);
}

function sortReportRows(rows: ReportRow[]): ReportRow[] {
  return [...rows].sort((left, right) => right.periodKey.localeCompare(left.periodKey));
}

function sortBookmakerRows(rows: BookmakerBreakdownRow[]): BookmakerBreakdownRow[] {
  return [...rows].sort(
    (left, right) => right.totalPnl - left.totalPnl || left.bookmaker.localeCompare(right.bookmaker)
  );
}

function firstRetainedProfit(rows: ReportRow[]): number {
  return rows[0]?.retainedProfit ?? 0;
}

function firstPeriodLabel(rows: ReportRow[]): string {
  return rows[0]?.periodLabel ?? "No periods yet";
}

export function summarizeTrackerData(
  dataset: TrackerSummaryDataset,
  resolvedDateRange: ResolvedDateRange,
  today?: Date,
  settings?: TrackerSummarySettings
): TrackerSummaryResult {
  const asOf = today ?? new Date();
  const mugBetFrequencyDays =
    Number.isFinite(settings?.mugBetFrequencyDays) && (settings?.mugBetFrequencyDays ?? 0) > 0
      ? Number(settings?.mugBetFrequencyDays)
      : defaultMugFrequencyDays;
  const freeBetExpiryAlertWindowDays =
    Number.isFinite(settings?.freeBetExpiryAlertWindowDays) &&
    (settings?.freeBetExpiryAlertWindowDays ?? -1) >= 0
      ? Number(settings?.freeBetExpiryAlertWindowDays)
      : defaultFreeBetExpiryAlertWindowDays;
  const expiryAlertCutoff = endOfDay(addDays(startOfDay(asOf), freeBetExpiryAlertWindowDays));
  // Modern archive operations clear counts_in_cash_total as well as the two
  // lifecycle fields. Imported legacy rows can retain a stale true flag, so
  // the lifecycle authority must still prevent an archived Account from
  // contaminating current cash readiness.
  const includedAccounts=dataset.accounts.filter(row=>
    row.counts_in_cash_total
    && row.status !== "Archived"
    && row.lifecycle_status !== "Archived"
  );
  const hasPersistedCashAuthority = dataset.currentCashSnapshot !== undefined;
  const persistedCash = hasPersistedCashAuthority
    ? sumAccountMoney([{
        account_id: "profile-current-cash",
        account: "Profile current cash",
        current_balance: dataset.currentCashSnapshot ?? "",
        pending_withdrawal_amount: "",
      }], "current_balance")
    : null;
  const cash = includedAccounts.length === 0 && persistedCash
    ? { ...persistedCash, issues: [] }
    : sumAccountMoney(includedAccounts,"current_balance");
  const emptyCategoryCash = includedAccounts.length === 0 && persistedCash
    ? { ...persistedCash, issues: [] }
    : null;
  const bookieCash=emptyCategoryCash ?? sumAccountMoney(includedAccounts.filter(row=>row.type==="Bookie"),"current_balance");
  const exchangeCash=emptyCategoryCash ?? sumAccountMoney(includedAccounts.filter(row=>row.type==="Exchange"),"current_balance");
  const bankCash=emptyCategoryCash ?? sumAccountMoney(includedAccounts.filter(row=>row.type==="Bank"),"current_balance");
  const bookieBalance=bookieCash.value;
  const exchangeBalance=exchangeCash.value;
  const bankBalance=bankCash.value;
  const pending=sumAccountMoney(includedAccounts,"pending_withdrawal_amount");
  const pendingWithdrawals=pending.value;

  const sportsbookInRange = dataset.sportsbookBets.filter((row) =>
    dateWithinRange(parseDateInput(row.date_settled) ?? parseDateInput(row.created_at), resolvedDateRange)
  );
  const freeBetsInRange = dataset.freeBets.filter((row) =>
    dateWithinRange(
      parseDateInput(row.date_settled) ??
        parseDateInput(row.expiry_datetime) ??
        parseDateInput(row.created_at),
      resolvedDateRange
    )
  );
  const casinoInRange = dataset.casinoOffers.filter((row) =>
    dateWithinRange(
      parseDateInput(row.date_settling) ??
        parseDateInput(row.date_started) ??
        parseDateInput(row.expiry_datetime),
      resolvedDateRange
    )
  );
  const cashAdjustmentsInRange = dataset.cashAdjustments.filter((row) =>
    dateWithinRange(parseDateInput(row.adjustment_date), resolvedDateRange)
  );
  const eachWayExtraPlacesInRange = (dataset.eachWayExtraPlaces ?? []).filter((row) =>
    dateWithinRange(parseDateInput(row.placed_at), resolvedDateRange)
  );
  const creditedPrizesInRange = (dataset.ftpPrizes ?? []).filter((row) =>
    row.prize_type === "withdrawable_cash" && row.credit_status === "credited" &&
    !!row.credit_date && !!row.amount &&
    dateWithinRange(parseDateInput(row.credit_date), resolvedDateRange)
  );
  const reversedPrizesInRange = (dataset.ftpPrizeReversals ?? []).filter((row) =>
    dateWithinRange(parseDateInput(row.reversal_date), resolvedDateRange)
  );
  const promotionalWins = creditedPrizesInRange.reduce((total, row) => total + readSummaryMoney(row.amount), 0)
    - reversedPrizesInRange.reduce((total, row) => total + readSummaryMoney(row.amount), 0);
  const recentBalanceSnapshots = (dataset.balanceSnapshots ?? [])
    .filter((row) => dateWithinRange(parseDateInput(row.snapshot_at), resolvedDateRange))
    .sort((left, right) => right.snapshot_at.localeCompare(left.snapshot_at))
    .slice(0, 20);

  const recognisedSportsbook = sportsbookInRange.filter((row) =>
    isFinanciallyRecognised("sportsbook", row)
  );
  const recognisedFreeBets = freeBetsInRange.filter((row) =>
    isFinanciallyRecognised("free-bet", row)
  );
  const recognisedCasino = casinoInRange.filter((row) =>
    isFinanciallyRecognised("casino", row)
  );
  const recognisedEachWayExtraPlaces = eachWayExtraPlacesInRange.filter((row) =>
    isFinanciallyRecognised("extra-place", row)
  );
  const openSportsbook = sportsbookInRange.filter((row) =>
    isCommittedExposure("sportsbook", row)
  );
  const openFreeBets = freeBetsInRange.filter((row) =>
    isCommittedExposure("free-bet", row)
  );
  const openCasino = casinoInRange.filter((row) =>
    isCommittedExposure("casino", row)
  );
  const openEachWayExtraPlaces = eachWayExtraPlacesInRange.filter((row) =>
    isCommittedExposure("extra-place", row)
  );

  const sportsbookReportingValue = recognisedSportsbook.reduce(
    (sum, row) => sum + sportsbookDisplayValue(row),
    0
  );
  const describeSportsbookIssue = (row: SportsbookSummaryRecord) =>
    `${row.sportsbook_bet_id} · ${row.event_name || row.bookmaker}: ${row.calculation_notes?.join("; ") || "financial inputs require correction"}`;
  const sportsbookCommittedFinancialIssues = recognisedSportsbook
    .filter((row) => financialMembership("sportsbook", row) === "COMMITTED")
    .filter((row) => !Number.isFinite(sportsbookDisplayValue(row)))
    .map(describeSportsbookIssue);
  const sportsbookHistoricalFinancialIssues = recognisedSportsbook
    .filter((row) => financialMembership("sportsbook", row) === "REALISED")
    .filter((row) => !Number.isFinite(sportsbookDisplayValue(row)))
    .map(describeSportsbookIssue);
  const sportsbookFinancialIssues = [
    ...sportsbookCommittedFinancialIssues,
    ...sportsbookHistoricalFinancialIssues,
  ];
  const sportsbookOpenCurrentValue = openSportsbook
    .reduce((sum, row) => sum + (row.calculation_state === "review_required" ? NaN : readSummaryMoney(row.projected_current_pnl)), 0);
  const sportsbookSettledFinalValue = sportsbookInRange
    .filter((row) => financialMembership("sportsbook", row) === "REALISED")
    .reduce((sum, row) => sum + sportsbookDisplayValue(row), 0);
  const freeBetReportingValue = recognisedFreeBets.reduce(
    (sum, row) => sum + freeBetDisplayValue(row),
    0
  );
  const freeBetFinancialIssues = recognisedFreeBets.filter((row) => !Number.isFinite(freeBetDisplayValue(row)))
    .map((row) => `${row.free_bet_id} · ${row.event_name || row.bookmaker}: ${row.calculation_notes?.join("; ") || "financial inputs require correction"}`);
  const freeBetOpenCurrentValue = openFreeBets
    .reduce((sum, row) => sum + (Number.isFinite(freeBetDisplayValue(row)) ? parseMoney(row.projected_current_pnl) : NaN), 0);
  const freeBetSettledFinalValue = freeBetsInRange
    .filter((row) => financialMembership("free-bet", row) === "REALISED")
    .reduce((sum, row) => sum + (Number.isFinite(freeBetDisplayValue(row)) ? parseMoney(row.final_net_pnl) : NaN), 0);
  const casinoReportingValue = recognisedCasino.reduce(
    (sum, row) => sum + readSummaryMoney(row.resolved_net_pnl),
    0
  );
  const casinoSettledFinalValue = casinoInRange
    .filter((row) => financialMembership("casino", row) === "REALISED")
    .reduce((sum, row) => sum + readSummaryMoney(row.resolved_net_pnl), 0);
  const eachWayExtraPlaceReportingValue = recognisedEachWayExtraPlaces.reduce(
    (sum, row) => sum + eachWayExtraPlaceDisplayValue(row),
    0
  );
  const eachWayExtraPlaceOpenCurrentValue = openEachWayExtraPlaces
    .reduce((sum, row) => sum + readSummaryMoney(row.current_value), 0);
  const eachWayExtraPlaceSettledFinalValue = eachWayExtraPlacesInRange
    .filter((row) => financialMembership("extra-place", row) === "REALISED")
    .reduce((sum, row) => sum + readSummaryMoney(row.final_value), 0);
  const selectedRangeCashAdjustments = cashAdjustmentsInRange
    .filter((row) => cashAdjustmentTypesForDashboard.has(row.adjustment_type))
    .reduce((sum, row) => sum + readSummaryMoney(row.signed_amount), 0);

  const overdueBets =
    openSportsbook.filter((row) => row.is_overdue).length +
    openFreeBets.filter((row) => row.is_overdue).length +
    openCasino.filter((row) => row.is_overdue).length;

  const partLaidBets =
    dataset.sportsbookBets.filter(
      (row) =>
        isCommittedExposure("sportsbook", row) &&
        row.lay_status === "Part Laid" &&
        dateWithinRange(parseDateInput(row.date_settled), resolvedDateRange)
    ).length +
    dataset.freeBets.filter(
      (row) =>
        isCommittedExposure("free-bet", row) &&
        row.lay_status === "Part Laid" &&
        dateWithinRange(parseDateInput(row.date_settled), resolvedDateRange)
    ).length;

  const currentLiability =
    openSportsbook.reduce((sum, row) => sum + readSummaryMoney(row.multi_lay_actual?.exchange_exposure ?? row.calculated_liability_1), 0) +
    openFreeBets.reduce((sum, row) => sum + readSummaryMoney(row.calculated_liability_1), 0) +
    openEachWayExtraPlaces.reduce(
      (sum, row) => sum + readSummaryMoney(row.win_liability) + readSummaryMoney(row.place_liability),
      0
    );
  const financialReadinessIssues: FinancialReadinessIssue[] = [
    ...recognisedSportsbook.flatMap((row) => !Number.isFinite(sportsbookDisplayValue(row)) ? [{
      module: "sportsbook-bets" as const,
      recordId: row.sportsbook_bet_id,
      kind: "pnl" as const,
      field: row.calculation_state === "review_required" ? "calculation inputs" : "reporting value",
      reason: row.calculation_notes?.join("; ") || "Required Sportsbook financial inputs need review.",
    }] : []),
    ...recognisedFreeBets.flatMap((row) => !Number.isFinite(freeBetDisplayValue(row)) ? [{
      module: "free-bets" as const,
      recordId: row.free_bet_id,
      kind: "pnl" as const,
      field: "reporting value",
      reason: row.calculation_notes?.join("; ") || "Required Free Bet financial inputs need review.",
    }] : []),
    ...recognisedCasino.flatMap((row) => !Number.isFinite(readSummaryMoney(row.resolved_net_pnl)) ? [{
      module: "casino-offers" as const,
      recordId: row.casino_offer_id,
      kind: "pnl" as const,
      field: "resolved net P&L",
      reason: "Resolved Casino P&L is missing or invalid.",
    }] : []),
    ...recognisedEachWayExtraPlaces.flatMap((row) => !Number.isFinite(eachWayExtraPlaceDisplayValue(row)) ? [{
      module: "each-way-extra-places" as const,
      recordId: row.each_way_extra_place_id,
      kind: "pnl" as const,
      field: "current/final value",
      reason: "Extra Place current and final values are unavailable.",
    }] : []),
    ...openSportsbook.flatMap((row) => !Number.isFinite(readSummaryMoney(
      row.multi_lay_actual?.exchange_exposure ?? row.calculated_liability_1
    )) ? [{
      module: "sportsbook-bets" as const,
      recordId: row.sportsbook_bet_id,
      kind: "liability" as const,
      field: row.multi_lay_actual?.exchange_exposure == null ? "calculated liability" : "exchange exposure",
      reason: "This open or prospecting Sportsbook row has no governed liability value.",
    }] : []),
    ...openFreeBets.flatMap((row) => !Number.isFinite(readSummaryMoney(row.calculated_liability_1)) ? [{
      module: "free-bets" as const,
      recordId: row.free_bet_id,
      kind: "liability" as const,
      field: "calculated liability",
      reason: "This open Free Bet has no governed liability value.",
    }] : []),
    ...openEachWayExtraPlaces.flatMap((row) => (
      !Number.isFinite(readSummaryMoney(row.win_liability)) ||
      !Number.isFinite(readSummaryMoney(row.place_liability))
    ) ? [{
      module: "each-way-extra-places" as const,
      recordId: row.each_way_extra_place_id,
      kind: "liability" as const,
      field: "win/place liability",
      reason: "This placed Extra Place row has incomplete liability values.",
    }] : []),
  ];

  const topUps = cashAdjustmentsInRange
    .filter((row) => row.adjustment_type === "TopUp")
    .reduce((sum, row) => sum + readSummaryMoney(row.signed_amount), 0);
  const deposits = cashAdjustmentsInRange
    .filter((row) => row.adjustment_type === "Deposit")
    .reduce((sum, row) => sum + readSummaryMoney(row.signed_amount), 0);
  const withdrawals = cashAdjustmentsInRange
    .filter((row) => row.adjustment_type === "Withdrawal")
    .reduce((sum, row) => sum + readSummaryMoney(row.signed_amount), 0);
  const deductionsAndSubscriptions = cashAdjustmentsInRange
    .filter((row) => costAdjustmentTypes.has(row.adjustment_type))
    .reduce((sum, row) => sum + readSummaryMoney(row.signed_amount), 0);

  const expiringFreeBets = freeBetsInRange
    .filter(
      (row) =>
        ["Prospecting", "Available", "Not Yet Awarded"].includes(row.status) &&
        row.result === "Pending" &&
        !!parseDateInput(row.expiry_datetime)
    )
    .sort((left, right) => left.expiry_datetime.localeCompare(right.expiry_datetime))
    .filter((row) => {
      const expiryDate = parseDateInput(row.expiry_datetime);
      return expiryDate ? expiryDate >= asOf && expiryDate <= expiryAlertCutoff : false;
    })
    .slice(0, 8);

  const recentActivity: ActivityItem[] = [
    ...sportsbookInRange.map((row) => ({
      id: row.sportsbook_bet_id,
      module: "sportsbook" as const,
      label: row.event_name || row.sportsbook_bet_id,
      bookmakerOrAccount: row.bookmaker,
      status: `${row.status} / ${row.result}`,
      date: row.date_settled,
      value: sportsbookDisplayValue(row),
    })),
    ...freeBetsInRange.map((row) => ({
      id: row.free_bet_id,
      module: "free-bet" as const,
      label: row.event_name || row.free_bet_id,
      bookmakerOrAccount: row.bookmaker,
      status: `${row.status} / ${row.result}`,
      date: row.date_settled,
      value: freeBetDisplayValue(row),
    })),
    ...casinoInRange.map((row) => ({
      id: row.casino_offer_id,
      module: "casino" as const,
      label: row.offer_name || row.casino_offer_id,
      bookmakerOrAccount: row.bookmaker,
      status: `${row.status} / ${row.result}`,
      date: row.date_settling,
      value: readSummaryMoney(row.resolved_net_pnl),
    })),
    ...cashAdjustmentsInRange.map((row) => ({
      id: row.cash_adjustment_id,
      module: "cash-adjustment" as const,
      label: row.description || row.adjustment_type,
      bookmakerOrAccount: row.linked_account || "Cash adjustment",
      status: `${row.adjustment_type} / ${row.direction}`,
      date: row.adjustment_date,
      value: readSummaryMoney(row.signed_amount),
    })),
    ...eachWayExtraPlacesInRange.map((row) => ({
      id: row.each_way_extra_place_id,
      module: "each-way-extra-place" as const,
      label: row.runner || row.each_way_extra_place_id,
      bookmakerOrAccount: row.bookmaker || "Extra Place",
      status: `${row.status} / ${row.result}`,
      date: row.placed_at,
      value: eachWayExtraPlaceDisplayValue(row),
    })),
  ]
    .filter((row) => !!parseDateInput(row.date))
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, 12);
  const latestActivityDate = recentActivity[0]?.date ?? "";

  const accountHealth = dataset.accounts
    .filter((row) => row.type === "Bookie" && accountHealthStatuses.has(row.status))
    .map((account) => {
      const matchingRows = dataset.sportsbookBets
        .filter((row) => row.bookmaker === account.account)
        .sort((left, right) => right.date_settled.localeCompare(left.date_settled));

      const nonMugRows = matchingRows.filter((row) => row.offer_type !== "Mug Bet");
      const mugRows = matchingRows.filter((row) => row.offer_type === "Mug Bet");
      const lastOfferRow = nonMugRows[0];
      const lastMugRow = mugRows[0];

      let daysSinceMugBet = "Never";
      let suggestedAction = "To confirm";
      if (lastMugRow?.date_settled) {
        const mugDate = parseDateInput(lastMugRow.date_settled);
        if (mugDate) {
          const wholeDays = Math.floor(
            (startOfDay(asOf).getTime() - startOfDay(mugDate).getTime()) / 86_400_000
          );
          daysSinceMugBet = String(Math.max(wholeDays, 0));
          suggestedAction = wholeDays >= mugBetFrequencyDays ? "Place Mug Bet" : "No action";
        }
      } else {
        suggestedAction = "Review mug cadence";
      }

      return {
        accountId: account.account_id,
        accountName: account.account,
        accountStatus: account.status,
        lastOfferActivityAt: lastOfferRow?.date_settled ?? "",
        lastMugBetAt: lastMugRow?.date_settled ?? "",
        daysSinceMugBet,
        suggestedAction,
        lastOfferType: lastOfferRow?.offer_type ?? "",
        lastOfferName: lastOfferRow?.offer_name || lastOfferRow?.event_name || "",
        lastOfferResult: lastOfferRow?.result ?? "",
      };
    })
    .sort((left, right) => left.accountName.localeCompare(right.accountName));

  const accountsNeedingMugReview = accountHealth.filter((row) =>
    ["Place Mug Bet", "Review mug cadence"].includes(row.suggestedAction)
  ).length;
  const placeMugBetCount = accountHealth.filter(
    (row) => row.suggestedAction === "Place Mug Bet"
  ).length;
  const reviewMugCadenceCount = accountHealth.filter(
    (row) => row.suggestedAction === "Review mug cadence"
  ).length;
  const noActionCount = accountHealth.filter((row) => row.suggestedAction === "No action").length;

  const weeklyMap = new Map<string, ReportRow>();
  const monthlyMap = new Map<string, ReportRow>();
  const yearlyMap = new Map<string, ReportRow>();

  for (const record of buildFormalReportRecords(dataset)) {
    const periodDate = toPeriodDate(record.date);
    const apply = (reportRow: ReportRow) => {
      // Funding can establish a report period but never becomes betting/retained P&L.
      if (record.component !== "funding") reportRow[record.component] += record.value;
    };
    pushOrAdd(weeklyMap, getWeekKey(periodDate), getWeekLabel(periodDate), apply);
    pushOrAdd(monthlyMap, getMonthKey(periodDate), getMonthLabel(periodDate), apply);
    pushOrAdd(yearlyMap, getYearKey(periodDate), getYearLabel(periodDate), apply);
  }

  const weeklyReports = sortReportRows([...weeklyMap.values()]);
  const monthlyReports = sortReportRows([...monthlyMap.values()]);
  const yearlyReports = sortReportRows([...yearlyMap.values()]);
  const sportsbookReportingAggregate = aggregateFinancialValues(
    recognisedSportsbook.map(sportsbookDisplayValue),
  );
  const freeBetReportingAggregate = aggregateFinancialValues(
    recognisedFreeBets.map(freeBetDisplayValue),
  );
  const casinoReportingAggregate = aggregateFinancialValues(
    recognisedCasino.map((row) => readSummaryMoney(row.resolved_net_pnl)),
  );
  const extraPlaceReportingAggregate = aggregateFinancialValues(
    recognisedEachWayExtraPlaces.map(eachWayExtraPlaceDisplayValue),
  );
  const cashAdjustmentReportingAggregate = aggregateFinancialValues(
    cashAdjustmentsInRange.map((row) => readSummaryMoney(row.signed_amount)),
  );
  const promotionalWinsAggregate = aggregateFinancialValues(
    [...creditedPrizesInRange.map((row) => readSummaryMoney(row.amount)),
      ...reversedPrizesInRange.map((row) => -readSummaryMoney(row.amount))],
  );
  const moduleBreakdown: ModuleBreakdownRow[] = [
    {
      moduleKey: "sportsbook",
      label: "Sportsbook",
      rowCount: sportsbookInRange.length,
      reportingValue: sportsbookReportingValue,
      reportingAggregate: sportsbookReportingAggregate,
    },
    {
      moduleKey: "free-bets",
      label: "Free Bets",
      rowCount: freeBetsInRange.length,
      reportingValue: freeBetReportingValue,
      reportingAggregate: freeBetReportingAggregate,
    },
    {
      moduleKey: "casino",
      label: "Casino",
      rowCount: casinoInRange.length,
      reportingValue: casinoReportingValue,
      reportingAggregate: casinoReportingAggregate,
    },
    {
      moduleKey: "cash-adjustments",
      label: "Cash Adjustments",
      rowCount: cashAdjustmentsInRange.length,
      reportingValue: selectedRangeCashAdjustments,
      reportingAggregate: cashAdjustmentReportingAggregate,
    },
    {
      moduleKey: "each-way-extra-places",
      label: "Extra Place",
      rowCount: eachWayExtraPlacesInRange.length,
      reportingValue: eachWayExtraPlaceReportingValue,
      reportingAggregate: extraPlaceReportingAggregate,
    },
    ...(dataset.ftpPrizes ? [{
      moduleKey: "promotional-wins" as const,
      label: "Promotional wins",
      rowCount: creditedPrizesInRange.length + reversedPrizesInRange.length,
      reportingValue: promotionalWins,
      reportingAggregate: promotionalWinsAggregate,
    }] : []),
  ];
  const bookmakerMap = new Map<string, BookmakerBreakdownRow>();
  const bookmakerRow = (bookmaker: string) =>
    bookmakerMap.get(bookmaker) ?? {
      bookmaker,
      sportsbookPnl: 0,
      freeBetPnl: 0,
      casinoPnl: 0,
      eachWayExtraPlacePnl: 0,
      promotionalWins: 0,
      totalPnl: 0,
      openRowCount: 0,
      sportsbookOpenRowCount: 0,
      freeBetOpenRowCount: 0,
      casinoOpenRowCount: 0,
      extraPlaceOpenRowCount: 0,
    };

  for (const row of sportsbookInRange) {
    const next = bookmakerRow(row.bookmaker);
    if (isFinanciallyRecognised("sportsbook", row)) {
      next.sportsbookPnl += sportsbookDisplayValue(row);
    }
    next.totalPnl = next.sportsbookPnl + next.freeBetPnl + next.casinoPnl + next.eachWayExtraPlacePnl;
    if (isCommittedExposure("sportsbook", row)) {
      next.openRowCount += 1;
      next.sportsbookOpenRowCount += 1;
    }
    bookmakerMap.set(row.bookmaker, next);
  }

  for (const row of freeBetsInRange) {
    const next = bookmakerRow(row.bookmaker);
    if (isFinanciallyRecognised("free-bet", row)) {
      next.freeBetPnl += freeBetDisplayValue(row);
    }
    next.totalPnl = next.sportsbookPnl + next.freeBetPnl + next.casinoPnl + next.eachWayExtraPlacePnl;
    if (isCommittedExposure("free-bet", row)) {
      next.openRowCount += 1;
      next.freeBetOpenRowCount += 1;
    }
    bookmakerMap.set(row.bookmaker, next);
  }

  for (const row of casinoInRange) {
    const next = bookmakerRow(row.bookmaker);
    if (isFinanciallyRecognised("casino", row)) {
      next.casinoPnl += readSummaryMoney(row.resolved_net_pnl);
    }
    next.totalPnl = next.sportsbookPnl + next.freeBetPnl + next.casinoPnl + next.eachWayExtraPlacePnl;
    if (isCommittedExposure("casino", row)) {
      next.openRowCount += 1;
      next.casinoOpenRowCount += 1;
    }
    bookmakerMap.set(row.bookmaker, next);
  }

  for (const row of eachWayExtraPlacesInRange) {
    const next = bookmakerRow(row.bookmaker);
    if (isFinanciallyRecognised("extra-place", row)) {
      next.eachWayExtraPlacePnl += eachWayExtraPlaceDisplayValue(row);
    }
    next.totalPnl = next.sportsbookPnl + next.freeBetPnl + next.casinoPnl + next.eachWayExtraPlacePnl;
    if (isCommittedExposure("extra-place", row)) {
      next.openRowCount += 1;
      next.extraPlaceOpenRowCount += 1;
    }
    bookmakerMap.set(row.bookmaker, next);
  }

  for (const row of creditedPrizesInRange) {
    const next = bookmakerRow(row.bookmaker);
    next.promotionalWins = (next.promotionalWins ?? 0) + readSummaryMoney(row.amount);
    next.totalPnl = next.sportsbookPnl + next.freeBetPnl + next.casinoPnl +
      next.eachWayExtraPlacePnl + next.promotionalWins;
    bookmakerMap.set(row.bookmaker, next);
  }
  for (const row of reversedPrizesInRange) {
    const next = bookmakerRow(row.bookmaker);
    next.promotionalWins = (next.promotionalWins ?? 0) - readSummaryMoney(row.amount);
    next.totalPnl = next.sportsbookPnl + next.freeBetPnl + next.casinoPnl +
      next.eachWayExtraPlacePnl + next.promotionalWins;
    bookmakerMap.set(row.bookmaker, next);
  }

  const bookmakerBreakdown = sortBookmakerRows([...bookmakerMap.values()]);
  const retainedProfit =
    sportsbookReportingValue +
    freeBetReportingValue +
    casinoReportingValue +
    eachWayExtraPlaceReportingValue +
    promotionalWins +
    withdrawals +
    deductionsAndSubscriptions;
  const grossBettingPnlAggregate = combineFinancialAggregates([
    sportsbookReportingAggregate,
    freeBetReportingAggregate,
    casinoReportingAggregate,
    extraPlaceReportingAggregate,
  ]);
  const retainedProfitAggregate = combineFinancialAggregates([
    grossBettingPnlAggregate,
    promotionalWinsAggregate,
    aggregateFinancialValues(
      cashAdjustmentsInRange
        .filter((row) => row.adjustment_type === "Withdrawal" || costAdjustmentTypes.has(row.adjustment_type))
        .map((row) => readSummaryMoney(row.signed_amount)),
    ),
  ]);

  return {
    resolvedDateRange,
    financialReadinessIssues,
    freeBetFinancialIssues,
    sportsbookFinancialIssues,
    sportsbookCommittedFinancialIssues,
    sportsbookHistoricalFinancialIssues,
    accountQuickView: {
      bookieBalance,
      exchangeBalance,
      bankBalance,
      pendingWithdrawals,
      cashSnapshot: cash.value,
      moneyIssues: [...cash.issues,...pending.issues],
      knownCashSubtotal: cash.knownSubtotal,
      bookieKnownBalance: bookieCash.knownSubtotal,
      exchangeKnownBalance: exchangeCash.knownSubtotal,
      bankKnownBalance: bankCash.knownSubtotal,
    },
    profitQuickView: {
      sportsbook: {
        count: sportsbookInRange.length,
        reportingValue: sportsbookReportingValue,
        currentValue: sportsbookOpenCurrentValue,
        finalValue: sportsbookSettledFinalValue,
      },
      freeBets: {
        count: freeBetsInRange.length,
        reportingValue: freeBetReportingValue,
        currentValue: freeBetOpenCurrentValue,
        finalValue: freeBetSettledFinalValue,
      },
      casino: {
        count: casinoInRange.length,
        reportingValue: casinoReportingValue,
        currentValue: 0,
        finalValue: casinoSettledFinalValue,
      },
      eachWayExtraPlaces: {
        count: eachWayExtraPlacesInRange.length,
        reportingValue: eachWayExtraPlaceReportingValue,
        currentValue: eachWayExtraPlaceOpenCurrentValue,
        finalValue: eachWayExtraPlaceSettledFinalValue,
      },
      openCurrentValue:
        sportsbookOpenCurrentValue + freeBetOpenCurrentValue + eachWayExtraPlaceOpenCurrentValue,
      settledFinalValue:
        sportsbookSettledFinalValue + freeBetSettledFinalValue + casinoSettledFinalValue + eachWayExtraPlaceSettledFinalValue,
      overallPnl: sportsbookReportingValue + freeBetReportingValue + casinoReportingValue + eachWayExtraPlaceReportingValue + promotionalWins,
      promotionalWins,
    },
    betsQuickView: {
      openBets: openSportsbook.length + openFreeBets.length + openCasino.length + openEachWayExtraPlaces.length,
      overdueBets,
      partLaidBets,
      currentLiability,
      selectedRangeCashAdjustments,
      expiringFreeBetCount: expiringFreeBets.length,
      accountsNeedingMugReview,
    },
    accountHealthQuickView: {
      placeMugBetCount,
      reviewMugCadenceCount,
      noActionCount,
    },
    activityQuickView: {
      sportsbookCount: sportsbookInRange.length,
      freeBetCount: freeBetsInRange.length,
      casinoCount: casinoInRange.length,
      eachWayExtraPlaceCount: eachWayExtraPlacesInRange.length,
      cashAdjustmentCount: cashAdjustmentsInRange.length,
      latestActivityDate,
    },
    cashAdjustmentBreakdown: {
      topUps,
      deposits,
      withdrawals,
      deductionsAndSubscriptions,
      retainedProfit,
    },
    reportingModel: {
      selectedRange: {
        grossBettingPnl: sportsbookReportingValue + freeBetReportingValue + casinoReportingValue + eachWayExtraPlaceReportingValue,
        promotionalWins,
        realisedPnl: sportsbookReportingValue + freeBetReportingValue + casinoReportingValue + eachWayExtraPlaceReportingValue + promotionalWins,
        grossBettingPnlAggregate,
        cashAdjustments: selectedRangeCashAdjustments,
        retainedProfit,
        retainedProfitAggregate,
        openCurrentValue: sportsbookOpenCurrentValue + freeBetOpenCurrentValue + eachWayExtraPlaceOpenCurrentValue,
        settledFinalValue:
          sportsbookSettledFinalValue + freeBetSettledFinalValue + casinoSettledFinalValue + eachWayExtraPlaceSettledFinalValue,
      },
      formalReports: {
        weeklyPeriods: weeklyReports.length,
        monthlyPeriods: monthlyReports.length,
        yearlyPeriods: yearlyReports.length,
        latestWeeklyLabel: firstPeriodLabel(weeklyReports),
        latestMonthlyLabel: firstPeriodLabel(monthlyReports),
        latestYearlyLabel: firstPeriodLabel(yearlyReports),
        latestWeeklyRetainedProfit: firstRetainedProfit(weeklyReports),
        latestMonthlyRetainedProfit: firstRetainedProfit(monthlyReports),
        latestYearlyRetainedProfit: firstRetainedProfit(yearlyReports),
      },
    },
    accountHealth,
    expiringFreeBets,
    recentActivity,
    recentBalanceSnapshots,
    moduleBreakdown,
    bookmakerBreakdown,
    weeklyReports,
    monthlyReports,
    yearlyReports,
  };
}
