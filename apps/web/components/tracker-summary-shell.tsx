"use client";
import { AccountMoneyStatus } from "@/components/account-money-status";
import { FinancialIssueStatus } from "@/components/financial-issue-status";

import Link from "next/link";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReportExplorer } from "@/components/report-explorer";
import { DesignPositionMetrics } from "@/components/design-position-presentation";
import { PeriodPnlReport } from "@/components/period-pnl-report";
import { apiBaseUrl } from "@/lib/api";
import { AccessScopeBadge } from "@/components/access-scope-badge";
import {
  BookmakerIdentity,
  catalogueIdForBookmaker,
  useBookmakerCatalogue,
} from "@/components/bookmaker-identity";
import { FinancialValue, FinancialValueReplayGroup, FinancialValueReplayRow } from "@/components/financial-value";
import { FinancialReadValue } from "@/components/financial-read-value";
import { BettingPnlReadValue } from "@/components/betting-pnl-read-value";
import { CurrentAccountCash } from "@/components/current-account-cash";
import { LedgerLoadingIndicator } from "@/components/ledger-loading-indicator";
import { PortfolioDashboardView } from "@/components/portfolio-dashboard-view";
import { TrackerRangeCard } from "@/components/tracker-range-card";
import {
  readCachedJson,
  TRACKER_STALE_WHILE_REFRESH_MS,
} from "@/lib/client-json-cache";
import { fetchTrackerSummarySources } from "@/lib/tracker-summary-sources";
import {
  summarizeFeePeriods,
  type FeePeriodApiRecord,
} from "@/lib/fee-period-summary";
import { saveTrackerDatePreset } from "@/lib/tracker-settings-client";
import { buildOperationalLedgerHref } from "@/lib/operational-actions";
import { isCommittedExposure } from "@/lib/exposure-membership";
import {
  formatHumanDisplayDate,
  formatResolvedDateRange,
  formatResolvedDateRangeContext,
  resolveDateRange,
  summarizeTrackerData,
  readSummaryMoney,
  type AccountSummaryRecord,
  type BalanceSnapshotSummaryRecord,
  type CashAdjustmentSummaryRecord,
  type CasinoSummaryRecord,
  type EachWayExtraPlaceSummaryRecord,
  type FreeBetSummaryRecord,
  type FtpPrizeSummaryRecord,
  type FtpPrizeReversalSummaryRecord,
  type DatePreset,
  type SportsbookSummaryRecord,
  type TrackerSummaryDataset,
} from "@/lib/tracker-summary";

type SummaryVariant = "dashboard" | "profit-tracker" | "reports";

type TrackerSummaryShellProps = {
  profileId: string;
  profileTitle?: string;
  variant: SummaryVariant;
  visualV2?: boolean;
};

type TrackerSettingsRecord = {
  profile_id: string;
  active_date_preset: DatePreset;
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
  dashboard_view_mode?: string;
  weekly_profit_target?: string;
  monthly_profit_target?: string;
  annual_profit_target?: string;
};

function readErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function isWithinResolvedRange(value: string, start: Date, end: Date) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && timestamp >= start.getTime() && timestamp <= end.getTime();
}

function getActivityModuleLabel(module: string) {
  switch (module) {
    case "sportsbook":
      return "Sportsbook";
    case "free-bet":
      return "Free Bet";
    case "casino":
      return "Casino";
    case "each-way-extra-place":
      return "Extra Place";
    case "cash-adjustment":
      return "Cash Adjustment";
    default:
      return module;
  }
}

function getActivityLedgerHref(profileId: string, module: string, reference: string) {
  const route =
    module === "sportsbook"
      ? "sportsbook-bets"
      : module === "free-bet"
        ? "free-bets"
        : module === "casino"
          ? "casino-offers"
          : module === "each-way-extra-place"
            ? "each-way-extra-places"
          : "cash-adjustments";
  return `/profiles/${profileId}/tracker/${route}?search=${encodeURIComponent(reference)}`;
}

function getVariantTitle(variant: SummaryVariant, profileTitle?: string) {
  switch (variant) {
    case "dashboard":
      return profileTitle ? `${profileTitle} Operations` : "Profile Operations";
    case "profit-tracker":
      return "Dashboard / Profit Tracker";
    case "reports":
      return "Reports";
  }
}

