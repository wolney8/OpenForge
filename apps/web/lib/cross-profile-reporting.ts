import type {
  BookmakerBreakdownRow,
  ModuleBreakdownRow,
  ReportRow,
  TrackerSummaryResult,
} from "./tracker-summary";
import type { OperationalActionCounts } from "./operational-actions";
import { sumAccountMoney, type AccountMoneyIssue } from "./account-money";
import { combineFinancialAggregates, type FinancialAggregateResult } from "./financial-aggregate";

export type ProfileReportingInput = {
  profileId: string;
  displayName: string;
  profileCode: string;
  status: string;
  summary: TrackerSummaryResult;
  actionable?: OperationalActionCounts;
  trueOpenPositionCount?: number;
};

export type ProfileComparisonRow = {
  profileId: string;
  displayName: string;
  profileCode: string;
  status: string;
  grossBettingPnl: number;
  promotionalWins: number;
  realisedPnl: number;
  grossBettingPnlAggregate: FinancialAggregateResult;
  retainedProfit: number;
  retainedProfitAggregate: FinancialAggregateResult;
  cashSnapshot: number;
  openCurrentValue: number;
  settledFinalValue: number;
  openBets: number;
  overdueBets: number;
  sportsbookActionCount: number;
  freeBetActionCount: number;
  casinoActionCount: number;
  extraPlaceActionCount: number;
  expiringFreeBetCount: number;
  currentLiability: number;
  bettingActivityCount: number;
};

export type CrossProfileReportingResult = {
  freeBetFinancialIssues?: string[];
  sportsbookFinancialIssues?: string[];
  sportsbookCommittedFinancialIssues?: string[];
  sportsbookHistoricalFinancialIssues?: string[];
  cashIssues?: AccountMoneyIssue[];
  knownCashSubtotal: number;
  incompleteCashAccountCount: number;
  selectedRangeFinancials: {
    grossBettingPnl: FinancialAggregateResult;
    realisedPnl: FinancialAggregateResult;
    retainedProfit: FinancialAggregateResult;
  };
  profileRows: ProfileComparisonRow[];
  totals: Omit<
    ProfileComparisonRow,
    "profileId" | "displayName" | "profileCode" | "status" | "grossBettingPnlAggregate" | "retainedProfitAggregate"
  >;
  moduleBreakdown: ModuleBreakdownRow[];
  bookmakerBreakdown: BookmakerBreakdownRow[];
  weeklyReports: ReportRow[];
  monthlyReports: ReportRow[];
  yearlyReports: ReportRow[];
};