function renderReportTable({
  title,
  rows,
}: {
  title: string;
  rows: Array<{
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
  }>;
}) {
  return (
    <section className="content-panel stack">
      <div className="panel-header">
        <h2>{title}</h2>
      </div>
      <div className="table-shell">
        <table>
          <thead>
            <tr>
              <th scope="col">Period</th>
              <th className="align-end" scope="col">Sportsbook</th>
              <th className="align-end" scope="col">Free Bets</th>
              <th className="align-end" scope="col">Casino</th>
              <th className="align-end" scope="col">Extra Place</th>
              <th className="align-end" scope="col">Promotional wins</th>
              <th className="align-end" scope="col">Total P&amp;L</th>
              <th className="align-end" scope="col">Withdrawals</th>
              <th className="align-end" scope="col">Costs</th>
              <th className="align-end" scope="col">Retained Profit</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10}>No rows currently resolve into this report period.</td>
              </tr>
            ) : (
              rows.slice(0, 12).map((row) => (
                <FinancialValueReplayRow key={row.periodKey}>
                  <td>{row.periodLabel}</td>
                  <td className="align-end"><FinancialValue value={row.sportsbookPnl} /></td>
                  <td className="align-end"><FinancialValue value={row.freeBetPnl} /></td>
                  <td className="align-end"><FinancialValue value={row.casinoPnl} /></td>
                  <td className="align-end"><FinancialValue value={row.eachWayExtraPlacePnl} /></td>
                  <td className="align-end"><FinancialValue value={row.promotionalWins ?? 0} /></td>
                  <td className="align-end"><FinancialValue value={row.totalPnl} /></td>
                  <td className="align-end"><FinancialValue value={row.withdrawals} /></td>
                  <td className="align-end"><FinancialValue value={row.costs} /></td>
                  <td className="align-end"><FinancialValue value={row.retainedProfit} /></td>
                </FinancialValueReplayRow>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function renderBreakdownTable({
  title,
  headers,
  rows,
  sectionId,
}: {
  title: string;
  headers: string[];
  rows: ReactNode;
  sectionId?: string;
}) {
  return (
    <section className="content-panel stack" id={sectionId}>
      <div className="panel-header">
        <h2>{title}</h2>
      </div>
      <div className="table-shell">
        <table>
          <thead>
            <tr>
              {headers.map((header) => (
                <th
                  className={
                    /p&l|value|rows|open/i.test(header) ? "align-end" : undefined
                  }
                  key={header}
                  scope="col"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
    </section>
  );
}

function renderAttentionTable({
  title,
  headers,
  emptyText,
  emptyColSpan,
  rows,
  sectionId,
}: {
  title: string;
  headers: string[];
  emptyText: string;
  emptyColSpan: number;
  rows: ReactNode;
  sectionId?: string;
}) {
  return renderBreakdownTable({
    title,
    headers,
    sectionId,
    rows: rows ?? (
      <tr>
        <td colSpan={emptyColSpan}>{emptyText}</td>
      </tr>
    ),
  });
}

export function TrackerSummaryShell({ profileId, profileTitle, variant, visualV2 = false }: TrackerSummaryShellProps) {
  const { catalogue: bookmakerCatalogue, providerIdsByName } = useBookmakerCatalogue(profileId);
  const [data, setData] = useState<TrackerSummaryDataset | null>(null);
  const [feePeriods, setFeePeriods] = useState<FeePeriodApiRecord[]>([]);
  const [settings, setSettings] = useState<TrackerSettingsRecord | null>(null);
  const [isTrackerRangeSaving, setIsTrackerRangeSaving] = useState(false);
  const [pendingTrackerRange, setPendingTrackerRange] = useState<DatePreset | null>(null);
  const [trackerRangeError, setTrackerRangeError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loadRevision, setLoadRevision] = useState(0);
  const trackerRangeMutationInFlight = useRef(false);
  const loadRequestIdRef = useRef(0);
  const loadControllerRef = useRef<AbortController | null>(null);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    const requestId = ++loadRequestIdRef.current;
    const isCurrentRequest = () => requestId === loadRequestIdRef.current && !signal?.aborted;
    const urls = {
      accounts: `${apiBaseUrl}/profiles/${profileId}/accounts`,
      sportsbookBets: `${apiBaseUrl}/profiles/${profileId}/sportsbook-bets`,
      freeBets: `${apiBaseUrl}/profiles/${profileId}/free-bets`,
      casinoOffers: `${apiBaseUrl}/profiles/${profileId}/casino-offers`,
      cashAdjustments: `${apiBaseUrl}/profiles/${profileId}/cash-adjustments`,
      ftpPrizes: `${apiBaseUrl}/profiles/${profileId}/ftp-prizes`,
      eachWayExtraPlaces: `${apiBaseUrl}/profiles/${profileId}/each-way-extra-places`,
      balanceSnapshots: `${apiBaseUrl}/profiles/${profileId}/balance-snapshots`,
      feePeriods: `${apiBaseUrl}/profiles/${profileId}/fee-periods`,
      trackerSettings: `${apiBaseUrl}/profiles/${profileId}/tracker-settings`,
    };
    const cachedSettings = readCachedJson<TrackerSettingsRecord>(
      urls.trackerSettings,
      TRACKER_STALE_WHILE_REFRESH_MS
    );
    const cachedData = {
      accounts: readCachedJson<AccountSummaryRecord[]>(
        urls.accounts,
        TRACKER_STALE_WHILE_REFRESH_MS
      ),
      sportsbookBets: readCachedJson<SportsbookSummaryRecord[]>(
        urls.sportsbookBets,
        TRACKER_STALE_WHILE_REFRESH_MS
      ),
      freeBets: readCachedJson<FreeBetSummaryRecord[]>(
        urls.freeBets,
        TRACKER_STALE_WHILE_REFRESH_MS
      ),
      casinoOffers: readCachedJson<CasinoSummaryRecord[]>(
        urls.casinoOffers,
        TRACKER_STALE_WHILE_REFRESH_MS
      ),
      cashAdjustments: readCachedJson<CashAdjustmentSummaryRecord[]>(
        urls.cashAdjustments,
        TRACKER_STALE_WHILE_REFRESH_MS
      ),
      ftpPrizes: readCachedJson<FtpPrizeSummaryRecord[]>(
        urls.ftpPrizes,
        TRACKER_STALE_WHILE_REFRESH_MS
      ),
      ftpPrizeReversals: readCachedJson<FtpPrizeReversalSummaryRecord[]>(
        `${apiBaseUrl}/profiles/${profileId}/ftp-prize-reversals`,
        TRACKER_STALE_WHILE_REFRESH_MS
      ),
      eachWayExtraPlaces: readCachedJson<EachWayExtraPlaceSummaryRecord[]>(
        urls.eachWayExtraPlaces,
        TRACKER_STALE_WHILE_REFRESH_MS
      ),
      balanceSnapshots: readCachedJson<BalanceSnapshotSummaryRecord[]>(
        urls.balanceSnapshots,
        TRACKER_STALE_WHILE_REFRESH_MS
      ),
      feePeriods: readCachedJson<FeePeriodApiRecord[]>(
        urls.feePeriods,
        TRACKER_STALE_WHILE_REFRESH_MS
      ),
    };

    if (
      cachedSettings &&
      cachedData.accounts &&
      cachedData.sportsbookBets &&
      cachedData.freeBets &&
      cachedData.casinoOffers &&
      cachedData.cashAdjustments &&
      (process.env.NEXT_PUBLIC_OPENFORGE_FTP_PRIZES_ENABLED !== "true" || (cachedData.ftpPrizes && cachedData.ftpPrizeReversals)) &&
      cachedData.eachWayExtraPlaces &&
      cachedData.balanceSnapshots &&
      cachedData.feePeriods
    ) {
      if (isCurrentRequest()) {
        setSettings(cachedSettings);
        setData({
          accounts: cachedData.accounts,
          sportsbookBets: cachedData.sportsbookBets,
          freeBets: cachedData.freeBets,
          casinoOffers: cachedData.casinoOffers,
          cashAdjustments: cachedData.cashAdjustments,
          ftpPrizes: cachedData.ftpPrizes ?? undefined,
          ftpPrizeReversals: cachedData.ftpPrizeReversals ?? undefined,
          eachWayExtraPlaces: cachedData.eachWayExtraPlaces,
          balanceSnapshots: cachedData.balanceSnapshots,
        });
        setFeePeriods(cachedData.feePeriods);
      }
    }

    const sources = await fetchTrackerSummarySources(profileId, { signal });
    if (!isCurrentRequest()) return;
    setSettings(sources.trackerSettings as TrackerSettingsRecord);
    setFeePeriods(sources.feePeriods);
    setData({
      accounts: sources.accounts,
      sportsbookBets: sources.sportsbookBets,
      freeBets: sources.freeBets,
      casinoOffers: sources.casinoOffers,
      cashAdjustments: sources.cashAdjustments,
      ftpPrizes: sources.ftpPrizes,
      ftpPrizeReversals: sources.ftpPrizeReversals,
      eachWayExtraPlaces: sources.eachWayExtraPlaces,
      balanceSnapshots: sources.balanceSnapshots,
    });
  }, [profileId]);

  useEffect(() => {
    const controller = new AbortController();
    loadControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => {
      void loadData(controller.signal)
        .then(() => {
          if (!controller.signal.aborted) setErrorMessage("");
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setErrorMessage(readErrorMessage(error, "Unable to load tracker summaries"));
          }
        });
    }, 0);

    return () => {
      controller.abort();
      loadRequestIdRef.current += 1;
      window.clearTimeout(timeoutId);
    };
  }, [loadData, loadRevision]);

  useEffect(() => {
    if (!errorMessage) {
      return;
    }

    const retry = () => setLoadRevision((current) => current + 1);
    const intervalId = window.setInterval(retry, 10_000);
    window.addEventListener("focus", retry);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", retry);
    };
  }, [errorMessage]);

  const resolvedRange = useMemo(
    () => {
      const trackerSettings = settings;
      return trackerSettings
        ? resolveDateRange({
            preset: trackerSettings.active_date_preset,
            customStart: trackerSettings.custom_start_date,
            customEnd: trackerSettings.custom_end_date,
            rangeBackDays: trackerSettings.range_back_days,
            rangeForwardDays: trackerSettings.range_forward_days,
          })
        : resolveDateRange({
            preset: "Week (Mon-Sun)",
          });
    },
    [settings]
  );

  const displayedRange = useMemo(() => {
    const trackerSettings = settings;
    return trackerSettings
      ? resolveDateRange({
          preset: pendingTrackerRange ?? trackerSettings.active_date_preset,
          customStart: trackerSettings.custom_start_date,
          customEnd: trackerSettings.custom_end_date,
          rangeBackDays: trackerSettings.range_back_days,
          rangeForwardDays: trackerSettings.range_forward_days,
        })
      : resolvedRange;
  }, [pendingTrackerRange, resolvedRange, settings]);

  const updateTrackerDatePreset = useCallback(
    async (preset: DatePreset) => {
      if (
        trackerRangeMutationInFlight.current ||
        !settings ||
        settings.active_date_preset === preset
      ) {
        return;
      }
      // A complete snapshot is range-independent. The old refresh must not
      // overwrite the saved period or republish stale settings to the cache.
      loadRequestIdRef.current += 1;
      loadControllerRef.current?.abort();
      trackerRangeMutationInFlight.current = true;
      setPendingTrackerRange(preset);
      setIsTrackerRangeSaving(true);
      setTrackerRangeError("");
      try {
        const savedSettings = await saveTrackerDatePreset(profileId, settings, preset);
        setSettings(savedSettings);
      } catch (error) {
        setTrackerRangeError(readErrorMessage(error, "Unable to save tracker range."));
      } finally {
        setPendingTrackerRange(null);
        setIsTrackerRangeSaving(false);
        trackerRangeMutationInFlight.current = false;
      }
    },
    [profileId, settings]
  );

  const summary = useMemo(() => {
    if (!data || errorMessage) {
      return null;
    }
    return summarizeTrackerData(data, resolvedRange, undefined, {
      mugBetFrequencyDays: settings?.mug_bet_frequency_days,
      freeBetExpiryAlertWindowDays: settings?.free_bet_expiry_alert_window_days,
      useGlobalDateRangeToggle: settings?.use_global_date_range_toggle,
    });
  }, [
    data,
    errorMessage,
    resolvedRange,
    settings?.free_bet_expiry_alert_window_days,
    settings?.mug_bet_frequency_days,
    settings?.use_global_date_range_toggle,
  ]);

  const selectedRangeReadState = errorMessage
    ? "error"
    : isTrackerRangeSaving || !summary
      ? "loading"
      : "ready";

  const feePosition = useMemo(
    () => summarizeFeePeriods(feePeriods, resolvedRange.start, resolvedRange.end),
    [feePeriods, resolvedRange.end, resolvedRange.start]
  );

  const openAttentionRows = useMemo(() => {
    if (!data) {
      return [];
    }

    return [
      ...data.sportsbookBets
        .filter(
          (row) =>
            isCommittedExposure("sportsbook", row) &&
            !row.is_overdue &&
            isWithinResolvedRange(row.date_settled, resolvedRange.start, resolvedRange.end)
        )
        .map((row) => ({
          key: `sportsbook-${row.sportsbook_bet_id}`,
          module: "sportsbook",
          reference: row.event_name || row.offer_name || row.sportsbook_bet_id,
          owner: row.bookmaker,
          status: `${row.status} / ${row.lay_status}`,
          dueDate: row.date_settled,
          value: row.reporting_value,
        })),
      ...data.freeBets
        .filter(
          (row) =>
            isCommittedExposure("free-bet", row) &&
            !row.is_overdue &&
            isWithinResolvedRange(row.date_settled, resolvedRange.start, resolvedRange.end)
        )
        .map((row) => ({
          key: `free-bet-${row.free_bet_id}`,
          module: "free-bet",
          reference: row.event_name || row.free_bet_id,
          owner: row.bookmaker,
          status: `${row.status} / ${row.lay_status}`,
          dueDate: row.expiry_datetime || row.date_settled,
          value: row.reporting_value,
        })),
      ...data.casinoOffers
        .filter(
          (row) =>
            isCommittedExposure("casino", row) &&
            !row.is_overdue &&
            isWithinResolvedRange(row.date_settling, resolvedRange.start, resolvedRange.end)
        )
        .map((row) => ({
          key: `casino-${row.casino_offer_id}`,
          module: "casino",
          reference: row.offer_name || row.casino_offer_id,
          owner: row.bookmaker,
          status: `${row.status} / ${row.result}`,
          dueDate: row.expiry_datetime || row.date_settling,
          value: row.resolved_net_pnl,
        })),
    ]
      .filter((row) => row.dueDate.trim())
      .sort((left, right) => left.dueDate.localeCompare(right.dueDate))
      .slice(0, 12);
  }, [data, resolvedRange.end, resolvedRange.start]);

  const overdueAttentionRows = useMemo(() => {
    if (!data) {
      return [];
    }

    return [
      ...data.sportsbookBets
        .filter(
          (row) =>
            isCommittedExposure("sportsbook", row) &&
            row.is_overdue &&
            isWithinResolvedRange(row.date_settled, resolvedRange.start, resolvedRange.end)
        )
        .map((row) => ({
          key: `sportsbook-${row.sportsbook_bet_id}`,
          module: "sportsbook",
          reference: row.event_name || row.offer_name || row.sportsbook_bet_id,
          owner: row.bookmaker,
          status: `${row.status} / ${row.result}`,
          dueDate: row.date_settled,
          value: row.reporting_value,
        })),
      ...data.freeBets
        .filter(
          (row) =>
            isCommittedExposure("free-bet", row) &&
            row.is_overdue &&
            isWithinResolvedRange(row.date_settled, resolvedRange.start, resolvedRange.end)
        )
        .map((row) => ({
          key: `free-bet-${row.free_bet_id}`,
          module: "free-bet",
          reference: row.event_name || row.free_bet_id,
          owner: row.bookmaker,
          status: `${row.status} / ${row.result}`,
          dueDate: row.expiry_datetime || row.date_settled,
          value: row.reporting_value,
        })),
      ...data.casinoOffers
        .filter(
          (row) =>
            isCommittedExposure("casino", row) &&
            row.is_overdue &&
            isWithinResolvedRange(row.date_settling, resolvedRange.start, resolvedRange.end)
        )
        .map((row) => ({
          key: `casino-${row.casino_offer_id}`,
          module: "casino",
          reference: row.offer_name || row.casino_offer_id,
          owner: row.bookmaker,
          status: `${row.status} / ${row.result}`,
          dueDate: row.expiry_datetime || row.date_settling,
          value: row.resolved_net_pnl,
        })),
    ]
      .sort((left, right) => left.dueDate.localeCompare(right.dueDate))
      .slice(0, 12);
  }, [data, resolvedRange.end, resolvedRange.start]);

  const isDashboardLike = variant === "dashboard" || variant === "profit-tracker";
  const isReports = variant === "reports";

  const isCriticalLoading = !summary && !errorMessage;

  return (
    <section aria-busy={isCriticalLoading || isTrackerRangeSaving} className="stack tracker-summary-shell">
      {!isCriticalLoading ? <AccountMoneyStatus issues={summary?.accountQuickView.moneyIssues} /> : null}
      {!isCriticalLoading ? (
        <FinancialIssueStatus
          actionHref={`/profiles/${profileId}/tracker/sportsbook-bets?view=issues&issue=all-issues&source=financial-readiness`}
          headline={`${summary?.sportsbookCommittedFinancialIssues?.length ?? 0} open Sportsbook ${summary?.sportsbookCommittedFinancialIssues?.length === 1 ? "position needs" : "positions need"} calculation details.`}
          issues={summary?.sportsbookCommittedFinancialIssues ?? []}
          pdId="sportsbook-money.committed-incomplete"
        />
      ) : null}
      {!isCriticalLoading ? (
        <FinancialIssueStatus
          actionHref={`/profiles/${profileId}/tracker/sportsbook-bets?view=issues&issue=all-issues&source=financial-readiness`}
          headline={`${summary?.sportsbookHistoricalFinancialIssues?.length ?? 0} settled Sportsbook ${summary?.sportsbookHistoricalFinancialIssues?.length === 1 ? "record has" : "records have"} no authoritative P&L.`}
          issues={summary?.sportsbookHistoricalFinancialIssues ?? []}
          pdId="sportsbook-money.historical-incomplete"
        />
      ) : null}
      {!isCriticalLoading ? (
        <FinancialIssueStatus
          actionHref={`/profiles/${profileId}/tracker/free-bets?view=issues&issue=all-issues&source=financial-readiness`}
          headline={`${summary?.freeBetFinancialIssues?.length ?? 0} Free Bet ${summary?.freeBetFinancialIssues?.length === 1 ? "record needs" : "records need"} financial details.`}
          issues={summary?.freeBetFinancialIssues ?? []}
          pdId="free-bet-money.incomplete"
        />
      ) : null}
      <section className="content-panel stack" inert={isCriticalLoading ? true : undefined}>
        <div className="panel-header">
          <div className="section-heading-row">
            <h2>{getVariantTitle(variant, profileTitle)}</h2>
            <AccessScopeBadge />
          </div>
        </div>
        <section className="stat-strip" aria-label="Tracker range and reporting">
          <TrackerRangeCard
            activePreset={
              pendingTrackerRange ?? settings?.active_date_preset ?? "Week (Mon-Sun)"
            }
            isSaving={isTrackerRangeSaving}
            onPresetChange={(preset) => void updateTrackerDatePreset(preset)}
            rangeDetail={formatResolvedDateRangeContext(displayedRange)}
            rangeContext={formatResolvedDateRange(displayedRange)}
          />
          {summary && !isDashboardLike && !visualV2 ? (
            <>
              <FinancialValueReplayGroup><article className="stat-card">
                <span className="eyebrow">Selected Range P&amp;L</span>
                <strong><FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.profitQuickView.overallPnl} /></strong>
                <span>Total profit and loss for this range</span>
              </article></FinancialValueReplayGroup>
              <FinancialValueReplayGroup><article className="stat-card">
                <span className="eyebrow">Retained profit</span>
                <strong><FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.retainedProfit} /></strong>
                <span>After withdrawals, costs, and retained adjustments</span>
              </article></FinancialValueReplayGroup>
              <FinancialValueReplayGroup><article className="stat-card">
                <span className="eyebrow">Open current / settled final</span>
                <strong>
                  <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.openCurrentValue} /> /{" "}
                  <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.settledFinalValue} />
                </strong>
                <span>Current value stays separate from settled value</span>
              </article></FinancialValueReplayGroup>
              <article className="stat-card">
                <span className="eyebrow">
                  {isReports ? "Formal Report Periods" : "Current Account Cash"}
                </span>
                {isReports ? (
                  <>
                    <strong>{`${summary.reportingModel.formalReports.weeklyPeriods}W / ${summary.reportingModel.formalReports.monthlyPeriods}M`}</strong>
                    <span>{`${summary.reportingModel.formalReports.yearlyPeriods}Y formal periods`}</span>
                  </>
                ) : (
                  <>
                    <CurrentAccountCash cash={summary.accountQuickView} />
                    <span>Pending withdrawals <FinancialValue value={summary.accountQuickView.pendingWithdrawals} /></span>
                  </>
                )}
              </article>
            </>
          ) : null}
        </section>
        {summary && isReports && visualV2 ? <>
          <DesignPositionMetrics dataPdId="profile-reports.metrics" label="Profile reports metrics" items={[
            { key: "pnl", label: "Selected range P&L", value: <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.profitQuickView.overallPnl} animate={false} />, description: "Authoritative selected range profit and loss" },
            { key: "retained", label: "Retained profit", value: <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.retainedProfit} animate={false} />, description: "After withdrawals, costs and retained adjustments" },
            { key: "current-final", label: "Open current / settled final", value: <><FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.openCurrentValue} animate={false} /> / <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.settledFinalValue} animate={false} /></>, description: "Current value remains separate from settled value" },
          ]} />
          <details className="v2-position-detail"><summary>Formal report periods</summary><p>{summary.reportingModel.formalReports.weeklyPeriods} weekly, {summary.reportingModel.formalReports.monthlyPeriods} monthly and {summary.reportingModel.formalReports.yearlyPeriods} yearly periods.</p></details>
        </> : null}
        {!isDashboardLike && trackerRangeError ? (
          <p className="error-text" role="alert">
            {trackerRangeError}
          </p>
        ) : null}
        {errorMessage ? <p className="error-text">{errorMessage}</p> : null}
      </section>

      {summary ? (
        <>
          {isDashboardLike && (
            <PortfolioDashboardView
              activePreset={
                pendingTrackerRange ?? settings?.active_date_preset ?? "Week (Mon-Sun)"
              }
              isRangeSaving={isTrackerRangeSaving}
              onPresetChange={(preset) => void updateTrackerDatePreset(preset)}
              profileId={profileId}
              dataset={data ?? undefined}
              rangeError={trackerRangeError}
              requestedRange={displayedRange}
              resolvedRange={resolvedRange}
              settings={{
                dashboard_view_mode: settings?.dashboard_view_mode,
                weekly_profit_target: settings?.weekly_profit_target,
                monthly_profit_target: settings?.monthly_profit_target,
                annual_profit_target: settings?.annual_profit_target,
              }}
              summary={summary}
              feePosition={feePosition}
            />
          )}

          {!isDashboardLike ? (
          <>
          <section className="content-panel stack">
            <div className="panel-header">
              <h2>Selected Range Module Mix</h2>
            </div>
            <section className="stat-strip" aria-label="Selected range module mix">
              <FinancialValueReplayGroup><article className="stat-card">
                <span className="eyebrow">Sportsbook</span>
                <strong><BettingPnlReadValue state={selectedRangeReadState} activityCount={summary.profitQuickView.sportsbook.count} value={summary.profitQuickView.sportsbook.reportingValue} /></strong>
                <span>
                  Open/current <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.profitQuickView.sportsbook.currentValue} /> • Final{" "}
                  <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.profitQuickView.sportsbook.finalValue} />
                </span>
              </article></FinancialValueReplayGroup>
              <FinancialValueReplayGroup><article className="stat-card">
                <span className="eyebrow">Free Bets</span>
                <strong><BettingPnlReadValue state={selectedRangeReadState} activityCount={summary.profitQuickView.freeBets.count} value={summary.profitQuickView.freeBets.reportingValue} /></strong>
                <span>
                  Open/current <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.profitQuickView.freeBets.currentValue} /> • Final{" "}
                  <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.profitQuickView.freeBets.finalValue} />
                </span>
              </article></FinancialValueReplayGroup>
              <FinancialValueReplayGroup><article className="stat-card">
                <span className="eyebrow">Casino</span>
                <strong><FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.profitQuickView.casino.reportingValue} /></strong>
                <span>Resolved from casino net P&amp;L rows</span>
              </article></FinancialValueReplayGroup>
              <FinancialValueReplayGroup><article className="stat-card">
                <span className="eyebrow">Cash Adjustments</span>
                <strong><FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.betsQuickView.selectedRangeCashAdjustments} /></strong>
                <span>
                  Withdrawals <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.cashAdjustmentBreakdown.withdrawals} /> • Costs{" "}
                  <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.cashAdjustmentBreakdown.deductionsAndSubscriptions} />
                </span>
              </article></FinancialValueReplayGroup>
            </section>
          </section>

          {isDashboardLike && (
            <section className="stat-strip" aria-label="Tracker quick views">
              <article className="stat-card">
                <span className="eyebrow">Current Account Cash</span>
                <CurrentAccountCash cash={summary.accountQuickView} />
              </article>
              <article className="stat-card">
                <span className="eyebrow">Selected Range P&amp;L</span>
                <strong><BettingPnlReadValue state={selectedRangeReadState} activityCount={summary.activityQuickView.sportsbookCount + summary.activityQuickView.freeBetCount + summary.activityQuickView.casinoCount + summary.activityQuickView.eachWayExtraPlaceCount} value={summary.profitQuickView.overallPnl} /></strong>
                <span>
                  Sportsbook <FinancialValue value={summary.profitQuickView.sportsbook.reportingValue} /> •
                  Free Bets <FinancialValue value={summary.profitQuickView.freeBets.reportingValue} /> • Casino{" "}
                  <FinancialValue value={summary.profitQuickView.casino.reportingValue} />
                </span>
              </article>
              <article className="stat-card">
                <span className="eyebrow">Retained profit</span>
                <strong><FinancialValue value={summary.reportingModel.selectedRange.retainedProfit} /></strong>
                <span>
                  Cash adjustments <FinancialValue value={summary.reportingModel.selectedRange.cashAdjustments} />
                </span>
              </article>
              <article className="stat-card">
                <span className="eyebrow">Open positions</span>
                <strong>{summary.betsQuickView.openBets}</strong>
                <span>
                  Overdue {summary.betsQuickView.overdueBets} • Part laid{" "}
                  {summary.betsQuickView.partLaidBets}
                </span>
                {summary.betsQuickView.overdueBets > 0 ? (
                  <Link className="report-action-badge" href={`/profiles/${profileId}/tracker/sportsbook-bets?view=issues&issue=all-issues&source=reports`}>
                    Action needed: {summary.betsQuickView.overdueBets} overdue
                  </Link>
                ) : null}
              </article>
              <article className="stat-card">
                <span className="eyebrow">Open current value</span>
                <strong><FinancialValue value={summary.profitQuickView.openCurrentValue} /></strong>
                <span>Settled/final <FinancialValue value={summary.profitQuickView.settledFinalValue} /></span>
              </article>
              <article className="stat-card">
                <span className="eyebrow">Liability</span>
                <strong><FinancialValue value={summary.betsQuickView.currentLiability} /></strong>
                <span>
                  Pending withdrawals <FinancialValue value={summary.accountQuickView.pendingWithdrawals} />
                </span>
              </article>
              <article className="stat-card">
                <span className="eyebrow">Operational alerts</span>
                <strong>{summary.betsQuickView.expiringFreeBetCount}</strong>
                <span>
                  Expiring free bets • Mug review {summary.betsQuickView.accountsNeedingMugReview}
                </span>
                {summary.betsQuickView.expiringFreeBetCount > 0 ? (
                  <Link className="report-action-badge" href={`/profiles/${profileId}/tracker/free-bets?view=issues&issue=all-issues&source=reports`}>
                    Action needed
                  </Link>
                ) : null}
              </article>
            </section>
          )}

          {isDashboardLike && (
            <section className="content-panel stack">
              <div className="panel-header">
                <h2>Selected Range Activity</h2>
              </div>
              <section className="stat-strip" aria-label="Selected range activity">
              <article className="stat-card">
                <span className="eyebrow">Sportsbook rows</span>
                <strong>{summary.activityQuickView.sportsbookCount}</strong>
                <span>Rows inside the resolved range</span>
              </article>
              <article className="stat-card">
                <span className="eyebrow">Free-bet rows</span>
                <strong>{summary.activityQuickView.freeBetCount}</strong>
                <span>Rows inside the resolved range</span>
              </article>
              <article className="stat-card">
                <span className="eyebrow">Casino and cash rows</span>
                <strong>
                  {summary.activityQuickView.casinoCount +
                      summary.activityQuickView.cashAdjustmentCount}
                </strong>
                <span>
                  Casino {summary.activityQuickView.casinoCount} • Cash adjustments{" "}
                  {summary.activityQuickView.cashAdjustmentCount}
                </span>
              </article>
              <article className="stat-card">
                <span className="eyebrow">Latest activity</span>
                <strong>
                  {summary.activityQuickView.latestActivityDate
                      ? formatHumanDisplayDate(summary.activityQuickView.latestActivityDate, true)
                      : "Unscheduled"}
                </strong>
                <span>Latest dated row inside the range</span>
              </article>
            </section>
          </section>
          )}

          {(isDashboardLike || isReports) &&
            renderBreakdownTable({
              title: "Module breakdown",
              headers: ["Module", "Rows", "Reporting value"],
              rows:
                summary.moduleBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={3}>No module breakdown rows are available for the current range.</td>
                  </tr>
                ) : (
                  summary.moduleBreakdown.map((row) => (
                    <FinancialValueReplayRow key={row.moduleKey}>
                      <td>{row.label}</td>
                      <td className="align-end">{row.rowCount}</td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={row.reportingValue} /></td>
                    </FinancialValueReplayRow>
                  ))
                ),
            })}

          {(isDashboardLike || isReports) &&
            renderBreakdownTable({
              title: "Bookmaker breakdown",
              headers: [
                "Bookmaker",
                "Sportsbook P&L",
                "Free Bet P&L",
                "Casino P&L",
                "Extra Place P&L",
                "Promotional wins",
                "Total P&L",
                "Open rows",
              ],
              rows:
                summary.bookmakerBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={8}>No bookmaker breakdown rows are available for the current range.</td>
                  </tr>
                ) : (
                  summary.bookmakerBreakdown.map((row) => (
                    <FinancialValueReplayRow key={row.bookmaker}>
                      <td><BookmakerIdentity bookmaker={row.bookmaker} catalogueId={catalogueIdForBookmaker(providerIdsByName, row.bookmaker)} catalogue={bookmakerCatalogue} mode="Brand badge" /></td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={row.sportsbookPnl} /></td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={row.freeBetPnl} /></td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={row.casinoPnl} /></td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={row.eachWayExtraPlacePnl} /></td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={row.promotionalWins ?? 0} /></td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={row.totalPnl} /></td>
                      <td className="align-end">
                        {row.openRowCount > 0 ? (
                          <span className="report-open-module-links" aria-label={`${row.openRowCount} ${row.bookmaker} rows requiring action`}>
                            {[
                              { ledger: "sportsbook" as const, icon: "sports", count: row.sportsbookOpenRowCount, label: "Sportsbook" },
                              { ledger: "free-bets" as const, icon: "award_star", count: row.freeBetOpenRowCount, label: "Free Bets" },
                              { ledger: "casino-offers" as const, icon: "playing_cards", count: row.casinoOpenRowCount, label: "Casino" },
                              { ledger: "each-way-extra-places" as const, icon: "chess_knight", count: row.extraPlaceOpenRowCount, label: "Extra Place" },
                            ].filter((module) => module.count > 0).map((module, index) => (
                              <span key={module.ledger}>
                                {index ? <span aria-hidden="true" className="report-open-module-separator">|</span> : null}
                                <Link aria-label={`Open ${module.count} ${row.bookmaker} ${module.label} rows requiring action`} className="report-value-link" href={buildOperationalLedgerHref(profileId, module.ledger)} title={module.label}>
                                  <span aria-hidden="true" className="material-symbols-outlined">{module.icon}</span>{module.count}
                                </Link>
                              </span>
                            ))}
                          </span>
                        ) : row.openRowCount}
                      </td>
                    </FinancialValueReplayRow>
                  ))
                ),
            })}

          {isDashboardLike &&
            renderAttentionTable({
              title: "Open positions due soon",
              sectionId: "open-watchlist",
              headers: ["Module", "Reference", "Bookmaker", "Status", "Due", "Reporting value", "Action"],
              emptyText: "No open positions currently have a due date in the live profile rows.",
              emptyColSpan: 7,
              rows:
                openAttentionRows.length === 0 ? null : (
                  openAttentionRows.map((row) => (
                    <FinancialValueReplayRow key={row.key}>
                      <td>{getActivityModuleLabel(row.module)}</td>
                      <td>{row.reference}</td>
                      <td>{row.owner}</td>
                      <td>{row.status}</td>
                      <td>{formatHumanDisplayDate(row.dueDate, true)}</td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={Number(row.value ?? 0)} /></td>
                      <td><Link aria-label={`Open ${row.reference} in ${getActivityModuleLabel(row.module)}`} className="report-value-link" href={getActivityLedgerHref(profileId, row.module, row.reference)}><span aria-hidden="true" className="material-symbols-outlined">open_in_new</span></Link></td>
                    </FinancialValueReplayRow>
                  ))
                ),
            })}

          {isDashboardLike &&
            renderAttentionTable({
              title: "Overdue items",
              sectionId: "overdue-watchlist",
              headers: ["Module", "Reference", "Bookmaker", "Status", "Due", "Reporting value", "Action"],
              emptyText: "No overdue sportsbook, free-bet, or casino rows are currently flagged.",
              emptyColSpan: 7,
              rows:
                overdueAttentionRows.length === 0 ? null : (
                  overdueAttentionRows.map((row) => (
                    <FinancialValueReplayRow key={row.key}>
                      <td>{getActivityModuleLabel(row.module)}</td>
                      <td>{row.reference}</td>
                      <td>{row.owner}</td>
                      <td>{row.status}</td>
                      <td>{formatHumanDisplayDate(row.dueDate, true)}</td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={Number(row.value ?? 0)} /></td>
                      <td><Link aria-label={`Open ${row.reference} in ${getActivityModuleLabel(row.module)}`} className="report-value-link" href={getActivityLedgerHref(profileId, row.module, row.reference)}><span aria-hidden="true" className="material-symbols-outlined">open_in_new</span></Link></td>
                    </FinancialValueReplayRow>
                  ))
                ),
            })}

          {isDashboardLike && (
            <>
            <section className="content-panel stack">
              <div className="panel-header">
                <h2>Selected Range Cash Adjustments</h2>
              </div>
              <section className="stat-strip" aria-label="Cash adjustment summary">
                <article className="stat-card">
                  <span className="eyebrow">Selected range</span>
                  <strong><FinancialValue value={summary.betsQuickView.selectedRangeCashAdjustments} /></strong>
                    <span>Range-visible cash movement</span>
                </article>
                  <article className="stat-card">
                    <span className="eyebrow">Top ups</span>
                    <strong><FinancialValue value={summary.cashAdjustmentBreakdown.topUps} /></strong>
                    <span>Included in cash movement only</span>
                  </article>
                  <article className="stat-card">
                    <span className="eyebrow">Deductions and subscriptions</span>
                    <strong>
                      <FinancialValue value={summary.cashAdjustmentBreakdown.deductionsAndSubscriptions} />
                    </strong>
                    <span>Feeds retained-profit reporting</span>
                  </article>
                <article className="stat-card">
                  <span className="eyebrow">Retained profit</span>
                  <strong><FinancialValue value={summary.cashAdjustmentBreakdown.retainedProfit} /></strong>
                    <span>Workbook retained-profit output</span>
                </article>
              </section>
            </section>

              <section className="content-panel stack">
                <div className="panel-header" id="expiring-free-bets">
                  <h2>Expiring free bets</h2>
                </div>
                <div className="table-shell">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Free Bet ID</th>
                        <th scope="col">Bookmaker</th>
                        <th scope="col">Status</th>
                        <th scope="col">Expiry</th>
                        <th className="align-end" scope="col">Current value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.expiringFreeBets.length === 0 ? (
                        <tr>
                          <td colSpan={5}>No expiring free bets in the current data set.</td>
                        </tr>
                      ) : (
                        summary.expiringFreeBets.map((row) => (
                          <FinancialValueReplayRow key={row.free_bet_id}>
                            <td>{row.free_bet_id}</td>
                            <td><BookmakerIdentity bookmaker={row.bookmaker} catalogueId={catalogueIdForBookmaker(providerIdsByName, row.bookmaker)} catalogue={bookmakerCatalogue} mode="Brand badge" /></td>
                            <td>{row.status}</td>
                            <td>{formatHumanDisplayDate(row.expiry_datetime, true)}</td>
                            <td className="align-end"><FinancialValue value={Number(row.reporting_value ?? 0)} /></td>
                          </FinancialValueReplayRow>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {isDashboardLike && (
              <section className="stat-strip" aria-label="Account health quick views">
                <article className="stat-card">
                  <span className="eyebrow">Place mug bet</span>
                  <strong>{summary.accountHealthQuickView.placeMugBetCount}</strong>
                  <span>Outside the current cadence</span>
                </article>
                <article className="stat-card">
                  <span className="eyebrow">Review cadence</span>
                  <strong>{summary.accountHealthQuickView.reviewMugCadenceCount}</strong>
                  <span>No mug-bet history yet</span>
                </article>
                <article className="stat-card">
                  <span className="eyebrow">No action</span>
                  <strong>{summary.accountHealthQuickView.noActionCount}</strong>
                  <span>Inside the cadence window</span>
                </article>
                <article className="stat-card">
                  <span className="eyebrow">Cadence</span>
                  <strong>{settings?.mug_bet_frequency_days ?? 14} days</strong>
                  <span>Set in profile settings</span>
                </article>
              </section>
          )}

          {isDashboardLike && (
            <section className="content-panel stack">
              <div className="panel-header">
                <h2>Account health</h2>
              </div>
              <div className="table-shell">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Account</th>
                      <th scope="col">Status</th>
                      <th scope="col">Last offer</th>
                      <th scope="col">Last mug bet</th>
                      <th scope="col">Days since mug</th>
                      <th scope="col">Suggested action</th>
                      <th scope="col">Last offer type</th>
                      <th scope="col">Last offer result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.accountHealth.length === 0 ? (
                      <tr>
                        <td colSpan={8}>No active bookmaker account-health rows are currently available.</td>
                      </tr>
                    ) : (
                      summary.accountHealth.map((row) => (
                        <tr key={row.accountId}>
                          <td>{row.accountName}</td>
                          <td>{row.accountStatus}</td>
                          <td>{row.lastOfferActivityAt ? formatHumanDisplayDate(row.lastOfferActivityAt, true) : "—"}</td>
                          <td>{row.lastMugBetAt ? formatHumanDisplayDate(row.lastMugBetAt, true) : "—"}</td>
                          <td>{row.daysSinceMugBet}</td>
                          <td>{row.suggestedAction}</td>
                          <td>{row.lastOfferType || "—"}</td>
                          <td>{row.lastOfferResult || "—"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {isDashboardLike && (
            <section className="content-panel stack">
              <div className="panel-header">
                <h2>Recent in range</h2>
              </div>
              <div className="table-shell">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Module</th>
                      <th scope="col">Reference</th>
                      <th scope="col">Bookmaker / Account</th>
                      <th scope="col">Status</th>
                      <th scope="col">Date</th>
                      <th className="align-end" scope="col">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.recentActivity.length === 0 ? (
                      <tr>
                        <td colSpan={6}>No activity currently falls inside the selected range.</td>
                      </tr>
                    ) : (
                      summary.recentActivity.map((row) => (
                        <FinancialValueReplayRow key={`${row.module}-${row.id}`}>
                          <td>{getActivityModuleLabel(row.module)}</td>
                          <td>{row.label}</td>
                          <td>{row.bookmakerOrAccount}</td>
                          <td>{row.status}</td>
                          <td>{formatHumanDisplayDate(row.date, true)}</td>
                          <td className="align-end"><FinancialValue value={row.value} /></td>
                        </FinancialValueReplayRow>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          </>
          ) : null}

          {isReports && (
            <>
              <section className="stat-strip" aria-label="Report quick views">
                <FinancialValueReplayGroup><article className="stat-card">
                  <span className="eyebrow">Weekly periods</span>
                  <strong>{summary.reportingModel.formalReports.weeklyPeriods}</strong>
                  <span>
                    {summary.reportingModel.formalReports.latestWeeklyLabel} •{" "}
                    <FinancialValue value={summary.reportingModel.formalReports.latestWeeklyRetainedProfit} />
                  </span>
                </article></FinancialValueReplayGroup>
                <FinancialValueReplayGroup><article className="stat-card">
                  <span className="eyebrow">Monthly periods</span>
                  <strong>{summary.reportingModel.formalReports.monthlyPeriods}</strong>
                  <span>
                    {summary.reportingModel.formalReports.latestMonthlyLabel} •{" "}
                    <FinancialValue value={summary.reportingModel.formalReports.latestMonthlyRetainedProfit} />
                  </span>
                </article></FinancialValueReplayGroup>
                <FinancialValueReplayGroup><article className="stat-card">
                  <span className="eyebrow">Yearly periods</span>
                  <strong>{summary.reportingModel.formalReports.yearlyPeriods}</strong>
                  <span>
                    {summary.reportingModel.formalReports.latestYearlyLabel} •{" "}
                    <FinancialValue value={summary.reportingModel.formalReports.latestYearlyRetainedProfit} />
                  </span>
                </article></FinancialValueReplayGroup>
                <FinancialValueReplayGroup><article className="stat-card">
                  <span className="eyebrow">Open exposure</span>
                  <strong><FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.betsQuickView.currentLiability} /></strong>
                  <span>
                    Open positions {summary.betsQuickView.openBets} • Overdue{" "}
                    {summary.betsQuickView.overdueBets}
                  </span>
                  {summary.betsQuickView.overdueBets > 0 ? (
                    <Link className="report-action-badge" href={`/profiles/${profileId}/tracker/sportsbook-bets?view=issues&issue=all-issues&source=reports`}>
                      Action needed: {summary.betsQuickView.overdueBets} overdue
                    </Link>
                  ) : null}
                </article></FinancialValueReplayGroup>
              </section>
              <section className="content-panel stack">
                <div className="panel-header">
                  <h2>Selected range vs formal reports</h2>
                </div>
                <section className="stat-strip" aria-label="Report boundary summary">
                  <FinancialValueReplayGroup><article className="stat-card">
                    <span className="eyebrow">Gross betting P&amp;L</span>
                    <strong><FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.grossBettingPnl} /></strong>
                    <span>Selected range module reporting values</span>
                  </article></FinancialValueReplayGroup>
                  <FinancialValueReplayGroup><article className="stat-card">
                    <span className="eyebrow">Retained profit</span>
                    <strong><FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.retainedProfit} /></strong>
                    <span>After report-eligible withdrawals and costs</span>
                  </article></FinancialValueReplayGroup>
                  <FinancialValueReplayGroup><article className="stat-card">
                    <span className="eyebrow">Cash adjustments</span>
                    <strong><FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.cashAdjustments} /></strong>
                    <span>Dashboard-visible movement in range</span>
                  </article></FinancialValueReplayGroup>
                  <FinancialValueReplayGroup><article className="stat-card">
                    <span className="eyebrow">Open / final value</span>
                    <strong>
                      <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.openCurrentValue} /> /{" "}
                      <FinancialReadValue state={selectedRangeReadState} subject="value" value={summary.reportingModel.selectedRange.settledFinalValue} />
                    </strong>
                    <span>Current open value remains separate from final</span>
                  </article></FinancialValueReplayGroup>
                  <article className="stat-card">
                    <span className="eyebrow">Latest weekly period</span>
                    <strong>{summary.reportingModel.formalReports.latestWeeklyLabel}</strong>
                    <span>Formal weekly output</span>
                  </article>
                  <article className="stat-card">
                    <span className="eyebrow">Latest monthly period</span>
                    <strong>{summary.reportingModel.formalReports.latestMonthlyLabel}</strong>
                    <span>Formal monthly output</span>
                  </article>
                </section>
              </section>

              {renderAttentionTable({
                title: "Open watchlist",
                sectionId: "open-watchlist",
                headers: ["Module", "Reference", "Bookmaker", "Status", "Due", "Reporting value", "Action"],
                emptyText: "No open positions currently have a due date in the live profile rows.",
                emptyColSpan: 7,
                rows:
                  openAttentionRows.length === 0 ? null : (
                    openAttentionRows.map((row) => (
                      <FinancialValueReplayRow key={row.key}>
                        <td>{getActivityModuleLabel(row.module)}</td>
                        <td>{row.reference}</td>
                        <td>{row.owner}</td>
                        <td>{row.status}</td>
                        <td>{formatHumanDisplayDate(row.dueDate, true)}</td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={readSummaryMoney(row.value)} /></td>
                      <td><Link aria-label={`Open ${row.reference} in ${getActivityModuleLabel(row.module)}`} className="report-value-link" href={getActivityLedgerHref(profileId, row.module, row.reference)}><span aria-hidden="true" className="material-symbols-outlined">open_in_new</span></Link></td>
                      </FinancialValueReplayRow>
                    ))
                  ),
              })}

              {renderAttentionTable({
                title: "Overdue watchlist",
                sectionId: "overdue-watchlist",
                headers: ["Module", "Reference", "Bookmaker", "Status", "Due", "Reporting value", "Action"],
                emptyText: "No overdue sportsbook, free-bet, or casino rows are currently flagged.",
                emptyColSpan: 7,
                rows:
                  overdueAttentionRows.length === 0 ? null : (
                    overdueAttentionRows.map((row) => (
                      <FinancialValueReplayRow key={row.key}>
                        <td>{getActivityModuleLabel(row.module)}</td>
                        <td>{row.reference}</td>
                        <td>{row.owner}</td>
                        <td>{row.status}</td>
                        <td>{formatHumanDisplayDate(row.dueDate, true)}</td>
                      <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={readSummaryMoney(row.value)} /></td>
                      <td><Link aria-label={`Open ${row.reference} in ${getActivityModuleLabel(row.module)}`} className="report-value-link" href={getActivityLedgerHref(profileId, row.module, row.reference)}><span aria-hidden="true" className="material-symbols-outlined">open_in_new</span></Link></td>
                      </FinancialValueReplayRow>
                    ))
                  ),
              })}

              {renderAttentionTable({
                title: "Balance snapshots",
                headers: ["Captured", "Type", "Account", "Balance", "Notes"],
                emptyText: "No balance snapshots fall inside the selected range.",
                emptyColSpan: 5,
                rows:
                  summary.recentBalanceSnapshots.length === 0
                    ? null
                    : summary.recentBalanceSnapshots.map((row) => (
                        <FinancialValueReplayRow key={row.balance_snapshot_id}>
                          <td>{formatHumanDisplayDate(row.snapshot_at, true)}</td>
                          <td>{row.snapshot_type}</td>
                          <td>{row.account_id ?? "Profile total"}</td>
                          <td className="align-end"><FinancialReadValue state={selectedRangeReadState} subject="value" value={readSummaryMoney(row.balance_amount)} /></td>
                          <td>{row.notes || "—"}</td>
                        </FinancialValueReplayRow>
                      )),
              })}

              {data ? <ReportExplorer contextKey={profileId} state={selectedRangeReadState} scopes={[{profileId,label:"This Profile",dataset:data}]} summaryFirst={visualV2} /> : null}
              {data ? <PeriodPnlReport rows={summary.weeklyReports} contextKey={profileId}
                scopes={[{ profileId, label: "This Profile", dataset: data }]} visualV2={visualV2} /> : null}
              {renderReportTable({ title: "Weekly reports", rows: summary.weeklyReports })}
              {renderReportTable({ title: "Monthly reports", rows: summary.monthlyReports })}
              {renderReportTable({ title: "Yearly reports", rows: summary.yearlyReports })}
            </>
          )}
        </>
      ) : errorMessage ? null : (
        <LedgerLoadingIndicator label="Loading tracker summaries" />
      )}
    </section>
  );
}