function emptyReportRow(periodKey: string, periodLabel: string): ReportRow {
  return {
    periodKey,
    periodLabel,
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

function aggregateReportRows(rows: ReportRow[]): ReportRow[] {
  const periods = new Map<string, ReportRow>();

  for (const row of rows) {
    const aggregate = periods.get(row.periodKey) ?? emptyReportRow(row.periodKey, row.periodLabel);
    aggregate.sportsbookPnl += row.sportsbookPnl;
    aggregate.freeBetPnl += row.freeBetPnl;
    aggregate.casinoPnl += row.casinoPnl;
    aggregate.eachWayExtraPlacePnl += row.eachWayExtraPlacePnl;
    aggregate.promotionalWins = (aggregate.promotionalWins ?? 0) + (row.promotionalWins ?? 0);
    aggregate.withdrawals += row.withdrawals;
    aggregate.costs += row.costs;
    aggregate.totalPnl =
      aggregate.sportsbookPnl + aggregate.freeBetPnl + aggregate.casinoPnl + aggregate.eachWayExtraPlacePnl + (aggregate.promotionalWins ?? 0);
    aggregate.retainedProfit = aggregate.totalPnl + aggregate.withdrawals + aggregate.costs;
    periods.set(row.periodKey, aggregate);
  }

  return [...periods.values()].sort((left, right) =>
    right.periodKey.localeCompare(left.periodKey)
  );
}

export function aggregateCrossProfileReporting(
  profiles: ProfileReportingInput[]
): CrossProfileReportingResult {
  const cashIssues=profiles.flatMap(p=>(p.summary.accountQuickView.moneyIssues??[]).map(issue=>({
    ...issue,
    profileId:p.profileId,
    accountName:`${p.displayName} · ${issue.accountName}`,
  })));
  const knownCashSubtotal = profiles.reduce((total, profile) => {
    const raw = profile.summary.accountQuickView.knownCashSubtotal;
    if (raw?.trim()) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) return total + parsed;
    }
    return Number.isFinite(profile.summary.accountQuickView.cashSnapshot)
      ? total + profile.summary.accountQuickView.cashSnapshot
      : total;
  }, 0);
  const incompleteCashAccountCount = new Set(
    cashIssues
      .filter((issue) => issue.field === "current_balance")
      .map((issue) => `${issue.profileId ?? "profile"}:${issue.accountId}`)
  ).size;
  // Current lifecycle status is display/scope metadata, not a historical-report exclusion.
  const profileRows = profiles.map(({ profileId, displayName, profileCode, status, summary, actionable, trueOpenPositionCount }) => {
    const actionCounts = actionable ?? { sportsbook: 0, freeBets: 0, casinoOffers: 0, extraPlaces: 0 };
    return {
      profileId,
      displayName,
      profileCode,
      status,
      grossBettingPnl: summary.reportingModel.selectedRange.grossBettingPnl,
      promotionalWins: summary.reportingModel.selectedRange.promotionalWins ?? 0,
      realisedPnl: summary.reportingModel.selectedRange.realisedPnl ?? summary.reportingModel.selectedRange.grossBettingPnl,
      grossBettingPnlAggregate: summary.reportingModel.selectedRange.grossBettingPnlAggregate,
      retainedProfit: summary.reportingModel.selectedRange.retainedProfit,
      retainedProfitAggregate: summary.reportingModel.selectedRange.retainedProfitAggregate,
      cashSnapshot: summary.accountQuickView.cashSnapshot,
      openCurrentValue: summary.reportingModel.selectedRange.openCurrentValue,
      settledFinalValue: summary.reportingModel.selectedRange.settledFinalValue,
      openBets: trueOpenPositionCount ?? summary.betsQuickView.openBets,
      overdueBets: summary.betsQuickView.overdueBets,
      sportsbookActionCount: actionCounts.sportsbook,
      freeBetActionCount: actionCounts.freeBets,
      casinoActionCount: actionCounts.casinoOffers,
      extraPlaceActionCount: actionCounts.extraPlaces,
      expiringFreeBetCount: summary.betsQuickView.expiringFreeBetCount,
      currentLiability: summary.betsQuickView.currentLiability,
      bettingActivityCount: summary.activityQuickView.sportsbookCount + summary.activityQuickView.freeBetCount + summary.activityQuickView.casinoCount + summary.activityQuickView.eachWayExtraPlaceCount,
    };
  });

  const totals = profileRows.reduce(
    (aggregate, row) => ({
      grossBettingPnl: aggregate.grossBettingPnl + row.grossBettingPnl,
      promotionalWins: aggregate.promotionalWins + row.promotionalWins,
      realisedPnl: aggregate.realisedPnl + row.realisedPnl,
      retainedProfit: aggregate.retainedProfit + row.retainedProfit,
      cashSnapshot: aggregate.cashSnapshot + row.cashSnapshot,
      openCurrentValue: aggregate.openCurrentValue + row.openCurrentValue,
      settledFinalValue: aggregate.settledFinalValue + row.settledFinalValue,
      openBets: aggregate.openBets + row.openBets,
      overdueBets: aggregate.overdueBets + row.overdueBets,
      sportsbookActionCount: aggregate.sportsbookActionCount + row.sportsbookActionCount,
      freeBetActionCount: aggregate.freeBetActionCount + row.freeBetActionCount,
      casinoActionCount: aggregate.casinoActionCount + row.casinoActionCount,
      extraPlaceActionCount: aggregate.extraPlaceActionCount + row.extraPlaceActionCount,
      expiringFreeBetCount: aggregate.expiringFreeBetCount + row.expiringFreeBetCount,
      currentLiability: aggregate.currentLiability + row.currentLiability,
      bettingActivityCount: aggregate.bettingActivityCount + row.bettingActivityCount,
    }),
    {
      grossBettingPnl: 0,
      promotionalWins: 0,
      realisedPnl: 0,
      retainedProfit: 0,
      cashSnapshot: 0,
      openCurrentValue: 0,
      settledFinalValue: 0,
      openBets: 0,
      overdueBets: 0,
      sportsbookActionCount: 0,
      freeBetActionCount: 0,
      casinoActionCount: 0,
      extraPlaceActionCount: 0,
      expiringFreeBetCount: 0,
      currentLiability: 0,
      bettingActivityCount: 0,
    }
  );

  const moduleMap = new Map<string, ModuleBreakdownRow>();
  const selectedRangeFinancials = {
    grossBettingPnl: combineFinancialAggregates(
      profiles.map((profile) => profile.summary.reportingModel.selectedRange.grossBettingPnlAggregate),
    ),
    realisedPnl: combineFinancialAggregates(
      profiles.flatMap((profile) => [
        profile.summary.reportingModel.selectedRange.grossBettingPnlAggregate,
        { knownValue: profile.summary.reportingModel.selectedRange.promotionalWins ?? 0,
          knownCount: 1, unknownCount: 0, isComplete: true },
      ]),
    ),
    retainedProfit: combineFinancialAggregates(
      profiles.map((profile) => profile.summary.reportingModel.selectedRange.retainedProfitAggregate),
    ),
  };
  totals.cashSnapshot=sumAccountMoney(profileRows.map(row=>({account_id:row.profileId,account:row.displayName,current_balance:String(row.cashSnapshot),pending_withdrawal_amount:"0.00"})),"current_balance").value;
  const bookmakerMap = new Map<string, BookmakerBreakdownRow>();

  for (const profile of profiles) {
    for (const row of profile.summary.moduleBreakdown) {
      const aggregate = moduleMap.get(row.moduleKey) ?? {
        moduleKey: row.moduleKey,
        label: row.label,
        rowCount: 0,
        reportingValue: 0,
        reportingAggregate: { knownValue: 0, knownCount: 0, unknownCount: 0, isComplete: true },
      };
      aggregate.rowCount += row.rowCount;
      aggregate.reportingValue += row.reportingValue;
      aggregate.reportingAggregate = combineFinancialAggregates([
        aggregate.reportingAggregate,
        row.reportingAggregate,
      ]);
      moduleMap.set(row.moduleKey, aggregate);
    }

    for (const row of profile.summary.bookmakerBreakdown) {
      const aggregate = bookmakerMap.get(row.bookmaker) ?? {
        bookmaker: row.bookmaker,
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
      aggregate.sportsbookPnl += row.sportsbookPnl;
      aggregate.freeBetPnl += row.freeBetPnl;
      aggregate.casinoPnl += row.casinoPnl;
      aggregate.eachWayExtraPlacePnl += row.eachWayExtraPlacePnl;
      aggregate.promotionalWins = (aggregate.promotionalWins ?? 0) + (row.promotionalWins ?? 0);
      aggregate.totalPnl =
        aggregate.sportsbookPnl + aggregate.freeBetPnl + aggregate.casinoPnl + aggregate.eachWayExtraPlacePnl + aggregate.promotionalWins;
      aggregate.openRowCount += row.openRowCount;
      aggregate.sportsbookOpenRowCount += row.sportsbookOpenRowCount;
      aggregate.freeBetOpenRowCount += row.freeBetOpenRowCount;
      aggregate.casinoOpenRowCount += row.casinoOpenRowCount;
      aggregate.extraPlaceOpenRowCount += row.extraPlaceOpenRowCount;
      bookmakerMap.set(row.bookmaker, aggregate);
    }
  }

  return {
    profileRows,
    freeBetFinancialIssues: profiles.flatMap((profile) => (profile.summary.freeBetFinancialIssues ?? []).map((issue) => `${profile.displayName} · ${issue}`)),
    sportsbookFinancialIssues: profiles.flatMap((profile) => (profile.summary.sportsbookFinancialIssues ?? []).map((issue) => `${profile.displayName} · ${issue}`)),
    sportsbookCommittedFinancialIssues: profiles.flatMap((profile) => (profile.summary.sportsbookCommittedFinancialIssues ?? []).map((issue) => `${profile.displayName} · ${issue}`)),
    sportsbookHistoricalFinancialIssues: profiles.flatMap((profile) => (profile.summary.sportsbookHistoricalFinancialIssues ?? []).map((issue) => `${profile.displayName} · ${issue}`)),
    cashIssues,
    knownCashSubtotal,
    incompleteCashAccountCount,
    selectedRangeFinancials,
    totals,
    moduleBreakdown: [...moduleMap.values()],
    bookmakerBreakdown: [...bookmakerMap.values()].sort(
      (left, right) => right.totalPnl - left.totalPnl
    ),
    weeklyReports: aggregateReportRows(profiles.flatMap((profile) => profile.summary.weeklyReports)),
    monthlyReports: aggregateReportRows(
      profiles.flatMap((profile) => profile.summary.monthlyReports)
    ),
    yearlyReports: aggregateReportRows(
      profiles.flatMap((profile) => profile.summary.yearlyReports)
    ),
  };
}
