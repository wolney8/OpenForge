"use client";

import { activeLedgerStatusFilter, activeLedgerStatusOption, isActiveLedgerStatus } from "@/lib/ledger-status-filter";


import { LedgerControlOverlay } from "@/components/ledger-control-overlay";

import { MultiLayActualEditor, type MultiLayExecution, type MultiLayActual } from "@/components/multi-lay-actual-editor";
import { AccountReviewButton } from "@/components/account-review-panel";
import { ModalBoundary } from "@/components/modal-boundary";
import { LedgerCompactDate } from "@/components/ledger-compact-date";
import { formatApiErrorBody } from "@/lib/api-error";
import { isWithinSportsbookRange, sportsbookRangeAnchor } from "@/lib/sportsbook-range-anchor";
import { ledgerColumnContracts, ledgerColumnWidths, ledgerV2ActionColumnWidth } from "@/lib/ledger-column-contracts";
import { compactLedgerLabel, currentFinalValueLabel, displayedCurrentFinalValue, formatSportsbookSettlesDate } from "@/lib/ledger-row-presentation";
import { isFreeBetLinkedToSportsbook } from "@/lib/free-bet-lineage";
import { CoreLayPlanner, CoreLayPlannerUpgrade } from "@/components/core-lay-planner";
import { readLayPlan, type LayPlan } from "@/lib/lay-plan";
import { getMoneyInputErrors } from "@/lib/decimal-input";
import { hasNewerFormEdits, reconcileSavedForm } from "@/lib/latest-edit";
import { isOnlyFieldChange } from "@/lib/field-change";
import { sportsbookPlanningFieldEditable } from "@/lib/sportsbook-inline-eligibility";
import { commitRoutineCumulativeLay, routineLayEligibility } from "@/lib/sportsbook-cumulative-lay";
import { DesignCumulativeLayCellFields } from "@/components/design-bet-workbench-presentation";
import { DesignOfferDetailsCellFields } from "@/components/design-offer-details-cell-fields";
import { takeSportsbookLayDraft } from "@/lib/sportsbook-lay-handoff";
import { sportsbookRevisionHeader } from "@/lib/sportsbook-record-revision";

import { Fragment, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { MouseEvent as ReactMouseEvent, ReactNode, SetStateAction } from "react";
import { LedgerColumnOrderControls, LedgerSavedViewActions, ledgerOrderedColumns, ledgerSnapshot, reconcileLedgerOrder, useLedgerSavedView } from "@/components/ledger-saved-view";
import { apiBaseUrl } from "@/lib/api";
import {
  fetchJsonAndCache,
  invalidateCachedJson,
  readCachedJson,
  TRACKER_STALE_WHILE_REFRESH_MS,
} from "@/lib/client-json-cache";
import { dispatchTrackerDataUpdated } from "@/lib/tracker-data-events";
import { FUND_MANAGER_NOTIFICATIONS_REFRESH_EVENT } from "@/lib/notifications";
import { formatFinancialValue } from "@/lib/financial-display";
import {
  getCalculatorModeForLayWorkflowMode,
  getLayWorkflowModeForStrategy,
  getSingleLayResultModes,
  getStrategyForLayWorkflowMode,
  isDecimalCalculatorInput,
  sportsbookLayWorkflowModeOptions,
  type LayWorkflowMode,
  type SingleLayResultMode,
} from "@/lib/ledger-calculator";
import {
  getSportsbookGuidedEntry,
  type GuidedEntryFieldKey,
} from "@/lib/guided-entry-focus";
import {
  getAccountNamesByType,
  getNewSportsbookActivityAccountNamesByType,
  type AccountAuthorityRecord,
} from "@/lib/account-authorities";
import { StatusToast } from "@/components/status-toast";
import { CalculatorOutcomes, CalculatorOutcomeValueDisplay, type CalculatorOutcomeScenario } from "@/components/calculator-outcomes";
import { CalculatorSectionHeading } from "@/components/calculator-section-heading";
import { CommissionInput } from "@/components/commission-input";
import { CopyableFinancialValue } from "@/components/copyable-financial-value";
import { SingleLayCustomSlider } from "@/components/single-lay-custom-slider";
import { MultiLayCalculator } from "@/components/calculator-workspace";
import {
  BookmakerIdentity,
  catalogueIdForBookmaker,
  useBookmakerCatalogue,
} from "@/components/bookmaker-identity";
import { EditorSection } from "@/components/editor-section";
import { DesignFinancialOutcomeSurface, DesignFinancialWorkbenchFooter, financialWorkbenchHeaderClass, financialWorkbenchSurfaceClass, financialWorkbenchPrimaryActionClass, financialWorkbenchSecondaryActionClass } from "@/components/design-financial-workbench-layout";
import { DesignBetWorkbenchContext, DesignBetWorkbenchGrid, DesignBetWorkbenchLeg, DesignBetWorkbenchPlacementDetails, DesignBetWorkbenchProtectedActions, DesignBetWorkbenchProtectedNotice, DesignBetWorkbenchRecordedLegs, DesignBetWorkbenchSummary, DesignBetWorkbenchStageRail, designBetWorkbenchEntryClass } from "@/components/design-bet-workbench-presentation";
import { SPORTSBOOK_EXIT_TO_ORIGIN_EVENT, SPORTSBOOK_RETURN_TO_LEDGER_EVENT } from "@/lib/sportsbook-workbench-navigation";
import { sportsbookComparisonScenarios } from "@/lib/sportsbook-outcome-comparison";
import { EditorValidationBanner } from "@/components/editor-validation-banner";
import { FinancialValue, FinancialValueReplayRow } from "@/components/financial-value";
import { FinancialHistoryPanel } from "@/components/financial-history-panel";
import { LedgerEditorTabPanel, LedgerEditorTabRail } from "@/components/ledger-editor-tabs";
import { LedgerValueCell } from "@/components/ledger-value-cell";
import { LedgerLoadingIndicator } from "@/components/ledger-loading-indicator";
import { LedgerPnlCard, type LedgerReadState } from "@/components/ledger-pnl-card";
import { LedgerAddRowButton } from "@/components/ledger-add-row-button";
import { DesignLedgerSearch } from "@/components/design-ledger-search";
import { DesignLedgerScreen, DesignLedgerToolbar, DesignLedgerToolbarAction, DesignLedgerPrimaryAction, DesignLedgerPagination, DesignPageHead, DesignLedgerNarrowToggle, DesignLedgerMobileRows, designPageHeadClasses } from "@/components/design-ledger-screen";
import { DesignLedgerRowActions } from "@/components/design-ledger-row-actions";
import { DesignLabSelect } from "@/components/design-lab-select";
import { LedgerPagination } from "@/components/ledger-pagination";
import { LedgerViewContext } from "@/components/ledger-view-context";
import { LedgerTableScroll } from "@/components/ledger-table-scroll";
import { highestLedgerWarningTone, LedgerWarningContextNotice, LedgerWarningDetailsRow, LedgerWarningTrigger, useLedgerWarningExpansion, useLedgerWarningReturnFocus } from "@/components/ledger-row-warnings";
import { ledgerWarningPresentation, ledgerWarningTarget, type LedgerWarningTarget } from "@/lib/ledger-warning-target";
import { LedgerFloatingCellEditor, useLedgerCellEditor, type LedgerCellSession } from "@/components/ledger-floating-cell-editor";
import { designFloatingCellInputClass } from "@/components/design-lab-floating-cell-editor";
import labStyles from "@/components/design-lab-connected.module.css";

import { LedgerQuickActions, type LedgerQuickAction } from "@/components/ledger-quick-actions";
import { LedgerSettledDeleteGuard } from "@/components/ledger-settled-delete-guard";
import { TrackerRangeCard } from "@/components/tracker-range-card";
import { MultiProfileSportsbookCopyDialog } from "@/components/multi-profile-sportsbook-copy-dialog";
import { FeeReviewResolutionBanner } from "@/components/fee-review-resolution-banner";
import { refreshFeeReviewResolutionSession, type FeeReviewResolutionContext } from "@/lib/fee-review-session";
import { getSettlementValidationMessage } from "@/lib/settlement-validation";
import {
  getSportsbookOddsInputError,
  hasCompleteDecimalInputSyntax,
  parseSportsbookOddsInput,
} from "@/lib/sportsbook-odds-input";
import {
  getPayoutReturnInputError,
  getPayoutStakeInputError,
} from "@/lib/sportsbook-payout-odds-helper";
import { fromDateTimeLocalValue, toDateTimeLocalValue } from "@/lib/date-format";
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
import { getLookupValuesByType, type LookupValueRecord } from "@/lib/lookup-values";
import { getSettlementTabAttentionState, type LedgerEditorTabDefinition } from "@/lib/ledger-editor-tabs";
import { sportsbookWorkbenchEntry } from "@/lib/ledger-workbench-entry";
import { ledgerCellDecision } from "@/lib/ledger-cell-capabilities";
import { sportsbookCellReview } from "@/lib/sportsbook-cell-review";
import {
  getSpecialOfferBookmakerSuggestion,
  resolveKnownBookmakerCoverage,
} from "@/lib/sportsbook-offer-knowledge";
import {
  applyPlacementActionToState,
  filterPlacedPendingRowsInDateRange,
  getFinalizedLaySelectionFromPartialLegs,
  getSportsbookBackBetStatusBadge,
  getSportsbookIssueBadges,
  getPartialLayExecutionSummary,
  getPartialLayReminderDefaultDueAt,
  getNextSportsbookTableSort,
  getSportsbookRowStateClassName,
  isSortableSportsbookColumn,
  type PlacementAction,
  type SportsbookSortKey,
  type SportsbookTableSort,
  sortSportsbookRows,
} from "@/lib/sportsbook-table-workflow";
import type { TableColumn } from "@/lib/tracker-modules";
import { normalizeBonusRetentionPercentForUi } from "@/lib/tracker-settings";
import { saveTrackerDatePreset } from "@/lib/tracker-settings-client";
import {
  formatResolvedDateRange,
  formatResolvedDateRangeContext,
  resolveDateRange,
  type DatePreset,
} from "@/lib/tracker-summary";
import {
  filterTrackerRows,
  getTrackerPageCount,
  paginateTrackerRows,
} from "@/lib/tracker-table";
import type { TrackerRow } from "@/lib/tracker-types";
import { confirmDestructiveAction, useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";
import { sortIssueBadgesByPriority } from "@/lib/issue-priority";
import {
  dedupeOptions,
  filterCampaignTagOptions,
  fixtureTypeOptions,
  freeBetRetentionModeOptions,
  freeBetStatusOptions,
  getAllowedBetTypesForOfferType,
  getDefaultBetTypeForOfferType,
  getOfferTypeOptions,
  normalizeSportsbookBetType,
  sportsbookStatusOptions,
} from "@/lib/workbook-options";

const inlineCellFields = {
  event_name: { key: "event_name", label: "Event name", type: "text" },
  offer_name: { key: "offer_name", label: "Campaign Tag", type: "text" },
  bookmaker: { key: "bookmaker", label: "Bookmaker", type: "enum" },
  date_settled: { key: "date_settled", label: "Settles", type: "datetime" },
  offer_details: { key: "offer_type", label: "Offer details", type: "composite" },
  match_strategy: { key: "match_strategy", label: "Strategy", type: "strategy" },
} as const;

export function canInlineSportsbookField(record: SportsbookRecord | undefined, column: string): boolean {
  if (record && column === "lay_status") return routineLayEligibility(record as unknown as Record<string, unknown>).value !== null;
  if (!record || !(column in inlineCellFields)) return false;
  if (["Settled", "Void", "Cancelled", "Free Bet Awarded"].includes(record.status)) return false;
  if (["offer_details", "match_strategy"].includes(column) && ["Profit Boost", "Cashback", "2UP", "Early Payout", "Bonus Lock-In"].includes(record.offer_type)) return false;
  if (column === "match_strategy" && /^Multilay/.test(record.match_strategy)) return false;
  if (["bookmaker", "date_settled", "offer_details", "match_strategy"].includes(column)) return sportsbookPlanningFieldEditable(record as unknown as Record<string, unknown>);
  return true;
}

function SportsbookAdvancedCalculatorOptions({ visualV2, children }: { visualV2: boolean; children: ReactNode }) {
  return visualV2
    ? <details data-pd-id="sportsbook.workbench.advanced-calculator"><summary>Advanced calculator options</summary>{children}</details>
    : <>{children}</>;
}

function SportsbookPlacementDetailDisclosure({ visualV2, nestedUnderSharedCard = false, children }: { visualV2: boolean; nestedUnderSharedCard?: boolean; children: ReactNode }) {
  return visualV2 && !nestedUnderSharedCard
    ? <details data-pd-id="sportsbook.workbench.partial-fill"><summary>Actual stakes and partial-fill details</summary>{children}</details>
    : <>{children}</>;
}

function SportsbookAdditionalReviewDetails({ visualV2, children }: { visualV2: boolean; children: ReactNode }) {
  return visualV2
    ? <details data-pd-id="sportsbook.workbench.additional-review"><summary>Additional review details</summary>{children}</details>
    : <EditorSection defaultOpen={false} title="Advanced controls">{children}</EditorSection>;
}

function SportsbookFinishCoreFields({ visualV2, children }: { visualV2: boolean; children: ReactNode }) {
  return visualV2 ? <div className={`field-span-2 ${labStyles.fieldPair}`} data-pd-id="sportsbook.workbench.finish-core">{children}</div> : <>{children}</>;
}

function SportsbookWorkbenchHost({ visualV2, onDismiss, children }: { visualV2: boolean; onDismiss: () => void; children: ReactNode }) {
  if (visualV2) return <>{children}</>;
  return <ModalBoundary onDismiss={onDismiss}><div className="modal-backdrop" onClick={onDismiss}>{children}</div></ModalBoundary>;
}

const validSportsbookStrategyValues = new Set([
  "Standard",
  "Underlay",
  "Overlay",
  "Custom",
  "No Lay",
  "Partial Lay",
  "Multilay",
  "Multilay-Underlay",
]);
const commonFixtureQuickPicks = ["Football", "Horse Racing", "Golf", "Tennis"];
const guidedFieldTabMap: Record<GuidedEntryFieldKey, SportsbookEditorTabId> = {
  offer: "setup",
  bookmaker: "setup",
  bet_type: "setup",
  offer_type: "setup",
  offer_name: "setup",
  fixture_type: "setup",
  event_name: "setup",
  back_stake: "matching",
  back_odds: "matching",
  exchange: "matching",
  lay_odds_1: "matching",
  lay_actual: "matching",
  multi_lay_outcomes: "matching",
  multi_lay_placements: "matching",
  settlement: "settlement",
  free_bet_bridge: "free_bet",
};

const guidedTabLabels: Record<SportsbookEditorTabId, string> = {
  setup: "Bet Setup",
  matching: "Matching",
  placement: "Placement",
  settlement: "Settlement",
  free_bet: "Free Bet",
};

const guidedFieldFallbackMessages: Record<GuidedEntryFieldKey, string> = {
  offer: "Add The Offer Name As Shown.",
  bookmaker: "Choose The Bookmaker.",
  bet_type: "Choose The Bet Type.",
  offer_type: "Choose The Offer Type.",
  offer_name: "Choose Or Enter The Offer Name.",
  fixture_type: "Choose The Fixture Type.",
  event_name: "Enter The Event Name.",
  back_stake: "Enter The Back Stake.",
  back_odds: "Enter The Back Odds.",
  exchange: "Choose The Exchange.",
  lay_odds_1: "Enter The Lay Odds.",
  lay_actual: "Confirm The Lay Actual.",
  multi_lay_outcomes: "Complete The Multi-Lay Outcome Names And Odds.",
  multi_lay_placements: "Record Actual Multi-Lay Branch Placements.",
  settlement: "Confirm The Settlement Date And Outcome.",
  free_bet_bridge: "Create The Free Bet.",
};

function isBonusLockInOfferType(value: string): boolean {
  return value === "Bonus Lock-In" || value === "Refund";
}

type ResultOption = {
  value: string;
  label: string;
};

type SportsbookRecord = {
  lay_plan_json?: string | null;
  profit_boost_source_json?: string | null;
  conditional_benefit_json?: string | null;
  offer_group_id: string;
  bet_role: "Standalone" | "Trigger" | "Wagering" | "RewardUse";
  wagering_contribution: string;
  promotion_json?: string | null;
  sportsbook_bet_id: string;
  profile_id: string;
  event_name: string;
  offer_text: string;
  bookmaker: string;
  offer_type: string;
  bet_type: string;
  offer_name: string;
  fixture_type: string;
  market: string;
  status: string;
  result: string;
  back_stake: string;
  back_odds: string;
  profit_boost_mode: string;
  base_back_odds: string;
  profit_boost_percent: string;
  maximum_boost_winnings: string;
  actual_accepted_back_odds: string;
  source_combo_preset_id: string;
  source_combo_preset_version: number;
  bonus_trigger: string;
  maximum_bonus: string;
  bonus_retention_rate: string;
  match_strategy: string;
  lay_odds_1: string;
  multi_lay_outcome_1_name: string;
  multi_lay_outcomes_json: string;
  lay_actual: string;
  lay_matched_stake_1: string;
  back_placement_confirmed: boolean | null;
  requested_lay_stake: string | null;
  lay_commission_1: string;
  exchange_name: string;
  date_settled: string;
  partial_lay_reminder_state: string;
  partial_lay_reminder_due_at: string;
  partial_lay_reminder_reason: string;
  partial_lay_reminder_resolution_note: string;
  partial_lay_reminder_resolved_at: string;
  partial_lay_reminder_resolved_by: string;
  user_notes: string;
  manual_override_value: string;
  manual_override_reason: string;
  created_at: string;
  updated_at: string;
  calculation_state: string;
  calculation_notes: string[];
  match_rating: string | null;
  reference_lay_stake_standard: string | null;
  reference_lay_stake_underlay: string | null;
  reference_lay_stake_overlay: string | null;
  multi_lay_actual?: MultiLayActual | null;
  calculated_liability_1: string | null;
  scenario_pnl_if_back_wins: string | null;
  scenario_pnl_if_lay_wins: string | null;
  scenario_pnl_if_outcome_2_wins: string | null;
  scenario_pnl_if_outcome_3_wins: string | null;
  projected_current_pnl: string | null;
  actual_net_pnl: string | null;
  final_net_pnl: string | null;
  reporting_value: string | null;
  lay_status: string;
  counts_as_open: boolean;
  is_overdue: boolean;
  reference_boosted_odds: string | null;
  effective_back_odds: string | null;
  profit_boost_source: string | null;
  profit_boost_raw_derived_odds: string | null;
  profit_boost_bookmaker_total_return: string | null;
  profit_boost_effective_odds_return: string | null;
  profit_boost_potential_profit: string | null;
  profit_boost_equation: string | null;
};

type SportsbookPromotionPosition = {
  offer_group_id: string;
  trigger_bet_id: string;
  cash_pnl_now: string;
  locked_reward_face_value: string;
  estimated_convertible_value: string;
  projected_final_offer_pnl: string;
  wagering_completed: string;
  wagering_target: string | null;
  wagering_remaining: string | null;
  reward_status: string;
  review_required: boolean;
  review_message: string;
};

type LinkedFreeBetRecord = {
  award_review_required?: boolean;
  award_review_notes?: string[];
  award_removal_block_reason?: string;
  free_bet_id: string;
  event_name: string;
  offer_text: string;
  offer_name?: string;
  bookmaker: string;
  status: string;
  result: string;
  free_bet_value: string;
  expiry_datetime: string;
  origin_qual_bet_id: string;
  origin_qual_bet_native_id: string;
  origin_qual_bet_resolution_state: string;
  source_award_split_index: number;
  source_award_split_total: number;
};

type SportsbookFormState = {
  multi_lay_correction_reason?: string;
  correction_reason?: string;
  lay_plan_json?: string | null;
  profit_boost_source_json?: string | null;
  conditional_benefit_json?: string | null;
  offer_group_id: string;
  bet_role: "Standalone" | "Trigger" | "Wagering" | "RewardUse";
  wagering_contribution: string;
  promotion_json?: string | null;
  sportsbook_bet_id?: string;
  event_name: string;
  offer_text: string;
  bookmaker: string;
  offer_type: string;
  bet_type: string;
  offer_name: string;
  fixture_type: string;
  market: string;
  status: string;
  result: string;
  back_stake: string;
  back_odds: string;
  profit_boost_mode: string;
  base_back_odds: string;
  profit_boost_percent: string;
  maximum_boost_winnings: string;
  actual_accepted_back_odds: string;
  source_combo_preset_id: string;
  source_combo_preset_version: number;
  bonus_trigger: string;
  maximum_bonus: string;
  bonus_retention_rate: string;
  match_strategy: string;
  lay_odds_1: string;
  multi_lay_outcome_1_name: string;
  multi_lay_outcomes_json: string;
  lay_actual: string;
  lay_matched_stake_1: string;
  back_placement_confirmed: boolean | null;
  requested_lay_stake: string | null;
  lay_commission_1: string;
  exchange_name: string;
  date_settled: string;
  user_notes: string;
  manual_override_value: string;
  manual_override_reason: string;
};

type SportsbookEditorTabId = "setup" | "matching" | "placement" | "settlement" | "free_bet";

type ExchangeCommissionRecord = {
  profile_id: string;
  exchange_name: string;
  commission_rate: string;
  created_at: string;
  updated_at: string;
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
};

type CommonBetCombo = {
  preset_id: string;
  name: string;
  bookmaker: string;
  bookmakers: string[];
  offer_type: string;
  bet_type: string;
  offer_name: string;
  fixture_type: string;
  default_back_stake: string;
  minimum_back_odds: string;
  default_strategy: string;
  allowed_strategies: string[];
  version: number;
};

type LayStakePreview = {
  suggested: string;
  modeLabel: string;
  note: string;
};

type ScenarioBranchLabel = {
  possible: string;
  settled: string;
};

type ScenarioBranchLabels = {
  backWinLabel: ScenarioBranchLabel;
  layWinLabel: ScenarioBranchLabel;
  outcome2Label: ScenarioBranchLabel | null;
  outcome3Label: ScenarioBranchLabel | null;
};

type MultiLayPlacementState = "pending" | "placed";

type MultiLayOutcomeInput = {
  execution?: MultiLayExecution;
  commission?: string;
  calculationVersion?: string;
  backingType?: string;
  id: string;
  label: string;
  layOdds: string;
  standardLayStake?: string;
  underlayStake?: string;
  liability?: string;
  placedExchange?: string;
  placedLayOdds?: string;
  placedMatchedStake?: string;
  placementState?: MultiLayPlacementState;
};

type MultiLayPrimaryPlacementState = {
  execution?: MultiLayExecution;
  commission?: string;
  calculationVersion?: string;
  backingType?: string;
  placedExchange: string;
  placedLayOdds: string;
  placedMatchedStake: string;
  placementState: MultiLayPlacementState;
};

type PartialLayLegInput = {
  id: string;
  exchangeName: string;
  layOdds: string;
  matchedStake: string;
  isFinal: boolean;
};

type SportsbookOddsIssue = {
  key: string;
  message: string;
};

function getSportsbookOddsIssues(
  formState: SportsbookFormState,
  extraOutcomes: MultiLayOutcomeInput[],
  primaryPlacement: MultiLayPrimaryPlacementState,
  partialLayLegs: PartialLayLegInput[]
): SportsbookOddsIssue[] {
  const values: Array<{ key: string; value: string }> = [
    { key: "back_odds", value: formState.back_odds },
    { key: "base_back_odds", value: formState.base_back_odds },
    { key: "actual_accepted_back_odds", value: formState.actual_accepted_back_odds },
    { key: "lay_odds_1", value: formState.lay_odds_1 },
    { key: "multi_lay_primary_placed_odds", value: primaryPlacement.placedLayOdds },
    ...extraOutcomes.flatMap((outcome) => [
      { key: `multi_lay_${outcome.id}_odds`, value: outcome.layOdds },
      { key: `multi_lay_${outcome.id}_placed_odds`, value: outcome.placedLayOdds ?? "" },
    ]),
    ...partialLayLegs.map((leg) => ({
      key: `partial_lay_${leg.id}_odds`,
      value: leg.layOdds,
    })),
  ];

  return values.flatMap(({ key, value }) => {
    const message = getSportsbookOddsInputError(value);
    return message ? [{ key, message }] : [];
  });
}

type MultiLayPlannerLeg = {
  key: string;
  label: string;
  exchangeName: string;
  commissionRate: string;
  layOdds: number;
  standardLay: string;
  underlayLay: string;
  liability: string;
  layReturnsAfterCommission: string;
};

type MultiLayPlannerSummary = {
  legs: MultiLayPlannerLeg[];
  noSelectionPnl: string;
  landedOutcomePnls: Array<{
    key: string;
    label: string;
    pnl: string;
  }>;
  currentValue: string;
  totalLiability: string;
};

type ParsedMultiLayState = {
  primaryPlacement: MultiLayPrimaryPlacementState;
  extraOutcomes: MultiLayOutcomeInput[];
};

type MultiLayPlacementRow = {
  key: string;
  label: string;
  effectiveStake: string;
  standardStake: string;
  underlayStake: string;
  liability: string;
  placedExchange: string;
  placedLayOdds: string;
  placedMatchedStake: string;
  placementState: MultiLayPlacementState;
};

type MultiLayResultsGridRow = {
  key: string;
  outcomeLabel: string;
  bookmakerValue: string;
  branchValues: Record<string, string>;
  profit: string;
};

type ExchangeCommissionLookup = Record<string, string>;

type SportsbookCalculationPreview = {
  lay_commission_1: string | null;
  calculation_state: string;
  calculation_notes: string[];
  match_rating: string | null;
  reference_lay_stake_standard: string | null;
  reference_lay_stake_underlay: string | null;
  reference_lay_stake_overlay: string | null;
  multi_lay_actual?: MultiLayActual | null;
  calculated_liability_1: string | null;
  scenario_pnl_if_back_wins: string | null;
  scenario_pnl_if_lay_wins: string | null;
  scenario_pnl_if_outcome_2_wins: string | null;
  scenario_pnl_if_outcome_3_wins: string | null;
  projected_current_pnl: string | null;
  actual_net_pnl: string | null;
  final_net_pnl: string | null;
  reporting_value: string | null;
  lay_status: string;
  counts_as_open: boolean;
  is_overdue: boolean;
  reference_boosted_odds: string | null;
  effective_back_odds: string | null;
  profit_boost_source: string | null;
  profit_boost_raw_derived_odds: string | null;
  profit_boost_bookmaker_total_return: string | null;
  profit_boost_effective_odds_return: string | null;
  profit_boost_potential_profit: string | null;
  profit_boost_equation: string | null;
};

type PayoutOddsPreview = {
  raw_implied_odds: string;
  raw_is_approximate: boolean;
  effective_odds: string;
  application_allowed: boolean;
  application_block_reason: string;
};

type AppliedPayoutOdds = {
  inputKey: string;
  odds: string;
};

type OutcomeModalState = {
  rowId: string;
  status: string;
  result: string;
  date_settled: string;
};

type PartialLayReminderEditorState = {
  rowId: string;
  due_at: string;
  reason: string;
  resolution_note: string;
  wasActive: boolean;
};

type FreeBetBridgeSplitState = {
  split_id: string;
  free_bet_value: string;
  offer_name: string;
  bet_type: string;
  fixture_type: string;
  expiry_datetime: string;
  retention_mode: string;
  user_notes: string;
};

type FreeBetBridgeModalState = {
  operation_id: string;
  operation_completed?: boolean;
  sourceRowId: string;
  bookmaker: string;
  offer_type: string;
  offer_name: string;
  bet_type: string;
  fixture_type: string;
  free_bet_status: string;
  free_bet_value: string;
  expiry_datetime: string;
  retention_mode: string;
  expected_award_value: string;
  variance_reason: string;
  user_notes: string;
  splits: FreeBetBridgeSplitState[];
};

type SportsbookTableMode =
  | "recent"
  | "settling-soon"
  | "pending-placed"
  | "prospecting"
  | "underlays"
  | "overlays";

type SportsbookIssueFilter =
  | "any"
  | "all-issues"
  | "back-unplaced"
  | "no-settle-date"
  | "outcome-needed"
  | "lay-recheck";

type SportsbookTableFilterState = {
  bookmaker: string;
  offer_type: string;
  fixture_type: string;
  bet_type: string;
  match_strategy: string;
  lay_status: string;
  back_bet_status: string;
  status: string;
  issue_type: SportsbookIssueFilter;
  min_value: string;
  max_value: string;
};

type SportsbookColumnKey =
  | "date_settled"
  | "bookmaker"
  | "event_name"
  | "offer_name"
  | "offer_details"
  | "match_strategy"
  | "lay_status"
  | "back_bet_status"
  | "displayed_value"
  | "status"
  | "actions";

type SportsbookColumnWidths = Partial<Record<SportsbookColumnKey, number>>;

const sportsbookPlaceholderStatuses = new Set(["Prospecting", "Not Placed"]);
const freeBetAwardingOfferTypes = new Set([
  "Bet & Get",
  "Sign up / Welcome",
  "Reload",
  "Refund",
  "Cashback",
]);

function isFreeBetAwardingOffer(offerType: string): boolean {
  return freeBetAwardingOfferTypes.has(offerType);
}

function getDisplayedValue(
  calculation: Pick<
    SportsbookCalculationPreview,
    "projected_current_pnl" | "final_net_pnl" | "reporting_value"
  > | null,
  fallback: Pick<
    SportsbookRecord,
    "projected_current_pnl" | "final_net_pnl" | "reporting_value"
  > | null
): string {
  return (
    calculation?.reporting_value ??
    calculation?.final_net_pnl ??
    calculation?.projected_current_pnl ??
    fallback?.reporting_value ??
    fallback?.final_net_pnl ??
    fallback?.projected_current_pnl ??
    "—"
  );
}

function getDisplayedValueLabel(
  calculation: Pick<
    SportsbookCalculationPreview,
    "projected_current_pnl" | "final_net_pnl" | "reporting_value"
  > | null,
  fallback: Pick<
    SportsbookRecord,
    "projected_current_pnl" | "final_net_pnl" | "reporting_value"
  > | null
): string {
  if (calculation?.final_net_pnl ?? fallback?.final_net_pnl) {
    return "Final value";
  }
  return "Current value";
}

const sportsbookTableColumns: TableColumn[] = ledgerColumnContracts["sportsbook-bets"];

const defaultVisibleSportsbookColumns = new Set<SportsbookColumnKey>([
  "date_settled",
  "bookmaker",
  "event_name",
  "offer_name",
  "offer_details",
  "match_strategy",
  "lay_status",
  "back_bet_status",
  "displayed_value",
  "status",
  "actions",
]);

const columnHideableKeys = new Set<SportsbookColumnKey>([
  "date_settled",
  "bookmaker",
  "event_name",
  "offer_name",
  "offer_details",
  "match_strategy",
]);

const emptyTableFilters: SportsbookTableFilterState = {
  bookmaker: "",
  offer_type: "",
  fixture_type: "",
  bet_type: "",
  match_strategy: "",
  lay_status: "",
  back_bet_status: "",
  status: "",
  issue_type: "any",
  min_value: "",
  max_value: "",
};

const defaultSportsbookColumnWidths: Record<SportsbookColumnKey, number> = ledgerColumnWidths["sportsbook-bets"] as Record<SportsbookColumnKey, number>;

const sportsbookTableModes: Array<{ value: SportsbookTableMode; label: string }> = [
  { value: "recent", label: "Recent" },
  { value: "settling-soon", label: "Settling soon" },
  { value: "pending-placed", label: "Placed in range" },
  { value: "prospecting", label: "Prospecting" },
  { value: "underlays", label: "Underlays" },
  { value: "overlays", label: "Overlays" },
];

function getDisplayedValueForRow(
  row: Pick<SportsbookRecord, "projected_current_pnl" | "final_net_pnl" | "reporting_value">
): string {
  return displayedCurrentFinalValue(row);
}

function getOfferDetailsTokens(row: Pick<SportsbookRecord, "offer_type" | "fixture_type" | "bet_type">): string[] {
  return [row.offer_type, row.fixture_type, row.bet_type]
    .map((value) => getCompactSportsbookLabel(value))
    .filter(Boolean);
}

function getOfferDetailsText(row: Pick<SportsbookRecord, "offer_type" | "fixture_type" | "bet_type">): string {
  const tokens = getOfferDetailsTokens(row);
  return tokens.length > 0 ? tokens.join(" • ") : "—";
}

function parseCurrencyLikeValue(value: string | null | undefined): number | null {
  if (!value) {
    return null;
  }

  const normalized = value.replace(/[^\d+-.]/g, "");
  if (!normalized) {
    return null;
  }

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatCurrencyValue(value: number): string {
  return formatFinancialValue(value);
}

function getDisplayedValueLabelForRow(
  row: Pick<SportsbookRecord, "projected_current_pnl" | "final_net_pnl" | "reporting_value">
): string {
  return currentFinalValueLabel(row);
}

function getBetSetupComplete(formState: SportsbookFormState): boolean {
  return Boolean(
    formState.bookmaker.trim() &&
      formState.bet_type.trim() &&
      formState.offer_type.trim() &&
      formState.fixture_type.trim() &&
      formState.event_name.trim()
  );
}

function getMatchingSetupComplete(formState: SportsbookFormState): boolean {
  return Boolean(
    formState.bookmaker.trim() &&
      formState.bet_type.trim() &&
      formState.offer_type.trim() &&
      formState.fixture_type.trim()
  );
}

function getMissingBetSetupFields(formState: SportsbookFormState): string[] {
  const requiredFields: Array<{ label: string; value: string }> = [
    { label: "Bookmaker", value: formState.bookmaker },
    { label: "Bet type", value: formState.bet_type },
    { label: "Offer type", value: formState.offer_type },
    { label: "Fixture type", value: formState.fixture_type },
    { label: "Event name", value: formState.event_name },
  ];

  return requiredFields
    .filter((field) => !field.value.trim())
    .map((field) => field.label);
}

function getMissingPlacementFields(
  formState: SportsbookFormState,
  resolvedCommission: string,
  extraOutcomes: MultiLayOutcomeInput[]
): string[] {
  const requiresPlacedPlan =
    formState.status === "Placed" ||
    formState.status === "Settled" ||
    formState.status === "Free Bet Awarded" ||
    formState.result !== "Pending";

  if (!requiresPlacedPlan) {
    return [];
  }

  const missing = getCalculatorMissingFields(formState, resolvedCommission, extraOutcomes);

  if (!formState.date_settled.trim()) {
    missing.push("Settles");
  }

  return missing;
}

function getCalculatorPanelTitle(formState: SportsbookFormState): string {
  const offerType = formState.offer_type.trim() || "Offer type pending";
  const strategy = formState.match_strategy.trim() || "Strategy pending";
  return `${offerType} + ${strategy}`;
}

function getComparableDate(value: string): number | null {
  if (!value.trim()) {
    return null;
  }

  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function getIssueFilterMatch(row: SportsbookRecord, issueType: SportsbookIssueFilter): boolean {
  if (issueType === "any") {
    return true;
  }

  const issueLabels = new Set(getSportsbookIssueBadges(row).map((badge) => badge.label));

  if (issueType === "all-issues") {
    return issueLabels.size > 0;
  }

  if (issueType === "back-unplaced") {
    return issueLabels.has("Back Unplaced");
  }

  if (issueType === "no-settle-date") {
    return issueLabels.has("No Settle Date");
  }

  if (issueType === "outcome-needed") {
    return issueLabels.has("Outcome Needed");
  }

  if (issueType === "lay-recheck") {
    return issueLabels.has("Lay Recheck") || issueLabels.has("Lay Recheck Overdue");
  }

  return true;
}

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

function formatEditorSettlesDate(value: string): string {
  if (!value.trim()) {
    return "—";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" }).format(date);
  const day = date.getDate();
  const month = new Intl.DateTimeFormat("en-GB", { month: "long" }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  return `${weekday} ${day}${ordinalSuffix(day)} ${month}, ${time}`;
}

function getStrategyToneClass(strategy: string): string {
  switch (strategy.trim()) {
    case "Underlay":
      return " table-chip-strategy-underlay";
    case "Overlay":
      return " table-chip-strategy-overlay";
    case "Standard":
      return " table-chip-strategy-standard";
    case "Custom":
      return " table-chip-strategy-custom";
    case "No Lay":
      return " table-chip-strategy-no-lay";
    case "Partial Lay":
      return " table-chip-strategy-partial-lay";
    case "Multilay":
      return " table-chip-strategy-multilay";
    case "Multilay-Underlay":
      return " table-chip-strategy-multilay-underlay";
    default:
      return "";
  }
}

function getCompactSportsbookLabel(value: string): string {
  return compactLedgerLabel(value);
}

function truncateHeaderTitle(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, Math.max(0, maxLength - 4)).trimEnd()} ...`;
}

function createBlankForm(defaultBonusRetentionRate = "70"): SportsbookFormState {
  return {
    correction_reason: "",
    lay_plan_json: null,
    profit_boost_source_json: null,
    conditional_benefit_json: null,
    offer_group_id: "",
    bet_role: "Standalone",
    wagering_contribution: "",
    promotion_json: null,
    event_name: "",
    offer_text: "",
    bookmaker: "",
    offer_type: "",
    bet_type: "",
    offer_name: "",
    fixture_type: "",
    market: "",
    status: "Prospecting",
    result: "Pending",
    back_stake: "",
    back_odds: "",
    profit_boost_mode: "displayed_odds",
    base_back_odds: "",
    profit_boost_percent: "",
    maximum_boost_winnings: "",
    actual_accepted_back_odds: "",
    source_combo_preset_id: "",
    source_combo_preset_version: 0,
    bonus_trigger: "",
    maximum_bonus: "",
    bonus_retention_rate: defaultBonusRetentionRate,
    match_strategy: "Standard",
    lay_odds_1: "",
    multi_lay_outcome_1_name: "",
    multi_lay_outcomes_json: "[]",
    lay_actual: "",
    lay_matched_stake_1: "",
    back_placement_confirmed: null,
    requested_lay_stake: null,
    lay_commission_1: "",
    exchange_name: "Smarkets",
    date_settled: "",
    user_notes: "",
    manual_override_value: "",
    manual_override_reason: "",
  };
}

function recordToForm(record: SportsbookRecord): SportsbookFormState {
  return {
    correction_reason: "",
    lay_plan_json: record.lay_plan_json ?? null,
    profit_boost_source_json: record.profit_boost_source_json ?? null,
    conditional_benefit_json: record.conditional_benefit_json ?? null,
    offer_group_id: record.offer_group_id || "",
    bet_role: record.bet_role || "Standalone",
    wagering_contribution: record.wagering_contribution || "",
    promotion_json: record.promotion_json ?? null,
    sportsbook_bet_id: record.sportsbook_bet_id,
    event_name: record.event_name,
    offer_text: record.offer_text,
    bookmaker: record.bookmaker,
    offer_type: record.offer_type,
    bet_type: normalizeSportsbookBetType(record.bet_type),
    offer_name: record.offer_name,
    fixture_type: record.fixture_type,
    market: record.market,
    status: record.status,
    result: record.result,
    back_stake: record.back_stake,
    back_odds: record.back_odds,
    profit_boost_mode: record.profit_boost_mode || "displayed_odds",
    base_back_odds: record.base_back_odds,
    profit_boost_percent: record.profit_boost_percent,
    maximum_boost_winnings: record.maximum_boost_winnings,
    actual_accepted_back_odds: record.actual_accepted_back_odds,
    source_combo_preset_id: record.source_combo_preset_id || "",
    source_combo_preset_version: record.source_combo_preset_version || 0,
    bonus_trigger: record.bonus_trigger,
    maximum_bonus: record.maximum_bonus,
    bonus_retention_rate: normalizeBonusRetentionPercentForUi(record.bonus_retention_rate),
    match_strategy: record.match_strategy,
    lay_odds_1: record.lay_odds_1,
    multi_lay_outcome_1_name: record.multi_lay_outcome_1_name,
    multi_lay_outcomes_json: record.multi_lay_outcomes_json,
    lay_actual: record.lay_actual,
    lay_matched_stake_1: record.lay_matched_stake_1,
    back_placement_confirmed: record.back_placement_confirmed ?? null,
    requested_lay_stake: record.requested_lay_stake ?? null,
    lay_commission_1: record.lay_commission_1,
    exchange_name: record.exchange_name,
    date_settled: toDateTimeLocalValue(record.date_settled),
    user_notes: record.user_notes,
    manual_override_value: record.manual_override_value,
    manual_override_reason: record.manual_override_reason,
  };
}

type ProfitBoostSourceDraft = {
  schema_version: "profit-boost-source-v1";
  revision: number;
  mode: string;
  boosted_back_odds: string;
  total_potential_return: string;
  potential_profit: string;
  base_back_odds: string;
  profit_boost_percent: string;
  maximum_boost_winnings: string;
};

type ConditionalBenefitDraft = {
  schema_version: "conditional-benefit-v1";
  revision: number;
  refund_kind: "cash" | "free_bet";
  eligibility: "pending" | "eligible" | "not_eligible";
  eligible_amount: string;
  refund_cap: string;
  actual_receipt_amount: string;
  receipt_identity: string;
  receipt_date: string;
  linked_awarded_credit_id: string;
};

function parseJsonObject<T>(raw: string | null | undefined): Partial<T> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed as Partial<T> : {};
  } catch {
    return {};
  }
}

function getProfitBoostSourceDraft(form: SportsbookFormState): ProfitBoostSourceDraft {
  const saved = parseJsonObject<ProfitBoostSourceDraft>(form.profit_boost_source_json);
  const mode = form.profit_boost_mode || saved.mode || "displayed_odds";
  return {
    schema_version: "profit-boost-source-v1",
    revision: Number(saved.revision ?? 0),
    mode,
    boosted_back_odds: saved.boosted_back_odds || (mode === "displayed_odds" ? form.back_odds : ""),
    total_potential_return: saved.total_potential_return || "",
    potential_profit: saved.potential_profit || "",
    base_back_odds: form.base_back_odds || saved.base_back_odds || "",
    profit_boost_percent: form.profit_boost_percent || saved.profit_boost_percent || "",
    maximum_boost_winnings: form.maximum_boost_winnings || saved.maximum_boost_winnings || "",
  };
}

function getConditionalBenefitDraft(form: SportsbookFormState): ConditionalBenefitDraft {
  const saved = parseJsonObject<ConditionalBenefitDraft>(form.conditional_benefit_json);
  return {
    schema_version: "conditional-benefit-v1",
    revision: Number(saved.revision ?? 0),
    refund_kind: saved.refund_kind === "free_bet" ? "free_bet" : "cash",
    eligibility: saved.eligibility === "eligible" || saved.eligibility === "not_eligible"
      ? saved.eligibility
      : "pending",
    eligible_amount: saved.eligible_amount || form.maximum_bonus || "",
    refund_cap: saved.refund_cap || "",
    actual_receipt_amount: saved.actual_receipt_amount || "",
    receipt_identity: saved.receipt_identity || "",
    receipt_date: saved.receipt_date || "",
    linked_awarded_credit_id: saved.linked_awarded_credit_id || "",
  };
}

function serializeOfferMetadata(form: SportsbookFormState): SportsbookFormState {
  if (form.offer_type === "Profit Boost") {
    return {
      ...form,
      conditional_benefit_json: null,
      profit_boost_source_json: JSON.stringify(getProfitBoostSourceDraft(form)),
    };
  }
  if (form.offer_type === "Cashback") {
    const benefit = getConditionalBenefitDraft(form);
    return {
      ...form,
      profit_boost_source_json: null,
      conditional_benefit_json: JSON.stringify(benefit),
      maximum_bonus: benefit.eligible_amount,
    };
  }
  return { ...form, profit_boost_source_json: null, conditional_benefit_json: null };
}

function parseNumericInput(value: string): number | null {
  const normalized = value.trim();
  if (!normalized) {
    return null;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatPreviewMoney(value: number): string {
  return value.toFixed(2);
}

function formatPreviewFinancialValue(value: number | string | null | undefined): string {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? parseCurrencyLikeValue(value)
        : null;
  return parsed === null ? "—" : formatFinancialValue(parsed);
}

function renderPreviewFinancialValue(value: number | string | null | undefined) {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? parseCurrencyLikeValue(value)
        : null;
  return parsed === null ? (
    <span className="projected-outcome-financial-value financial-value financial-value-neutral">
      £ -
    </span>
  ) : (
    <FinancialValue
      className="projected-outcome-financial-value"
      value={parsed}
      zeroTone="neutral"
    />
  );
}

function renderNeutralPreviewFinancialValue(value: number | string | null | undefined) {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? parseCurrencyLikeValue(value)
        : null;
  return parsed === null ? (
    <span className="projected-outcome-financial-value financial-value financial-value-neutral">
      £ -
    </span>
  ) : (
    <FinancialValue className="projected-outcome-financial-value" tone="neutral" value={parsed} />
  );
}

function formatSignedPreviewMoney(value: number): string {
  if (value > 0) {
    return `+${formatPreviewMoney(value)}`;
  }
  if (value < 0) {
    return formatPreviewMoney(value);
  }
  return formatPreviewMoney(0);
}

function toInlineUpdatePayload(record: SportsbookRecord, overrides?: Partial<SportsbookFormState>) {
  const formState = {
    ...recordToForm(record),
    ...(overrides ?? {}),
  };

  return {
    event_name: formState.event_name,
    lay_plan_json: formState.lay_plan_json,
    profit_boost_source_json: serializeOfferMetadata(formState).profit_boost_source_json,
    conditional_benefit_json: serializeOfferMetadata(formState).conditional_benefit_json,
    offer_group_id: formState.offer_group_id,
    bet_role: formState.bet_role,
    wagering_contribution: formState.wagering_contribution,
    promotion_json: formState.promotion_json,
    offer_text: formState.offer_text,
    bookmaker: formState.bookmaker,
    offer_type: formState.offer_type,
    bet_type: formState.bet_type,
    offer_name: formState.offer_name,
    fixture_type: formState.fixture_type,
    market: formState.market,
    status: formState.status,
    result: formState.result,
    back_stake: formState.back_stake,
    back_odds: formState.back_odds,
    profit_boost_mode: formState.profit_boost_mode,
    base_back_odds: formState.base_back_odds,
    profit_boost_percent: formState.profit_boost_percent,
    maximum_boost_winnings: formState.maximum_boost_winnings,
    actual_accepted_back_odds: formState.actual_accepted_back_odds,
    source_combo_preset_id: formState.source_combo_preset_id,
    source_combo_preset_version: formState.source_combo_preset_version,
    bonus_trigger: formState.bonus_trigger,
    maximum_bonus: formState.maximum_bonus,
    bonus_retention_rate: formState.bonus_retention_rate,
    match_strategy: formState.match_strategy,
    lay_odds_1: formState.lay_odds_1,
    multi_lay_outcome_1_name: formState.multi_lay_outcome_1_name,
    multi_lay_outcomes_json: formState.multi_lay_outcomes_json,
    lay_actual: formState.lay_actual,
    lay_matched_stake_1: formState.lay_matched_stake_1,
    back_placement_confirmed: formState.back_placement_confirmed,
    requested_lay_stake: formState.requested_lay_stake,
    lay_commission_1: formState.lay_commission_1,
    exchange_name: formState.exchange_name,
    date_settled: fromDateTimeLocalValue(formState.date_settled),
    user_notes: formState.user_notes,
    manual_override_value: formState.manual_override_value,
    manual_override_reason: formState.manual_override_reason,
  };
}

function addMinutesToDateTimeLocalValue(value: string, minutes: number): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    return value;
  }

  const nextDate = new Date(timestamp + minutes * 60_000);
  const year = String(nextDate.getFullYear());
  const month = String(nextDate.getMonth() + 1).padStart(2, "0");
  const day = String(nextDate.getDate()).padStart(2, "0");
  const hours = String(nextDate.getHours()).padStart(2, "0");
  const mins = String(nextDate.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day}T${hours}:${mins}`;
}

function addDaysToDateTimeLocalValue(value: string, days: number): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    return "";
  }

  const nextDate = new Date(timestamp + days * 24 * 60 * 60_000);
  const year = String(nextDate.getFullYear());
  const month = String(nextDate.getMonth() + 1).padStart(2, "0");
  const day = String(nextDate.getDate()).padStart(2, "0");
  const hours = String(nextDate.getHours()).padStart(2, "0");
  const mins = String(nextDate.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day}T${hours}:${mins}`;
}

function createFreeBetBridgeSplit(options: {
  value: string;
  offerName: string;
  betType: string;
  fixtureType: string;
  expiry: string;
  retentionMode: string;
  index?: number;
}): FreeBetBridgeSplitState {
  return {
    split_id: `split-${Date.now()}-${options.index ?? 1}`,
    free_bet_value: options.value,
    offer_name: options.offerName,
    bet_type: options.betType,
    fixture_type: options.fixtureType,
    expiry_datetime: options.expiry,
    retention_mode: options.retentionMode,
    user_notes: "",
  };
}

function createClearedFreeBetBridgeSplit(index = 1): FreeBetBridgeSplitState {
  return createFreeBetBridgeSplit({
    value: "",
    offerName: "",
    betType: "",
    fixtureType: "",
    expiry: "",
    retentionMode: "SNR",
    index,
  });
}

function getFreeBetBridgeSplitTotal(splits: FreeBetBridgeSplitState[]): number {
  return splits.reduce((total, split) => {
    const parsedValue = parseNumericInput(split.free_bet_value);
    return total + (parsedValue ?? 0);
  }, 0);
}

function hasFreeBetBridgeVariance(state: FreeBetBridgeModalState): boolean {
  const expected = parseNumericInput(state.expected_award_value);
  if (expected === null) {
    return false;
  }
  return Math.abs(getFreeBetBridgeSplitTotal(state.splits) - expected) > 0.009;
}

function getFreeBetBridgeValidationMessage(state: FreeBetBridgeModalState): string {
  if (state.splits.length === 0) {
    return "Add at least one free-bet award row.";
  }

  const invalidSplit = state.splits.find((split) => {
    const value = parseNumericInput(split.free_bet_value);
    return value === null || value <= 0 || !split.offer_name.trim() || !split.bet_type.trim() || !split.fixture_type.trim();
  });

  if (invalidSplit) {
    return "Each split needs a positive value, campaign tag, bet type, and fixture type.";
  }

  if (!state.free_bet_status.trim()) {
    return "Choose the free-bet status.";
  }

  if (hasFreeBetBridgeVariance(state) && !state.variance_reason.trim()) {
    return "Explain why the split total differs from the expected award value.";
  }

  return "";
}

function createDefaultMultiLayOutcomes(): MultiLayOutcomeInput[] {
  return [
    {
      id: "outcome2",
      label: "",
      layOdds: "",
      standardLayStake: "",
      underlayStake: "",
      liability: "",
      placedExchange: "",
      placedLayOdds: "",
      placedMatchedStake: "",
      placementState: "pending",
    },
  ];
}

function createDefaultMultiLayPrimaryPlacementState(): MultiLayPrimaryPlacementState {
  return {
    placedExchange: "",
    placedLayOdds: "",
    placedMatchedStake: "",
    placementState: "pending",
  };
}

function sanitizeMultiLayOutcomeLabel(value: string): string {
  return value.slice(0, 20);
}

function createPartialLayLegId(index: number): string {
  return `layleg${index}`;
}

function parsePartialLayLegs(
  serialized: string,
  fallback?: {
    exchangeName: string;
    layOdds: string;
    matchedStake: string;
  }
): PartialLayLegInput[] {
  try {
    const parsed = JSON.parse(serialized);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const legs = parsed
      .map((entry, index) => {
        if (!entry || typeof entry !== "object") {
          return null;
        }

        const record = entry as Record<string, unknown>;
        if (
          !Object.prototype.hasOwnProperty.call(record, "matchedStake") &&
          !Object.prototype.hasOwnProperty.call(record, "exchangeName") &&
          !Object.prototype.hasOwnProperty.call(record, "isFinal")
        ) {
          return null;
        }

        return {
          id:
            typeof record.id === "string" && record.id.trim()
              ? record.id
              : createPartialLayLegId(index + 1),
          exchangeName: typeof record.exchangeName === "string" ? record.exchangeName : "",
          layOdds: typeof record.layOdds === "string" ? record.layOdds : "",
          matchedStake: typeof record.matchedStake === "string" ? record.matchedStake : "",
          isFinal: Boolean(record.isFinal),
        } satisfies PartialLayLegInput;
      })
      .filter((entry): entry is PartialLayLegInput => entry !== null);

    if (legs.length > 0) return legs;
  } catch {
    // Legacy rows can still be represented by the primary matched-stake columns.
  }

  if (fallback && (parseNumericInput(fallback.matchedStake) ?? 0) > 0) {
    return [
      {
        id: createPartialLayLegId(1),
        exchangeName: fallback.exchangeName,
        layOdds: fallback.layOdds,
        matchedStake: fallback.matchedStake,
        isFinal: false,
      },
    ];
  }

  return [];
}

function serializePartialLayLegs(legs: PartialLayLegInput[]): string {
  return JSON.stringify(
    legs.map((leg, index) => ({
      id: leg.id || createPartialLayLegId(index + 1),
      label: `Lay leg ${index + 1}`,
      layOdds: leg.layOdds,
      exchangeName: leg.exchangeName,
      matchedStake: leg.matchedStake,
      isFinal: leg.isFinal,
    }))
  );
}

function createDefaultMultiLayOutcomeLabel(): string {
  return "Outcome 1";
}

function getMultiLayOutcomeLabel(value: string): string {
  return value.trim() || createDefaultMultiLayOutcomeLabel();
}

function createMultiLayOutcomeId(index: number): string {
  return `outcome${index}`;
}

function isMultiLayStrategy(strategy: string): boolean {
  return strategy === "Multilay" || strategy === "Multilay-Underlay";
}

function serializeMultiLayOutcomes(
  formState: SportsbookFormState,
  outcome1Label: string,
  primaryPlacement: MultiLayPrimaryPlacementState,
  outcomes: MultiLayOutcomeInput[],
  plannerSummary?: MultiLayPlannerSummary | null
): string {
  const plannerLegs = new Map(plannerSummary?.legs.map((leg) => [leg.key, leg]) ?? []);
  return JSON.stringify(
    [
      {
        id: "outcome1",
        ...(primaryPlacement.execution ? { execution: primaryPlacement.execution } : {}),
        ...(primaryPlacement.calculationVersion ? { calculationVersion: primaryPlacement.calculationVersion, backingType: primaryPlacement.backingType, commission: primaryPlacement.commission } : {}),
        label: getMultiLayOutcomeLabel(outcome1Label),
        layOdds: formState.lay_odds_1,
        standardLayStake: plannerLegs.get("outcome1")?.standardLay ?? "",
        underlayStake: plannerLegs.get("outcome1")?.underlayLay ?? "",
        liability: plannerLegs.get("outcome1")?.liability ?? "",
        placedExchange: primaryPlacement.placedExchange,
        placedLayOdds: primaryPlacement.placedLayOdds,
        placedMatchedStake: primaryPlacement.placedMatchedStake,
        placementState: primaryPlacement.placementState,
      },
      ...outcomes.map((outcome, index) => ({
        id: outcome.id || createMultiLayOutcomeId(index + 2),
        ...(outcome.commission !== undefined ? { commission: outcome.commission } : {}),
        label: outcome.label,
        layOdds: outcome.layOdds,
        standardLayStake:
          outcome.standardLayStake ?? plannerLegs.get(outcome.id || createMultiLayOutcomeId(index + 2))?.standardLay ?? "",
        underlayStake:
          outcome.underlayStake ?? plannerLegs.get(outcome.id || createMultiLayOutcomeId(index + 2))?.underlayLay ?? "",
        liability:
          outcome.liability ?? plannerLegs.get(outcome.id || createMultiLayOutcomeId(index + 2))?.liability ?? "",
        placedExchange: outcome.placedExchange ?? "",
        placedLayOdds: outcome.placedLayOdds ?? "",
        placedMatchedStake: outcome.placedMatchedStake ?? "",
        placementState: outcome.placementState ?? "pending",
      })),
    ]
  );
}

function parseMultiLayOutcomes(
  serialized: string,
  fallback: {
    outcome1Label: string;
    layOdds1: string;
    exchangeName: string;
    layActual: string;
  }
): ParsedMultiLayState {
  const defaultPrimaryPlacement = createDefaultMultiLayPrimaryPlacementState();
  let primaryPlacement = {
    ...defaultPrimaryPlacement,
    placedExchange: fallback.exchangeName,
    placedLayOdds: fallback.layOdds1,
    placedMatchedStake: fallback.layActual,
    placementState: parseNumericInput(fallback.layActual) !== null ? "placed" : "pending",
  } satisfies MultiLayPrimaryPlacementState;

  try {
    const parsed = JSON.parse(serialized);
    if (!Array.isArray(parsed)) {
      return {
        primaryPlacement,
        extraOutcomes: createDefaultMultiLayOutcomes(),
      };
    }

    const outcomes = parsed.reduce<MultiLayOutcomeInput[]>((accumulator, entry, index) => {
        if (!entry || typeof entry !== "object") {
          return accumulator;
        }

        const record = entry as Partial<MultiLayOutcomeInput>;
        const resolvedId =
          typeof record.id === "string" && record.id.trim()
            ? record.id
            : createMultiLayOutcomeId(index + 1);

        const normalized = {
          execution: record.execution,
          commission: typeof record.commission === "string" ? record.commission : undefined,
          calculationVersion: typeof record.calculationVersion === "string" ? record.calculationVersion : undefined,
          backingType: typeof record.backingType === "string" ? record.backingType : undefined,
          id: resolvedId,
          label: typeof record.label === "string" ? record.label : "",
          layOdds: typeof record.layOdds === "string" ? record.layOdds : "",
          standardLayStake:
            typeof record.standardLayStake === "string" ? record.standardLayStake : "",
          underlayStake:
            typeof record.underlayStake === "string" ? record.underlayStake : "",
          liability: typeof record.liability === "string" ? record.liability : "",
          placedExchange:
            typeof record.placedExchange === "string" ? record.placedExchange : "",
          placedLayOdds: typeof record.placedLayOdds === "string" ? record.placedLayOdds : "",
          placedMatchedStake:
            typeof record.placedMatchedStake === "string" ? record.placedMatchedStake : "",
          placementState:
            record.placementState === "placed" || record.placementState === "pending"
              ? record.placementState
              : "pending",
        } satisfies MultiLayOutcomeInput;

        if (resolvedId === "outcome1") {
          primaryPlacement = {
            execution: normalized.execution,
            commission: normalized.commission,
            calculationVersion: normalized.calculationVersion,
            backingType: normalized.backingType,
            placedExchange: normalized.placedExchange || fallback.exchangeName,
            placedLayOdds: normalized.placedLayOdds || fallback.layOdds1,
            placedMatchedStake: normalized.placedMatchedStake || fallback.layActual,
            placementState:
              normalized.placementState === "placed" ||
              parseNumericInput(normalized.placedMatchedStake || fallback.layActual) !== null
                ? "placed"
                : "pending",
          };
          return accumulator;
        }

        accumulator.push({
          ...normalized,
        });
        return accumulator;
      }, []);

    return {
      primaryPlacement,
      extraOutcomes: outcomes.length > 0 ? outcomes : createDefaultMultiLayOutcomes(),
    };
  } catch {
    return {
      primaryPlacement,
      extraOutcomes: createDefaultMultiLayOutcomes(),
    };
  }
}

function getComparableDirtyState(
  formState: SportsbookFormState,
  outcome1Label: string,
  extraOutcomes: MultiLayOutcomeInput[],
  partialLayLegs: PartialLayLegInput[],
  primaryPlacement: MultiLayPrimaryPlacementState
): SportsbookFormState {
  if (isMultiLayStrategy(formState.match_strategy)) {
    return {
      ...formState,
      multi_lay_outcome_1_name: getMultiLayOutcomeLabel(outcome1Label),
      multi_lay_outcomes_json: serializeMultiLayOutcomes(
        formState,
        outcome1Label,
        primaryPlacement,
        extraOutcomes
      ),
    };
  }

  return {
    ...formState,
    multi_lay_outcome_1_name: "",
    multi_lay_outcomes_json: partialLayLegs.length > 0 ? serializePartialLayLegs(partialLayLegs) : "[]",
  };
}

const settledFinancialCorrectionFields: ReadonlyArray<keyof SportsbookFormState> = [
  "status",
  "result",
  "back_stake",
  "back_odds",
  "actual_accepted_back_odds",
  "match_strategy",
  "lay_odds_1",
  "lay_actual",
  "lay_matched_stake_1",
  "lay_commission_1",
  "exchange_name",
  "requested_lay_stake",
  "back_placement_confirmed",
  "date_settled",
  "manual_override_value",
  "bonus_trigger",
  "maximum_bonus",
  "bonus_retention_rate",
];

function hasSettledFinancialCorrection(
  current: SportsbookFormState,
  original: SportsbookFormState
): boolean {
  if (!["Settled", "Void", "Cancelled", "Free Bet Awarded"].includes(original.status)) {
    return false;
  }
  return settledFinancialCorrectionFields.some(
    (field) => String(current[field] ?? "") !== String(original[field] ?? "")
  );
}

function hasSettledMultiLayExecutionCorrection(
  current: MultiLayPrimaryPlacementState,
  original: SportsbookFormState
): boolean {
  if (!["Settled", "Void", "Cancelled", "Free Bet Awarded"].includes(original.status)) return false;
  const recorded = parseMultiLayOutcomes(original.multi_lay_outcomes_json, {
    outcome1Label: original.multi_lay_outcome_1_name,
    layOdds1: original.lay_odds_1,
    exchangeName: original.exchange_name,
    layActual: original.lay_actual,
  }).primaryPlacement.execution;
  return JSON.stringify(current.execution ?? null) !== JSON.stringify(recorded ?? null);
}

async function copyToClipboard(value: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
    return false;
  }

  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

function getSportsbookResultOptions(
  offerType: string,
  strategy: string,
  bonusTrigger: string
): ResultOption[] {
  if (offerType === "Double Delight / Hat-trick Heaven") {
    return [
      { value: "Pending", label: "Pending" },
      {
        value: "Outcome 1 Won",
        label: "Player scored first but no further goals",
      },
      {
        value: "Outcome 2 Won",
        label: "Player scored first and again (2 goals)",
      },
      {
        value: "Outcome 3 Won",
        label: "Player scored first and got a hat-trick",
      },
      {
        value: "Lay Won",
        label: "Player did not score first (lay won)",
      },
      { value: "Void", label: "Void" },
    ];
  }

  if (offerType === "Cashback" || isBonusLockInOfferType(offerType)) {
    const cashbackOptions: ResultOption[] = ["Pending", "Back Won", "Lay Won", "Void"].map(
      (value) => ({
        value,
        label: getSportsbookResultLabel(value, offerType, strategy, bonusTrigger),
      })
    );
    if (bonusTrigger === "Back Wins") {
      cashbackOptions.splice(2, 0, {
        value: "Back Won + Cashback",
        label: getSportsbookResultLabel(
          "Back Won + Cashback",
          offerType,
          strategy,
          bonusTrigger
        ),
      });
    } else {
      cashbackOptions.splice(3, 0, {
        value: "Lay Won + Cashback",
        label: getSportsbookResultLabel(
          "Lay Won + Cashback",
          offerType,
          strategy,
          bonusTrigger
        ),
      });
    }
    return cashbackOptions;
  }

  if (offerType === "Mug Bet" || strategy === "No Lay") {
    return ["Pending", "Win", "Lose", "Void"].map((value) => ({
      value,
      label: getSportsbookResultLabel(value, offerType, strategy, bonusTrigger),
    }));
  }

  return ["Pending", "Back Won", "Lay Won", "Void"].map((option) => ({
    value: option,
    label: getSportsbookResultLabel(option, offerType, strategy, bonusTrigger),
  }));
}

function getSportsbookResultLabel(
  result: string,
  offerType: string,
  strategy: string,
  bonusTrigger: string
): string {
  if (result === "Pending") {
    return "Pending";
  }

  if (result === "Back Won") {
    return offerType === "Cashback" ? "Back won (no cashback)" : "Back won";
  }

  if (result === "Lay Won") {
    if (offerType === "Cashback") return "Lay won (without cashback)";
    return strategy === "No Lay" || offerType === "Mug Bet" ? "Back lost" : "Lay won";
  }

  if (result === "Win") {
    return strategy === "No Lay" || offerType === "Mug Bet" ? "Win" : "Back won";
  }

  if (result === "Lose") {
    return strategy === "No Lay" || offerType === "Mug Bet" ? "Lose" : "Lay won";
  }

  if (result === "Back Won + Cashback") {
    if (offerType === "Cashback") return "Back won and cashback received";
    return bonusTrigger === "Back Wins" ? "Back won + cashback/bonus" : "Back won + extra branch";
  }

  if (result === "Lay Won + Cashback") {
    if (offerType === "Cashback") return "Eligible finish; cashback received";
    return bonusTrigger === "Lay Wins" ? "Lay won + cashback/bonus" : "Lay won + extra branch";
  }

  if (result === "No Selection Won") {
    return "No selection won";
  }

  if (result === "Outcome 1 Won") {
    return "Outcome 1 won";
  }

  if (result === "Outcome 2 Won") {
    return "Outcome 2 won";
  }

  if (result === "Outcome 3 Won") {
    return "Outcome 3 won";
  }

  if (result === "Mixed") {
    return "Mixed - review required";
  }

  return result;
}

function getScenarioBranchLabels(
  offerType: string,
  strategy: string,
  bonusTrigger: string,
  outcome1Label: string,
  extraOutcomes: MultiLayOutcomeInput[]
): ScenarioBranchLabels {
  if (offerType === "Double Delight / Hat-trick Heaven") {
    return {
      backWinLabel: {
        possible: "Player scores first but no further goals",
        settled: "Player scored first but no further goals",
      },
      layWinLabel: {
        possible: "Player does not score first",
        settled: "Player did not score first",
      },
      outcome2Label: {
        possible: "Player scores first and then scores again",
        settled: "Player scored first and then scored again",
      },
      outcome3Label: {
        possible: "Player scores first and gets a hat-trick",
        settled: "Player scored first and got a hat-trick",
      },
    };
  }

  if (offerType === "Cashback" || isBonusLockInOfferType(offerType)) {
    const triggerPossible =
      isBonusLockInOfferType(offerType) ? "Bonus/refund trigger hits" : "Cashback trigger hits";
    const triggerSettled =
      isBonusLockInOfferType(offerType) ? "Bonus/refund triggered" : "Cashback triggered";
    return {
      backWinLabel: {
        possible: "Back wins",
        settled: "Back won",
      },
      layWinLabel: {
        possible: "Lay wins",
        settled: "Lay won",
      },
      outcome2Label: {
        possible: triggerPossible,
        settled: triggerSettled,
      },
      outcome3Label: null,
    };
  }

  if (offerType === "Mug Bet" || strategy === "No Lay") {
    return {
      backWinLabel: {
        possible: "Back wins",
        settled: "Back won",
      },
      layWinLabel: {
        possible: "Back loses",
        settled: "Back lost",
      },
      outcome2Label: null,
      outcome3Label: null,
    };
  }

  if (strategy === "Multilay" || strategy === "Multilay-Underlay") {
    return {
      backWinLabel: {
        possible: outcome1Label.trim() || "Outcome 1 lands",
        settled: outcome1Label.trim() || "Outcome 1 landed",
      },
      layWinLabel: {
        possible: "Back loses",
        settled: "Back lost",
      },
      outcome2Label: {
        possible: extraOutcomes[0]?.label?.trim() || "Outcome 2 lands",
        settled: extraOutcomes[0]?.label?.trim() || "Outcome 2 landed",
      },
      outcome3Label:
        extraOutcomes.length > 1
          ? {
              possible: extraOutcomes[1]?.label?.trim() || "Outcome 3 lands",
              settled: extraOutcomes[1]?.label?.trim() || "Outcome 3 landed",
            }
          : null,
    };
  }

  return {
    backWinLabel: {
      possible: "Back wins",
      settled: "Back won",
    },
    layWinLabel: {
      possible: "Lay wins",
      settled: "Lay won",
    },
    outcome2Label: null,
    outcome3Label: null,
  };
}

function getScenarioBranchText(
  label: ScenarioBranchLabel | null,
  result: string
): string | null {
  if (!label) {
    return null;
  }
  return result === "Pending" ? label.possible : label.settled;
}

function applyOfferTypeDefaults(
  current: SportsbookFormState,
  nextOfferType: string,
  defaultBonusRetentionRate = "70"
): SportsbookFormState {
  const fallbackBetType = getDefaultBetTypeForOfferType(nextOfferType, current.bet_type);
  const previewStrategy =
    nextOfferType === "Mug Bet" || nextOfferType === "None"
      ? "No Lay"
      : current.match_strategy;
  const nextResultOptions = getSportsbookResultOptions(
    nextOfferType,
    previewStrategy,
    current.bonus_trigger
  );
  const nextResultValues = new Set(nextResultOptions.map((option) => option.value));
  const nextState: SportsbookFormState = {
    ...current,
    offer_type: nextOfferType,
    bet_type: fallbackBetType,
    result: nextResultValues.has(current.result) ? current.result : "Pending",
    profit_boost_source_json:
      current.offer_type === nextOfferType ? current.profit_boost_source_json : null,
    conditional_benefit_json:
      current.offer_type === nextOfferType ? current.conditional_benefit_json : null,
    ...(current.offer_type !== nextOfferType &&
    (current.offer_type === "Profit Boost" || nextOfferType === "Profit Boost")
      ? {
          back_odds: "",
          profit_boost_mode: "displayed_odds",
          base_back_odds: "",
          profit_boost_percent: "",
          maximum_boost_winnings: "",
          actual_accepted_back_odds: "",
        }
      : {}),
    ...(current.offer_type !== nextOfferType &&
    (current.offer_type === "Cashback" || nextOfferType === "Cashback")
      ? { maximum_bonus: "" }
      : {}),
  };

  if (nextOfferType === "Mug Bet" || nextOfferType === "None") {
    return {
      ...nextState,
      match_strategy: "No Lay",
      bet_type: fallbackBetType,
      exchange_name: "",
      lay_odds_1: "",
      lay_actual: "",
      lay_matched_stake_1: "",
    };
  }

  if (!nextState.exchange_name.trim()) {
    nextState.exchange_name = "Smarkets";
  }

  if (nextOfferType === "Double Delight / Hat-trick Heaven") {
    return {
      ...nextState,
      bet_type: "First Goalscorer",
      fixture_type: current.fixture_type || "Football",
      market: current.market || "First Goalscorer",
    };
  }

  if (fallbackBetType === "Bet Builder" && !current.market.trim()) {
    return {
      ...nextState,
      bet_type: fallbackBetType,
      market: "Bet Builder",
    };
  }

  if (fallbackBetType === "Accumulator / Multiple" && !current.market.trim()) {
    return {
      ...nextState,
      bet_type: fallbackBetType,
      market: "Accumulator / Multiple",
    };
  }

  if (nextOfferType === "Cashback" || isBonusLockInOfferType(nextOfferType)) {
    const bonusTrigger = current.bonus_trigger || "Lay Wins";
    const nextOptions = getSportsbookResultOptions(nextOfferType, current.match_strategy, bonusTrigger);
    const nextValues = new Set(nextOptions.map((option) => option.value));
    return {
      ...nextState,
      bonus_trigger: bonusTrigger,
      bonus_retention_rate: current.bonus_retention_rate || defaultBonusRetentionRate,
      result: nextValues.has(nextState.result) ? nextState.result : "Pending",
    };
  }

  return nextState;
}

function applyStrategyDefaults(
  current: SportsbookFormState,
  nextStrategy: string
): SportsbookFormState {
  const nextResultOptions = getSportsbookResultOptions(
    current.offer_type,
    nextStrategy,
    current.bonus_trigger
  );
  const nextResultValues = new Set(nextResultOptions.map((option) => option.value));

  if (nextStrategy === "No Lay") {
    return {
      ...current,
      match_strategy: nextStrategy,
      result: nextResultValues.has(current.result) ? current.result : "Pending",
      exchange_name: "",
      lay_odds_1: "",
      lay_actual: "",
      lay_matched_stake_1: "",
    };
  }

  return {
    ...current,
    match_strategy: nextStrategy,
    result: nextResultValues.has(current.result) ? current.result : "Pending",
  };
}

/** Shared native draft preparation for the same eligible Offer/Strategy grid controls. */
export function prepareSportsbookPlanningCellPayload(record: Record<string, unknown>, column: "offer_details" | "match_strategy", proposal: { offer_type?: string; bet_type?: string; fixture_type?: string; match_strategy?: string }): Record<string, unknown> {
  if (!canInlineSportsbookField(record as SportsbookRecord, column)) throw new Error("This record now requires its populated Sportsbook review workflow.");
  const original = recordToForm(record as SportsbookRecord);
  let next = original;
  if (column === "offer_details") {
    if (!proposal.offer_type || !getOfferTypeOptions(original.offer_type).includes(proposal.offer_type)) throw new Error("Choose an available Offer Type.");
    next = applyOfferTypeDefaults(original, proposal.offer_type);
    if (!proposal.bet_type || !getAllowedBetTypesForOfferType(next.offer_type, original.bet_type).includes(proposal.bet_type)) throw new Error("Choose a valid Bet Type for this offer.");
    if (!proposal.fixture_type || ![...fixtureTypeOptions, original.fixture_type].includes(proposal.fixture_type)) throw new Error("Choose an available Fixture Type.");
    next = { ...next, bet_type: proposal.bet_type, fixture_type: proposal.fixture_type };
  } else {
    if (!proposal.match_strategy || !["Standard", "Underlay", "Overlay", "Custom", "No Lay"].includes(proposal.match_strategy)) throw new Error("Choose an available Strategy.");
    next = applyStrategyDefaults(original, proposal.match_strategy);
  }
  if (!getBetSetupComplete(next)) throw new Error(`Complete required Offer fields first: ${getMissingBetSetupFields(next).join(", ")}.`);
  const prepared = serializeOfferMetadata(next);
  const changed = Object.fromEntries((Object.keys(prepared) as Array<keyof SportsbookFormState>).filter(key => key !== "date_settled" && prepared[key] !== original[key]).map(key => [key, prepared[key]]));
  return { ...record, ...changed };
}

function applyResultDefaults(
  current: SportsbookFormState,
  nextResult: string
): SportsbookFormState {
  const nextStatus =
    nextResult === "Pending"
      ? current.status === "Settled" || current.status === "Void"
        ? "Placed"
        : current.status
      : nextResult === "Void"
        ? "Void"
        : "Settled";

  return {
    ...current,
    result: nextResult,
    status: nextStatus,
  };
}

function applyStatusDefaults(
  current: SportsbookFormState,
  nextStatus: string
): SportsbookFormState {
  if (nextStatus === "Prospecting" || nextStatus === "Not Placed" || nextStatus === "Placed") {
    return {
      ...current,
      status: nextStatus,
      result: "Pending",
    };
  }

  if (nextStatus === "Void" || nextStatus === "Cancelled") {
    return {
      ...current,
      status: nextStatus,
      result: "Void",
    };
  }

  return {
    ...current,
    status: nextStatus,
  };
}

function applyOutcomeModalResultDefaults(
  current: OutcomeModalState,
  nextResult: string
): OutcomeModalState {
  const nextStatus =
    nextResult === "Pending"
      ? current.status === "Settled" || current.status === "Void"
        ? "Placed"
        : current.status
      : nextResult === "Void"
        ? "Void"
        : "Settled";

  return {
    ...current,
    result: nextResult,
    status: nextStatus,
  };
}

function applyOutcomeModalStatusDefaults(
  current: OutcomeModalState,
  nextStatus: string
): OutcomeModalState {
  if (nextStatus === "Prospecting" || nextStatus === "Not Placed" || nextStatus === "Placed") {
    return {
      ...current,
      status: nextStatus,
      result: "Pending",
    };
  }

  if (nextStatus === "Void" || nextStatus === "Cancelled") {
    return {
      ...current,
      status: nextStatus,
      result: "Void",
    };
  }

  return {
    ...current,
    status: nextStatus,
  };
}

function applyBetTypeDefaults(
  current: SportsbookFormState,
  nextBetType: string
): SportsbookFormState {
  if (nextBetType === "Bet Builder" && !current.market.trim()) {
    return {
      ...current,
      bet_type: nextBetType,
      market: "Bet Builder",
    };
  }

  if (nextBetType === "Accumulator / Multiple" && !current.market.trim()) {
    return {
      ...current,
      bet_type: nextBetType,
      market: "Accumulator / Multiple",
    };
  }

  if ((nextBetType === "First Goalscorer" || nextBetType === "Correct Score") && !current.market.trim()) {
    return {
      ...current,
      bet_type: nextBetType,
      market: nextBetType,
    };
  }

  return {
    ...current,
    bet_type: nextBetType,
  };
}

function getLayStakePreview(
  formState: SportsbookFormState,
  resolvedCommission: string
): LayStakePreview | null {
  const backStake = parseNumericInput(formState.back_stake);
  const backOdds = parseSportsbookOddsInput(formState.back_odds);
  const layOdds = parseSportsbookOddsInput(formState.lay_odds_1);
  const commission = parseNumericInput(resolvedCommission);

  if (formState.match_strategy === "No Lay") {
    return {
      suggested: "0.00",
      modeLabel: "No Lay",
      note: "Workbook parity: no-lay rows use zero lay stake.",
    };
  }

  if (backStake === null || backOdds === null) {
    return null;
  }

  if (formState.match_strategy === "Custom" || formState.match_strategy === "Partial Lay") {
    const plannedStake = formState.match_strategy === "Custom"
      ? readLayPlan(formState.lay_plan_json)?.reviewed_planned_lay_stake ?? ""
      : "";
    return {
      suggested: formState.lay_actual.trim() || plannedStake || "—",
      modeLabel: formState.match_strategy,
      note: plannedStake && !formState.lay_actual.trim()
        ? "The reviewed Custom plan remains separate from any confirmed exchange fill."
        : "Workbook parity: custom and partial-lay rows rely on explicit actual values once placed.",
    };
  }

  if (layOdds === null || commission === null) {
    return null;
  }

  let suggested: number | null = null;
  const note = "Workbook parity suggestion from the current strategy and resolved commission.";

  if (formState.match_strategy === "Standard") {
    const denominator = layOdds - commission;
    if (denominator !== 0) {
      suggested = (backStake * backOdds) / denominator;
    }
  } else if (formState.match_strategy === "Underlay") {
    const denominator = layOdds - 1;
    if (denominator !== 0) {
      suggested = (backStake * (backOdds - 1)) / denominator;
    }
  } else if (formState.match_strategy === "Overlay") {
    const denominator = 1 - commission;
    if (denominator !== 0) {
      suggested = backStake / denominator;
    }
  } else if (
    formState.match_strategy === "Multilay" ||
    formState.match_strategy === "Multilay-Underlay"
  ) {
    return {
      suggested: "—",
      modeLabel: formState.match_strategy,
      note: "Workbook multi-lay rows use the branch planner below to calculate each lay leg from the saved outcome names, lay odds, and resolved commission.",
    };
  }

  if (suggested === null || !Number.isFinite(suggested)) {
    return null;
  }

  return {
    suggested: formatPreviewMoney(suggested),
    modeLabel: formState.match_strategy,
    note,
  };
}

function hasPreviewInputsReady(
  formState: SportsbookFormState,
  resolvedCommission: string
): boolean {
  const profitSource = getProfitBoostSourceDraft(formState);
  const hasProfitBoostInputs = formState.offer_type !== "Profit Boost"
    ? parseSportsbookOddsInput(formState.back_odds) !== null
    : formState.profit_boost_mode === "percentage"
      ? parseSportsbookOddsInput(formState.base_back_odds) !== null && parseNumericInput(formState.profit_boost_percent) !== null
      : formState.profit_boost_mode === "total_return"
        ? parseNumericInput(profitSource.total_potential_return) !== null
        : formState.profit_boost_mode === "profit_only"
          ? parseNumericInput(profitSource.potential_profit) !== null
          : parseSportsbookOddsInput(formState.back_odds) !== null;
  const hasBackInputs =
    parseNumericInput(formState.back_stake) !== null && hasProfitBoostInputs;

  if (!hasBackInputs) {
    return false;
  }

  if (formState.match_strategy === "No Lay") {
    return true;
  }

  if (!formState.exchange_name.trim() || !resolvedCommission.trim()) {
    return false;
  }

  if (parseSportsbookOddsInput(formState.lay_odds_1) === null) {
    return false;
  }

  if (
    (formState.match_strategy === "Partial Lay" ||
      (formState.match_strategy === "Custom" && !formState.lay_plan_json)) &&
    parseNumericInput(formState.lay_actual) === null
  ) {
    return false;
  }

  return true;
}

function getCalculatorMissingFields(
  formState: SportsbookFormState,
  resolvedCommission: string,
  extraOutcomes: MultiLayOutcomeInput[]
): string[] {
  const missing: string[] = [];

  if (parseNumericInput(formState.back_stake) === null) {
    missing.push("Back stake");
  }
  if (formState.offer_type === "Profit Boost" && formState.profit_boost_mode === "percentage") {
    if (formState.base_back_odds === "") {
      missing.push("Base back odds");
    }
    if (parseNumericInput(formState.profit_boost_percent) === null) {
      missing.push("Profit boost %");
    }
  } else if (formState.offer_type === "Profit Boost" && formState.profit_boost_mode === "total_return") {
    if (parseNumericInput(getProfitBoostSourceDraft(formState).total_potential_return) === null) {
      missing.push("Total potential return");
    }
  } else if (formState.offer_type === "Profit Boost" && formState.profit_boost_mode === "profit_only") {
    if (parseNumericInput(getProfitBoostSourceDraft(formState).potential_profit) === null) {
      missing.push("Potential profit");
    }
  } else if (formState.back_odds === "") {
    missing.push(formState.offer_type === "Profit Boost" ? "Boosted back odds" : "Back odds");
  }

  if (formState.match_strategy === "No Lay") {
    return missing;
  }

  if (!formState.exchange_name.trim()) {
    missing.push("Exchange");
  }
  if (!resolvedCommission.trim()) {
    missing.push("Exchange commission in Settings");
  }
  if (formState.lay_odds_1 === "") {
    missing.push("Lay odds 1");
  }
  if (
    (formState.match_strategy === "Partial Lay" ||
      (formState.match_strategy === "Custom" && !formState.lay_plan_json)) &&
    parseNumericInput(formState.lay_actual) === null
  ) {
    missing.push("Lay actual");
  }

  if (
    formState.bet_role !== "Wagering" && formState.bet_role !== "RewardUse" &&
    (formState.offer_type === "Cashback" || isBonusLockInOfferType(formState.offer_type)) &&
    parseNumericInput(formState.maximum_bonus) === null
  ) {
    missing.push("Maximum bonus");
  }

  if (
    formState.bet_role !== "Wagering" && formState.bet_role !== "RewardUse" &&
    isBonusLockInOfferType(formState.offer_type) &&
    parseNumericInput(formState.bonus_retention_rate) === null
  ) {
    missing.push("Bonus retention %");
  }

  if (isMultiLayStrategy(formState.match_strategy)) {
    const hasSecondLegInput = extraOutcomes.some((outcome) => outcome.layOdds !== "");
    if (!hasSecondLegInput) {
      missing.push("Outcome 2 lay odds");
    }
  }

  return missing;
}

function getCalculatorGuidance(
  formState: SportsbookFormState,
  resolvedCommission: string
): string {
  if (
    parseNumericInput(formState.back_stake) === null ||
    parseSportsbookOddsInput(formState.back_odds) === null
  ) {
    return "Enter back stake and back odds to unlock the workbook-style calculation preview.";
  }

  if (formState.match_strategy === "No Lay") {
    return "No-lay rows resolve from the back-side outcome only. Save the row once the back side is known.";
  }

  if (!formState.exchange_name.trim()) {
    return "Choose the exchange used for this row so the profile commission setting can be applied.";
  }

  if (!resolvedCommission.trim()) {
    return "Add this exchange commission in Settings before relying on contract-backed sportsbook money values.";
  }

  if (parseSportsbookOddsInput(formState.lay_odds_1) === null) {
    return "Enter the first lay odds to see the workbook-style lay suggestion and current-value preview.";
  }

  if (
    (formState.match_strategy === "Partial Lay" ||
      (formState.match_strategy === "Custom" && !formState.lay_plan_json)) &&
    parseNumericInput(formState.lay_actual) === null
  ) {
    return `Enter lay actual for the ${formState.match_strategy.toLowerCase()} path before the contract-backed preview resolves.`;
  }

  return "Contract-backed sportsbook preview is ready.";
}

function getSettlementReviewRule(
  offerType: string,
  result: string,
  strategy: string
): string | null {
  if (result === "Mixed") {
    return "Mixed settlement is still review-required in this slice. Use Advanced controls only after reconciling the workbook path.";
  }

  if ((offerType === "Mug Bet" || offerType === "None") && strategy === "No Lay") {
    return "No-lay mug and plain rows keep the current workbook caveat. Confirm the win-path against the workbook before treating it as final.";
  }

  return null;
}

function getMatchRatingPillTone(value: number): "low" | "mid" | "good" | "arp" {
  if (value >= 100) {
    return "arp";
  }
  if (value >= 70) {
    return "good";
  }
  if (value >= 40) {
    return "mid";
  }
  return "low";
}

function getMatchRatingInterpretation(value: number) {
  if (value >= 100) {
    return "ARP risk";
  }
  if (value >= 70) {
    return "Good";
  }
  if (value >= 40) {
    return "Review";
  }
  return "Poor";
}

function getMultiLayPlannerSummary(
  formState: SportsbookFormState,
  resolvedCommission: string,
  outcome1Label: string,
  extraOutcomes: MultiLayOutcomeInput[],
  primaryPlacement: MultiLayPrimaryPlacementState,
  exchangeCommissionLookup: ExchangeCommissionLookup
): MultiLayPlannerSummary | null {
  if (primaryPlacement.calculationVersion === "multi-lay-v2") return null;
  if (
    formState.match_strategy !== "Multilay" &&
    formState.match_strategy !== "Multilay-Underlay"
  ) {
    return null;
  }

  const backStake = parseNumericInput(formState.back_stake);
  const backOdds = parseSportsbookOddsInput(formState.back_odds);
  const layOdds1 = parseSportsbookOddsInput(formState.lay_odds_1);

  if (backStake === null || backOdds === null || layOdds1 === null) {
    return null;
  }

  const resolveBranchCommission = (exchangeName: string) => {
    const exchangeCommission = exchangeName
      ? exchangeCommissionLookup[exchangeName] ?? resolvedCommission
      : resolvedCommission;
    return parseNumericInput(exchangeCommission);
  };

  const activeOdds = [
    {
      key: "outcome1",
      label: outcome1Label.trim() || "Outcome 1",
      exchangeName: primaryPlacement.placedExchange || formState.exchange_name,
      layOdds: layOdds1,
    },
    ...extraOutcomes
      .map((outcome) => ({
        key: outcome.id,
        label: outcome.label.trim() || outcome.id.replace("outcome", "Outcome "),
        exchangeName: outcome.placedExchange || formState.exchange_name,
        layOdds: parseSportsbookOddsInput(outcome.layOdds),
      }))
      .filter((outcome) => outcome.layOdds !== null)
      .map((outcome) => ({
        key: outcome.key,
        label: outcome.label,
        exchangeName: outcome.exchangeName,
        layOdds: outcome.layOdds as number,
      })),
  ].map((outcome) => ({
    ...outcome,
    commission: resolveBranchCommission(outcome.exchangeName),
  }));

  if (activeOdds.length < 2) {
    return null;
  }

  if (activeOdds.some((outcome) => outcome.commission === null)) {
    return null;
  }

  const standardStakes = activeOdds.map((outcome) => {
    const commission = Number(outcome.commission);
    const denominator = outcome.layOdds - commission;
    if (denominator === 0) {
      return null;
    }
    return (backStake * backOdds) / denominator;
  });

  const underlayDenominator = activeOdds.reduce((sum, outcome) => {
    const commission = Number(outcome.commission);
    const branchDenominator = outcome.layOdds - commission;
    if (branchDenominator === 0) {
      return Number.NaN;
    }
    return sum + (1 - commission) / branchDenominator;
  }, 0);
  const underlayStakes =
    Number.isFinite(underlayDenominator) && underlayDenominator !== 0
      ? activeOdds.map((outcome) => {
          const commission = Number(outcome.commission);
          const branchDenominator = outcome.layOdds - commission;
          return (backStake / underlayDenominator) / branchDenominator;
        })
      : activeOdds.map(() => null);

  const effectiveStakes =
    formState.match_strategy === "Multilay" ? standardStakes : underlayStakes;

  if (
    standardStakes.some((stake) => stake === null || !Number.isFinite(stake)) ||
    underlayStakes.some((stake) => stake === null || !Number.isFinite(stake)) ||
    effectiveStakes.some((stake) => stake === null || !Number.isFinite(stake))
  ) {
    return null;
  }

  const legs: MultiLayPlannerLeg[] = activeOdds.map((outcome, index) => {
    const standardStake = Number(standardStakes[index]);
    const underlayStake = Number(underlayStakes[index]);
    const selectedStake = Number(effectiveStakes[index]);
    const commission = Number(outcome.commission);
    const liability = selectedStake * (outcome.layOdds - 1);
    const layReturnsAfterCommission = selectedStake * (1 - commission);

    return {
      key: outcome.key,
      label: outcome.label,
      exchangeName: outcome.exchangeName,
      commissionRate: formatPreviewMoney(commission),
      layOdds: outcome.layOdds,
      standardLay: formatPreviewMoney(standardStake),
      underlayLay: formatPreviewMoney(underlayStake),
      liability: formatPreviewMoney(liability),
      layReturnsAfterCommission: formatPreviewMoney(layReturnsAfterCommission),
    };
  });

  const backProfit = backStake * (backOdds - 1);
  const totalReturns = legs.reduce(
    (sum, leg) => sum + (parseNumericInput(leg.layReturnsAfterCommission) ?? 0),
    0
  );
  const landedOutcomePnls = legs.map((leg) => {
    const liability = parseNumericInput(leg.liability) ?? 0;
    const ownReturns = parseNumericInput(leg.layReturnsAfterCommission) ?? 0;
    const basePnl = backProfit - liability + (totalReturns - ownReturns);

    let pnl = basePnl;
    if (formState.offer_type === "Double Delight / Hat-trick Heaven") {
      if (leg.key === "outcome2") {
        pnl = basePnl + backProfit;
      } else if (leg.key === "outcome3") {
        pnl = basePnl + backProfit * 2;
      }
    }

    return {
      key: leg.key,
      label: leg.label,
      pnl: formatPreviewMoney(pnl),
      numericPnl: pnl,
    };
  });
  const noSelectionPnl = -backStake + totalReturns;
  const currentCandidates = [
    noSelectionPnl,
    ...landedOutcomePnls.map((entry) => entry.numericPnl),
  ];

  const totalLiability = legs.reduce((sum, leg) => sum + (parseNumericInput(leg.liability) ?? 0), 0);

  return {
    legs,
    noSelectionPnl: formatPreviewMoney(noSelectionPnl),
    landedOutcomePnls: landedOutcomePnls.map(({ key, label, pnl }) => ({ key, label, pnl })),
    currentValue: formatPreviewMoney(Math.min(...currentCandidates)),
    totalLiability: formatPreviewMoney(totalLiability),
  };
}

function getEffectiveMultiLayStakeForLeg(
  strategy: string,
  leg: Pick<MultiLayPlannerLeg, "standardLay" | "underlayLay">
): string {
  return strategy === "Multilay-Underlay" ? leg.underlayLay : leg.standardLay;
}

function getMultiLayPlacementRows(
  formState: SportsbookFormState,
  primaryPlacement: MultiLayPrimaryPlacementState,
  extraOutcomes: MultiLayOutcomeInput[],
  plannerSummary: MultiLayPlannerSummary | null
): MultiLayPlacementRow[] {
  if (!plannerSummary) {
    return [];
  }

  return plannerSummary.legs.map((leg) => {
    if (leg.key === "outcome1") {
      return {
        key: leg.key,
        label: leg.label,
        effectiveStake: getEffectiveMultiLayStakeForLeg(formState.match_strategy, leg),
        standardStake: leg.standardLay,
        underlayStake: leg.underlayLay,
        liability: leg.liability,
        placedExchange: primaryPlacement.placedExchange || formState.exchange_name,
        placedLayOdds: primaryPlacement.placedLayOdds || formState.lay_odds_1,
        placedMatchedStake: primaryPlacement.placedMatchedStake,
        placementState: primaryPlacement.placementState,
      };
    }

    const extraOutcome = extraOutcomes.find((outcome) => outcome.id === leg.key);
    return {
      key: leg.key,
      label: leg.label,
      effectiveStake: getEffectiveMultiLayStakeForLeg(formState.match_strategy, leg),
      standardStake: leg.standardLay,
      underlayStake: leg.underlayLay,
      liability: leg.liability,
      placedExchange: extraOutcome?.placedExchange || formState.exchange_name,
      placedLayOdds: extraOutcome?.placedLayOdds || extraOutcome?.layOdds || "",
      placedMatchedStake: extraOutcome?.placedMatchedStake || "",
      placementState: extraOutcome?.placementState ?? "pending",
    };
  });
}

function getMultiLayPlacementStatus(rows: MultiLayPlacementRow[]): "Not Laid" | "Part Laid" | "Fully Laid" {
  if (rows.length === 0) {
    return "Not Laid";
  }

  const matchedRows = rows.filter((row) => parseNumericInput(row.placedMatchedStake) !== null);

  if (matchedRows.length === 0) {
    return "Not Laid";
  }

  const fullyMatchedRows = rows.filter((row) => {
    const matchedStake = parseNumericInput(row.placedMatchedStake);
    const targetStake = parseNumericInput(row.effectiveStake);
    return (
      row.placementState === "placed" &&
      matchedStake !== null &&
      targetStake !== null &&
      matchedStake >= targetStake - 0.005
    );
  });

  return fullyMatchedRows.length === rows.length ? "Fully Laid" : "Part Laid";
}

function hasActualMultiLayPartialMatch(rows: MultiLayPlacementRow[]): boolean {
  return rows.some((row) => {
    const matchedStake = parseNumericInput(row.placedMatchedStake);
    const targetStake = parseNumericInput(row.effectiveStake);

    return (
      row.placementState === "placed" &&
      matchedStake !== null &&
      targetStake !== null &&
      matchedStake < targetStake - 0.005
    );
  });
}

function canRemoveLinkedFreeBet(row: Pick<LinkedFreeBetRecord, "status" | "result">): boolean {
  return (
    row.result === "Pending" &&
    ["Prospecting", "Available", "Not Yet Awarded"].includes(row.status)
  );
}

function getMultiLayResultsGridRows(
  formState: SportsbookFormState,
  plannerSummary: MultiLayPlannerSummary | null
): MultiLayResultsGridRow[] {
  if (!plannerSummary) {
    return [];
  }

  const backStake = parseNumericInput(formState.back_stake);
  const backOdds = parseSportsbookOddsInput(formState.back_odds);
  if (backStake === null || backOdds === null) {
    return [];
  }

  const backProfit = backStake * (backOdds - 1);
  const noSelectionRow: MultiLayResultsGridRow = {
    key: "no-selection",
    outcomeLabel: "Back loses",
    bookmakerValue: formatSignedPreviewMoney(-backStake),
    branchValues: Object.fromEntries(
      plannerSummary.legs.map((leg) => [
        leg.key,
        formatSignedPreviewMoney(parseNumericInput(leg.layReturnsAfterCommission) ?? 0),
      ])
    ),
    profit: formatSignedPreviewMoney(parseNumericInput(plannerSummary.noSelectionPnl) ?? 0),
  };

  const landedRows = plannerSummary.legs.map((leg) => ({
    key: leg.key,
    outcomeLabel: `${leg.label} wins`,
    bookmakerValue: formatSignedPreviewMoney(backProfit),
    branchValues: Object.fromEntries(
      plannerSummary.legs.map((branch) => [
        branch.key,
        branch.key === leg.key
          ? formatSignedPreviewMoney(-(parseNumericInput(branch.liability) ?? 0))
          : formatSignedPreviewMoney(parseNumericInput(branch.layReturnsAfterCommission) ?? 0),
      ])
    ),
    profit: formatSignedPreviewMoney(
      parseNumericInput(
        plannerSummary.landedOutcomePnls.find((entry) => entry.key === leg.key)?.pnl ?? "0.00"
      ) ?? 0
    ),
  }));

  return [noSelectionRow, ...landedRows];
}

function getPersistableSportsbookForm(
  formState: SportsbookFormState,
  options: {
    resolvedCommission: string;
    exchangeCommissionLookup: ExchangeCommissionLookup;
    outcome1Label: string;
    extraOutcomes: MultiLayOutcomeInput[];
    partialLayLegs: PartialLayLegInput[];
    primaryPlacement: MultiLayPrimaryPlacementState;
  }
): SportsbookFormState {
  const plannerSummary = getMultiLayPlannerSummary(
    formState,
    options.resolvedCommission,
    options.outcome1Label,
    options.extraOutcomes,
    options.primaryPlacement,
    options.exchangeCommissionLookup
  );
  const serializedMatchingData = isMultiLayStrategy(formState.match_strategy)
    ? serializeMultiLayOutcomes(
        formState,
        options.outcome1Label,
        options.primaryPlacement,
        options.extraOutcomes,
        plannerSummary
      )
    : options.partialLayLegs.length > 0
      ? serializePartialLayLegs(options.partialLayLegs)
      : "[]";
  const nextBaseState: SportsbookFormState = {
    ...serializeOfferMetadata(formState),
    multi_lay_outcome_1_name: isMultiLayStrategy(formState.match_strategy)
      ? options.outcome1Label
      : "",
    multi_lay_outcomes_json: serializedMatchingData,
  };
  if (options.primaryPlacement.calculationVersion === "multi-lay-v2") {
    // The legacy form seeds a dormant Profit Boost mode even for ordinary Bet & Get.
    // It is not a source input for this explicitly unboosted planning contract.
    return { ...nextBaseState, profit_boost_mode: "" };
  }
  if (
    plannerSummary === null ||
    (nextBaseState.match_strategy !== "Multilay" &&
      nextBaseState.match_strategy !== "Multilay-Underlay")
  ) {
    return nextBaseState;
  }

  const placementRows = getMultiLayPlacementRows(
    nextBaseState,
    options.primaryPlacement,
    options.extraOutcomes,
    plannerSummary
  );
  const firstPlacement = placementRows.find((row) => row.key === "outcome1");
  const firstLeg = plannerSummary.legs.find((leg) => leg.key === "outcome1");

  return {
    ...nextBaseState,
    lay_actual:
      firstPlacement?.placedMatchedStake ||
      (firstLeg ? getEffectiveMultiLayStakeForLeg(nextBaseState.match_strategy, firstLeg) : ""),
    lay_matched_stake_1: firstPlacement?.placedMatchedStake || "",
  };
}

type PromotionDraft = {
  refund_percent: string; reward_cap: string; reward_type: string; reward_calculation: string;
  reward_face_value: string; reward_status: string; bonus_retention_percent: string;
  wagering_required: boolean; wagering_multiplier: string; wagering_basis: string;
  wagering_base_amount: string; wagering_funding_source: string; minimum_wagering_odds: string;
  expiry: string; qualifying_scope: string; qualifying_requirement: string;
};

function promotionDraft(serialized?: string | null): PromotionDraft {
  const fallback: PromotionDraft = { refund_percent: "", reward_cap: "", reward_type: "Unknown", reward_calculation: "PercentOfLosingStake", reward_face_value: "", reward_status: "Pending", bonus_retention_percent: "70", wagering_required: false, wagering_multiplier: "", wagering_basis: "Reward", wagering_base_amount: "", wagering_funding_source: "Unknown", minimum_wagering_odds: "", expiry: "", qualifying_scope: "AnyEvent", qualifying_requirement: "" };
  if (!serialized) return fallback;
  try { return { ...fallback, ...JSON.parse(serialized) } as PromotionDraft; } catch { return fallback; }
}

function serializePromotionDraft(draft: PromotionDraft): string {
  return JSON.stringify({ schema_version: "sportsbook-promotion-v1", ...draft });
}

function makeOfferGroupId(): string {
  return `OFG-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export function SportsbookWorkflowShell({ profileId, profileName, initialQuery = "", initialIssueFilter, initialRecordId, initialWarning, initialCreate = false, initialCreateMode = "full", feeReviewContext, visualV2 = false }: { profileId: string; profileName?: string; initialQuery?: string; initialIssueFilter?: string; initialRecordId?: string; initialWarning?: string; initialCreate?: boolean; initialCreateMode?: "quick" | "full"; feeReviewContext?: FeeReviewResolutionContext; visualV2?: boolean }) {
  const { catalogue: bookmakerCatalogue, providerIdsByName } =
    useBookmakerCatalogue(profileId);
  const [guidedAccessMode] = useProfileGuidedAccessMode(profileId);
  const guidedAccessEnabled = isGuidedAccessEnabled(guidedAccessMode);
  const [rows, setRows] = useState<SportsbookRecord[]>([]);
  const [promotionPosition, setPromotionPosition] =
    useState<SportsbookPromotionPosition | null>(null);
  const [promotionPositionError, setPromotionPositionError] = useState<{
    offerGroupId: string;
    message: string;
  } | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [pnlReadState, setPnlReadState] = useState<LedgerReadState>(null);
  const [accountAuthorities, setAccountAuthorities] = useState<AccountAuthorityRecord[]>([]);
  const [exchangeSettings, setExchangeSettings] = useState<ExchangeCommissionRecord[]>([]);
  const [trackerSettings, setTrackerSettings] = useState<TrackerSettingsRecord | null>(null);
  const [isTrackerRangeSaving, setIsTrackerRangeSaving] = useState(false);
  const [lookupValues, setLookupValues] = useState<LookupValueRecord[]>([]);
  const [commonBetCombos, setCommonBetCombos] = useState<CommonBetCombo[]>([]);
  const [comboBookmakerCandidates, setComboBookmakerCandidates] = useState<string[]>([]);
  const [comboCoveragePreference, setComboCoveragePreference] = useState<{
    expanded: boolean;
    key: string;
  } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedGridRowId, setSelectedGridRowId] = useState<string | null>(null);
  const [warningContext, setWarningContext] = useState<LedgerWarningTarget | null>(initialWarning ? ledgerWarningTarget("sportsbook-bets", initialWarning) : null);
  const protectedGridReturnFocusRef = useRef<HTMLElement | null>(null);
  const [workflowVisible, setWorkflowVisible] = useState(false);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const cellEditor = useLedgerCellEditor();
  const inlineField = cellEditor.session ? inlineCellFields[cellEditor.session.column as keyof typeof inlineCellFields] : undefined;
  const [activeEditorTabId, setActiveEditorTabId] =
    useState<SportsbookEditorTabId>("setup");
  const [requirementsVisible, setRequirementsVisible] = useState(false);
  const [placementVisualOnly, setPlacementVisualOnly] = useState(false);
  const [placementPortalTarget, setPlacementPortalTarget] = useState<HTMLDivElement | null>(null);
  const [reminderPortalTarget, setReminderPortalTarget] = useState<HTMLDivElement | null>(null);
  const [reviewedPartialLayLegId, setReviewedPartialLayLegId] = useState<string | null>(null);
  const [guidedEntryDismissed, setGuidedEntryDismissed] = useState(false);
  const [tableCollapsed, setTableCollapsed] = usePersistedBoolean(
    `openforge-ledger-collapsed:${profileId}:sportsbook-bets`,
    false
  );
  useEffect(() => {
    if (visualV2 && !initialRecordId && !initialCreate && !workflowVisible && tableCollapsed) setTableCollapsed(false);
  }, [visualV2, initialRecordId, initialCreate, workflowVisible, tableCollapsed, setTableCollapsed]);
  const [showBetSetupValidation, setShowBetSetupValidation] = useState(false);
  const [additionalOfferDetailsOpen, setAdditionalOfferDetailsOpen] = useState(false);
  const [offerValidationFocusNonce, setOfferValidationFocusNonce] = useState(0);
  const [formState, setRenderedFormState] = useState<SportsbookFormState>(() => createBlankForm());
  const formStateRef = useRef(formState);
  const setFormState = useCallback((action: SetStateAction<SportsbookFormState>) => {
    const next = typeof action === "function" ? action(formStateRef.current) : action;
    formStateRef.current = next;
    setRenderedFormState(next);
  }, []);
  const corePlanPendingRef = useRef(false);
  const [corePlanPending, setCorePlanPending] = useState(false);
  const handleCoreValidity = useCallback((valid: boolean) => { corePlanPendingRef.current = !valid; setCorePlanPending(!valid); }, []);
  useEffect(() => {
    const doesNotUseCorePlan = ["Profit Boost", "Bonus Lock-In", "Refund", "Refund If Loses", "Cashback", "2UP", "Early Payout"].includes(formState.offer_type);
    if (doesNotUseCorePlan) {
      corePlanPendingRef.current = false;
    }
    const update = window.setTimeout(() => {
      if (doesNotUseCorePlan) setCorePlanPending(false);
    }, 0);
    return () => window.clearTimeout(update);
  }, [formState.offer_type]);
  const [pristineFormState, setPristineFormState] = useState<SportsbookFormState>(() =>
    createBlankForm()
  );
  const [tableMode, setTableMode] = usePersistedState<SportsbookTableMode>(
    `openforge-ledger-table-mode:${profileId}:sportsbook-bets`,
    "recent",
    Boolean(initialIssueFilter)
  );
  const [tableSort, setTableSort] = useState<SportsbookTableSort | null>(null);
  const [query, setQuery] = useState(initialQuery);
  const [tableFilters, setTableFilters] = usePersistedState<SportsbookTableFilterState>(
    `openforge-ledger-table-filters:${profileId}:sportsbook-bets`,
    {
      ...emptyTableFilters,
      issue_type:
        initialIssueFilter === "outcome-needed"
          ? "outcome-needed"
          : initialIssueFilter === "lay-recheck"
            ? "lay-recheck"
            : initialIssueFilter === "all-issues"
              ? "all-issues"
              : "any",
    },
    Boolean(initialIssueFilter)
  );
  useEffect(() => {
    const supported = new Set<SportsbookIssueFilter>([
      "all-issues",
      "back-unplaced",
      "no-settle-date",
      "outcome-needed",
      "lay-recheck",
    ]);
    if (initialIssueFilter && supported.has(initialIssueFilter as SportsbookIssueFilter)) {
      setTableFilters((current) => ({
        ...current,
        issue_type: initialIssueFilter as SportsbookIssueFilter,
      }));
    }
  }, [initialIssueFilter, setTableFilters]);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [filterDialogView, setFilterDialogView] = useState<"filters" | "columns">("filters");
  const [visibleColumnKeys, setVisibleColumnKeys] = useState<Set<SportsbookColumnKey>>(
    () => new Set(defaultVisibleSportsbookColumns)
  );
  const [columnWidths, setColumnWidths] = useState<SportsbookColumnWidths>(defaultSportsbookColumnWidths);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [columnOrder, setColumnOrder] = useState<string[]>(() => ledgerColumnContracts["sportsbook-bets"].map(column => column.key));
  const savedView = useLedgerSavedView("sportsbook-bets", profileId, () => ledgerSnapshot(
    "sportsbook-bets", columnOrder, columnWidths as Record<string, number>, visibleColumnKeys as Set<string>,
    { ...tableFilters, __mode: tableMode } as Record<string, string>,
    tableSort ?? { key: "", direction: "asc" }, query,
  ), snapshot => {
    setColumnOrder(reconcileLedgerOrder("sportsbook-bets", snapshot.columns.order));
    setColumnWidths({ ...ledgerColumnWidths["sportsbook-bets"], ...snapshot.columns.widths } as typeof columnWidths);
    setVisibleColumnKeys(new Set(ledgerColumnContracts["sportsbook-bets"].map(column => column.key).filter(key => !snapshot.columns.hidden.includes(key))) as Set<SportsbookColumnKey>);
    const { __mode, ...filters } = snapshot.filters;
    setTableFilters(filters as SportsbookTableFilterState);
    if (__mode) setTableMode(__mode as SportsbookTableMode);
    setTableSort(snapshot.sort.key ? snapshot.sort as SportsbookTableSort : null);
    setQuery(snapshot.search);
    setCurrentPage(1);
  }, () => !workflowVisible && !cellEditor.active);

  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [previewCalculation, setPreviewCalculation] = useState<SportsbookCalculationPreview | null>(null);
  const [previewCalculationKey, setPreviewCalculationKey] = useState("");
  const [previewOfferReferenceKey, setPreviewOfferReferenceKey] = useState("");
  const [payoutTotalReturn, setPayoutTotalReturn] = useState("");
  const [payoutReturnTouched, setPayoutReturnTouched] = useState(false);
  const [payoutStakeStrictValidation, setPayoutStakeStrictValidation] = useState(false);
  const [payoutPreview, setPayoutPreview] = useState<PayoutOddsPreview | null>(null);
  const [payoutPreviewKey, setPayoutPreviewKey] = useState("");
  const [payoutPreviewError, setPayoutPreviewError] = useState("");
  const [isPayoutPreviewLoading, setIsPayoutPreviewLoading] = useState(false);
  const [appliedPayoutOdds, setAppliedPayoutOdds] = useState<AppliedPayoutOdds | null>(null);
  const [multiLayOutcomes, setMultiLayOutcomes] = useState<MultiLayOutcomeInput[]>(
    createDefaultMultiLayOutcomes
  );
  const [multiLayPrimaryPlacement, setMultiLayPrimaryPlacement] = useState<MultiLayPrimaryPlacementState>(
    createDefaultMultiLayPrimaryPlacementState
  );
  const [partialMultiLayBranches, setPartialMultiLayBranches] = useState<Set<string>>(
    () => new Set()
  );
  const [partialLayLegs, setPartialLayLegs] = useState<PartialLayLegInput[]>([]);
  const [cumulativeLayDraft, setCumulativeLayDraft] = useState("");
  const [cumulativeLayPending, setCumulativeLayPending] = useState(false);
  const cumulativeLaySavingRef = useRef(false);
  const [matchedLayConfirmationDraft, setMatchedLayConfirmationDraft] = useState("");
  const [footballSettlesAssistUsed, setFootballSettlesAssistUsed] = useState(false);
  const [footballSettlesOriginalValue, setFootballSettlesOriginalValue] = useState<string | null>(
    null
  );
  const [pendingLegRemovalId, setPendingLegRemovalId] = useState<string | null>(null);
  const [pendingBackPlacementRevert, setPendingBackPlacementRevert] = useState(false);
  const [pendingLayPlacementRevert, setPendingLayPlacementRevert] = useState(false);
  const [selectedLayWorkflowMode, setSelectedLayWorkflowMode] =
    useState<LayWorkflowMode>("Standard");
  const [calculatorCopyFeedback, setCalculatorCopyFeedback] = useState("");
  const [customSliderMin, setCustomSliderMin] = useState("");
  const [customSliderMax, setCustomSliderMax] = useState("");
  const [customSliderDraftValue, setCustomSliderDraftValue] = useState("");
  const [lastRemovedPartialLayLeg, setLastRemovedPartialLayLeg] = useState<{
    leg: PartialLayLegInput;
    index: number;
  } | null>(null);
  const [multiLayOutcome1Label, setMultiLayOutcome1Label] = useState("");
  const [settledEditEnabled, setSettledEditEnabled] = useState(false);
  const [settledDeleteGuardRowId, setSettledDeleteGuardRowId] = useState<string | null>(null);
  const [settledDeleteReason, setSettledDeleteReason] = useState("");
  const [outcomeModalState, setOutcomeModalState] = useState<OutcomeModalState | null>(null);
  const [partialLayReminderEditorState, setPartialLayReminderEditorState] =
    useState<PartialLayReminderEditorState | null>(null);
  const [isPartialLayReminderSaving, setIsPartialLayReminderSaving] = useState(false);
  const [isPersisting, setIsPersisting] = useState(false);
  const [freeBetBridgeModalState, setFreeBetBridgeModalState] = useState<FreeBetBridgeModalState | null>(
    null
  );
  const [savedFreeBetBridgeState, setSavedFreeBetBridgeState] =
    useState<FreeBetBridgeModalState | null>(null);
  const [isFreeBetBridgeSubmitting, setIsFreeBetBridgeSubmitting] = useState(false);
  const [freeBetBridgeSplitsExpanded, setFreeBetBridgeSplitsExpanded] = useState(false);
  const [freeBetBridgeCreatedCount, setFreeBetBridgeCreatedCount] = useState(0);
  const [linkedFreeBetRows, setLinkedFreeBetRows] = useState<LinkedFreeBetRecord[]>([]);
  const [isLinkedFreeBetsLoading, setIsLinkedFreeBetsLoading] = useState(false);
  const [linkedFreeBetReadError, setLinkedFreeBetReadError] = useState<string | null>(null);
  const linkedFreeBetRequestIdRef = useRef(0);
  const [linkedFreeBetRemovalId, setLinkedFreeBetRemovalId] = useState<string | null>(null);
  const [isLinkedFreeBetRemoving, setIsLinkedFreeBetRemoving] = useState(false);
  const [multiProfileCopySource, setMultiProfileCopySource] = useState<SportsbookRecord | null>(null);
  const editorRef = useRef<HTMLElement | null>(null);
  const additionalOfferDetailsRef = useRef<HTMLDetailsElement | null>(null);
  useEffect(() => {
    if (!offerValidationFocusNonce || !workflowVisible || !visualV2) return;
    const frame = requestAnimationFrame(() => {
      const details = additionalOfferDetailsRef.current;
      if (!details?.open) return;
      details.querySelector<HTMLElement>('input[aria-invalid="true"], select[aria-invalid="true"], textarea[aria-invalid="true"]')?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [offerValidationFocusNonce, workflowVisible, visualV2]);
  const selectedIdRef = useRef<string | null>(null);
  const ignoreInitialRecordIdRef = useRef(false);
  const loadRowsRequestIdRef = useRef(0);
  const isCreatingDraftRef = useRef(false);
  const [isNewCoreIntent, setIsNewCoreIntent] = useState(false);
  const isPersistingRef = useRef(false);
  const [pageSize, setPageSize] = useState(8);
  const defaultBonusRetentionRate = useMemo(
    () =>
      normalizeBonusRetentionPercentForUi(
        trackerSettings?.default_bonus_retention_percent,
        "70"
      ),
    [trackerSettings]
  );
  const defaultBonusRetentionRateRef = useRef(defaultBonusRetentionRate);

  useEffect(() => {
    defaultBonusRetentionRateRef.current = defaultBonusRetentionRate;
  }, [defaultBonusRetentionRate]);

  const currentDirtyState = useMemo(
    () =>
      getComparableDirtyState(
        formState,
        multiLayOutcome1Label,
        multiLayOutcomes,
        partialLayLegs,
        multiLayPrimaryPlacement
      ),
    [formState, multiLayOutcome1Label, multiLayOutcomes, partialLayLegs, multiLayPrimaryPlacement]
  );
  const pristineDirtyState = useMemo(
    () => {
      const parsedMultiLay = parseMultiLayOutcomes(pristineFormState.multi_lay_outcomes_json, {
        outcome1Label: pristineFormState.multi_lay_outcome_1_name,
        layOdds1: pristineFormState.lay_odds_1,
        exchangeName: pristineFormState.exchange_name,
        layActual: pristineFormState.lay_actual,
      });
      return getComparableDirtyState(
        pristineFormState,
        pristineFormState.multi_lay_outcome_1_name,
        parsedMultiLay.extraOutcomes,
        parsePartialLayLegs(pristineFormState.multi_lay_outcomes_json, {
          exchangeName: pristineFormState.exchange_name,
          layOdds: pristineFormState.lay_odds_1,
          matchedStake: pristineFormState.lay_matched_stake_1,
        }),
        parsedMultiLay.primaryPlacement
      );
    },
    [pristineFormState]
  );
  const coreIsDirty = useMemo(
    () => JSON.stringify(currentDirtyState) !== JSON.stringify(pristineDirtyState),
    [currentDirtyState, pristineDirtyState]
  );
  const settledMultiLayExecutionChanged = useMemo(
    () => hasSettledMultiLayExecutionCorrection(multiLayPrimaryPlacement, pristineFormState),
    [multiLayPrimaryPlacement, pristineFormState]
  );
  const awardDraftIsDirty = useMemo(
    () => JSON.stringify(freeBetBridgeModalState) !== JSON.stringify(savedFreeBetBridgeState),
    [freeBetBridgeModalState, savedFreeBetBridgeState],
  );
  const isDirty = coreIsDirty || awardDraftIsDirty;
  const isNotesOnlyExistingEdit = Boolean(
    (formState.sportsbook_bet_id ?? selectedId) &&
      isOnlyFieldChange(
        formState,
        pristineFormState,
        new Set<keyof SportsbookFormState>(["user_notes"]),
      ),
  );
  const hasPendingEditorChanges = workflowVisible && isDirty;
  const confirmDiscardChanges = useUnsavedChangesGuard(hasPendingEditorChanges, {
    message: "Choose whether to keep editing, discard this draft, or save it before closing.",
    onDiscard: () => {
      loadEditorFormState(pristineFormState);
      setFreeBetBridgeModalState(savedFreeBetBridgeState);
    },
    onSaveAndClose: () => saveEditorDraft(false),
  });
  const clearStatusMessage = useCallback(() => setStatusMessage(""), []);
  const tableColumns = useMemo(
    () => ledgerOrderedColumns(
      sportsbookTableColumns.filter((column) => visibleColumnKeys.has(column.key as SportsbookColumnKey)), columnOrder
    ),
    [visibleColumnKeys, columnOrder]
  );

  const hasOpenModal = (workflowVisible && !cellEditor.active && (!visualV2 || quickCaptureOpen)) || (!visualV2 && isFilterModalOpen) || Boolean(outcomeModalState);

  useToastDismiss(statusMessage, clearStatusMessage);
  useBodyScrollLock(hasOpenModal);
  useDialogFocusLifecycle(workflowVisible && !visualV2 && !cellEditor.active && !quickCaptureOpen, editorRef);

  const revealEditor = useCallback(
    (options?: { expandLedger?: boolean }) => {
      if (options?.expandLedger ?? true) {
        setTableCollapsed(false);
      }
      if (visualV2) window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        editorRef.current?.querySelector<HTMLElement>('[data-pd-financial-header="true"] button')?.focus({ preventScroll: true });
      }));
      else scrollToElementTopAfterRender(() => editorRef.current);
    },
    [setTableCollapsed, visualV2]
  );

  useTrackerRouteReselect(() => {
    setTableCollapsed(false);
    if (workflowVisible) {
      if (visualV2) {
        const surface = editorRef.current?.getBoundingClientRect();
        const overflow = surface ? surface.bottom - window.innerHeight : 0;
        window.scrollTo({ top: overflow > 0 ? window.scrollY + overflow : 0, behavior: "instant" });
      }
      else scrollToElementTopAfterRender(() => editorRef.current);
    }
  });

  useEffect(() => {
    if (!visualV2 || !workflowVisible || quickCaptureOpen || cellEditor.active) return;
    // The page workbench mounts after the row selection. Align it after that
    // render so short 200% zoom viewports still expose its governed actions.
    const frame = window.requestAnimationFrame(() => {
      const bounds = editorRef.current?.getBoundingClientRect();
      if (!bounds) return;
      window.scrollTo({ top: Math.max(0, window.scrollY + bounds.bottom - window.innerHeight), behavior: "instant" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [visualV2, workflowVisible, quickCaptureOpen, cellEditor.active]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const loadRows = useCallback(
    async (preferredSelection?: string | null) => {
      const requestId = ++loadRowsRequestIdRef.current;
      const url = `${apiBaseUrl}/profiles/${profileId}/sportsbook-bets`;
      const cachedRows = readCachedJson<SportsbookRecord[]>(
        url,
        TRACKER_STALE_WHILE_REFRESH_MS
      );
      if (cachedRows && requestId === loadRowsRequestIdRef.current) {
        setRows(cachedRows);
        setIsInitialLoading(false);
      }

      setPnlReadState((current) => current?.profileId === profileId && current.state === "ready"
        ? current : { profileId, state: cachedRows ? "ready" : "loading" });
      const nextRows = await fetchJsonAndCache<SportsbookRecord[]>(url).catch((error: unknown) => {
        if (requestId === loadRowsRequestIdRef.current) setPnlReadState({ profileId, state: "error" });
        throw error;
      });
      if (requestId !== loadRowsRequestIdRef.current) {
        return;
      }
      setRows(nextRows);
      setPnlReadState({ profileId, state: "ready" });
      setIsInitialLoading(false);
      const nextSelectedCandidate =
        preferredSelection === undefined ? selectedIdRef.current : preferredSelection;
      const selected =
        nextSelectedCandidate &&
        nextRows.some((row) => row.sportsbook_bet_id === nextSelectedCandidate)
          ? nextSelectedCandidate
          : null;
      setSelectedId(selected);
      setMatchedLayConfirmationDraft("");
      if (selected) {
        isCreatingDraftRef.current = false;
        const activeRecord = nextRows.find((row) => row.sportsbook_bet_id === selected);
        if (activeRecord) {
          const nextFormState = recordToForm(activeRecord);
          const parsedMultiLay = parseMultiLayOutcomes(activeRecord.multi_lay_outcomes_json, {
            outcome1Label: activeRecord.multi_lay_outcome_1_name,
            layOdds1: activeRecord.lay_odds_1,
            exchangeName: activeRecord.exchange_name,
            layActual: activeRecord.lay_actual,
          });
          setMultiLayOutcome1Label(getMultiLayOutcomeLabel(activeRecord.multi_lay_outcome_1_name));
          setMultiLayOutcomes(parsedMultiLay.extraOutcomes);
          setMultiLayPrimaryPlacement(parsedMultiLay.primaryPlacement);
          setPartialLayLegs(
            parsePartialLayLegs(activeRecord.multi_lay_outcomes_json, {
              exchangeName: activeRecord.exchange_name,
              layOdds: activeRecord.lay_odds_1,
              matchedStake: activeRecord.lay_matched_stake_1,
            })
          );
          setSelectedLayWorkflowMode(getLayWorkflowModeForStrategy(nextFormState.match_strategy));
          setFormState(nextFormState);
          setPristineFormState(nextFormState);
          setShowBetSetupValidation(false);
          const handedOffLayDraft = takeSportsbookLayDraft(profileId, activeRecord.sportsbook_bet_id);
          if (handedOffLayDraft !== null) {
            setMatchedLayConfirmationDraft(handedOffLayDraft);
            requestAnimationFrame(() => requestAnimationFrame(() => {
              const field = [...document.querySelectorAll<HTMLInputElement>('input[aria-label="Matched Lay amount to confirm"]')].find(input => input.getClientRects().length > 0);
              field?.focus({ preventScroll: true });
              field?.scrollIntoView({ block: "center" });
            }));
          }
          setActiveEditorTabId(handedOffLayDraft !== null ? "placement" : sportsbookWorkbenchEntry({ status: activeRecord.status, layStatus: activeRecord.lay_status, matchStrategy: nextFormState.match_strategy, setupComplete: getBetSetupComplete(nextFormState) }));
          setRequirementsVisible(false);
          setPlacementVisualOnly(false);
          setGuidedEntryDismissed(false);
          setSettledEditEnabled(false);
          setFootballSettlesAssistUsed(false);
          setFootballSettlesOriginalValue(null);
        }
        setWorkflowVisible(true);
      } else {
        if (isCreatingDraftRef.current) {
          setWorkflowVisible(true);
          return;
        }
        const blankForm = createBlankForm(defaultBonusRetentionRateRef.current);
        setMultiLayOutcomes(createDefaultMultiLayOutcomes());
        setMultiLayPrimaryPlacement(createDefaultMultiLayPrimaryPlacementState());
        setPartialLayLegs([]);
        setMultiLayOutcome1Label("");
        setSelectedLayWorkflowMode(getLayWorkflowModeForStrategy(blankForm.match_strategy));
        setFormState(blankForm);
        setPristineFormState(blankForm);
        setShowBetSetupValidation(false);
        setActiveEditorTabId("setup");
        setRequirementsVisible(false);
        setPlacementVisualOnly(false);
        setGuidedEntryDismissed(false);
        setSettledEditEnabled(false);
        setFootballSettlesAssistUsed(false);
        setFootballSettlesOriginalValue(null);
        setWorkflowVisible(false);
        setFreeBetBridgeCreatedCount(0);
        setLinkedFreeBetRows([]);
        setLinkedFreeBetRemovalId(null);
      }
    },
    [profileId, setFormState]
  );

  const loadLinkedFreeBets = useCallback(
    async (sourceRowId: string) => {
      const requestId = ++linkedFreeBetRequestIdRef.current;
      const url = `${apiBaseUrl}/profiles/${profileId}/free-bets`;
      setIsLinkedFreeBetsLoading(true);
      setLinkedFreeBetReadError(null);
      setLinkedFreeBetRemovalId(null);
      try {
        const cachedRows = readCachedJson<LinkedFreeBetRecord[]>(
          url,
          TRACKER_STALE_WHILE_REFRESH_MS
        );
        if (cachedRows && linkedFreeBetRequestIdRef.current === requestId) {
          setLinkedFreeBetRows(
            cachedRows.filter((row) => isFreeBetLinkedToSportsbook(row, sourceRowId))
          );
        }

        const rowsFromApi = await fetchJsonAndCache<LinkedFreeBetRecord[]>(url);
        if (linkedFreeBetRequestIdRef.current === requestId) {
          setLinkedFreeBetRows(
            rowsFromApi.filter((row) => isFreeBetLinkedToSportsbook(row, sourceRowId))
          );
        }
      } catch (error) {
        if (linkedFreeBetRequestIdRef.current === requestId) {
          const message = error instanceof Error ? error.message : "Unable to load linked Free Bets for this sportsbook bet.";
          setLinkedFreeBetReadError(message);
          setErrorMessage(message);
        }
      } finally {
        if (linkedFreeBetRequestIdRef.current === requestId) setIsLinkedFreeBetsLoading(false);
      }
    },
    [profileId]
  );

  useEffect(() => {
    if (!visualV2 || !workflowVisible || !selectedId) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadLinkedFreeBets(selectedId);
    });
    return () => {
      cancelled = true;
      linkedFreeBetRequestIdRef.current += 1;
    };
  }, [visualV2, workflowVisible, selectedId, loadLinkedFreeBets]);


  const loadExchangeSettings = useCallback(async () => {
    const response = await fetch(`${apiBaseUrl}/profiles/${profileId}/exchange-commissions`, {
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("Unable to load exchange settings");
    }
    const nextRows = (await response.json()) as ExchangeCommissionRecord[];
    setExchangeSettings(nextRows);
  }, [profileId]);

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

  const loadLookupValues = useCallback(async () => {
    const response = await fetch(`${apiBaseUrl}/profiles/${profileId}/lookup-values`, {
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("Unable to load workbook authority lists");
    }
    const nextRows = (await response.json()) as LookupValueRecord[];
    setLookupValues(nextRows);
  }, [profileId]);

  const loadTrackerSettings = useCallback(async () => {
    const response = await fetch(`${apiBaseUrl}/profiles/${profileId}/tracker-settings`, {
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("Unable to load tracker date settings");
    }
    const responsePayload = (await response.json()) as TrackerSettingsRecord;
    const nextSettings = {
      ...responsePayload,
      default_bonus_retention_percent: normalizeBonusRetentionPercentForUi(
        responsePayload.default_bonus_retention_percent
      ),
    };
    setTrackerSettings(nextSettings);
  }, [profileId]);

  const loadCommonBetCombos = useCallback(async () => {
    const response = await fetch(`${apiBaseUrl}/fund-manager/common-bet-combos?active_only=true`, {
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("Unable to load common bet combos");
    }
    setCommonBetCombos((await response.json()) as CommonBetCombo[]);
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void Promise.all([
        loadRows(ignoreInitialRecordIdRef.current ? undefined : initialRecordId),
        loadExchangeSettings(),
        loadAccountAuthorities(),
        loadLookupValues(),
        loadTrackerSettings(),
        loadCommonBetCombos(),
      ]).catch((error: Error) => {
        setIsInitialLoading(false);
        setErrorMessage(error.message);
        setStatusMessage("Sportsbook workflow could not be loaded.");
      });
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [
    loadAccountAuthorities,
    loadExchangeSettings,
    initialRecordId,
    loadLookupValues,
    loadCommonBetCombos,
    loadRows,
    loadTrackerSettings,
  ]);

  const placedRange = useMemo(() => {
    return resolveDateRange({
      preset: trackerSettings?.active_date_preset ?? "Week (Mon-Sun)",
      customStart: trackerSettings?.custom_start_date,
      customEnd: trackerSettings?.custom_end_date,
      rangeBackDays: trackerSettings?.range_back_days,
      rangeForwardDays: trackerSettings?.range_forward_days,
    });
  }, [trackerSettings]);

  const updateTrackerDatePreset = useCallback(
    async (preset: DatePreset) => {
      if (!trackerSettings || trackerSettings.active_date_preset === preset) return;
      setIsTrackerRangeSaving(true);
      setErrorMessage("");
      try {
        const savedSettings = await saveTrackerDatePreset(profileId, trackerSettings, preset);
        setTrackerSettings({
          ...savedSettings,
          default_bonus_retention_percent: normalizeBonusRetentionPercentForUi(
            savedSettings.default_bonus_retention_percent
          ),
        });
        setStatusMessage(`Tracker range set to ${preset}.`);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "Unable to save tracker range.");
      } finally {
        setIsTrackerRangeSaving(false);
      }
    },
    [profileId, trackerSettings]
  );

  const bookmakerOptions = useMemo(
    () =>
      dedupeOptions([
        ...getNewSportsbookActivityAccountNamesByType(accountAuthorities, "Bookie"),
        ...(selectedId && formState.bookmaker ? [formState.bookmaker] : []),
      ]),
    [accountAuthorities, formState.bookmaker, selectedId]
  );

  const offerTypeOptions = useMemo(
    () => getOfferTypeOptions(formState.offer_type),
    [formState.offer_type]
  );

  const betTypeOptionsResolved = useMemo(
    () =>
      dedupeOptions([
        ...getAllowedBetTypesForOfferType(formState.offer_type, formState.bet_type),
      ]),
    [formState.bet_type, formState.offer_type]
  );

  const fixtureTypeOptionsResolved = useMemo(
    () =>
      dedupeOptions([
        ...fixtureTypeOptions,
        ...rows.map((row) => row.fixture_type),
        formState.fixture_type,
      ]),
    [formState.fixture_type, rows]
  );

  function applyCommonBetCombo(presetId: string) {
    if (formState.sportsbook_bet_id || selectedId) {
      setErrorMessage("Common combos can only be applied to a new sportsbook draft.");
      return;
    }
    if (!presetId) {
      setComboBookmakerCandidates([]);
      setFormState((current) => ({
        ...current,
        source_combo_preset_id: "",
        source_combo_preset_version: 0,
      }));
      return;
    }

    const combo = commonBetCombos.find((row) => row.preset_id === presetId);
    if (!combo) {
      setErrorMessage("That common combo is no longer available. Refresh and try again.");
      return;
    }

    const staleMappings = [
      combo.offer_type && !getOfferTypeOptions("").includes(combo.offer_type) ? "offer type" : "",
      combo.bet_type &&
      !getAllowedBetTypesForOfferType(combo.offer_type, combo.bet_type).includes(combo.bet_type)
        ? "bet type"
        : "",
      combo.fixture_type && !fixtureTypeOptionsResolved.includes(combo.fixture_type)
        ? "fixture type"
        : "",
    ].filter(Boolean);
    if (staleMappings.length > 0) {
      setErrorMessage(
        `${combo.name} needs remapping in Fund Manager Settings: ${staleMappings.join(", ")}.`
      );
      return;
    }

    const knownBookmakers = combo.bookmakers?.length
      ? combo.bookmakers
      : combo.bookmaker
        ? [combo.bookmaker]
        : [];
    const coverage = resolveKnownBookmakerCoverage({
      knownBookmakers,
      accountAuthorities,
      offerType: combo.offer_type,
    });
    const eligibleBookmakers = coverage.filter((row) => row.selectable).map((row) => row.bookmaker);
    if (knownBookmakers.length > 0 && eligibleBookmakers.length === 0) {
      setComboBookmakerCandidates([]);
      const allMissing = coverage.every((row) => row.state === "not_signed_up");
      setErrorMessage(
        allMissing
          ? `No known bookmakers for ${combo.name} are signed up on this profile.`
          : `All known bookmakers for ${combo.name} are unavailable on this profile.`
      );
      return;
    }
    setComboBookmakerCandidates(eligibleBookmakers);
    const selectedBookmaker = eligibleBookmakers.length === 1
      ? eligibleBookmakers[0]
      : eligibleBookmakers.some(
          (bookmaker) => bookmaker.toLowerCase() === formState.bookmaker.toLowerCase()
        )
        ? formState.bookmaker
        : "";

    const preferredStrategy = validSportsbookStrategyValues.has(combo.default_strategy ?? "")
      ? combo.default_strategy
      : "";
    if (preferredStrategy) {
      setSelectedLayWorkflowMode(getLayWorkflowModeForStrategy(preferredStrategy));
    }
    setErrorMessage("");
    setFormState((current) => ({
      ...current,
      source_combo_preset_id: combo.preset_id,
      source_combo_preset_version: combo.version,
      bookmaker: selectedBookmaker || (knownBookmakers.length ? "" : current.bookmaker),
      offer_type: combo.offer_type || current.offer_type,
      bet_type: combo.bet_type || current.bet_type,
      offer_name: combo.offer_name || current.offer_name,
      fixture_type: combo.fixture_type || current.fixture_type,
      back_stake: combo.default_back_stake || current.back_stake,
      match_strategy: preferredStrategy || current.match_strategy,
    }));
    const minimumOddsNote = combo.minimum_back_odds
      ? ` Minimum back odds: ${combo.minimum_back_odds}.`
      : "";
    const profileAccount = selectedBookmaker
      ? accountAuthorities.find(
          (account) =>
            account.type === "Bookie" &&
            account.account.trim().toLowerCase() === selectedBookmaker.trim().toLowerCase()
        )
      : null;
    const restrictionWarning =
      profileAccount?.status === "Limited" ||
      profileAccount?.status === "Soft Limited" ||
      profileAccount?.lifecycle_status === "Soft Limited" ||
      (profileAccount?.restrictions_json || "").includes("Soft Limited")
        ? ` ${selectedBookmaker} is soft limited; verify the accepted stake.`
        : "";
    const bookmakerNote = eligibleBookmakers.length > 1
      ? ` Choose one of ${eligibleBookmakers.length} eligible bookmakers.`
      : "";
    setStatusMessage(
      `${combo.name} applied to this unsaved draft.${bookmakerNote}${minimumOddsNote}${restrictionWarning}`
    );
  }

  const freeBetBridgeBetTypeOptions = useMemo(
    () =>
      freeBetBridgeModalState
        ? getAllowedBetTypesForOfferType(
            freeBetBridgeModalState.offer_type,
            freeBetBridgeModalState.bet_type
          )
        : [],
    [freeBetBridgeModalState]
  );

  const freeBetBridgeOfferNameOptions = useMemo(
    () =>
      freeBetBridgeModalState
        ? filterCampaignTagOptions(
            dedupeOptions([
              freeBetBridgeModalState.offer_name,
              ...getLookupValuesByType(lookupValues, "offer_name"),
              ...rows
                .filter((row) => row.offer_type === freeBetBridgeModalState.offer_type)
                .map((row) => row.offer_name),
            ]),
            {
              offerType: freeBetBridgeModalState.offer_type,
              currentValue: freeBetBridgeModalState.offer_name,
            }
          )
        : [],
    [freeBetBridgeModalState, lookupValues, rows]
  );

  const specialOfferBookmakerSuggestion = useMemo(
    () => {
      const selectedCombo = commonBetCombos.find(
        (combo) => combo.preset_id === formState.source_combo_preset_id
      );
      const matchingCombos = selectedCombo
        ? [selectedCombo]
        : commonBetCombos.filter(
            (combo) => combo.offer_type === formState.offer_type && combo.bookmakers?.length
          );
      const knownBookmakers = [...new Set(matchingCombos.flatMap((combo) => combo.bookmakers || []))];
      const knowledgeLabel = selectedCombo?.name || formState.offer_type;
      return (
      getSpecialOfferBookmakerSuggestion({
        offerType: formState.offer_type,
        bookmaker: formState.bookmaker,
        accountAuthorities,
        knownBookmakers,
        knowledgeLabel,
      })
      );
    },
    [accountAuthorities, commonBetCombos, formState.bookmaker, formState.offer_type, formState.source_combo_preset_id]
  );

  const comboCoverageKey = specialOfferBookmakerSuggestion
    ? `${specialOfferBookmakerSuggestion.resolvedOfferKey}:${specialOfferBookmakerSuggestion.knownBookmakers.join("|")}`
    : "";
  const comboCoverageExpanded =
    comboCoveragePreference?.key === comboCoverageKey
      ? comboCoveragePreference.expanded
      : Boolean(specialOfferBookmakerSuggestion?.availableBookmakers.length);

  const exchangeOptions = useMemo(() => {
    const options = dedupeOptions([
      ...getNewSportsbookActivityAccountNamesByType(accountAuthorities, "Exchange"),
      ...(selectedId && formState.exchange_name ? [formState.exchange_name] : []),
    ]);

    if (formState.offer_type === "Mug Bet") {
      return options;
    }

    return options.filter((option) => option.toLowerCase() !== "no exchange");
  }, [accountAuthorities, formState.exchange_name, formState.offer_type, selectedId]);

  const exchangeCommissionLookup = useMemo(
    () =>
      Object.fromEntries(
        exchangeSettings.map((row) => [row.exchange_name, row.commission_rate])
      ),
    [exchangeSettings]
  );

  const resolvedCommission = useMemo(() => {
    return (
      exchangeSettings.find((row) => row.exchange_name === formState.exchange_name)?.commission_rate ??
      ""
    );
  }, [exchangeSettings, formState.exchange_name]);
  const activeLayPlan = useMemo(() => readLayPlan(formState.lay_plan_json), [formState.lay_plan_json]);
  const offerPlanningCommission = activeLayPlan?.commission ?? resolvedCommission;

  const resultOptions = useMemo(() => {
    if (multiLayPrimaryPlacement.execution) return [
      { value: "Pending", label: "Pending" },
      { value: "Lay Won", label: "None of the named outcomes" },
      ...[{ label: multiLayOutcome1Label }, ...multiLayOutcomes].map((leg, index) => ({ value: `Outcome ${index + 1} Won`, label: `${leg.label} wins` })),
      { value: "Void", label: "Whole bet Void" },
    ];
    const options = getSportsbookResultOptions(
      formState.offer_type,
      formState.match_strategy,
      formState.bonus_trigger
    );
    if (formState.result && !options.some((option) => option.value === formState.result)) {
      return [
        ...options,
        {
          value: formState.result,
          label: getSportsbookResultLabel(
            formState.result,
            formState.offer_type,
            formState.match_strategy,
            formState.bonus_trigger
          ),
        },
      ];
    }
    return options;
  }, [formState.bonus_trigger, formState.match_strategy, formState.offer_type, formState.result, multiLayPrimaryPlacement.execution, multiLayOutcome1Label, multiLayOutcomes]);
  const quickSettlementOptions = useMemo(
    () =>
      resultOptions
        .filter((option) => option.value !== "Pending" && option.value !== "Void")
        .slice(0, 4),
    [resultOptions]
  );

  const isNoLayStrategy = formState.match_strategy === "No Lay";
  const usesMultiLayStrategy = isMultiLayStrategy(formState.match_strategy);
  const usesV2MultiLayPlanning = usesMultiLayStrategy && multiLayPrimaryPlacement.calculationVersion === "multi-lay-v2";
  const versionedPlannerSearch = new URLSearchParams({ multiLay: JSON.stringify({
    backingType: multiLayPrimaryPlacement.backingType ?? "normal", presentationMode: formState.match_strategy === "Multilay" ? "simple" : "advanced",
    strategy: formState.match_strategy === "Multilay" ? "standard" : "underlay", backStake: formState.back_stake, backOdds: formState.back_odds,
    profitBoostPercent: "0", refundAmount: "", retentionPercent: "70", customMultiplier: "1", customMinimum: "", customMaximum: "", exchange: formState.exchange_name,
    outcomes: [{ label: multiLayOutcome1Label, layOdds: formState.lay_odds_1, commission: multiLayPrimaryPlacement.commission ?? "0", commissionManual: true }, ...multiLayOutcomes.map((entry) => ({ label: entry.label, layOdds: entry.layOdds, commission: entry.commission ?? "0", commissionManual: true }))],
  }) });
  const updateVersionedPlanner = useCallback((params: URLSearchParams) => {
    const next = JSON.parse(params.get("multiLay") ?? "{}");
    const legs = next.outcomes as Array<{ label: string; layOdds: string; commission: string }>;
    if (!legs?.length) return;
    setFormState((current) => ({ ...current, back_stake: next.backStake, back_odds: next.backOdds, lay_odds_1: legs[0].layOdds, exchange_name: next.exchange,
      match_strategy: next.strategy === "standard" ? "Multilay" : next.strategy === "underlay" ? "Multilay-Underlay" : current.match_strategy }));
    setMultiLayOutcome1Label(legs[0].label);
    setMultiLayPrimaryPlacement(current => ({ ...current, calculationVersion: "multi-lay-v2", backingType: next.backingType, commission: legs[0].commission }));
    setMultiLayOutcomes((current) => legs.slice(1).map((leg, index) => ({
      ...current[index],
      ...leg,
      id: current[index]?.id || createMultiLayOutcomeId(index + 2),
    })));
  }, []);
  const canUseFootballSettlesAssist =
    formState.fixture_type === "Football" && formState.date_settled.trim().length > 0;
  const showsLayMatchedStake = formState.match_strategy === "Partial Lay";
  const showsPlacementSection = !isNoLayStrategy && (showsLayMatchedStake || visualV2);
  const isCashbackOffer =
    formState.offer_type === "Cashback" || isBonusLockInOfferType(formState.offer_type);
  const isConditionalCashbackOffer = formState.offer_type === "Cashback";
  const isRefundOffer = isBonusLockInOfferType(formState.offer_type);
  const isProfitBoostOffer = formState.offer_type === "Profit Boost";
  const profitBoostSourceDraft = useMemo(
    () => getProfitBoostSourceDraft(formState),
    [formState]
  );
  const conditionalBenefitDraft = useMemo(
    () => getConditionalBenefitDraft(formState),
    [formState]
  );
  const isFreeBetAwardableRow = isFreeBetAwardingOffer(formState.offer_type);
  const payoutStakeError =
    isProfitBoostOffer &&
    (payoutReturnTouched || formState.back_stake !== "" || payoutStakeStrictValidation)
      ? getPayoutStakeInputError(formState.back_stake)
      : null;
  const payoutReturnError =
    isProfitBoostOffer && payoutReturnTouched
      ? getPayoutReturnInputError(payoutTotalReturn, formState.back_stake)
      : null;
  const payoutAcceptedOddsError = getSportsbookOddsInputError(
    formState.actual_accepted_back_odds
  );
  const payoutInputKey = JSON.stringify([
    formState.back_stake,
    payoutTotalReturn,
    formState.actual_accepted_back_odds,
  ]);
  const activePayoutPreview =
    isProfitBoostOffer &&
    payoutStakeError === null &&
    payoutReturnError === null &&
    payoutAcceptedOddsError === null &&
    payoutPreviewKey === payoutInputKey
      ? payoutPreview
      : null;
  const payoutAssociationActive = Boolean(
    appliedPayoutOdds &&
      appliedPayoutOdds.inputKey === payoutInputKey &&
      appliedPayoutOdds.odds === formState.back_odds
  );
  const oddsIssues = useMemo(
    () =>
      getSportsbookOddsIssues(
        formState,
        multiLayOutcomes,
        multiLayPrimaryPlacement,
        partialLayLegs
      ),
    [formState, multiLayOutcomes, multiLayPrimaryPlacement, partialLayLegs]
  );
  const oddsIssueMap = useMemo(
    () => new Map(oddsIssues.map((issue) => [issue.key, issue.message])),
    [oddsIssues]
  );
  const financialInputErrors = getMoneyInputErrors(formState, ["back_stake", "lay_actual", "lay_matched_stake_1", "maximum_bonus", "maximum_boost_winnings", "manual_override_value"]);
  Object.assign(financialInputErrors, getMoneyInputErrors({
    total_potential_return: profitBoostSourceDraft.total_potential_return,
    potential_profit: profitBoostSourceDraft.potential_profit,
    eligible_amount: conditionalBenefitDraft.eligible_amount,
    refund_cap: conditionalBenefitDraft.refund_cap,
    actual_receipt_amount: conditionalBenefitDraft.actual_receipt_amount,
  }, ["total_potential_return", "potential_profit", "eligible_amount", "refund_cap", "actual_receipt_amount"]));
  if (conditionalBenefitDraft.actual_receipt_amount && !conditionalBenefitDraft.receipt_identity.trim())
    financialInputErrors.receipt_identity = "Enter the receipt reference for a confirmed amount.";
  if (conditionalBenefitDraft.actual_receipt_amount && !conditionalBenefitDraft.receipt_date)
    financialInputErrors.receipt_date = "Enter the date the benefit was received.";
  if (conditionalBenefitDraft.refund_kind === "free_bet" && conditionalBenefitDraft.actual_receipt_amount && !conditionalBenefitDraft.linked_awarded_credit_id)
    financialInputErrors.linked_awarded_credit_id = "Select the awarded Free Bet for this receipt.";
  const receiptLimit = Math.min(
    Number(conditionalBenefitDraft.eligible_amount || Infinity),
    Number(conditionalBenefitDraft.refund_cap || Infinity),
  );
  if (conditionalBenefitDraft.actual_receipt_amount && Number(conditionalBenefitDraft.actual_receipt_amount) > receiptLimit)
    financialInputErrors.actual_receipt_amount = "Actual receipt cannot exceed the eligible amount or offer cap.";
  for (const field of ["bonus_retention_rate", "profit_boost_percent"] as const) {
    const value = formState[field];
    if (value !== "" && (!hasCompleteDecimalInputSyntax(value) || !Number.isFinite(Number(value)) || (field === "bonus_retention_rate" && Number(value) > 100)))
      financialInputErrors[field] = field === "bonus_retention_rate" ? "Enter a finite percentage from 0 to 100." : "Enter a complete non-negative percentage.";
  }
  const hasInvalidOddsInput = oddsIssues.length > 0 || Object.keys(financialInputErrors).length > 0;
  function financialInputError(field: string) {
    return financialInputErrors[field] ? <span className="field-validation-text" id={`sportsbook-money-${field}-error`} role="alert">{financialInputErrors[field]}</span> : null;
  }
  const betSetupComplete = useMemo(() => getBetSetupComplete(formState), [formState]);
  const missingBetSetupFields = useMemo(() => getMissingBetSetupFields(formState), [formState]);
  const hasPersistedDraft = Boolean(formState.sportsbook_bet_id ?? selectedId);
  const canUseFreeBetBridge = isFreeBetAwardableRow && hasPersistedDraft;
  const freeBetBridgeComplete =
    formState.status === "Free Bet Awarded" ||
    linkedFreeBetRows.length > 0 ||
    freeBetBridgeCreatedCount > 0;
  const calculatorUnlocked = useMemo(() => getMatchingSetupComplete(formState), [formState]);
  const betSetupValidationActive = showBetSetupValidation;

  const layStakePreview = useMemo(
    () => getLayStakePreview(formState, resolvedCommission),
    [formState, resolvedCommission]
  );

  const selectedSportsbookRow = useMemo(
    () => rows.find((row) => row.sportsbook_bet_id === selectedId) ?? null,
    [rows, selectedId]
  );
  const selectedRoutineLay = selectedSportsbookRow && cellEditor.session?.column === "lay_status"
    ? routineLayEligibility(selectedSportsbookRow as unknown as Record<string, unknown>).value
    : null;
  useEffect(() => {
    const offerGroupId =
      selectedSportsbookRow?.bet_role === "Trigger"
        ? selectedSportsbookRow.offer_group_id.trim()
        : "";
    if (!offerGroupId) {
      return;
    }
    const controller = new AbortController();
    void fetch(
      `${apiBaseUrl}/profiles/${profileId}/sportsbook-bets/promotion-position/${encodeURIComponent(offerGroupId)}`,
      { cache: "no-store", credentials: "include", signal: controller.signal },
    )
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await response.text());
        }
        return (await response.json()) as SportsbookPromotionPosition;
      })
      .then((position) => {
        setPromotionPosition(position);
        setPromotionPositionError(null);
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setPromotionPositionError({
            offerGroupId,
            message: "Offer position is unavailable. Save or retry before relying on it.",
          });
        }
      });
    return () => controller.abort();
  }, [profileId, rows, selectedSportsbookRow]);
  const isSettledBet = Boolean(
    selectedSportsbookRow &&
      ["Settled", "Void", "Cancelled", "Free Bet Awarded"].includes(selectedSportsbookRow.status)
  );
  const isSettledReadOnly = Boolean(
    isSettledBet && !settledEditEnabled
  );
  const isPreviewReady = useMemo(
    () => hasPreviewInputsReady(formState, resolvedCommission),
    [formState, resolvedCommission]
  );
  const missingCalculatorFields = useMemo(
    () => getCalculatorMissingFields(formState, resolvedCommission, multiLayOutcomes),
    [formState, multiLayOutcomes, resolvedCommission]
  );
  const missingPlacementFields = useMemo(
    () => getMissingPlacementFields(formState, resolvedCommission, multiLayOutcomes),
    [formState, multiLayOutcomes, resolvedCommission]
  );
  const validationBannerScope = selectedId ?? formState.sportsbook_bet_id ?? "new-draft";
  const placementValidationBannerKey = useMemo(
    () =>
      `sportsbook-placement:${validationBannerScope}:${missingPlacementFields.join(
        "|"
      )}:${betSetupValidationActive}`,
    [betSetupValidationActive, missingPlacementFields, validationBannerScope]
  );
  const calculatorValidationBannerKey = useMemo(
    () => `sportsbook-calculator:${validationBannerScope}:${missingCalculatorFields.join("|")}`,
    [missingCalculatorFields, validationBannerScope]
  );
  const betSetupValidationBannerKey = useMemo(
    () => `sportsbook-bet-setup:${validationBannerScope}:${missingBetSetupFields.join("|")}`,
    [missingBetSetupFields, validationBannerScope]
  );
  const placementPlanRequired =
    formState.status === "Placed" ||
    formState.status === "Settled" ||
    formState.status === "Free Bet Awarded" ||
    formState.result !== "Pending";
  const editorTabs = useMemo<LedgerEditorTabDefinition[]>(
    () => [
      {
        id: "setup",
        label: "Bet Setup",
        requiredIssueCount: missingBetSetupFields.length,
        status:
          betSetupValidationActive && missingBetSetupFields.length > 0
            ? "invalid"
            : betSetupComplete
              ? "complete"
              : "neutral",
      },
      {
        id: "matching",
        label: "Matching",
        requiredIssueCount:
          missingCalculatorFields.length +
          (placementPlanRequired ? missingPlacementFields.length : 0) +
          oddsIssues.length,
        status: !calculatorUnlocked
          ? "locked"
          : oddsIssues.length > 0 ||
              missingCalculatorFields.length > 0 ||
              (placementPlanRequired && missingPlacementFields.length > 0)
            ? "invalid"
            : isPreviewReady
              ? "complete"
              : "neutral",
      },
      ...(showsPlacementSection
        ? [
            {
              id: "placement",
              label: "Placement",
              requiredIssueCount: placementPlanRequired ? missingPlacementFields.length : 0,
              status:
                placementPlanRequired && missingPlacementFields.length > 0
                  ? "invalid"
                  : selectedSportsbookRow?.lay_status === "Fully Laid"
                    ? "complete"
                    : "neutral",
            } satisfies LedgerEditorTabDefinition,
          ]
        : []),
      {
        id: "settlement",
        label: "Settlement",
        attentionState: getSettlementTabAttentionState({
          dateMeaning: "recorded_event",
          result: formState.result,
          settlementDate: formState.date_settled,
          status: formState.status,
        }),
        status:
          formState.status === "Settled" && formState.result !== "Pending"
            ? "complete"
            : "neutral",
      },
      ...(isFreeBetAwardableRow
        ? [
            {
              id: "free_bet",
              label: "Free Bet",
              status: !canUseFreeBetBridge
                ? "locked"
                : freeBetBridgeComplete
                  ? "complete"
                  : "warning",
              warningIssueCount: canUseFreeBetBridge && !freeBetBridgeComplete ? 1 : 0,
            } satisfies LedgerEditorTabDefinition,
          ]
        : []),
    ],
    [
      betSetupComplete,
      betSetupValidationActive,
      calculatorUnlocked,
      canUseFreeBetBridge,
      freeBetBridgeComplete,
      formState.date_settled,
      formState.result,
      formState.status,
      isFreeBetAwardableRow,
      isPreviewReady,
      missingBetSetupFields.length,
      missingCalculatorFields.length,
      missingPlacementFields.length,
      oddsIssues.length,
      placementPlanRequired,
      selectedSportsbookRow?.lay_status,
      showsPlacementSection,
    ]
  );
  const safeActiveEditorTabId = editorTabs.some(
    (tab) => tab.id === activeEditorTabId && tab.status !== "locked"
  )
    ? activeEditorTabId
    : (editorTabs.find((tab) => tab.status !== "locked")?.id as SportsbookEditorTabId | undefined) ??
      "setup";
  const displayEditorTabId = visualV2 && requirementsVisible ? "requirements" : visualV2 && placementVisualOnly && !showsPlacementSection ? "placement" : safeActiveEditorTabId;
  const renderActualPlacement = (content: ReactNode) => visualV2
    ? placementPortalTarget ? createPortal(content, placementPortalTarget) : null
    : content;
  const renderPlacementReminder = (content: ReactNode) => visualV2
    ? reminderPortalTarget ? createPortal(content, reminderPortalTarget) : null
    : content;
  const visualStageId = requirementsVisible ? "requirements" : placementVisualOnly ? "placement" : safeActiveEditorTabId === "free_bet" || safeActiveEditorTabId === "settlement" ? "finish" : safeActiveEditorTabId === "setup" ? "offer" : safeActiveEditorTabId;
  useEffect(() => {
    if (!visualV2) return;
    const context = workflowVisible && !quickCaptureOpen && !cellEditor.active
      ? selectedId ? "Bet details" : "Add Bet"
      : null;
    const frame = requestAnimationFrame(() => window.dispatchEvent(new CustomEvent("pd:sportsbook-workbench-context", { detail: context })));
    return () => {
      cancelAnimationFrame(frame);
      window.dispatchEvent(new CustomEvent("pd:sportsbook-workbench-context", { detail: null }));
    };
  }, [visualV2, workflowVisible, quickCaptureOpen, cellEditor.active, selectedId]);
  const visualStages: Array<{ id: string; label: string; state?: "complete" | "required" | "attention" | "not-required"; explanation?: string }> = [
    { id: "offer", label: "Offer", state: betSetupComplete ? "complete" : "required", explanation: betSetupComplete ? "Recorded setup is complete" : "Complete required offer and bet setup fields" },
    { id: "requirements", label: "Requirements", state: missingBetSetupFields.length ? "attention" : betSetupComplete && missingCalculatorFields.length === 0 && ["Placed", "Settled", "Free Bet Awarded"].includes(formState.status) ? "complete" : "required", explanation: "Review recorded conditions and source readiness; no external action is confirmed here" },
    { id: "matching", label: "Matching", state: editorTabs.find(tab => tab.id === "matching")?.status === "complete" ? "complete" : editorTabs.find(tab => tab.id === "matching")?.status === "invalid" ? "attention" : "required" },
    { id: "placement", label: "Placement", state: formState.back_placement_confirmed === true && (formState.match_strategy === "No Lay" || selectedSportsbookRow?.lay_status === "Fully Laid") ? "complete" : selectedSportsbookRow?.lay_status === "Part Laid" || editorTabs.find(tab => tab.id === "placement")?.status === "invalid" ? "attention" : "required", explanation: "Record externally confirmed Back and Lay evidence separately; status does not prove either side" },
    { id: "finish", label: "Finish / Review", state: formState.status === "Settled" && formState.result !== "Pending" ? "complete" : editorTabs.find(tab => tab.id === "settlement")?.attentionState ? "attention" : "required", explanation: "Review result, settlement and protected corrections through native commands" },
  ];
  const showFreeBetBridgeFooterAction =
    safeActiveEditorTabId === "free_bet" &&
    canUseFreeBetBridge &&
    Boolean(freeBetBridgeModalState);
  const usesCorePlannerInMatching =
    !["Profit Boost", "Bonus Lock-In", "Cashback", "2UP", "Early Payout"].includes(formState.offer_type) &&
    Boolean(formState.lay_plan_json || isNewCoreIntent || !selectedId) &&
    ["Standard", "Underlay", "Overlay", "Custom"].includes(formState.match_strategy);
  const usesRecordedPartialMatchingSummary = visualV2 && Boolean(selectedId) &&
    !usesCorePlannerInMatching && !usesV2MultiLayPlanning &&
    formState.status === "Placed" && formState.match_strategy === "Partial Lay";
  const navigableEditorTabs = editorTabs.filter((tab) => tab.status !== "locked");
  const warningStageAvailable = Boolean(warningContext && navigableEditorTabs.some(tab => tab.id === warningContext.stage));
  const consumedWarningEntryRef = useRef<{ recordId: string; context: LedgerWarningTarget } | null>(null);
  useEffect(() => {
    if (!workflowVisible || !selectedId || !warningContext) return;
    const consumed = consumedWarningEntryRef.current;
    if (consumed?.recordId === selectedId && consumed.context === warningContext) return;
    consumedWarningEntryRef.current = { recordId: selectedId, context: warningContext };
    if (!warningStageAvailable) return;
    const frame = requestAnimationFrame(() => setActiveEditorTabId(warningContext.stage as SportsbookEditorTabId));
    return () => cancelAnimationFrame(frame);
  }, [workflowVisible, selectedId, warningContext, warningStageAvailable]);
  const activeEditorTabIndex = Math.max(
    0,
    navigableEditorTabs.findIndex((tab) => tab.id === safeActiveEditorTabId)
  );
  const previousEditorTab =
    activeEditorTabIndex > 0 ? navigableEditorTabs[activeEditorTabIndex - 1] : null;
  const nextEditorTab =
    activeEditorTabIndex >= 0 && activeEditorTabIndex < navigableEditorTabs.length - 1
      ? navigableEditorTabs[activeEditorTabIndex + 1]
      : null;
  const previewFormState = useMemo(
    () =>
      getPersistableSportsbookForm(formState, {
        resolvedCommission,
        exchangeCommissionLookup,
        outcome1Label: multiLayOutcome1Label,
        extraOutcomes: multiLayOutcomes,
        partialLayLegs,
        primaryPlacement: multiLayPrimaryPlacement,
      }),
    [
      exchangeCommissionLookup,
      formState,
      multiLayOutcome1Label,
      multiLayOutcomes,
      partialLayLegs,
      multiLayPrimaryPlacement,
      resolvedCommission,
    ]
  );
  const calculationPreviewFormKey = useMemo(
    () => JSON.stringify({ ...previewFormState, user_notes: "" }),
    [previewFormState]
  );
  const calculationPreviewFormState = useMemo(
    () => JSON.parse(calculationPreviewFormKey) as SportsbookFormState,
    [calculationPreviewFormKey]
  );
  const offerReferenceInputKey = useMemo(() => JSON.stringify([
    formState.offer_type,
    formState.back_stake,
    formState.back_odds,
    formState.actual_accepted_back_odds,
    formState.profit_boost_source_json,
    conditionalBenefitDraft.refund_kind,
    conditionalBenefitDraft.eligible_amount,
    conditionalBenefitDraft.refund_cap,
    formState.lay_odds_1,
    offerPlanningCommission,
  ]), [formState.offer_type, formState.back_stake, formState.back_odds,
    formState.actual_accepted_back_odds, formState.profit_boost_source_json,
    conditionalBenefitDraft.refund_kind, conditionalBenefitDraft.eligible_amount,
    conditionalBenefitDraft.refund_cap, formState.lay_odds_1, offerPlanningCommission]);
  const calculatorGuidance = useMemo(
    () => getCalculatorGuidance(formState, resolvedCommission),
    [formState, resolvedCommission]
  );
  const guidedEntryOutcomes = useMemo(
    () => [
      {
        label: multiLayOutcome1Label,
        layOdds: formState.lay_odds_1,
        placedMatchedStake: multiLayPrimaryPlacement.placedMatchedStake,
        placementState: multiLayPrimaryPlacement.placementState,
      },
      ...multiLayOutcomes.map((outcome) => ({
        label: outcome.label,
        layOdds: outcome.layOdds,
        placedMatchedStake: outcome.placedMatchedStake,
        placementState: outcome.placementState,
      })),
    ],
    [
      formState.lay_odds_1,
      multiLayOutcome1Label,
      multiLayOutcomes,
      multiLayPrimaryPlacement.placedMatchedStake,
      multiLayPrimaryPlacement.placementState,
    ]
  );
  const guidedEntry = useMemo(
    () =>
      getSportsbookGuidedEntry({
        ledger: "sportsbook",
        offer: formState.offer_text,
        bookmaker: formState.bookmaker,
        betType: formState.bet_type,
        offerType: formState.offer_type,
        offerName: formState.offer_name,
        fixtureType: formState.fixture_type,
        eventName: formState.event_name,
        backStake: formState.back_stake,
        backOdds:
          formState.offer_type === "Profit Boost" && formState.profit_boost_mode === "percentage"
            ? formState.base_back_odds
            : formState.back_odds,
        exchange: formState.exchange_name,
        layOdds1: formState.lay_odds_1,
        layActual: formState.lay_actual,
        strategy: formState.match_strategy,
        status: formState.status,
        result: formState.result,
        settlementDate: formState.date_settled,
        canCreateFreeBet: canUseFreeBetBridge,
        freeBetCreated: freeBetBridgeComplete,
        multiLayOutcomes: guidedEntryOutcomes,
        actualMultiLayRecorded: Boolean(multiLayPrimaryPlacement.execution?.exchangeAccountId && multiLayPrimaryPlacement.execution.market && multiLayPrimaryPlacement.execution.commission !== "" && Object.values(multiLayPrimaryPlacement.execution.unmatched).every(value => value !== "") && multiLayPrimaryPlacement.execution.fills.every(fill => fill.stake !== "" && fill.odds !== "")),
      }),
    [canUseFreeBetBridge, formState, freeBetBridgeComplete, guidedEntryOutcomes, multiLayPrimaryPlacement.execution]
  );
  const safeGuidedEntry = useMemo(() => {
    if (guidedEntry.state === "complete") {
      return guidedEntry;
    }
    const nextRequiredField = guidedEntry.nextRequiredField ?? "offer";
    return {
      ...guidedEntry,
      nextRequiredField,
      message:
        guidedEntry.message.trim() ||
        guidedFieldFallbackMessages[nextRequiredField] ||
        "Continue The Guided Workflow.",
    };
  }, [guidedEntry]);
  const guidedEntryVisible =
    workflowVisible && guidedAccessEnabled && !guidedEntryDismissed && safeGuidedEntry.state !== "complete";
  const guidedEntryMessageId = "sportsbook-guided-entry-message";
  const getGuidedFieldClass = useCallback(
    (field: GuidedEntryFieldKey, extraClass = "") => {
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
  const getGuidedDescribedBy = useCallback(
    (field: GuidedEntryFieldKey) =>
      guidedEntryVisible && safeGuidedEntry.nextRequiredField === field
        ? guidedEntryMessageId
        : undefined,
    [guidedEntryVisible, safeGuidedEntry.nextRequiredField]
  );
  const getGuidedFieldData = useCallback(
    (field: GuidedEntryFieldKey) => ({
      "data-guided-field": field,
    }),
    []
  );
  const guidedEntryTargetTabId = safeGuidedEntry.nextRequiredField
    ? guidedFieldTabMap[safeGuidedEntry.nextRequiredField]
    : null;
  const guidedEntryNeedsTabJump =
    guidedEntryTargetTabId !== null && guidedEntryTargetTabId !== safeActiveEditorTabId;
  const guidedEntryTargetTabIndex = guidedEntryTargetTabId
    ? visualV2 ? ({ setup: 0, matching: 2, placement: 3, settlement: 4, free_bet: 4 } as const)[guidedEntryTargetTabId] : editorTabs.findIndex((tab) => tab.id === guidedEntryTargetTabId)
    : -1;
  const guidedEntryTargetTabLabel = guidedEntryTargetTabId
    ? visualV2 ? ({ setup: "Offer", matching: "Matching", placement: "Placement", settlement: "Finish / Review", free_bet: "Finish / Review" } as const)[guidedEntryTargetTabId] : guidedTabLabels[guidedEntryTargetTabId]
    : "";
  const guidedEntryMessageText =
    safeGuidedEntry.message.trim() ||
    (safeGuidedEntry.nextRequiredField
      ? guidedFieldFallbackMessages[safeGuidedEntry.nextRequiredField]
      : "Continue The Guided Workflow.");
  const guidedEntryResolvedInstruction =
    (
      guidedEntryNeedsTabJump
        ? `Go to ${guidedEntryTargetTabLabel} and ${guidedEntryMessageText}`
        : guidedEntryMessageText
    ).trim() || "Add The Offer Name As Shown.";
  const guidedEntryActionMessage = guidedEntryResolvedInstruction;
  const openFreeBetBridgeModal = useCallback((record: SportsbookRecord) => {
    try {
      const persisted = JSON.parse(sessionStorage.getItem(`pd.award-review.${record.profile_id}.${record.sportsbook_bet_id}`) || "null") as FreeBetBridgeModalState | null;
      if (persisted?.operation_id && persisted.sourceRowId === record.sportsbook_bet_id) {
        setFreeBetBridgeModalState(persisted);
        setSavedFreeBetBridgeState(persisted);
        setFreeBetBridgeCreatedCount(persisted.operation_completed ? persisted.splits.length : 0);
        return;
      }
    } catch { /* Invalid local draft is not an issued award. */ }
    const settleDate = toDateTimeLocalValue(record.date_settled);
    const expiry = settleDate ? addDaysToDateTimeLocalValue(settleDate, 3) : "";
    const offerName = record.offer_name || record.offer_text || "Free bet from sportsbook";
    const betType = record.bet_type || "Single";
    const fixtureType = record.fixture_type || "Football";
    const freeBetValue = "5";
    const nextBridgeState: FreeBetBridgeModalState = {
      operation_id: crypto.randomUUID(),
      sourceRowId: record.sportsbook_bet_id,
      bookmaker: record.bookmaker,
      offer_type: record.offer_type,
      offer_name: offerName,
      bet_type: betType,
      fixture_type: fixtureType,
      free_bet_status: "Available",
      free_bet_value: freeBetValue,
      expiry_datetime: expiry,
      retention_mode: "SNR",
      expected_award_value: freeBetValue,
      variance_reason: "",
      user_notes: "",
      splits: [
        createFreeBetBridgeSplit({
          value: freeBetValue,
          offerName,
          betType,
          fixtureType,
          expiry,
          retentionMode: "SNR",
        }),
      ],
    };
    setFreeBetBridgeModalState(nextBridgeState);
    setSavedFreeBetBridgeState(nextBridgeState);
    setFreeBetBridgeCreatedCount(0);
    setFreeBetBridgeSplitsExpanded(false);
  }, []);
  const activateEditorTab = useCallback((tabId: SportsbookEditorTabId) => {
    setRequirementsVisible(false);
    setPlacementVisualOnly(false);
    if (
      tabId === "free_bet" &&
      canUseFreeBetBridge &&
      !freeBetBridgeModalState &&
      selectedSportsbookRow
    ) {
      openFreeBetBridgeModal(selectedSportsbookRow);
    }
    if (tabId === "free_bet" && canUseFreeBetBridge && !visualV2) {
      const sourceRowId =
        selectedSportsbookRow?.sportsbook_bet_id ?? formState.sportsbook_bet_id ?? selectedId;
      if (sourceRowId) {
        void loadLinkedFreeBets(sourceRowId);
      }
    }
    setActiveEditorTabId(tabId);
  }, [
    canUseFreeBetBridge,
    freeBetBridgeModalState,
    formState.sportsbook_bet_id,
    loadLinkedFreeBets,
    openFreeBetBridgeModal,
    selectedId,
    selectedSportsbookRow,
    visualV2,
  ]);
  const focusGuidedEntryTarget = useCallback(() => {
    const nextField = safeGuidedEntry.nextRequiredField;
    if (!nextField) {
      return;
    }
    const nextTab = guidedFieldTabMap[nextField];
    activateEditorTab(nextTab);
    window.setTimeout(() => {
      const target = editorRef.current?.querySelector<HTMLElement>(
        `[data-guided-field="${nextField}"]`
      );
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      const focusTarget =
        target?.matches("input, select, textarea, button")
          ? target
          : target?.querySelector<HTMLElement>("input, select, textarea, button");
      focusTarget?.focus({ preventScroll: true });
    }, 80);
  }, [activateEditorTab, safeGuidedEntry.nextRequiredField]);
  const renderGuidedEntryMessage = useCallback(
    (message: string) => {
      const safeMessage = message.trim() || "Continue The Guided Workflow.";
      const targetTerms = [
        "Settlement Date",
        "Offer Name",
        "Campaign Tag",
        "Fixture Type",
        "Event Name",
        "Offer Type",
        "Bet Type",
        "Bookmaker",
        "Exchange",
        "Settlement",
        "Outcome",
        "Back",
        "Lay",
      ];
      const pattern = new RegExp(`(${targetTerms.join("|")})`, "g");
      const parts = safeMessage.split(pattern).filter(Boolean);
      if (parts.length === 0) {
        return <>{safeMessage}</>;
      }
      return (
        <>
          {parts.map((part, index) => {
            const toneClass =
              part === "Back"
                ? "guided-entry-token-back"
                : part === "Lay"
                  ? "guided-entry-token-lay"
                  : targetTerms.includes(part)
                    ? "guided-entry-token-field"
                    : "";
            return toneClass ? (
              <span className={`guided-entry-token ${toneClass}`} key={`${part}-${index}`}>
                {part}
              </span>
            ) : (
              <span key={`${part}-${index}`}>{part}</span>
            );
          })}
        </>
      );
    },
    []
  );
  const renderGuidedEntryInstruction = useCallback(() => {
    if (!guidedEntryNeedsTabJump) {
      return (
        <span className="guided-entry-instruction-text">
          {renderGuidedEntryMessage(guidedEntryResolvedInstruction)}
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
        {renderGuidedEntryMessage(guidedEntryMessageText || guidedEntryResolvedInstruction)}
      </span>
    );
  }, [
    guidedEntryMessageText,
    guidedEntryNeedsTabJump,
    guidedEntryTargetTabIndex,
    guidedEntryTargetTabLabel,
    guidedEntryResolvedInstruction,
    renderGuidedEntryMessage,
  ]);
  const renderSettledLockAction = useCallback(
    () => {
      if (!selectedId) {
        return null;
      }
      // V2 presents the approved correction entry in the workbench footer.
      if (visualV2) return null;
      if (!isSettledReadOnly) {
        return <span className="section-lock-chip" data-pd-id="sportsbook.editor.editing-state">EDITING</span>;
      }

      return (
        <button
          className="section-lock-chip section-lock-chip-action"
          data-pd-id="sportsbook.editor.edit-settled-row"
          onClick={() => setSettledEditEnabled(true)}
          type="button"
        >
          EDIT
        </button>
      );
    },
    [isSettledReadOnly, selectedId, visualV2]
  );
  const renderEditorSectionAside = useCallback(
    (extra?: ReactNode) => {
      const editState = renderSettledLockAction();
      if (!editState && !extra) {
        return null;
      }

      return (
        <>
          {editState}
          {extra}
        </>
      );
    },
    [renderSettledLockAction]
  );
  const scenarioBranchLabels = useMemo(
    () =>
      getScenarioBranchLabels(
        formState.offer_type,
        formState.match_strategy,
        formState.bonus_trigger,
        multiLayOutcome1Label,
        multiLayOutcomes
      ),
    [
      formState.bonus_trigger,
      formState.match_strategy,
      formState.offer_type,
      multiLayOutcome1Label,
      multiLayOutcomes,
    ]
  );
  const activePreviewCalculation =
    betSetupComplete &&
    !hasInvalidOddsInput &&
    previewCalculationKey === calculationPreviewFormKey
      ? previewCalculation
      : null;
  const activeOfferReferenceCalculation = activePreviewCalculation ?? (
    (isProfitBoostOffer || isConditionalCashbackOffer) &&
    previewOfferReferenceKey === offerReferenceInputKey
      ? previewCalculation
      : null
  );
  const multiLayPlannerSummary = useMemo(
    () =>
      getMultiLayPlannerSummary(
        formState,
        resolvedCommission,
        multiLayOutcome1Label,
        multiLayOutcomes,
        multiLayPrimaryPlacement,
        exchangeCommissionLookup
      ),
    [
      exchangeCommissionLookup,
      formState,
      resolvedCommission,
      multiLayOutcome1Label,
      multiLayOutcomes,
      multiLayPrimaryPlacement,
    ]
  );
  const multiLayPlacementRows = useMemo(
    () =>
      getMultiLayPlacementRows(
        formState,
        multiLayPrimaryPlacement,
        multiLayOutcomes,
        multiLayPlannerSummary
      ),
    [formState, multiLayOutcomes, multiLayPlannerSummary, multiLayPrimaryPlacement]
  );
  const multiLayPlacementStatus = useMemo(
    () => getMultiLayPlacementStatus(multiLayPlacementRows),
    [multiLayPlacementRows]
  );
  const hasMultiLayPartialMatch = useMemo(
    () => hasActualMultiLayPartialMatch(multiLayPlacementRows),
    [multiLayPlacementRows]
  );
  const visibleMultiLayPlacementStatus =
    multiLayPlacementStatus === "Part Laid" && !hasMultiLayPartialMatch
      ? "Not Laid"
      : multiLayPlacementStatus;
  const multiLayResultsGridRows = useMemo(
    () => getMultiLayResultsGridRows(formState, multiLayPlannerSummary),
    [formState, multiLayPlannerSummary]
  );
  const multiLayPrimaryLeg = multiLayPlannerSummary?.legs.find((leg) => leg.key === "outcome1");
  const multiLayPrimaryEffectiveStake = multiLayPrimaryLeg
    ? getEffectiveMultiLayStakeForLeg(formState.match_strategy, multiLayPrimaryLeg)
    : undefined;
  const multiLayPrimaryPartialOpen = isMultiLayPartialEntryOpen(
    "outcome1",
    multiLayPrimaryPlacement.placedMatchedStake,
    multiLayPrimaryEffectiveStake
  );
  const activeDisplayedValueLabel = activePreviewCalculation
    ? getDisplayedValueLabel(activePreviewCalculation, null)
    : selectedSportsbookRow
      ? getDisplayedValueLabel(null, selectedSportsbookRow)
      : "Current value";
  const activeDisplayedValue = activePreviewCalculation
    ? getDisplayedValue(activePreviewCalculation, null)
    : selectedSportsbookRow
      ? getDisplayedValue(null, selectedSportsbookRow)
      : "—";
  const activeDisplayedNumericValue = parseCurrencyLikeValue(activeDisplayedValue);
  const comparisonSource = activePreviewCalculation && isPreviewReady
    ? activePreviewCalculation
    : !coreIsDirty ? selectedSportsbookRow : null;
  const comparisonScenarios = comparisonSource ? sportsbookComparisonScenarios({
    source: comparisonSource,
    labels: {
      back: getScenarioBranchText(scenarioBranchLabels.backWinLabel, formState.result) ?? "",
      lay: getScenarioBranchText(scenarioBranchLabels.layWinLabel, formState.result) ?? "",
      outcome2: getScenarioBranchText(scenarioBranchLabels.outcome2Label, formState.result),
      outcome3: getScenarioBranchText(scenarioBranchLabels.outcome3Label, formState.result),
    },
    actualMultiLay: comparisonSource.multi_lay_actual?.scenarios.map(scenario => ({ key: scenario.key, label: scenario.label, amount: scenario.total })),
    plannedMultiLay: usesMultiLayStrategy && activePreviewCalculation ? multiLayResultsGridRows.map(row => ({ key: row.key, label: row.outcomeLabel, amount: row.profit })) : null,
  }) : [];
  const settlementHasFinalOutcome =
    formState.status === "Settled" && formState.result !== "Pending";
  const settlementPrimaryValue = activePreviewCalculation
    ? settlementHasFinalOutcome
      ? activePreviewCalculation.final_net_pnl ??
        activePreviewCalculation.reporting_value ??
        activePreviewCalculation.projected_current_pnl
      : activePreviewCalculation.projected_current_pnl ??
        activePreviewCalculation.reporting_value ??
        activePreviewCalculation.final_net_pnl
    : null;
  const activeMatchRating =
    activePreviewCalculation !== null
      ? activePreviewCalculation.match_rating
      : selectedSportsbookRow?.match_rating ?? null;
  const activeMatchRatingRatio = parseNumericInput(activeMatchRating ?? "");
  const activeMatchRatingPercentValue =
    activeMatchRatingRatio === null ? null : activeMatchRatingRatio * 100;
  const showMatchRatingPill = Boolean(
    formState.lay_actual.trim() && activeMatchRatingPercentValue !== null
  );
  const activeMatchRatingDisplay =
    activeMatchRatingPercentValue === null
      ? null
      : activeMatchRatingPercentValue.toFixed(2);
  const activeMatchRatingTone =
    activeMatchRatingPercentValue === null
      ? null
      : getMatchRatingPillTone(activeMatchRatingPercentValue);
  const activeMatchRatingInterpretation =
    activeMatchRatingPercentValue === null
      ? null
      : getMatchRatingInterpretation(activeMatchRatingPercentValue);
  const editorLayStatus = usesV2MultiLayPlanning
    ? multiLayPrimaryPlacement.execution ? activePreviewCalculation?.lay_status ?? "Check actual inputs" : "Reference plan"
    : isNoLayStrategy
    ? "Fully Laid"
    : usesMultiLayStrategy
      ? visibleMultiLayPlacementStatus
      : activePreviewCalculation?.lay_status ?? selectedSportsbookRow?.lay_status ?? "Not Laid";
  const editorMatchStrategyLabel = usesMultiLayStrategy
    ? `Multi Lay ${formState.match_strategy === "Multilay-Underlay" ? "Underlay" : ""}`.trim()
    : getCompactSportsbookLabel(formState.match_strategy || "Standard");
  const settlementReviewRule = useMemo(
    () =>
      getSettlementReviewRule(
        formState.offer_type,
        formState.result,
        formState.match_strategy
      ),
    [formState.match_strategy, formState.offer_type, formState.result]
  );
  const partialLayExecutionSummary = useMemo(
    () =>
      getPartialLayExecutionSummary({
        explicitTargetLayStake: formState.requested_lay_stake || formState.lay_actual,
        suggestedTargetLayStake: layStakePreview?.suggested ?? "",
        legs: partialLayLegs.map((leg) => ({
          matchedStake: leg.matchedStake,
        })),
      }),
    [formState.requested_lay_stake, formState.lay_actual, layStakePreview?.suggested, partialLayLegs]
  );
  const recordedRequestSummary = useMemo(
    () => getPartialLayExecutionSummary({
      explicitTargetLayStake: formState.requested_lay_stake ?? "",
      suggestedTargetLayStake: "",
      legs: partialLayLegs.map((leg) => ({ matchedStake: leg.matchedStake })),
    }),
    [formState.requested_lay_stake, partialLayLegs]
  );
  const recommendedNextLayStakeValue = partialLayExecutionSummary.nextRecommendedStake;
  const recommendedNextLayStakeDisplay =
    recommendedNextLayStakeValue === null ? "—" : formatPreviewFinancialValue(recommendedNextLayStakeValue);
  const canCopyRecommendedNextLayStake =
    recommendedNextLayStakeValue !== null && recommendedNextLayStakeValue > 0;
  const hasPartialLayShortfall =
    partialLayExecutionSummary.remainingToMatch !== null &&
    partialLayExecutionSummary.remainingToMatch > 0;
  const hasPartialLayOvermatch = partialLayExecutionSummary.exceededTarget;

  const editorHeaderFullTitle = useMemo(() => {
    const parts = [formState.offer_text, formState.offer_name]
      .map((part) => part.trim())
      .filter(Boolean);
    const uniqueParts = Array.from(new Set(parts));
    if (uniqueParts.length > 0) {
      return uniqueParts.join(" · ");
    }

    const eventName = formState.event_name.trim();
    if (eventName) {
      return eventName;
    }

    return "New sportsbook row";
  }, [formState.event_name, formState.offer_name, formState.offer_text]);
  const editorHeaderTitle = useMemo(
    () => truncateHeaderTitle(editorHeaderFullTitle, 75),
    [editorHeaderFullTitle]
  );
  const backPlacementReady =
    parseNumericInput(formState.back_stake) !== null &&
    parseSportsbookOddsInput(formState.back_odds) !== null;
  const backPlacementConfirmed = formState.back_placement_confirmed === true;
  const layPartiallyConfirmed =
    partialLayExecutionSummary.matchedTotal > 0 &&
    !partialLayExecutionSummary.hasReachedTarget;
  const layFullyConfirmed = partialLayExecutionSummary.hasReachedTarget;
  const layPlacementConfirmed = layPartiallyConfirmed || layFullyConfirmed;
  const recordedBackStake = backPlacementConfirmed && parseNumericInput(formState.back_stake) !== null ? formState.back_stake : "";
  const recordedLayStake = layPlacementConfirmed && parseNumericInput(formState.lay_matched_stake_1) !== null
    ? formState.lay_matched_stake_1 : "";
  const partialLayPanelTitle =
    partialLayLegs.length === 1 && layFullyConfirmed ? "Matched Lay" : "Partial Lay Legs";
  const shouldShowLayPlacementLegDetails =
    partialLayLegs.length > 0 &&
    !usesMultiLayStrategy;
  const layPlacementReady =
    formState.match_strategy.trim().length > 0 &&
    formState.exchange_name.trim().length > 0 &&
    (usesMultiLayStrategy || parseSportsbookOddsInput(formState.lay_odds_1) !== null);

  const layWorkflowMode = selectedLayWorkflowMode;
  const singleLayCalculatorMode = getCalculatorModeForLayWorkflowMode(layWorkflowMode);

  function resetPayoutOddsHelper() {
    setPayoutTotalReturn("");
    setPayoutReturnTouched(false);
    setPayoutStakeStrictValidation(false);
    setPayoutPreview(null);
    setPayoutPreviewKey("");
    setPayoutPreviewError("");
    setIsPayoutPreviewLoading(false);
    setAppliedPayoutOdds(null);
  }

  function setPayoutPreviewPendingIfValid(
    cashBackStake: string,
    totalPotentialReturn: string,
    acceptedBackOdds: string,
    returnTouched: boolean
  ) {
    const isValid =
      isProfitBoostOffer &&
      returnTouched &&
      getPayoutStakeInputError(cashBackStake) === null &&
      getPayoutReturnInputError(totalPotentialReturn, cashBackStake) === null &&
      getSportsbookOddsInputError(acceptedBackOdds) === null;
    setIsPayoutPreviewLoading(isValid);
    setPayoutPreviewError("");
  }

  function updateDecimalFormField(field: keyof SportsbookFormState, value: string) {
    // Preserve invalid money for associated validation; never keep a stale valid value.
    setFormState((current) => ({ ...current, [field]: value }));
  }

  function updateProfitBoostSourceField(
    field: keyof ProfitBoostSourceDraft,
    value: string
  ) {
    setFormState((current) => {
      const source = { ...getProfitBoostSourceDraft(current), [field]: value };
      const mirrored = field === "base_back_odds"
        ? { base_back_odds: value }
        : field === "profit_boost_percent"
          ? { profit_boost_percent: value }
          : field === "maximum_boost_winnings"
            ? { maximum_boost_winnings: value }
            : field === "boosted_back_odds"
              ? { back_odds: value }
              : {};
      return { ...current, ...mirrored, profit_boost_source_json: JSON.stringify(source) };
    });
  }

  function updateConditionalBenefitField(
    field: keyof ConditionalBenefitDraft,
    value: string
  ) {
    setFormState((current) => {
      const benefit = { ...getConditionalBenefitDraft(current), [field]: value };
      if (field === "refund_kind") {
        benefit.actual_receipt_amount = "";
        benefit.receipt_identity = "";
        benefit.receipt_date = "";
        benefit.linked_awarded_credit_id = "";
      }
      return {
        ...current,
        conditional_benefit_json: JSON.stringify(benefit),
        maximum_bonus: field === "eligible_amount" ? value : current.maximum_bonus,
      };
    });
  }

  function updatePromotionField<K extends keyof PromotionDraft>(field: K, value: PromotionDraft[K]) {
    setFormState((current) => {
      const next = { ...promotionDraft(current.promotion_json), [field]: value };
      return { ...current, promotion_json: serializePromotionDraft(next) };
    });
  }

  function startWageringBet() {
    const terms = promotionDraft(formState.promotion_json);
    const next = createBlankForm(defaultBonusRetentionRateRef.current);
    loadEditorFormState({ ...next, bookmaker: formState.bookmaker, offer_type: formState.offer_type, bet_type: formState.bet_type, offer_name: formState.offer_name, fixture_type: formState.fixture_type, offer_text: formState.offer_text, bet_role: "Wagering", offer_group_id: formState.offer_group_id, user_notes: `Wagering for ${formState.offer_name || "linked promotion"}. Minimum odds ${terms.minimum_wagering_odds || "not recorded"}.` }, { markPristine: true });
    isCreatingDraftRef.current = true;
    setSelectedId(null);
    setActiveEditorTabId("setup");
  }

  function updateOddsFormField(field: keyof SportsbookFormState, value: string) {
    if (field === "back_odds") {
      setAppliedPayoutOdds(null);
    }
    if (field === "actual_accepted_back_odds") {
      setPayoutPreviewKey("");
      setAppliedPayoutOdds(null);
      setPayoutPreviewPendingIfValid(
        formState.back_stake,
        payoutTotalReturn,
        value,
        payoutReturnTouched
      );
    }
    setFormState((current) => ({ ...current, [field]: value }));
  }

  function updateBackStakeField(value: string) {
    if (isProfitBoostOffer) {
      setPayoutStakeStrictValidation(true);
      setPayoutPreviewPendingIfValid(
        value,
        payoutTotalReturn,
        formState.actual_accepted_back_odds,
        payoutReturnTouched
      );
    }
    setPayoutPreviewKey("");
    setAppliedPayoutOdds(null);
    setFormState((current) => ({ ...current, back_stake: value }));
  }

  function updatePayoutTotalReturn(value: string) {
    setPayoutReturnTouched(true);
    setPayoutTotalReturn(value);
    setPayoutPreviewKey("");
    setAppliedPayoutOdds(null);
    setPayoutPreviewPendingIfValid(
      formState.back_stake,
      value,
      formState.actual_accepted_back_odds,
      true
    );
  }

  function applyPayoutOdds() {
    if (!activePayoutPreview?.application_allowed || formState.actual_accepted_back_odds) {
      return;
    }
    setFormState((current) => ({
      ...current,
      profit_boost_mode: "displayed_odds",
      back_odds: activePayoutPreview.effective_odds,
    }));
    setAppliedPayoutOdds({
      inputKey: payoutInputKey,
      odds: activePayoutPreview.effective_odds,
    });
  }

  function applyLayWorkflowMode(mode: LayWorkflowMode) {
    if (mode === "Multilay") {
      corePlanPendingRef.current = false;
      setCorePlanPending(false);
    }
    setSelectedLayWorkflowMode(mode);
    setFormState((current) =>
      applyStrategyDefaults(current, getStrategyForLayWorkflowMode(mode, current.match_strategy))
    );
  }

  const customSliderSuggestedLayStake =
    parseNumericInput(
      activePreviewCalculation?.reference_lay_stake_standard ??
        selectedSportsbookRow?.reference_lay_stake_standard ??
        ""
    ) ??
    parseNumericInput(formState.lay_actual) ??
    parseNumericInput(formState.back_stake) ??
    10;
  const customSliderEffectiveMin = parseNumericInput(customSliderMin)
    ?? Math.max(0.01, Number((customSliderSuggestedLayStake - 1).toFixed(2)));
  const customSliderEffectiveMax = parseNumericInput(customSliderMax)
    ?? Number((customSliderSuggestedLayStake + 1).toFixed(2));
  const customSliderBoundedMax = Math.max(
    Number((customSliderEffectiveMin + 0.01).toFixed(2)),
    customSliderEffectiveMax
  );
  const customSliderDraftFloat = parseNumericInput(customSliderDraftValue);
  const customSliderCurrentFloat = Math.min(
    customSliderBoundedMax,
    Math.max(
      customSliderEffectiveMin,
      customSliderDraftFloat ??
        parseNumericInput(activeLayPlan?.custom_lay_stake ?? "") ??
        parseNumericInput(formState.lay_actual) ??
        customSliderSuggestedLayStake
    )
  );

  const singleLayResultCards = useMemo(() => {
    const backStake = parseNumericInput(formState.back_stake);
    const effectiveBackOdds = parseNumericInput(
      activeOfferReferenceCalculation?.effective_back_odds ?? formState.back_odds
    );
    const layOdds = parseSportsbookOddsInput(formState.lay_odds_1);
    const commission = parseNumericInput(offerPlanningCommission) ?? 0;
    const stakeByMode: Record<SingleLayResultMode, string | null | undefined> = {
      Underlay:
        activeOfferReferenceCalculation?.reference_lay_stake_underlay ??
        selectedSportsbookRow?.reference_lay_stake_underlay,
      Standard:
        activeOfferReferenceCalculation?.reference_lay_stake_standard ??
        selectedSportsbookRow?.reference_lay_stake_standard,
      Overlay:
        activeOfferReferenceCalculation?.reference_lay_stake_overlay ??
        selectedSportsbookRow?.reference_lay_stake_overlay,
      Custom: formatPreviewMoney(customSliderCurrentFloat),
    };

    return getSingleLayResultModes(singleLayCalculatorMode).map((mode) => {
      const layStake = parseNumericInput(stakeByMode[mode] ?? "");
      const hasCalculation =
        backStake !== null && effectiveBackOdds !== null && layOdds !== null && layStake !== null;
      const liability =
        hasCalculation && layOdds !== null && layStake !== null ? layStake * (layOdds - 1) : null;
      const backWin =
        hasCalculation && backStake !== null && effectiveBackOdds !== null && liability !== null
          ? backStake * (effectiveBackOdds - 1) - liability
          : null;
      const layWin =
        hasCalculation && layStake !== null && backStake !== null
          ? layStake * (1 - commission) - backStake
          : null;
      return {
        mode,
        layStake,
        liability,
        backWin,
        layWin,
        canCopy: layStake !== null && layStake > 0 && formState.lay_odds_1.trim().length > 0,
      };
    });
  }, [
    activeOfferReferenceCalculation,
    formState.back_odds,
    formState.back_stake,
    formState.lay_odds_1,
    offerPlanningCommission,
    selectedSportsbookRow,
    customSliderCurrentFloat,
    singleLayCalculatorMode,
  ]);

  useEffect(() => {
    if (!calculatorCopyFeedback) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setCalculatorCopyFeedback("");
    }, 2200);

    return () => window.clearTimeout(timeoutId);
  }, [calculatorCopyFeedback]);

  useEffect(() => {
    if (
      !isProfitBoostOffer ||
      !payoutReturnTouched ||
      payoutStakeError !== null ||
      payoutReturnError !== null ||
      payoutAcceptedOddsError !== null
    ) {
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      void fetch(
        `${apiBaseUrl}/profiles/${profileId}/sportsbook-bets/payout-odds-preview`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            back_stake: formState.back_stake,
            total_potential_return: payoutTotalReturn,
            actual_accepted_back_odds: formState.actual_accepted_back_odds,
          }),
        }
      )
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(await response.text());
          }
          return (await response.json()) as PayoutOddsPreview;
        })
        .then((payload) => {
          if (!controller.signal.aborted) {
            setPayoutPreview(payload);
            setPayoutPreviewKey(payoutInputKey);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setPayoutPreview(null);
            setPayoutPreviewKey("");
            setPayoutPreviewError("Unable to calculate odds from this payout.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsPayoutPreviewLoading(false);
          }
        });
    }, 250);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [
    formState.actual_accepted_back_odds,
    formState.back_stake,
    isProfitBoostOffer,
    payoutReturnTouched,
    payoutInputKey,
    payoutAcceptedOddsError,
    payoutReturnError,
    payoutStakeError,
    payoutTotalReturn,
    profileId,
  ]);

  useEffect(() => {
    if (!betSetupComplete || hasInvalidOddsInput) {
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      void fetch(`${apiBaseUrl}/profiles/${profileId}/sportsbook-bets/preview`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          ...calculationPreviewFormState,
          lay_commission_1: formState.lay_plan_json ? offerPlanningCommission : "",
          date_settled: fromDateTimeLocalValue(calculationPreviewFormState.date_settled),
        }),
      })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(await response.text());
          }
          return (await response.json()) as SportsbookCalculationPreview;
        })
        .then((payload) => {
          if (!controller.signal.aborted) {
            setPreviewCalculation(payload);
            setPreviewCalculationKey(calculationPreviewFormKey);
            setPreviewOfferReferenceKey(offerReferenceInputKey);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setPreviewCalculation(null);
            setPreviewCalculationKey("");
            setPreviewOfferReferenceKey("");
          }
        });
    }, 250);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [betSetupComplete, calculationPreviewFormKey, calculationPreviewFormState, hasInvalidOddsInput, profileId,
    offerPlanningCommission, offerReferenceInputKey, formState.lay_plan_json]);

  const reviewRows = useMemo(() => {
    const nextRows =
      initialIssueFilter || feeReviewContext
        ? [...rows]
        : rows.filter((row) => isWithinSportsbookRange(sportsbookRangeAnchor(row), placedRange));

    if (feeReviewContext) {
      return nextRows.sort((left, right) =>
        left.sportsbook_bet_id.localeCompare(right.sportsbook_bet_id)
      );
    }

    if (tableMode === "prospecting") {
      return nextRows
        .filter((row) => row.status === "Prospecting")
        .sort((left, right) => {
          const rightCreated = getComparableDate(right.created_at) ?? 0;
          const leftCreated = getComparableDate(left.created_at) ?? 0;
          return rightCreated - leftCreated;
        });
    }

    if (tableMode === "underlays") {
      return nextRows
        .filter((row) => row.match_strategy === "Underlay")
        .sort((left, right) => {
          const rightCreated = getComparableDate(right.created_at) ?? 0;
          const leftCreated = getComparableDate(left.created_at) ?? 0;
          return rightCreated - leftCreated;
        });
    }

    if (tableMode === "overlays") {
      return nextRows
        .filter((row) => row.match_strategy === "Overlay")
        .sort((left, right) => {
          const rightCreated = getComparableDate(right.created_at) ?? 0;
          const leftCreated = getComparableDate(left.created_at) ?? 0;
          return rightCreated - leftCreated;
        });
    }

    if (tableMode === "settling-soon") {
      return nextRows.sort((left, right) => {
        if (left.counts_as_open !== right.counts_as_open) {
          return left.counts_as_open ? -1 : 1;
        }

        const leftSettles = getComparableDate(left.date_settled);
        const rightSettles = getComparableDate(right.date_settled);

        if (leftSettles === null && rightSettles === null) {
          const rightCreated = getComparableDate(right.created_at) ?? 0;
          const leftCreated = getComparableDate(left.created_at) ?? 0;
          return rightCreated - leftCreated;
        }

        if (leftSettles === null) {
          return 1;
        }

        if (rightSettles === null) {
          return -1;
        }

        return leftSettles - rightSettles;
      });
    }

    if (tableMode === "pending-placed") {
      return filterPlacedPendingRowsInDateRange(
        nextRows,
        placedRange.start.getTime(),
        placedRange.end.getTime()
      );
    }

    return nextRows.sort((left, right) => {
      const rightCreated = getComparableDate(right.created_at) ?? 0;
      const leftCreated = getComparableDate(left.created_at) ?? 0;
      return rightCreated - leftCreated;
    });
  }, [feeReviewContext, initialIssueFilter, placedRange, rows, tableMode]);

  const sortedReviewRows = useMemo(() => {
    return sortSportsbookRows(reviewRows, tableSort);
  }, [reviewRows, tableSort]);

  const sportsbookRowsById = useMemo(
    () => new Map(rows.map((row) => [row.sportsbook_bet_id, row])),
    [rows]
  );

  const sportsbookFilterOptions = useMemo(() => {
    const bookmakers = dedupeOptions([
      ...getAccountNamesByType(accountAuthorities, "Bookie"),
      ...rows.map((row) => row.bookmaker),
    ]);

    const offerTypes = dedupeOptions(rows.map((row) => row.offer_type));
    const fixtureTypes = dedupeOptions(rows.map((row) => row.fixture_type));
    const betTypes = dedupeOptions(rows.map((row) => row.bet_type));
    const strategies = dedupeOptions(rows.map((row) => row.match_strategy));
    const layStatuses = dedupeOptions(rows.map((row) => row.lay_status));
    const backBetStatuses = dedupeOptions(
      rows.map((row) => getSportsbookBackBetStatusBadge(row, visualV2).label)
    );
    const statuses = dedupeOptions(rows.map((row) => row.status));

    return {
      bookmakers,
      offerTypes,
      fixtureTypes,
      betTypes,
      strategies,
      layStatuses,
      backBetStatuses,
      statuses,
    };
  }, [accountAuthorities, rows, visualV2]);

  const sportsbookFilteredReviewRows = useMemo(() => {
    return sortedReviewRows.filter((row) => {
      if (feeReviewContext && !feeReviewContext.recordIds.includes(row.sportsbook_bet_id)) {
        return false;
      }
      if (tableFilters.bookmaker && row.bookmaker !== tableFilters.bookmaker) {
        return false;
      }
      if (tableFilters.offer_type && row.offer_type !== tableFilters.offer_type) {
        return false;
      }
      if (tableFilters.fixture_type && row.fixture_type !== tableFilters.fixture_type) {
        return false;
      }
      if (tableFilters.bet_type && row.bet_type !== tableFilters.bet_type) {
        return false;
      }
      if (tableFilters.match_strategy && row.match_strategy !== tableFilters.match_strategy) {
        return false;
      }
      if (tableFilters.lay_status && row.lay_status !== tableFilters.lay_status) {
        return false;
      }
      if (
        tableFilters.back_bet_status &&
        getSportsbookBackBetStatusBadge(row, visualV2).label !== tableFilters.back_bet_status
      ) {
        return false;
      }
      if (tableFilters.status && (tableFilters.status === activeLedgerStatusFilter ? !isActiveLedgerStatus("sportsbook-bets", row.status) : row.status !== tableFilters.status)) {
        return false;
      }
      if (!getIssueFilterMatch(row, tableFilters.issue_type)) {
        return false;
      }

      const displayedValue = parseCurrencyLikeValue(getDisplayedValueForRow(row));
      const minValue = parseCurrencyLikeValue(tableFilters.min_value);
      const maxValue = parseCurrencyLikeValue(tableFilters.max_value);

      if (minValue !== null && (displayedValue === null || displayedValue < minValue)) {
        return false;
      }
      if (maxValue !== null && (displayedValue === null || displayedValue > maxValue)) {
        return false;
      }

      return true;
    });
  }, [feeReviewContext, sortedReviewRows, tableFilters, visualV2]);

  const filteredRows = useMemo(() => {
    const tableRows: TrackerRow[] = sportsbookFilteredReviewRows.map((row) => ({
      sportsbook_bet_id: row.sportsbook_bet_id,
      date_settled: formatSportsbookSettlesDate(row.date_settled, placedRange),
      bookmaker: row.bookmaker,
      offer_text: row.offer_text,
      offer_name: row.offer_name,
      offer_details: getOfferDetailsText(row),
      event_name: row.event_name,
      bet_type: row.bet_type,
      match_strategy: row.match_strategy,
      lay_status: row.lay_status,
      back_bet_status: getSportsbookBackBetStatusBadge(row, visualV2).label,
      displayed_value: getDisplayedValueForRow(row),
      displayed_value_label: getDisplayedValueLabelForRow(row),
      status: row.status,
      actions: "Actions",
    }));

    return filterTrackerRows(tableRows, sportsbookTableColumns, query);
  }, [placedRange, query, sportsbookFilteredReviewRows, visualV2]);

  const quickView = useMemo(() => {
    const rangeRows = initialIssueFilter
      ? rows
      : rows.filter((row) => isWithinSportsbookRange(sportsbookRangeAnchor(row), placedRange));
    const totalReportingValue = rangeRows.reduce((sum, row) => {
      const value = parseNumericInput(
        row.reporting_value ?? row.final_net_pnl ?? row.projected_current_pnl ?? ""
      );
      return sum + (value ?? 0);
    }, 0);

    return {
      openCount: rangeRows.filter((row) => row.counts_as_open).length,
      overdueCount: rangeRows.filter((row) => row.is_overdue).length,
      placedCount: rangeRows.filter((row) => row.status === "Placed").length,
      placeholderCount: rangeRows.filter((row) => sportsbookPlaceholderStatuses.has(row.status)).length,
      underlayCount: rangeRows.filter((row) => row.match_strategy === "Underlay").length,
      noLayCount: rangeRows.filter((row) => row.match_strategy === "No Lay").length,
      settlingCount: rangeRows.filter((row) => row.date_settled.trim()).length,
      totalReportingValue,
    };
  }, [initialIssueFilter, placedRange, rows]);
  const quickViewRangeContext = initialIssueFilter
    ? "Action filter: all dates"
    : formatResolvedDateRange(placedRange);
  const quickViewRangeDetail = initialIssueFilter
    ? "Action filter: all dates"
    : formatResolvedDateRangeContext(placedRange);

  const pageCount = getTrackerPageCount(filteredRows.length, pageSize);
  const effectivePage = Math.min(currentPage, pageCount);
  const pagedRows = useMemo(
    () => paginateTrackerRows(filteredRows, effectivePage, pageSize),
    [effectivePage, filteredRows, pageSize]
  );
  const warningRows = useLedgerWarningExpansion(pagedRows.map(row => row.sportsbook_bet_id));
  const warningReturn = useLedgerWarningReturnFocus({ gridId: "sportsbook.table-scroll", profileId, ready: visualV2 && !workflowVisible && !tableCollapsed });
  const selectedGridRow = pagedRows.find(row => row.sportsbook_bet_id === selectedGridRowId);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (selectedGridRowId && !pagedRows.some(row => row.sportsbook_bet_id === selectedGridRowId)) setSelectedGridRowId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pagedRows, selectedGridRowId]);

  const toggleTableSort = useCallback((key: SportsbookSortKey) => {
    setTableSort((current) => getNextSportsbookTableSort(current, key));
  }, []);

  const activeFilterCount = useMemo(
    () =>
      Object.entries(tableFilters).filter(([key, value]) => {
        if (key === "issue_type") {
          return value !== "any";
        }
        return String(value).trim() !== "";
      }).length,
    [tableFilters]
  );
  const hiddenColumnCount = useMemo(
    () =>
      Array.from(columnHideableKeys).filter((columnKey) => !visibleColumnKeys.has(columnKey)).length,
    [visibleColumnKeys]
  );
  const activeTableControlCount =
    activeFilterCount + hiddenColumnCount + (tableMode !== "recent" ? 1 : 0);
  const hasActiveTableControls = activeTableControlCount > 0;

  const updateTableFilter = useCallback(
    <K extends keyof SportsbookTableFilterState>(key: K, value: SportsbookTableFilterState[K]) => {
      setTableFilters((current) => ({
        ...current,
        [key]: value,
      }));
      setCurrentPage(1);
    },
    [setTableFilters]
  );

  const toggleColumnVisibility = useCallback(
    (columnKey: SportsbookColumnKey) => {
      if (!columnHideableKeys.has(columnKey)) {
        return;
      }

      const isCurrentlyVisible = visibleColumnKeys.has(columnKey);

      setVisibleColumnKeys((current) => {
        const next = new Set(current);
        if (isCurrentlyVisible) {
          next.delete(columnKey);
        } else {
          next.add(columnKey);
        }
        return next;
      });

      if (!isCurrentlyVisible) {
        return;
      }

      setTableFilters((current) => {
        if (columnKey === "match_strategy") {
          return { ...current, match_strategy: "" };
        }

        if (columnKey === "offer_details") {
          return {
            ...current,
            offer_type: "",
            fixture_type: "",
            bet_type: "",
          };
        }

        return current;
      });
    },
    [setTableFilters, visibleColumnKeys]
  );

  const clearTableFilters = useCallback(() => {
    setTableMode("recent");
    setTableFilters(emptyTableFilters);
    setCurrentPage(1);
  }, [setTableFilters, setTableMode]);

  const strategyColumnVisible = visibleColumnKeys.has("match_strategy");
  const offerDetailsColumnVisible = visibleColumnKeys.has("offer_details");

  const startColumnResize = useCallback(
    (
      event: ReactMouseEvent,
      columnKey: SportsbookColumnKey,
      headerCell: HTMLTableCellElement | null
    ) => {
      event.preventDefault();
      event.stopPropagation();

      const startingWidth =
        headerCell?.getBoundingClientRect().width ??
        columnWidths[columnKey] ??
        defaultSportsbookColumnWidths[columnKey];
      const startX = event.clientX;

      const handlePointerMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        const nextWidth = Math.max(96, Math.round(startingWidth + delta));
        setColumnWidths((current) => ({
          ...current,
          [columnKey]: nextWidth,
        }));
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
      columnKey: SportsbookColumnKey,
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
        const cellWidth = Math.max(cell.scrollWidth + 28, childWidth + 28);
        candidates.push(cellWidth);
      });

      const nextWidth = Math.max(96, Math.min(420, Math.ceil(Math.max(...candidates))));
      setColumnWidths((current) => ({
        ...current,
        [columnKey]: nextWidth,
      }));
    },
    [tableColumns]
  );

  async function selectRow(rowId: string, options?: { collapseTable?: boolean; cell?: LedgerCellSession; returnFocus?: HTMLElement; warning?: string }) {
    if (workflowVisible && rowId !== selectedId && isDirty && !(await confirmDiscardChanges())) {
      return;
    }
    const record = rows.find((entry) => entry.sportsbook_bet_id === rowId);
    if (!record) {
      return;
    }
    protectedGridReturnFocusRef.current = options?.warning ? null : options?.returnFocus ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    resetPayoutOddsHelper();
    if (options?.cell && !["Settled", "Void", "Cancelled", "Free Bet Awarded"].includes(record.status)) cellEditor.start(options.cell.column, options.cell.anchor); else cellEditor.close();
    setSelectedId(rowId);
    setMatchedLayConfirmationDraft("");
    setCumulativeLayDraft(record.lay_matched_stake_1 || "");
    setSelectedGridRowId(rowId);
    setQuickCaptureOpen(false);
    isCreatingDraftRef.current = false;
    setIsNewCoreIntent(false);
    setPreviewCalculation(null);
    setFreeBetBridgeModalState(null);
    setSavedFreeBetBridgeState(null);
    setLinkedFreeBetRows([]);
    const nextFormState = recordToForm(record);
    const parsedMultiLay = parseMultiLayOutcomes(record.multi_lay_outcomes_json, {
      outcome1Label: record.multi_lay_outcome_1_name,
      layOdds1: record.lay_odds_1,
      exchangeName: record.exchange_name,
      layActual: record.lay_actual,
    });
    setMultiLayOutcomes(parsedMultiLay.extraOutcomes);
    setMultiLayPrimaryPlacement(parsedMultiLay.primaryPlacement);
    setPartialLayLegs(
      parsePartialLayLegs(record.multi_lay_outcomes_json, {
        exchangeName: record.exchange_name,
        layOdds: record.lay_odds_1,
        matchedStake: record.lay_matched_stake_1,
      })
    );
    setSelectedLayWorkflowMode(getLayWorkflowModeForStrategy(nextFormState.match_strategy));
    setMultiLayOutcome1Label(getMultiLayOutcomeLabel(record.multi_lay_outcome_1_name));
    setFormState(nextFormState);
    setPristineFormState(nextFormState);
    setShowBetSetupValidation(false);
    setAdditionalOfferDetailsOpen(false);
    setActiveEditorTabId(sportsbookWorkbenchEntry({ status: record.status, layStatus: record.lay_status, matchStrategy: nextFormState.match_strategy, setupComplete: getBetSetupComplete(nextFormState) }));
    setWarningContext(options?.warning ? ledgerWarningTarget("sportsbook-bets", options.warning) : null);
    setRequirementsVisible(false);
    setPlacementVisualOnly(false);
    setGuidedEntryDismissed(false);
    setSettledEditEnabled(false);
    setFootballSettlesAssistUsed(false);
    setFootballSettlesOriginalValue(null);
    setErrorMessage("");
    setWorkflowVisible(true);
    setTableCollapsed(Boolean(options?.collapseTable));
    setStatusMessage("");
    revealEditor({ expandLedger: !options?.collapseTable });
  }

  async function openRowFreeBetBridge(record: SportsbookRecord) {
    await selectRow(record.sportsbook_bet_id);
    openFreeBetBridgeModal(record);
    activateEditorTab("free_bet");
  }

  async function startNewRow(mode: "full" | "quick" = "full") {
    cellEditor.close();
    if (hasPendingEditorChanges && !(await confirmDiscardChanges())) {
      return;
    }
    resetPayoutOddsHelper();
    protectedGridReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelectedId(null);
    setSelectedGridRowId(null);
    selectedIdRef.current = null;
    isCreatingDraftRef.current = true;
    setIsNewCoreIntent(true);
    setWorkflowVisible(true);
    setQuickCaptureOpen(mode === "quick");
    setTableCollapsed(false);
    setPreviewCalculation(null);
    setFreeBetBridgeModalState(null);
    setSavedFreeBetBridgeState(null);
    setLinkedFreeBetRows([]);
    setMultiLayOutcomes(createDefaultMultiLayOutcomes());
    setMultiLayPrimaryPlacement(createDefaultMultiLayPrimaryPlacementState());
    setPartialLayLegs([]);
    setMultiLayOutcome1Label("");
    const blankForm = createBlankForm(defaultBonusRetentionRate);
    setSelectedLayWorkflowMode(getLayWorkflowModeForStrategy(blankForm.match_strategy));
    setFormState(blankForm);
    setPristineFormState(blankForm);
    setShowBetSetupValidation(false);
    setAdditionalOfferDetailsOpen(false);
    setActiveEditorTabId("setup");
    setRequirementsVisible(false);
    setPlacementVisualOnly(false);
    setGuidedEntryDismissed(false);
    setSettledEditEnabled(false);
    setFootballSettlesAssistUsed(false);
    setFootballSettlesOriginalValue(null);
    setErrorMessage("");
    setStatusMessage("");
    if (mode === "full") revealEditor({ expandLedger: true });
  }
  const openInitialCreate = useEffectEvent(() => { void startNewRow(initialCreateMode); });
  const initialCreateOpened = useRef(false);
  useEffect(() => {
    if (!initialCreate || isInitialLoading || initialCreateOpened.current) return;
    initialCreateOpened.current = true;
    openInitialCreate();
  }, [initialCreate, isInitialLoading]);

  function restoreEditorReturnFocus() {
    const returnFocus = protectedGridReturnFocusRef.current;
    protectedGridReturnFocusRef.current = null;
    if (returnFocus) requestAnimationFrame(() => {
      const row = returnFocus.closest<HTMLElement>("[data-ledger-row]") ?? (returnFocus.hasAttribute("data-ledger-row") ? returnFocus : null);
      const column = returnFocus.closest<HTMLElement>("[data-ledger-column]") ?? (returnFocus.hasAttribute("data-ledger-column") ? returnFocus : null);
      const matchingCell = row && column ? [...document.querySelectorAll<HTMLElement>("[data-ledger-row][data-ledger-column]")].find(cell =>
        cell.dataset.ledgerRow === row.dataset.ledgerRow && cell.dataset.ledgerColumn === column.dataset.ledgerColumn) : null;
      const restored = returnFocus.isConnected ? returnFocus : matchingCell
        ? returnFocus === column ? matchingCell : [...matchingCell.querySelectorAll<HTMLElement>("button,[tabindex]")].find(item => item.getAttribute("aria-label") === returnFocus.getAttribute("aria-label")) ?? matchingCell
        : [...document.querySelectorAll<HTMLElement>("[data-pd-id]")].find(item => item.dataset.pdId === returnFocus.dataset.pdId) ?? null;
      restored?.focus({ preventScroll: true });
    });
  }

  async function closeEditor(skipGuard = false) {
    if (isPersistingRef.current) return;
    if (!skipGuard && hasPendingEditorChanges && !(await confirmDiscardChanges())) {
      return;
    }
    resetPayoutOddsHelper();
    setWorkflowVisible(false);
    setQuickCaptureOpen(false);
    setSelectedId(null);
    selectedIdRef.current = null;
    setGuidedEntryDismissed(false);
    ignoreInitialRecordIdRef.current = true;
    isCreatingDraftRef.current = false;
    setTableCollapsed(false);
    setStatusMessage("");
    restoreEditorReturnFocus();
    if (visualV2) window.dispatchEvent(new Event(SPORTSBOOK_EXIT_TO_ORIGIN_EVENT));
  }

  function clearSavedRecordDeepLink(recordId: string | null | undefined) {
    if (!visualV2 || !recordId) return;
    const location = new URL(window.location.href);
    if (location.searchParams.get("record") !== recordId) return;
    location.searchParams.delete("record");
    window.history.replaceState(window.history.state, "", `${location.pathname}${location.search}${location.hash}`);
  }

  const onBreadcrumbReturn = useEffectEvent(() => {
    if (visualV2 && workflowVisible) void closeEditor(true);
  });
  useEffect(() => {
    if (!visualV2 || !workflowVisible) return;
    window.addEventListener(SPORTSBOOK_RETURN_TO_LEDGER_EVENT, onBreadcrumbReturn);
    return () => window.removeEventListener(SPORTSBOOK_RETURN_TO_LEDGER_EVENT, onBreadcrumbReturn);
  }, [visualV2, workflowVisible]);

  const onWorkbenchEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
    event.preventDefault();
    void closeEditor();
  });
  useEffect(() => {
    if (!visualV2 || !workflowVisible || quickCaptureOpen || cellEditor.active) return;
    document.addEventListener("keydown", onWorkbenchEscape);
    return () => document.removeEventListener("keydown", onWorkbenchEscape);
  }, [visualV2, workflowVisible, quickCaptureOpen, cellEditor.active]);

  function canPersistForm(
    nextFormState: SportsbookFormState,
    nextMultiLayOutcomes = multiLayOutcomes,
    nextMultiLayPrimaryPlacement = multiLayPrimaryPlacement,
    nextPartialLayLegs = partialLayLegs
  ): boolean {
    return (
      getBetSetupComplete(nextFormState) &&
      Object.keys(getMoneyInputErrors(nextFormState, ["back_stake", "lay_actual", "lay_matched_stake_1", "maximum_bonus", "maximum_boost_winnings", "manual_override_value"])).length === 0 &&
      (nextFormState.offer_type !== "Profit Boost" ||
        !payoutStakeStrictValidation ||
        getPayoutStakeInputError(nextFormState.back_stake) === null) &&
      getMissingPlacementFields(nextFormState, resolvedCommission, nextMultiLayOutcomes).length ===
        0 &&
      getSportsbookOddsIssues(
        nextFormState,
        nextMultiLayOutcomes,
        nextMultiLayPrimaryPlacement,
        nextPartialLayLegs
      ).length === 0 &&
      (!hasSettledFinancialCorrection(nextFormState, pristineFormState) ||
        Boolean(nextFormState.correction_reason?.trim())) &&
      (!hasSettledMultiLayExecutionCorrection(nextMultiLayPrimaryPlacement, pristineFormState) ||
        Boolean(nextFormState.multi_lay_correction_reason?.trim()))
    );
  }

  async function persistForm(
    nextFormState: SportsbookFormState,
    options?: {
      autosaveLabel?: string;
      suppressMissingRequiredMessage?: boolean;
      returnToLedgerOnSuccess?: boolean;
      multiLayOutcomesOverride?: MultiLayOutcomeInput[];
      multiLayPrimaryPlacementOverride?: MultiLayPrimaryPlacementState;
      partialLayLegsOverride?: PartialLayLegInput[];
    }
  ): Promise<boolean> {
    if (isPersistingRef.current) {
      return false;
    }

    setErrorMessage("");
    const resolvedMultiLayOutcomes = options?.multiLayOutcomesOverride ?? multiLayOutcomes;
    const resolvedMultiLayPrimaryPlacement =
      options?.multiLayPrimaryPlacementOverride ?? multiLayPrimaryPlacement;
    const resolvedPartialLayLegs = options?.partialLayLegsOverride ?? partialLayLegs;
    const persistableFormState = getPersistableSportsbookForm(nextFormState, {
      resolvedCommission,
      exchangeCommissionLookup,
      outcome1Label: multiLayOutcome1Label,
      extraOutcomes: resolvedMultiLayOutcomes,
      partialLayLegs: resolvedPartialLayLegs,
      primaryPlacement: resolvedMultiLayPrimaryPlacement,
    });
    if (hasSettledMultiLayExecutionCorrection(resolvedMultiLayPrimaryPlacement, pristineFormState) &&
        !hasSettledFinancialCorrection(nextFormState, pristineFormState) &&
        persistableFormState.multi_lay_correction_reason?.trim() &&
        !persistableFormState.correction_reason?.trim()) {
      // The API also guards derived settled values. One explicit fill-correction
      // reason supplies that guard without asking for a second, duplicate reason.
      persistableFormState.correction_reason = persistableFormState.multi_lay_correction_reason;
    }
    const activeRowId = nextFormState.sportsbook_bet_id ?? selectedId;
    const isEditing = Boolean(activeRowId);
    const isNotesOnlyExistingEdit =
      isEditing &&
      isOnlyFieldChange(
        nextFormState,
        pristineFormState,
        new Set<keyof SportsbookFormState>(["user_notes"]),
      );
    if (corePlanPendingRef.current && !isNotesOnlyExistingEdit) {
      if (visualV2 && getMissingBetSetupFields(nextFormState).length > 0) {
        setShowBetSetupValidation(true);
        if (!nextFormState.event_name.trim() ||
            (nextFormState.bet_role !== "Standalone" && !nextFormState.offer_group_id)) {
          activateEditorTab("setup");
          setAdditionalOfferDetailsOpen(true);
          setOfferValidationFocusNonce((nonce) => nonce + 1);
        }
        setStatusMessage("Complete the required Offer fields before saving.");
      }
      return false;
    }

    if (
      !isNotesOnlyExistingEdit &&
      !canPersistForm(
        persistableFormState,
        resolvedMultiLayOutcomes,
        resolvedMultiLayPrimaryPlacement,
        resolvedPartialLayLegs
      )
    ) {
      setShowBetSetupValidation(true);
      if (visualV2 && (!persistableFormState.event_name.trim() ||
          (persistableFormState.bet_role !== "Standalone" && !persistableFormState.offer_group_id))) {
        activateEditorTab("setup");
        setAdditionalOfferDetailsOpen(true);
        setOfferValidationFocusNonce((nonce) => nonce + 1);
      }
      if (!options?.suppressMissingRequiredMessage) {
        const missingFields = [
          ...getMissingBetSetupFields(persistableFormState),
          ...getMissingPlacementFields(
            persistableFormState,
            resolvedCommission,
            resolvedMultiLayOutcomes
          ),
        ];
        setStatusMessage(
          hasSettledFinancialCorrection(persistableFormState, pristineFormState) &&
          !persistableFormState.correction_reason?.trim()
            ? "Explain the settled financial correction before saving."
            : hasSettledMultiLayExecutionCorrection(resolvedMultiLayPrimaryPlacement, pristineFormState) &&
              !persistableFormState.multi_lay_correction_reason?.trim()
            ? "Explain the recorded Multi-Lay fill correction before saving."
            : missingFields.length > 0
            ? `Complete required sportsbook fields before saving: ${missingFields.join(", ")}.`
            : persistableFormState.offer_type === "Profit Boost" &&
                payoutStakeStrictValidation &&
                getPayoutStakeInputError(persistableFormState.back_stake)
              ? "Correct the invalid cash back stake before saving."
              : "Correct invalid odds before saving."
        );
      }
      return false;
    }

    const expectedRevision = activeRowId
      ? rows.find(row => row.sportsbook_bet_id === activeRowId)?.updated_at
      : null;
    if (isEditing && !expectedRevision) {
      setErrorMessage("The Sportsbook record revision is unavailable. Refresh and review this bet before saving; your draft is retained.");
      return false;
    }

    isPersistingRef.current = true;
    setIsPersisting(true);

    try {

    const url = isEditing
      ? `${apiBaseUrl}/profiles/${profileId}/sportsbook-bets/${activeRowId}`
      : `${apiBaseUrl}/profiles/${profileId}/sportsbook-bets`;
    const method = isEditing ? "PUT" : "POST";

    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(isEditing ? sportsbookRevisionHeader(expectedRevision) : {}),
      },
      body: JSON.stringify({
        ...persistableFormState,
        lay_commission_1: isEditing || persistableFormState.lay_plan_json
          ? persistableFormState.lay_commission_1
          : "",
        date_settled: fromDateTimeLocalValue(persistableFormState.date_settled),
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      const formattedDetail = formatApiErrorBody(detail, "Unable to save sportsbook row.");
      if (formattedDetail.startsWith("bookmaker:")) {
        setActiveEditorTabId("setup");
        setRequirementsVisible(false);
        setPlacementVisualOnly(false);
        setErrorMessage(
          "Choose a Bookmaker Account belonging to this Profile in Bet Setup. Your edits are retained."
        );
      } else if (
        formattedDetail.startsWith("exchange_name:") ||
        formattedDetail.startsWith("multi_lay_outcomes_json.placedExchange:")
      ) {
        setActiveEditorTabId("matching");
        setRequirementsVisible(false);
        setPlacementVisualOnly(false);
        setErrorMessage(
          "Choose an Exchange Account belonging to this Profile in Matching. Your edits are retained."
        );
      } else {
        setErrorMessage(formattedDetail);
      }
      return false;
    }

    if (!persistableFormState.lay_plan_json && persistableFormState !== nextFormState) {
      setFormState(persistableFormState);
    }

    const saved = (await response.json()) as SportsbookRecord;
    invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/sportsbook-bets`);
    dispatchTrackerDataUpdated({ ledger: "sportsbook-bets", profileId });
    const savedFormState = recordToForm(saved);
    const savedMultiLay = parseMultiLayOutcomes(saved.multi_lay_outcomes_json, {
      outcome1Label: saved.multi_lay_outcome_1_name,
      layOdds1: saved.lay_odds_1,
      exchangeName: saved.exchange_name,
      layActual: saved.lay_actual,
    });
    setRows((current) => {
      const rowExists = current.some(
        (row) => row.sportsbook_bet_id === saved.sportsbook_bet_id
      );
      return rowExists
        ? current.map((row) =>
            row.sportsbook_bet_id === saved.sportsbook_bet_id ? saved : row
          )
        : [saved, ...current];
    });
    const newerEdits = hasNewerFormEdits(nextFormState, formStateRef.current);
    const returnToLedger = !newerEdits && (options?.returnToLedgerOnSuccess ?? !options?.autosaveLabel);
    if (returnToLedger) {
      ignoreInitialRecordIdRef.current = true;
      clearSavedRecordDeepLink(saved.sportsbook_bet_id);
    }
    setSelectedId(returnToLedger ? null : saved.sportsbook_bet_id);
    selectedIdRef.current = returnToLedger ? null : saved.sportsbook_bet_id;
    loadRowsRequestIdRef.current += 1;
    setFormState(newerEdits ? reconcileSavedForm(nextFormState, savedFormState, formStateRef.current) : savedFormState);
    setPristineFormState(savedFormState);
    setMultiLayOutcome1Label(getMultiLayOutcomeLabel(saved.multi_lay_outcome_1_name));
    setMultiLayOutcomes(savedMultiLay.extraOutcomes);
    setMultiLayPrimaryPlacement(savedMultiLay.primaryPlacement);
    setPartialLayLegs(
      parsePartialLayLegs(saved.multi_lay_outcomes_json, {
        exchangeName: saved.exchange_name,
        layOdds: saved.lay_odds_1,
        matchedStake: saved.lay_matched_stake_1,
      })
    );
    setShowBetSetupValidation(false);
    if (!newerEdits) setSettledEditEnabled(false);
    if (!isEditing && returnToLedger) {
      setQuery("");
      setCurrentPage(1);
    }
    if (returnToLedger) {
      setWorkflowVisible(false);
      isCreatingDraftRef.current = false;
      setTableCollapsed(false);
    }
    if (workflowVisible) {
      setStatusMessage("");
    } else {
      setStatusMessage(
        options?.autosaveLabel
          ? `${options.autosaveLabel} autosaved for ${saved.sportsbook_bet_id}.`
          : isEditing
            ? `Updated sportsbook bet ${saved.sportsbook_bet_id}.`
            : `Created sportsbook bet ${saved.sportsbook_bet_id}.`
      );
    }
    return true;
    } catch (failure) {
      setErrorMessage(failure instanceof Error ? `Save response was not confirmed: ${failure.message}. Your edits are retained.` : "Save response was not confirmed. Your edits are retained.");
      return false;
    } finally {
      isPersistingRef.current = false;
      setIsPersisting(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveEditorDraft(true);
  }

  async function saveEditorDraft(closeOnSuccess: boolean): Promise<boolean> {
    const closingRecordId = selectedId ?? formStateRef.current.sportsbook_bet_id;
    if (visualV2 && isSettledBet && settledEditEnabled &&
        !hasSettledFinancialCorrection(formStateRef.current, pristineFormState) &&
        !settledMultiLayExecutionChanged) {
      setErrorMessage("No recorded financial correction is ready to save. Linked reward drafts use their own review action.");
      return false;
    }
    if (!coreIsDirty && !awardDraftIsDirty) return true;
    if (coreIsDirty) {
      const saved = await persistForm(formStateRef.current, {
        returnToLedgerOnSuccess: false,
      });
      if (!saved) return false;
    }
    if (awardDraftIsDirty && freeBetBridgeModalState) {
      sessionStorage.setItem(
        `pd.award-review.${profileId}.${freeBetBridgeModalState.sourceRowId}`,
        JSON.stringify(freeBetBridgeModalState),
      );
      setSavedFreeBetBridgeState(freeBetBridgeModalState);
    }
    if (closeOnSuccess) {
      clearSavedRecordDeepLink(closingRecordId);
      setWorkflowVisible(false);
      setSelectedId(null);
      selectedIdRef.current = null;
      ignoreInitialRecordIdRef.current = true;
      isCreatingDraftRef.current = false;
      setTableCollapsed(false);
      restoreEditorReturnFocus();
    }
    return true;
  }

  async function saveRoutineLayCell(): Promise<boolean> {
    const row = rows.find(entry => entry.sportsbook_bet_id === selectedId);
    if (!row || cumulativeLaySavingRef.current) return false;
    cumulativeLaySavingRef.current = true;
    setCumulativeLayPending(true);
    setErrorMessage("");
    try {
      const confirmed = await commitRoutineCumulativeLay({ profileId, recordId: row.sportsbook_bet_id, expectedUpdatedAt: row.updated_at, cumulative: cumulativeLayDraft }) as unknown as SportsbookRecord;
      invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/sportsbook-bets`);
      dispatchTrackerDataUpdated({ ledger: "sportsbook-bets", profileId });
      setRows(current => current.map(entry => entry.sportsbook_bet_id === confirmed.sportsbook_bet_id ? confirmed : entry));
      const nextForm = recordToForm(confirmed);
      setFormState(nextForm);
      setPristineFormState(nextForm);
      setPartialLayLegs(parsePartialLayLegs(confirmed.multi_lay_outcomes_json, { exchangeName: confirmed.exchange_name, layOdds: confirmed.lay_odds_1, matchedStake: confirmed.lay_matched_stake_1 }));
      cellEditor.close();
      setWorkflowVisible(false);
      setSelectedId(null);
      setStatusMessage("Matched Lay fill saved.");
      return true;
    } catch (cause) {
      setErrorMessage(cause instanceof Error ? cause.message : "The Lay fill was not saved. Your input is retained.");
      return false;
    } finally { cumulativeLaySavingRef.current = false; setCumulativeLayPending(false); }
  }

  async function applyDropdownChange(
    updater: (current: SportsbookFormState) => SportsbookFormState,
    _autosaveLabel: string
  ) {
    const previousFormState = formStateRef.current;
    const nextFormState = updater(previousFormState);
    setFormState(nextFormState);
  }

  function loadEditorFormState(
    nextFormState: SportsbookFormState,
    options?: { markPristine?: boolean }
  ) {
    resetPayoutOddsHelper();
    setMatchedLayConfirmationDraft("");
    const parsedMultiLay = parseMultiLayOutcomes(nextFormState.multi_lay_outcomes_json, {
      outcome1Label: nextFormState.multi_lay_outcome_1_name,
      layOdds1: nextFormState.lay_odds_1,
      exchangeName: nextFormState.exchange_name,
      layActual: nextFormState.lay_actual,
    });
    setPreviewCalculation(null);
    setMultiLayOutcomes(parsedMultiLay.extraOutcomes);
    setMultiLayPrimaryPlacement(parsedMultiLay.primaryPlacement);
    setPartialLayLegs(
      parsePartialLayLegs(nextFormState.multi_lay_outcomes_json, {
        exchangeName: nextFormState.exchange_name,
        layOdds: nextFormState.lay_odds_1,
        matchedStake: nextFormState.lay_matched_stake_1,
      })
    );
    setMultiLayOutcome1Label(getMultiLayOutcomeLabel(nextFormState.multi_lay_outcome_1_name));
    setFormState(nextFormState);
    setCustomSliderDraftValue("");
    if (options?.markPristine) {
      setPristineFormState(nextFormState);
    }
    setShowBetSetupValidation(false);
    setSettledEditEnabled(false);
    setSettledDeleteGuardRowId(null);
    setSettledDeleteReason("");
    setFootballSettlesAssistUsed(false);
    setFootballSettlesOriginalValue(null);
    setPendingBackPlacementRevert(false);
    setPendingLayPlacementRevert(false);
    setErrorMessage("");
  }

  async function handleResetForm() {
    setFreeBetBridgeModalState(savedFreeBetBridgeState);
    if (selectedSportsbookRow) {
      const nextFormState = recordToForm(selectedSportsbookRow);
      loadEditorFormState(nextFormState, { markPristine: true });
      setStatusMessage(
        `Reverted unsaved changes for sportsbook bet ${selectedSportsbookRow.sportsbook_bet_id}.`
      );
      return;
    }

    const blankForm = createBlankForm(defaultBonusRetentionRate);
    loadEditorFormState(blankForm, { markPristine: true });
    setMultiLayOutcomes(createDefaultMultiLayOutcomes());
    setMultiLayPrimaryPlacement(createDefaultMultiLayPrimaryPlacementState());
    setPartialLayLegs([]);
    setMultiLayOutcome1Label("");
    setStatusMessage("Cleared the unsaved sportsbook bet draft.");
  }

  function handleCancelSettledEdit() {
    loadEditorFormState(pristineFormState, { markPristine: true });
    setSettledEditEnabled(false);
    setSettledDeleteGuardRowId(null);
    setSettledDeleteReason("");
    setStatusMessage("");
  }

  function applyFootballSettlesAssist() {
    if (!canUseFootballSettlesAssist || footballSettlesAssistUsed) {
      return;
    }

    const nextValue = addMinutesToDateTimeLocalValue(formState.date_settled, 90);
    if (nextValue === formState.date_settled) {
      return;
    }

    setFootballSettlesOriginalValue(formState.date_settled);
    setFootballSettlesAssistUsed(true);
    setFormState((current) => ({
      ...current,
      date_settled: addMinutesToDateTimeLocalValue(current.date_settled, 90),
    }));
    setStatusMessage("Applied football settles helper (+90m). Use Reset if kickoff time changes.");
  }

  function resetFootballSettlesAssist() {
    if (!footballSettlesAssistUsed) {
      return;
    }

    if (footballSettlesOriginalValue !== null) {
      setFormState((current) => ({
        ...current,
        date_settled: footballSettlesOriginalValue,
      }));
    }
    setFootballSettlesAssistUsed(false);
    setFootballSettlesOriginalValue(null);
    setStatusMessage("Football settles helper reset. You can apply +90m again.");
  }

  async function handleDeleteSelectedRow(
    rowId = selectedId,
    options?: { confirmedSettledReason?: string }
  ) {
    if (!rowId || isPersistingRef.current) {
      return;
    }

    const rowForDelete =
      selectedSportsbookRow?.sportsbook_bet_id === rowId
        ? selectedSportsbookRow
        : rows.find((row) => row.sportsbook_bet_id === rowId);
    const isSettledDelete = rowForDelete ? rowForDelete.status === "Settled" : formState.status === "Settled";
    const settledReason = options?.confirmedSettledReason?.trim() ?? "";

    if (isSettledDelete && !settledReason) {
      setSettledDeleteGuardRowId(rowId);
      setSettledDeleteReason("");
      setErrorMessage("");
      return;
    }

    if (!isSettledDelete) {
      const confirmed = await confirmDestructiveAction({
        confirmLabel: "Delete Row",
        message: `Delete sportsbook row ${rowId}? This will remove it from this profile tracker.`,
        title: "Delete sportsbook row?",
      });
      if (!confirmed) {
        return;
      }
    }

    isPersistingRef.current = true;
    setIsPersisting(true);
    setErrorMessage("");
    try {
    const response = await fetch(`${apiBaseUrl}/profiles/${profileId}/sportsbook-bets/${rowId}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const detail = await response.text();
      setErrorMessage(detail || "Unable to delete sportsbook row");
      return;
    }

    invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/sportsbook-bets`);
    dispatchTrackerDataUpdated({ ledger: "sportsbook-bets", profileId });
    await loadRows(null);
    if (selectedId === rowId) setWorkflowVisible(false);
    isCreatingDraftRef.current = false;
    setStatusMessage(`Deleted sportsbook bet ${rowId}.`);
    if (feeReviewContext) await refreshFeeReviewResolutionSession(apiBaseUrl, feeReviewContext);
    } catch {
      setErrorMessage("Unable to delete sportsbook row");
    } finally {
    isPersistingRef.current = false;
    setIsPersisting(false);
    }
  }

  async function updateRowFromTable(
    record: SportsbookRecord,
    overrides: Partial<SportsbookFormState>,
    successMessage: string,
    options?: {
      keepEditorOpen?: boolean;
      preserveTableView?: boolean;
    }
  ) {
    setErrorMessage("");
    const response = await fetch(
      `${apiBaseUrl}/profiles/${profileId}/sportsbook-bets/${record.sportsbook_bet_id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...sportsbookRevisionHeader(record.updated_at),
        },
        body: JSON.stringify(toInlineUpdatePayload(record, overrides)),
      }
    );

    if (!response.ok) {
      const detail = await response.text();
      setErrorMessage(detail || "Unable to update sportsbook row");
      return false;
    }

    invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/sportsbook-bets`);
    dispatchTrackerDataUpdated({ ledger: "sportsbook-bets", profileId });
    await loadRows(
      options?.preserveTableView && !options.keepEditorOpen ? null : record.sportsbook_bet_id
    );
    if (options?.preserveTableView && !options.keepEditorOpen) {
      setWorkflowVisible(false);
      setTableCollapsed(false);
    }
    setStatusMessage(successMessage);
    return true;
  }

  function openOutcomeModal(record: SportsbookRecord) {
    setOutcomeModalState({
      rowId: record.sportsbook_bet_id,
      status: record.status,
      result: record.result,
      date_settled: toDateTimeLocalValue(record.date_settled),
    });
  }

  function openPartialLayReminderEditor(record: SportsbookRecord) {
    const wasActive = record.partial_lay_reminder_state === "Active";
    setPartialLayReminderEditorState({
      rowId: record.sportsbook_bet_id,
      due_at:
        (wasActive ? toDateTimeLocalValue(record.partial_lay_reminder_due_at) : "") ||
        getPartialLayReminderDefaultDueAt(toDateTimeLocalValue(record.date_settled)),
      reason: wasActive ? record.partial_lay_reminder_reason : "",
      resolution_note: "",
      wasActive,
    });
  }

  async function submitPartialLayReminder(
    state: "Active" | "Resolved" | "Dismissed"
  ) {
    if (!partialLayReminderEditorState) {
      return;
    }

    setErrorMessage("");
    setIsPartialLayReminderSaving(true);
    try {
      if (hasPendingEditorChanges) {
        const rowSaved = await persistForm(formState, {
          autosaveLabel: "Partial-lay reminder row",
          returnToLedgerOnSuccess: false,
        });
        if (!rowSaved) {
          return;
        }
      }

      const response = await fetch(
        `${apiBaseUrl}/profiles/${profileId}/sportsbook-bets/${partialLayReminderEditorState.rowId}/partial-lay-reminder`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            state,
            due_at: fromDateTimeLocalValue(partialLayReminderEditorState.due_at),
            reason: partialLayReminderEditorState.reason,
            resolution_note: partialLayReminderEditorState.resolution_note,
            actor_id: "fund-manager-local",
          }),
        }
      );
      if (!response.ok) {
        const detail = (await response.json().catch(() => null)) as { detail?: string } | null;
        setErrorMessage(detail?.detail ?? "Unable to update the partial-lay reminder.");
        return;
      }

      const updatedRecord = (await response.json()) as SportsbookRecord;
      invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/sportsbook-bets`);
      dispatchTrackerDataUpdated({ ledger: "sportsbook-bets", profileId });
      setRows((current) =>
        current.map((row) =>
          row.sportsbook_bet_id === updatedRecord.sportsbook_bet_id ? updatedRecord : row
        )
      );
      setPartialLayReminderEditorState(null);
      window.dispatchEvent(new Event(FUND_MANAGER_NOTIFICATIONS_REFRESH_EVENT));
      setStatusMessage(
        state === "Active"
          ? "Partial-lay recheck reminder saved."
          : state === "Resolved"
            ? "Partial-lay recheck reminder resolved with an audit note."
            : "Partial-lay recheck reminder dismissed with an audit note."
      );
    } finally {
      setIsPartialLayReminderSaving(false);
    }
  }

  function clearFreeBetBridgeDefaults() {
    setFreeBetBridgeModalState((current) =>
      current
        ? {
            ...current,
            offer_name: "",
            bet_type: "",
            fixture_type: "",
            free_bet_status: "Available",
            free_bet_value: "",
            expiry_datetime: "",
            retention_mode: "SNR",
            expected_award_value: "",
            variance_reason: "",
            user_notes: "",
            splits: [createClearedFreeBetBridgeSplit()],
          }
        : current
    );
    setFreeBetBridgeSplitsExpanded(false);
  }

  async function submitOutcomeModal() {
    if (!outcomeModalState) {
      return;
    }

    const sourceRow = rows.find((row) => row.sportsbook_bet_id === outcomeModalState.rowId);
    if (!sourceRow) {
      setStatusMessage("Sportsbook row could not be found for outcome update.");
      return;
    }

    if (getSettlementValidationMessage(
      outcomeModalState.status,
      outcomeModalState.result,
      outcomeModalState.date_settled
    )) return;

    const saved = await updateRowFromTable(
      sourceRow,
      {
        status: outcomeModalState.status,
        result: outcomeModalState.result,
        date_settled: outcomeModalState.date_settled,
      },
      `Updated outcome details for ${sourceRow.sportsbook_bet_id}.`,
      { preserveTableView: true }
    );
    if (saved) {
      setOutcomeModalState(null);
      if (feeReviewContext) await refreshFeeReviewResolutionSession(apiBaseUrl, feeReviewContext);
    }
  }

  async function submitFreeBetBridgeModal() {
    if (!freeBetBridgeModalState || isFreeBetBridgeSubmitting) {
      return;
    }

    if (freeBetBridgeModalState.operation_completed) {
      setFreeBetBridgeModalState({...freeBetBridgeModalState, operation_id:crypto.randomUUID(), operation_completed:false});
      setFreeBetBridgeCreatedCount(0);
      return;
    }
    const sourceRow = rows.find((row) => row.sportsbook_bet_id === freeBetBridgeModalState.sourceRowId);
    if (!sourceRow) {
      setStatusMessage("Sportsbook row could not be found for free-bet bridge.");
      return;
    }

    setErrorMessage("");
    const validationMessage = getFreeBetBridgeValidationMessage(freeBetBridgeModalState);
    if (validationMessage) {
      setErrorMessage(validationMessage);
      return;
    }

    const freeBetStatus = freeBetBridgeModalState.free_bet_status || "Available";
    const awardGroupId = freeBetBridgeModalState.operation_id;
    const children: Record<string, unknown>[] = [];
    const createdFreeBetIds: string[] = [];

    setIsFreeBetBridgeSubmitting(true);
    try {
      for (const [index, split] of freeBetBridgeModalState.splits.entries()) {
        const splitNotes = split.user_notes.trim();
        const bridgeNotes = freeBetBridgeModalState.user_notes.trim();
        const varianceNote = hasFreeBetBridgeVariance(freeBetBridgeModalState)
          ? `Award split variance: ${freeBetBridgeModalState.variance_reason.trim()}`
          : "";
        const userNotes = [bridgeNotes, splitNotes, varianceNote].filter(Boolean).join("\n");
        children.push({
            event_name: sourceRow.event_name,
            offer_text: sourceRow.offer_text || sourceRow.offer_name || "Free bet from sportsbook",
            bookmaker: freeBetBridgeModalState.bookmaker,
            offer_type: freeBetBridgeModalState.offer_type,
            bet_type: split.bet_type,
            offer_name: split.offer_name,
            fixture_type: split.fixture_type,
            status: freeBetStatus,
            result: "Pending",
            retention_mode: split.retention_mode,
            free_bet_value: split.free_bet_value,
            back_odds: "",
            match_strategy: "Standard",
            lay_odds_1: "",
            lay_actual: "",
            lay_matched_stake_1: "",
            lay_commission_1: "",
            exchange_name: "",
            expiry_datetime: fromDateTimeLocalValue(split.expiry_datetime),
            date_settled: "",
            origin_qual_bet_id: freeBetBridgeModalState.sourceRowId,
            offer_group_id: awardGroupId,
            source_award_group_id: awardGroupId,
            source_award_split_index: index + 1,
            source_award_split_total: freeBetBridgeModalState.splits.length,
            source_award_expected_value: freeBetBridgeModalState.expected_award_value,
            source_award_variance_reason: freeBetBridgeModalState.variance_reason.trim(),
            user_notes: userNotes,
            manual_override_value: "",
            manual_override_reason: "",
        });
      }
      const awardResponse = await fetch(`${apiBaseUrl}/profiles/${profileId}/sportsbook-bets/${freeBetBridgeModalState.sourceRowId}/free-bet-awards`, {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({operation_id: awardGroupId, children,
          expected_award_value: freeBetBridgeModalState.expected_award_value,
          variance_reason: freeBetBridgeModalState.variance_reason.trim()}),
      });
      if (!awardResponse.ok) {
        setErrorMessage((await awardResponse.text()) || "Award not confirmed. Keep this review and retry.");
        return;
      }
      const saved = (await awardResponse.json()) as {free_bet_ids:string[]; source:SportsbookRecord};
      createdFreeBetIds.push(...saved.free_bet_ids);
      invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/free-bets`);
      dispatchTrackerDataUpdated({ ledger: "free-bets", profileId });
      setFreeBetBridgeCreatedCount((count) => count + createdFreeBetIds.length);

      invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/sportsbook-bets`);
      dispatchTrackerDataUpdated({ ledger: "sportsbook-bets", profileId });
      await loadRows(sourceRow.sportsbook_bet_id);
      setFormState((current) => ({...current, status: saved.source.status, result:saved.source.result}));
      setStatusMessage(
        `Created ${createdFreeBetIds.length} free bet${createdFreeBetIds.length === 1 ? "" : "s"} from ${sourceRow.sportsbook_bet_id}.`
      );
      void loadLinkedFreeBets(sourceRow.sportsbook_bet_id);
      setFreeBetBridgeModalState((current) => current ? {...current, operation_completed:true} : current);
      setActiveEditorTabId("free_bet");
    } catch {
      setErrorMessage("Award response was not confirmed. Retry this review with its retained operation identity.");
    } finally {
      setIsFreeBetBridgeSubmitting(false);
    }
  }

  function getLinkedFreeBetRemovalBlockReason(row: LinkedFreeBetRecord): string {
    if (row.award_removal_block_reason) return row.award_removal_block_reason;
    if (!canRemoveLinkedFreeBet(row)) {
      return "This free bet has already moved beyond an unplaced award state.";
    }
    return "";
  }

  async function removeLinkedFreeBet(row: LinkedFreeBetRecord) {
    const blockReason = getLinkedFreeBetRemovalBlockReason(row);
    if (blockReason || isLinkedFreeBetRemoving) {
      if (blockReason) {
        setStatusMessage(blockReason);
      }
      return;
    }

    setIsLinkedFreeBetRemoving(true);
    setErrorMessage("");
    try {
      const response = await fetch(`${apiBaseUrl}/profiles/${profileId}/free-bets/${row.free_bet_id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const detail = await response.text();
        setErrorMessage(detail || "Unable to remove linked free-bet row.");
        return;
      }

      invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/free-bets`);
      dispatchTrackerDataUpdated({ ledger: "free-bets", profileId });
      const sourceRowId = formState.sportsbook_bet_id ?? selectedId;
      const remainingRows = linkedFreeBetRows.filter(
        (linkedRow) => linkedRow.free_bet_id !== row.free_bet_id
      );
      setLinkedFreeBetRows(remainingRows);
      setLinkedFreeBetRemovalId(null);

      if (sourceRowId) await loadLinkedFreeBets(sourceRowId);

      setStatusMessage(`Removed linked free bet ${row.free_bet_id}.`);
    } finally {
      setIsLinkedFreeBetRemoving(false);
    }
  }

  function buildOfferLayPlan(
    strategy: LayPlan["selected_strategy"],
    reviewedStake: string,
    commissionOverride?: string,
    customStake = "",
  ): LayPlan | null {
    if (!isProfitBoostOffer && !isConditionalCashbackOffer) return null;
    const effectiveBackOdds =
      activeOfferReferenceCalculation?.effective_back_odds ??
      activePayoutPreview?.effective_odds ??
      formState.back_odds;
    const previous = readLayPlan(formState.lay_plan_json);
    const matchingAccounts = accountAuthorities.filter((account) =>
      account.type === "Exchange" && account.account === formState.exchange_name &&
      account.status !== "Archived" && account.lifecycle_status !== "Archived");
    const exchange = matchingAccounts.find((account) => account.account_id === previous?.exchange_account_id)
      ?? (matchingAccounts.length === 1 ? matchingAccounts[0] : null);
    const commission = commissionOverride ?? previous?.commission ?? resolvedCommission;
    if (!exchange || !formState.back_stake || !effectiveBackOdds || !formState.lay_odds_1 || commission === "") return null;
    return {
      schema_version: "lay-plan-v1",
      revision: previous?.revision ?? 0,
      calculation_contract_version: "workbook-reference-v1",
      backing_basis: "Normal",
      back_stake: formState.back_stake,
      back_odds: effectiveBackOdds,
      lay_odds: formState.lay_odds_1,
      selected_strategy: strategy,
      custom_lay_stake: strategy === "Custom" ? customStake : "",
      exchange_name: exchange.account,
      exchange_account_id: exchange.account_id,
      commission_units: "ratio",
      commission,
      commission_origin: commissionOverride === undefined
        ? previous?.commission_origin ?? "default"
        : "override",
      reviewed_planned_lay_stake: reviewedStake,
      source_identity: previous?.source_identity ?? "",
      source_checksum: previous?.source_checksum ?? "",
    };
  }

  async function applySuggestedLayValue(
    mode: "Standard" | "Underlay" | "Overlay",
    displayedStake?: string,
  ) {
    const nextSuggestedLay =
      displayedStake ?? (mode === "Underlay"
        ? activeOfferReferenceCalculation?.reference_lay_stake_underlay ??
          selectedSportsbookRow?.reference_lay_stake_underlay ??
          "—"
        : mode === "Overlay"
          ? activeOfferReferenceCalculation?.reference_lay_stake_overlay ??
            selectedSportsbookRow?.reference_lay_stake_overlay ??
            "—"
          : activeOfferReferenceCalculation?.reference_lay_stake_standard ??
            selectedSportsbookRow?.reference_lay_stake_standard ??
            "—");

    if (!nextSuggestedLay || nextSuggestedLay === "—") {
      return false;
    }

    if (isProfitBoostOffer || isConditionalCashbackOffer) {
      const nextPlan = buildOfferLayPlan(mode, nextSuggestedLay);
      if (!nextPlan) {
        setCalculatorCopyFeedback("Complete valid source odds, Exchange and Commission (%) before applying this plan.");
        return false;
      }
      setFormState((current) => ({
        ...current,
        back_odds: nextPlan.back_odds,
        lay_plan_json: JSON.stringify(nextPlan),
        match_strategy: mode,
      }));
      const copied = await copyToClipboard(nextSuggestedLay);
      setCalculatorCopyFeedback(copied
        ? `${mode} planned lay copied. Confirm any actual exchange fill separately.`
        : `${mode} planned lay applied. Confirm any actual exchange fill separately.`);
      return copied;
    }

    if (visualV2) {
      setFormState(current => ({...current, match_strategy: mode}));
      const copied = await copyToClipboard(nextSuggestedLay);
      setCalculatorCopyFeedback(copied
        ? `${mode} planned lay copied. Record Lay Stake and confirm the exact external match separately.`
        : `${mode} planned lay shown. Record Lay Stake and confirm the exact external match separately.`);
      return copied;
    }

    const matchedLayLeg: PartialLayLegInput = {
      id: createPartialLayLegId(1),
      exchangeName: formState.exchange_name,
      layOdds: formState.lay_odds_1,
      matchedStake: nextSuggestedLay,
      isFinal: true,
    };

    setPartialLayLegs([matchedLayLeg]);
    setPendingLegRemovalId(null);
    setLastRemovedPartialLayLeg(null);
    setPendingLayPlacementRevert(false);
    setFormState((current) => ({
      ...current,
      lay_actual: nextSuggestedLay,
      lay_matched_stake_1: nextSuggestedLay,
      match_strategy: mode,
      status: current.status === "Prospecting" ? "Placed" : current.status,
      result: current.result || "Pending",
    }));

    const copied = await copyToClipboard(nextSuggestedLay);
    setCalculatorCopyFeedback(
      copied
        ? `${mode} lay copied and marked fully placed.`
        : `${mode} lay applied and marked fully placed.`
    );
    return copied;
  }

  async function handleFreeBetBridgeFooterAction() {
    if (!canUseFreeBetBridge) {
      setStatusMessage("Save this row first before creating a free bet from it.");
      return;
    }

    if (safeActiveEditorTabId === "free_bet" && freeBetBridgeModalState) {
      await submitFreeBetBridgeModal();
      return;
    }

    setActiveEditorTabId("free_bet");
  }

  async function applyCustomLayValue() {
    const value =
      customSliderDraftValue.trim() ||
      formState.lay_actual.trim() ||
      formatPreviewMoney(customSliderCurrentFloat);
    if (!value) {
      return false;
    }

    if (isProfitBoostOffer || isConditionalCashbackOffer) {
      const nextPlan = buildOfferLayPlan("Custom", value, undefined, value);
      if (!nextPlan) {
        setCalculatorCopyFeedback("Complete valid source odds, Exchange and Commission (%) before applying this plan.");
        return false;
      }
      setFormState((current) => ({
        ...current,
        back_odds: nextPlan.back_odds,
        lay_plan_json: JSON.stringify(nextPlan),
        match_strategy: "Custom",
      }));
      const copied = await copyToClipboard(value);
      setCalculatorCopyFeedback(copied
        ? "Custom planned lay copied. Confirm any actual exchange fill separately."
        : "Custom planned lay applied. Confirm any actual exchange fill separately.");
      return copied;
    }

    if (visualV2) {
      setFormState(current => ({...current, match_strategy: "Custom"}));
      const copied = await copyToClipboard(value);
      setCalculatorCopyFeedback(copied
        ? "Custom planned lay copied. Confirm the exact external match separately."
        : "Custom planned lay shown. Confirm the exact external match separately.");
      return copied;
    }

    const matchedLayLeg: PartialLayLegInput = {
      id: createPartialLayLegId(1),
      exchangeName: formState.exchange_name,
      layOdds: formState.lay_odds_1,
      matchedStake: value,
      isFinal: true,
    };

    setPartialLayLegs([matchedLayLeg]);
    setPendingLegRemovalId(null);
    setLastRemovedPartialLayLeg(null);
    setPendingLayPlacementRevert(false);
    setFormState((current) => ({
      ...current,
      lay_actual: value,
      lay_matched_stake_1: value,
      match_strategy: "Custom",
      status: current.status === "Prospecting" ? "Placed" : current.status,
      result: current.result || "Pending",
    }));

    const copied = await copyToClipboard(value);
    setCalculatorCopyFeedback(
      copied
        ? "Custom lay copied and marked fully placed."
        : "Custom lay applied and marked fully placed."
    );
    return copied;
  }

  function commitCustomSliderValue(value?: string) {
    const nextValue = formatPreviewMoney(
      parseNumericInput(value ?? customSliderDraftValue) ?? customSliderCurrentFloat
    );
    setCustomSliderDraftValue("");
    if (isProfitBoostOffer || isConditionalCashbackOffer) {
      const nextPlan = buildOfferLayPlan("Custom", nextValue, undefined, nextValue);
      if (!nextPlan) return;
      setFormState((current) => ({...current, back_odds:nextPlan.back_odds,
        lay_plan_json:JSON.stringify(nextPlan), match_strategy:"Custom"}));
      return;
    }
    setFormState((current) => {
      if (current.lay_actual === nextValue) {
        return current;
      }
      return {
        ...current,
        lay_actual: nextValue,
      };
    });
  }

  function applyPlacementAction(action: PlacementAction) {
    if (action !== "back-placed") {
      return;
    }
    if (visualV2) {
      setFormState(current => ({...current, back_placement_confirmed: true,
        status: isSettledBet && settledEditEnabled ? current.status : "Placed",
        result: isSettledBet && settledEditEnabled ? current.result : "Pending"}));
      setPendingBackPlacementRevert(false);
      setStatusMessage("External Back confirmation is recorded in this draft. Save to retain it.");
      return;
    }
    const result = applyPlacementActionToState({
      action,
      formState,
      isSettledReadOnly,
      suggestedLayStake: layStakePreview?.suggested ?? "",
    });

    if (result.nextFormState) {
      setFormState(result.nextFormState);
      setPendingBackPlacementRevert(false);
    }

    if (result.statusMessage) {
      setStatusMessage(result.statusMessage);
    }
  }

  function revertBackPlacement() {
    if (isSettledReadOnly) return;
    setFormState((current) => ({
      ...current,
      back_placement_confirmed: null,
      status: layPlacementConfirmed ? current.status : "Prospecting",
      result: "Pending",
    }));
    setPendingBackPlacementRevert(false);
    setStatusMessage("Back placement reopened. Save the sportsbook row to keep this correction.");
  }

  function requestRevertBackPlacement() {
    if (isSettledReadOnly) return;
    setPendingBackPlacementRevert(true);
  }

  function requestRevertLayPlacement() {
    if (isSettledReadOnly) return;
    setPendingLayPlacementRevert(true);
  }

  function revertLayPlacement() {
    if (isSettledReadOnly) return;
    setPartialLayLegs([]);
    setPendingLegRemovalId(null);
    setPendingLayPlacementRevert(false);
    setLastRemovedPartialLayLeg(null);
    setFormState((current) => ({
      ...current,
      lay_actual: "",
      lay_matched_stake_1: "",
    }));
    setStatusMessage("Lay placement reopened. Save the sportsbook row to keep this correction.");
  }

  function applyPartialLayLegState(nextLegs: PartialLayLegInput[]) {
    setPartialLayLegs(nextLegs);

    if (pendingLegRemovalId && !nextLegs.some((leg) => leg.id === pendingLegRemovalId)) {
      setPendingLegRemovalId(null);
    }

    setFormState((current) => {
      const summary = getPartialLayExecutionSummary({
        explicitTargetLayStake: current.requested_lay_stake || current.lay_actual,
        suggestedTargetLayStake: layStakePreview?.suggested ?? "",
        legs: nextLegs.map((leg) => ({
          matchedStake: leg.matchedStake,
        })),
      });
      const finalizedSelection = getFinalizedLaySelectionFromPartialLegs(
        nextLegs.map((leg) => ({
          matchedStake: leg.matchedStake,
          exchangeName: leg.exchangeName,
          layOdds: leg.layOdds,
          isFinal: leg.isFinal,
        }))
      );

      return {
        ...current,
        lay_matched_stake_1: summary.matchedTotal > 0 ? formatPreviewMoney(summary.matchedTotal) : "",
        lay_actual: current.requested_lay_stake?.trim()
          ? current.requested_lay_stake
          : current.lay_actual.trim()
          ? current.lay_actual
          : summary.targetLayStake === null
            ? current.lay_actual
            : formatPreviewMoney(summary.targetLayStake),
        exchange_name:
          finalizedSelection.hasFinalLeg && finalizedSelection.finalLegExchangeName
            ? finalizedSelection.finalLegExchangeName
            : current.exchange_name,
        lay_odds_1:
          finalizedSelection.hasFinalLeg && finalizedSelection.finalLegLayOdds
            ? finalizedSelection.finalLegLayOdds
            : current.lay_odds_1,
      };
    });
  }

  function addPartialLayLeg(options?: { isFinal?: boolean; matchedStake?: string }) {
    if (isSettledReadOnly || isNoLayStrategy) {
      return;
    }
    const confirmedAmount = options?.matchedStake?.trim() ?? "";
    if (visualV2 && (parseNumericInput(confirmedAmount) === null || Number(confirmedAmount) <= 0 ||
        Object.keys(getMoneyInputErrors({ confirmedAmount }, ["confirmedAmount"])).length > 0)) {
      setStatusMessage("Enter the exact matched Lay amount before confirming the external fill.");
      return;
    }

    if (options?.isFinal && partialLayLegs.some((leg) => leg.isFinal)) {
      setStatusMessage("A final lay leg already exists. Update or remove it before adding another.");
      return;
    }

    const existingSummary = getPartialLayExecutionSummary({
      explicitTargetLayStake: formState.requested_lay_stake || formState.lay_actual,
      suggestedTargetLayStake: layStakePreview?.suggested ?? "",
      legs: partialLayLegs.map((leg) => ({
        matchedStake: leg.matchedStake,
      })),
    });

    const legIndex = partialLayLegs.length + 1;
    const nextLeg: PartialLayLegInput = {
      id: createPartialLayLegId(legIndex),
      exchangeName: formState.exchange_name,
      layOdds: formState.lay_odds_1,
      matchedStake: visualV2 ? confirmedAmount :
        options?.isFinal && existingSummary.nextRecommendedStake !== null
          ? formatPreviewMoney(existingSummary.nextRecommendedStake)
          : "",
      isFinal: Boolean(options?.isFinal),
    };

    setFormState((current) => ({
      ...current,
      status: "Placed",
      result: "Pending",
    }));
    setPendingLegRemovalId(null);
    applyPartialLayLegState([...partialLayLegs, nextLeg]);
    if (visualV2) setMatchedLayConfirmationDraft("");
    setStatusMessage(
      options?.isFinal
        ? "Added a final lay leg. Exchange and lay odds can be adjusted, and the matched stake is prefilled from remaining target."
        : "Added a partially matched lay leg. Enter exchange, lay odds, and matched stake."
    );
  }

  function updatePartialLayLeg(
    legId: string,
    field: "exchangeName" | "layOdds" | "matchedStake",
    value: string
  ) {
    setPendingLegRemovalId((current) => (current === legId ? null : current));
    applyPartialLayLegState(
      partialLayLegs.map((leg) => (leg.id === legId ? { ...leg, [field]: value } : leg))
    );
  }

  function requestRemovePartialLayLeg(legId: string) {
    setPendingLegRemovalId((current) => (current === legId ? null : legId));
  }

  function confirmRemovePartialLayLeg(legId: string) {
    const removalIndex = partialLayLegs.findIndex((leg) => leg.id === legId);
    if (removalIndex < 0) {
      return;
    }

    const removedLeg = partialLayLegs[removalIndex];
    setLastRemovedPartialLayLeg({
      leg: removedLeg,
      index: removalIndex,
    });
    setPendingLegRemovalId(null);
    applyPartialLayLegState(partialLayLegs.filter((leg) => leg.id !== legId));
    setStatusMessage("Removed lay leg. Undo is available if this was a mistake.");
  }

  function undoRemovePartialLayLeg() {
    if (!lastRemovedPartialLayLeg) {
      return;
    }

    const restoreIndex = Math.min(lastRemovedPartialLayLeg.index, partialLayLegs.length);
    const nextLegs = [...partialLayLegs];
    nextLegs.splice(restoreIndex, 0, lastRemovedPartialLayLeg.leg);
    applyPartialLayLegState(nextLegs);
    setLastRemovedPartialLayLeg(null);
    setPendingLegRemovalId(null);
    setStatusMessage("Undo complete. Removed lay leg restored.");
  }

  async function copyRecommendedNextLayStake() {
    if (!canCopyRecommendedNextLayStake || recommendedNextLayStakeValue === null) {
      return;
    }

    const nextStake = formatPreviewMoney(recommendedNextLayStakeValue);
    const copied = await copyToClipboard(nextStake);
    setStatusMessage(
      copied
        ? "Copied Recommended Next Lay Stake. No matched stake was recorded."
        : "Could not copy Recommended Next Lay Stake. No matched stake was recorded."
    );
  }

  function updateMultiLayPlacementField(
    branchKey: string,
    field: keyof Pick<
      MultiLayOutcomeInput,
      "placedExchange" | "placedLayOdds" | "placedMatchedStake" | "placementState"
    >,
    value: string
  ) {
    if (branchKey === "outcome1") {
      setMultiLayPrimaryPlacement((current) => ({
        ...current,
        [field]: value,
      }));
      return;
    }

    setMultiLayOutcomes((current) =>
      current.map((outcome) =>
        outcome.id === branchKey ? { ...outcome, [field]: value } : outcome
      )
    );
  }

  async function removeMultiLayPlacement(branchKey: string) {
    if (branchKey === "outcome1") {
      const nextPrimaryPlacement = {
        ...createDefaultMultiLayPrimaryPlacementState(),
        placedExchange: formState.exchange_name,
        placedLayOdds: formState.lay_odds_1,
      };
      setMultiLayPrimaryPlacement(nextPrimaryPlacement);
      await persistForm(
        {
          ...formState,
          status: "Placed",
          result: "Pending",
        },
        {
          autosaveLabel: "Removed multi-lay placement",
          suppressMissingRequiredMessage: true,
          multiLayPrimaryPlacementOverride: nextPrimaryPlacement,
        }
      );
      return;
    }

    const nextOutcomes = multiLayOutcomes.map((outcome) =>
      outcome.id === branchKey
        ? {
            ...outcome,
            placedExchange: "",
            placedLayOdds: outcome.layOdds,
            placedMatchedStake: "",
            placementState: "pending" as const,
          }
        : outcome
    );
    setMultiLayOutcomes(nextOutcomes);
    await persistForm(
      {
        ...formState,
        status: "Placed",
        result: "Pending",
      },
      {
        autosaveLabel: "Removed multi-lay placement",
        suppressMissingRequiredMessage: true,
        multiLayOutcomesOverride: nextOutcomes,
      }
    );
  }

  async function copyMultiLayStake(leg: MultiLayPlannerLeg) {
    const effectiveStake = getEffectiveMultiLayStakeForLeg(formState.match_strategy, leg);
    const copied = await copyToClipboard(effectiveStake);
    const nextFormState = {
      ...formState,
      status: "Placed",
      result: "Pending",
    };
    setPartialMultiLayBranches((current) => {
      const next = new Set(current);
      next.delete(leg.key);
      return next;
    });

    if (leg.key === "outcome1") {
      const nextPrimaryPlacement: MultiLayPrimaryPlacementState = {
        placedExchange: leg.exchangeName || formState.exchange_name,
        placedLayOdds: formState.lay_odds_1,
        placedMatchedStake: effectiveStake,
        placementState: "placed",
      };
      setMultiLayPrimaryPlacement(nextPrimaryPlacement);
      setFormState((current) => ({
        ...current,
        status: "Placed",
        result: "Pending",
        lay_actual: effectiveStake,
        lay_matched_stake_1: effectiveStake,
      }));
      await persistForm(
        {
          ...nextFormState,
          lay_actual: effectiveStake,
          lay_matched_stake_1: effectiveStake,
        },
        {
          autosaveLabel: copied
            ? `Copied ${leg.label} lay ${effectiveStake} and marked it placed`
            : `Prepared ${leg.label} lay ${effectiveStake} and marked it placed`,
          suppressMissingRequiredMessage: true,
          multiLayPrimaryPlacementOverride: nextPrimaryPlacement,
        }
      );
      return;
    }

    const nextOutcomes = multiLayOutcomes.map((outcome) =>
      outcome.id === leg.key
        ? {
            ...outcome,
            standardLayStake: leg.standardLay,
            underlayStake: leg.underlayLay,
            liability: leg.liability,
            placedExchange: leg.exchangeName || formState.exchange_name,
            placedLayOdds: outcome.layOdds,
            placedMatchedStake: effectiveStake,
            placementState: "placed" as const,
          }
        : outcome
    );
    setMultiLayOutcomes(nextOutcomes);
    setFormState(nextFormState);
    await persistForm(nextFormState, {
      autosaveLabel: copied
        ? `Copied ${leg.label} lay ${effectiveStake} and marked it placed`
        : `Prepared ${leg.label} lay ${effectiveStake} and marked it placed`,
      suppressMissingRequiredMessage: true,
      multiLayOutcomesOverride: nextOutcomes,
    });
  }

  function updatePrimaryMultiLayOutcomeLabel(value: string) {
    const nextLabel = sanitizeMultiLayOutcomeLabel(value);
    setMultiLayOutcome1Label(nextLabel);
    setFormState((current) => ({
      ...current,
      multi_lay_outcome_1_name: nextLabel,
    }));
  }

  function isMultiLayPartialEntryOpen(
    branchKey: string,
    matchedStake: string,
    targetStake: string | undefined
  ) {
    if (partialMultiLayBranches.has(branchKey)) {
      return true;
    }

    const matched = parseNumericInput(matchedStake);
    const target = targetStake ? parseNumericInput(targetStake) : null;
    return matched !== null && target !== null && matched < target - 0.005;
  }

  function setMultiLayPartialEntry(branchKey: string, enabled: boolean, targetStake: string | undefined) {
    setPartialMultiLayBranches((current) => {
      const next = new Set(current);
      if (enabled) {
        next.add(branchKey);
      } else {
        next.delete(branchKey);
      }
      return next;
    });

    const nextMatchedStake = targetStake || "";
    const nextPlacementState = targetStake ? "placed" : "pending";

    if (branchKey === "outcome1") {
      setMultiLayPrimaryPlacement((current) => ({
        ...current,
        placedMatchedStake: nextMatchedStake,
        placementState: nextPlacementState,
      }));
      return;
    }

    setMultiLayOutcomes((current) =>
      current.map((entry) =>
        entry.id === branchKey
          ? {
              ...entry,
              placedMatchedStake: nextMatchedStake,
              placementState: nextPlacementState,
            }
          : entry
      )
    );
  }

  function resetMultiLayPartialEntry(branchKey: string, targetStake: string | undefined) {
    setPartialMultiLayBranches((current) => {
      const next = new Set(current);
      next.delete(branchKey);
      return next;
    });

    const nextMatchedStake = targetStake || "";
    const nextPlacementState = targetStake ? "placed" : "pending";

    if (branchKey === "outcome1") {
      setMultiLayPrimaryPlacement((current) => ({
        ...current,
        placedMatchedStake: nextMatchedStake,
        placementState: nextPlacementState,
      }));
      return;
    }

    setMultiLayOutcomes((current) =>
      current.map((entry) =>
        entry.id === branchKey
          ? {
              ...entry,
              placedMatchedStake: nextMatchedStake,
              placementState: nextPlacementState,
            }
          : entry
      )
    );
  }

  function addMultiLayOutcome() {
    setMultiLayOutcomes((current) => {
      const nextIndex = current.length + 2;
      return [
        ...current,
        {
          id: createMultiLayOutcomeId(nextIndex),
          label: "",
          layOdds: "",
          placedExchange: formState.exchange_name || exchangeOptions[0] || "",
          placedLayOdds: "",
          placedMatchedStake: "",
          placementState: "pending",
        },
      ];
    });
  }

  function removeMultiLayOutcome(outcomeId: string) {
    setPartialMultiLayBranches((current) => {
      const next = new Set(current);
      next.delete(outcomeId);
      return next;
    });
    setMultiLayOutcomes((current) => {
      if (current.length <= 1) {
        return current;
      }
      return current.filter((entry) => entry.id !== outcomeId);
    });
  }

  function renderTableCell(row: TrackerRow, column: TableColumn) {
    const rowId = String(row.sportsbook_bet_id ?? "");
    const sourceRow = sportsbookRowsById.get(rowId);
    const value = String(row[column.key] ?? "").trim() || "—";

    if (visualV2 && column.key === "date_settled") return <LedgerCompactDate value={sourceRow?.date_settled} fallback="Unscheduled" />;

    if (column.key === "bookmaker") {
      const identity = <BookmakerIdentity
        bookmaker={value}
        catalogueId={catalogueIdForBookmaker(providerIdsByName, value)}
        catalogue={bookmakerCatalogue}
        mode="Brand badge"
      />;
      return (
        visualV2 ? identity : <AccountReviewButton profileId={profileId} accounts={accountAuthorities} accountName={value}>{identity}</AccountReviewButton>
      );
    }

    if (
      column.key === "match_strategy" ||
      column.key === "lay_status" ||
      column.key === "back_bet_status" ||
      column.key === "status" ||
      column.key === "offer_details"
    ) {
      if (column.key === "match_strategy") {
        return (
          <span className={`table-chip${getStrategyToneClass(value)}`}>
            {getCompactSportsbookLabel(value)}
          </span>
        );
      }

      if (column.key === "lay_status") {
        const normalizedLayStatus = value.toLowerCase();
        let layStatusToneClass = "";
        let layStatusLabel = value;

        if (normalizedLayStatus.includes("not laid")) {
          layStatusToneClass = " table-chip-muted";
          layStatusLabel = "Not Laid";
        } else if (normalizedLayStatus.includes("partially")) {
          layStatusToneClass = " table-chip-lay-partial";
          layStatusLabel = visualV2 ? "Partial lay" : "Part Laid";
        } else if (normalizedLayStatus.includes("part laid")) {
          layStatusToneClass = " table-chip-lay-partial";
          layStatusLabel = visualV2 ? "Partial lay" : "Part Laid";
        } else if (normalizedLayStatus.includes("fully")) {
          layStatusToneClass = " table-chip-back-placed";
          layStatusLabel = "Fully Laid";
        }

        return <span className={`table-chip${layStatusToneClass}`}>{layStatusLabel}</span>;
      }

      if (column.key === "back_bet_status" && sourceRow) {
        const backBetStatus = getSportsbookBackBetStatusBadge(sourceRow, visualV2);
        const backBetToneClass =
          backBetStatus.tone === "positive"
            ? " table-chip-back-placed"
            : backBetStatus.tone === "muted"
              ? " table-chip-muted"
              : " table-chip-warning";

        return <span className={`table-chip${backBetToneClass}`}>{backBetStatus.label}</span>;
      }

      if (column.key === "status" && sourceRow) {
        const normalizedStatus = value.toLowerCase();
        const statusToneClass =
          normalizedStatus.includes("prospecting") || normalizedStatus.includes("not placed")
            ? " table-chip-muted"
            : normalizedStatus.includes("free bet awarded")
              ? " table-chip-status-awarded"
              : normalizedStatus.includes("settled")
                ? " table-chip-status-settled"
              : normalizedStatus.includes("placed")
                ? " table-chip-status-placed"
                : "";

        return <span className={`table-chip${statusToneClass}`}>{value}</span>;
      }

      if (column.key === "offer_details" && sourceRow) {
        const detailTokens = getOfferDetailsTokens(sourceRow);

        return (
          <span className="table-chip-stack table-chip-stack-centered">
            {detailTokens.length > 0 ? (
              detailTokens.map((token) => (
                <span className="table-chip" key={token}>
                  {token}
                </span>
              ))
            ) : (
              <span className="table-status">—</span>
            )}
          </span>
        );
      }

      return <span className="table-chip">{value}</span>;
    }

    if (column.key === "actions" && sourceRow) {
      if (visualV2) return <DesignLedgerRowActions label={sourceRow.sportsbook_bet_id} onOpen={() => void selectRow(sourceRow.sportsbook_bet_id)} secondary={[
            { label: "Update outcome", onClick: () => openOutcomeModal(sourceRow) },
            ...(isFreeBetAwardingOffer(sourceRow.offer_type) ? [{ label: "Copy to Free Bets", onClick: () => void openRowFreeBetBridge(sourceRow) }] : []),
            { label: "Copy to Profiles", onClick: () => setMultiProfileCopySource(sourceRow) },
            { label: "Delete sportsbook row", onClick: () => void handleDeleteSelectedRow(sourceRow.sportsbook_bet_id), disabled: isFreeBetAwardingOffer(sourceRow.offer_type) && ["Placed", "Settled", "Free Bet Awarded"].includes(sourceRow.status), destructive: true },
          ]} />;
      return (
        <div
          className="table-action-row"
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <button
            aria-label={`Update outcome for ${sourceRow.sportsbook_bet_id}`}
            className="icon-button table-action-button"
            onClick={() => openOutcomeModal(sourceRow)}
            type="button"
          >
            <span aria-hidden="true">🏁</span>
          </button>
          {isFreeBetAwardingOffer(sourceRow.offer_type) ? (
            <button
              aria-label={`Copy ${sourceRow.sportsbook_bet_id} to free bets`}
              className="icon-button table-action-button"
              onClick={() => void openRowFreeBetBridge(sourceRow)}
              type="button"
            >
              <span aria-hidden="true">💰+</span>
            </button>
          ) : (
            <span aria-hidden="true" className="table-action-button table-action-button-placeholder" />
          )}
          <button
            aria-label={`Copy ${sourceRow.sportsbook_bet_id} to other profiles`}
            className="icon-button table-action-button"
            data-pd-id="sportsbook.actions.copy-to-profiles"
            onClick={() => setMultiProfileCopySource(sourceRow)}
            title="Copy to profiles"
            type="button"
          >
            <span aria-hidden="true" className="material-symbols-outlined">group_add</span>
          </button>
          <button
            aria-label={`Delete sportsbook row ${sourceRow.sportsbook_bet_id}`}
            className="icon-button icon-button-destructive table-action-button"
            disabled={isFreeBetAwardingOffer(sourceRow.offer_type) && ["Placed", "Settled", "Free Bet Awarded"].includes(sourceRow.status)}
            onClick={() => void handleDeleteSelectedRow(sourceRow.sportsbook_bet_id)}
            title={`Delete ${sourceRow.sportsbook_bet_id}`}
            type="button"
          >
            <span aria-hidden="true" className="material-symbols-outlined">delete</span>
          </button>
        </div>
      );
    }

    if (column.key === "displayed_value") {
      const label = String(row.displayed_value_label ?? "Value");
      const numericValue = parseCurrencyLikeValue(value);
      return <LedgerValueCell fallback={value} label={label} value={numericValue} />;
    }

    return (
      <span className="table-cell-text">
        {value}
      </span>
    );
  }

  const quickViewPanel = (
        <section className="stat-strip" aria-label="Sportsbook quick view">
          {!visualV2 ? <TrackerRangeCard
            activePreset={trackerSettings?.active_date_preset ?? "Week (Mon-Sun)"}
            isActionView={Boolean(initialIssueFilter)}
            isSaving={isTrackerRangeSaving}
            onPresetChange={(preset) => void updateTrackerDatePreset(preset)}
            rangeDetail={quickViewRangeDetail}
            rangeContext={quickViewRangeContext}
          /> : null}
          <article className="stat-card">
            <span className="eyebrow">Open / overdue</span>
            <strong>
              {quickView.openCount} / {quickView.overdueCount}
            </strong>
            <span>Open rows • Overdue rows</span>
          </article>
          <article className="stat-card">
            <span className="eyebrow">Placed / prospecting</span>
            <strong>
              {quickView.placedCount} / {quickView.placeholderCount}
            </strong>
            <span>Placed rows • Prospecting + Not placed rows</span>
          </article>
          <article className="stat-card">
            <span className="eyebrow">Underlays / no lay</span>
            <strong>
              {quickView.underlayCount} / {quickView.noLayCount}
            </strong>
            <span>Underlay rows • No-lay rows</span>
          </article>
          <article className="stat-card">
            <span className="eyebrow">Settling date set</span>
            <strong>{quickView.settlingCount}</strong>
            <span>Rows with a settle datetime</span>
          </article>
          <LedgerPnlCard
            label="Sportsbook P&L"
            description="Selected-range sportsbook P&L"
            value={quickView.totalReportingValue}
            state={pnlReadState?.profileId === profileId ? pnlReadState.state : "loading"}
          />
        </section>
  );

  const guidedEntryPanel = guidedEntryVisible ? (
            <section
              aria-label="Sportsbook guided entry"
              className={`guided-entry-banner guided-entry-banner-${safeGuidedEntry.state}`}
              data-pd-id="sportsbook.guided-entry"
              key={`${safeGuidedEntry.state}:${safeGuidedEntry.nextRequiredField ?? "none"}:${guidedEntryActionMessage}`}
              role="status"
            >
              <button
                className="guided-entry-action"
                onClick={focusGuidedEntryTarget}
                type="button"
              >
                    <span className="eyebrow">
                      {safeGuidedEntry.state === "review_required" ? "Review required" : "Next required"}
                    </span>
                <strong id={guidedEntryMessageId}>
                  {renderGuidedEntryInstruction()}
                </strong>
              </button>
              <button
                aria-label="Dismiss sportsbook guided entry"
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
              data-pd-id="sportsbook.guided-entry.restore"
              onClick={() => setGuidedEntryDismissed(false)}
              type="button"
            >
              Show guide
            </button>
          ) : null;

  const editorSaveDisabled =
    isInitialLoading ||
    isPersisting ||
    (corePlanPending && coreIsDirty && !isNotesOnlyExistingEdit && missingBetSetupFields.length === 0) ||
    !isDirty ||
    (visualV2 && isSettledBet && settledEditEnabled &&
      !hasSettledFinancialCorrection(formState, pristineFormState) && !settledMultiLayExecutionChanged) ||
    (hasSettledFinancialCorrection(formState, pristineFormState) &&
      !formState.correction_reason?.trim()) ||
    (settledMultiLayExecutionChanged && !formState.multi_lay_correction_reason?.trim()) ||
    (hasInvalidOddsInput && coreIsDirty && !isNotesOnlyExistingEdit);

  const editorFooter = (
            <DesignFinancialWorkbenchFooter className="field-span-2 workflow-editor-footer" data-pd-id="sportsbook.editor.actions" enabled={visualV2}>
              {errorMessage ? <p className="field-validation-text" data-pd-id="sportsbook.editor.save-error" role="alert">{errorMessage}</p> : null}
              {selectedId && settledDeleteGuardRowId === selectedId ? (
                <LedgerSettledDeleteGuard
                  disabled={isPersisting}
                  ledgerLabel="sportsbook"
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
	                {visualV2 && isSettledBet ? (
	                  <DesignBetWorkbenchProtectedActions
	                    correction={settledEditEnabled}
	                    form="sportsbook-workbench-form"
	                    onCancel={() => void closeEditor()}
	                    onCancelCorrection={handleCancelSettledEdit}
	                    onReviewCorrection={() => { setSettledEditEnabled(true); activateEditorTab("settlement"); }}
	                    pending={isPersisting}
	                    saveDisabled={editorSaveDisabled}
	                  />
	                ) : isSettledReadOnly ? (
	                  <button
	                    className={visualV2 ? labStyles.secondaryButton : "review-chip"}
	                    onClick={() => void closeEditor()}
	                    type="button"
	                  >
	                    {visualV2 ? "Cancel" : "Close"}
	                  </button>
	                ) : (
	                  <>
	                    {visualV2 && selectedId ? <details className={labStyles.footerMore}><summary>More actions</summary><button className={labStyles.secondaryButton} disabled={isPersisting} onClick={() => void handleResetForm()} type="button">Revert draft</button><button className={labStyles.dangerButton} disabled={isPersisting || Boolean(selectedSportsbookRow && isFreeBetAwardingOffer(selectedSportsbookRow.offer_type) && ["Placed", "Settled", "Free Bet Awarded"].includes(selectedSportsbookRow.status))} onClick={() => void handleDeleteSelectedRow()} type="button">Delete record</button></details> : null}
	                    {visualV2 ? <button className={labStyles.secondaryButton} disabled={isPersisting} onClick={() => void closeEditor()} type="button">Cancel</button> : null}
	                    <button
	                      className={`review-chip${visualV2 ? ` ${financialWorkbenchPrimaryActionClass}` : " review-chip-copy"}`}
	                      form={visualV2 ? "sportsbook-workbench-form" : undefined}
	                      disabled={editorSaveDisabled}
	                      type="submit"
	                    >
	                      {isPersisting ? <span aria-hidden="true" className="button-spinner" /> : null}
	                      {isPersisting ? "Saving" : settledEditEnabled ? "Save Edits" : selectedId ? "Save Existing Bet" : formState.status === "Placed" ? "Finish Placed Record" : "Save Prospecting"}
	                    </button>
                      {settledEditEnabled ? (
                        <button
                          className="review-chip"
                          disabled={isPersisting}
                          onClick={handleCancelSettledEdit}
                          type="button"
                        >
                          Cancel
                        </button>
                      ) : null}
	                    {!visualV2 && selectedId ? (
	                      <button
	                        className="review-chip review-chip-danger"
	                        disabled={isPersisting || Boolean(selectedSportsbookRow && isFreeBetAwardingOffer(selectedSportsbookRow.offer_type) && ["Placed", "Settled", "Free Bet Awarded"].includes(selectedSportsbookRow.status))}
	                        onClick={() => void handleDeleteSelectedRow()}
	                        type="button"
	                      >
	                        {isPersisting ? <span aria-hidden="true" className="button-spinner" /> : null}
	                        {isPersisting ? "Deleting" : "Delete"}
	                      </button>
	                    ) : null}
	                    {!visualV2 ? <button className="review-chip" onClick={() => void handleResetForm()} type="button">Revert</button> : null}
		                {!visualV2 && showFreeBetBridgeFooterAction ? (
		                  <>
		                    <span aria-hidden="true" className="workflow-editor-footer-divider" />
		                    <button
		                      aria-label="Create free bet from sportsbook row"
		                      className="review-chip review-chip-action-bridge"
		                      disabled={
		                        isFreeBetBridgeSubmitting ||
		                        Boolean(
		                          freeBetBridgeModalState
		                            ? getFreeBetBridgeValidationMessage(freeBetBridgeModalState)
		                            : null
		                        )
		                      }
		                      onClick={() => void handleFreeBetBridgeFooterAction()}
		                      type="button"
		                    >
		                      {isFreeBetBridgeSubmitting ? <span aria-hidden="true" className="button-spinner" /> : null}
		                      {isFreeBetBridgeSubmitting
		                        ? "Creating Free Bet"
		                        : freeBetBridgeComplete
		                          ? "Create Another Free Bet"
		                          : freeBetBridgeModalState?.splits.length === 1
		                            ? "Create Free Bet"
		                            : `Create ${freeBetBridgeModalState?.splits.length ?? 0} Free Bets`}
		                    </button>
		                  </>
		                ) : null}
	                  </>
	                )}
		              </div>
	              {!visualV2 ? <div
	                aria-label="Editor tab navigation"
	                className="tracker-nav workflow-editor-footer-nav"
	                data-pd-id="sportsbook.editor.footer-tab-actions"
	                role="group"
	              >
	                <button
	                  className="review-chip review-chip-action-previous"
	                  disabled={!previousEditorTab}
	                  onClick={() => {
	                    if (previousEditorTab) {
	                      activateEditorTab(previousEditorTab.id as SportsbookEditorTabId);
	                    }
	                  }}
	                  type="button"
	                >
	                  Previous
	                </button>
	                <button
	                  className="review-chip review-chip-action-next"
	                  disabled={!nextEditorTab}
	                  onClick={() => {
	                    if (nextEditorTab) {
	                      activateEditorTab(nextEditorTab.id as SportsbookEditorTabId);
	                    }
	                  }}
	                  type="button"
	                >
	                  Next
	                </button>
	              </div> : null}
	            </DesignFinancialWorkbenchFooter>
  );

  const recordedLegDetails = (
                          <SportsbookPlacementDetailDisclosure visualV2={visualV2} nestedUnderSharedCard>
	                          {visualV2 ? <DesignBetWorkbenchRecordedLegs
                              emptyMessage="No recorded Lay legs."
                              guidance={recordedRequestSummary.remainingToMatch !== null && recordedRequestSummary.remainingToMatch > 0
                                ? "Remaining lay exposure is still open. Use Recommended Next Lay Stake to place the next leg and re-check liability."
                                : recordedRequestSummary.exceededTarget
                                  ? "Matched lay stake exceeds target. Review exchange entries and confirm this overmatch is intentional."
                                  : null}
                              hasLegs={partialLayLegs.length > 0}
                              matchedTotal={recordedRequestSummary.matchedTotal}
                              onCopyRecommended={() => void copyRecommendedNextLayStake()}
                              recommendedNext={recommendedNextLayStakeValue}
                              remaining={recordedRequestSummary.remainingToMatch}
                              target={recordedRequestSummary.targetLayStake}
                            >
                              {partialLayLegs.map((leg, index) => <DesignBetWorkbenchLeg
                                dataPdId={`sportsbook.workbench.leg-${index + 1}`}
                                exchange={leg.exchangeName}
                                index={index}
                                key={leg.id}
                                matchedStake={leg.matchedStake}
                                odds={leg.layOdds}
                                onToggle={() => setReviewedPartialLayLegId(current => current === leg.id ? null : leg.id)}
                                open={reviewedPartialLayLegId === leg.id}
                              >
                                <div className={labStyles.fieldPair}>
                                  <label className="field-control"><span>Exchange</span><select className={labStyles.placementLegSelect} onChange={event => updatePartialLayLeg(leg.id, "exchangeName", event.target.value)} value={leg.exchangeName}><option value="">Select exchange</option>{exchangeOptions.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
                                  <label className="field-control"><span>Lay odds</span><input aria-label={`${leg.isFinal ? "Final" : "Partial"} leg ${index + 1} lay odds`} aria-describedby={oddsIssueMap.has(`partial_lay_${leg.id}_odds`) ? `sportsbook-partial-lay-odds-error-${index}` : undefined} aria-invalid={oddsIssueMap.has(`partial_lay_${leg.id}_odds`)} inputMode="decimal" onChange={event => updatePartialLayLeg(leg.id, "layOdds", event.target.value)} value={leg.layOdds} />{oddsIssueMap.has(`partial_lay_${leg.id}_odds`) ? <span className="field-validation-text" id={`sportsbook-partial-lay-odds-error-${index}`} role="alert">{oddsIssueMap.get(`partial_lay_${leg.id}_odds`)}</span> : null}</label>
                                  <label className="field-control"><span>{leg.isFinal ? "Final matched stake" : "Matched stake"}</span><div className="inline-field-action"><input onChange={event => updatePartialLayLeg(leg.id, "matchedStake", event.target.value)} value={leg.matchedStake} />{partialLayLegs.length > 1 && index > 0 ? <button aria-label={leg.isFinal ? "Remove final lay leg" : "Remove lay leg"} className="icon-button icon-button-destructive table-action-button" onClick={() => requestRemovePartialLayLeg(leg.id)} title={leg.isFinal ? "Remove final lay leg" : "Remove lay leg"} type="button"><span aria-hidden="true" className="material-symbols-outlined">delete</span></button> : null}</div></label>
                                </div>
                                {pendingLegRemovalId === leg.id ? <div className="leg-remove-warning" role="alert"><p className="field-validation-text">Are you sure? lay has been entered.</p><div className="tracker-nav"><button className="review-chip review-chip-danger" onClick={() => confirmRemovePartialLayLeg(leg.id)} type="button">Remove Lay Leg</button><button className="button-link" onClick={() => setPendingLegRemovalId(null)} type="button">Cancel</button></div></div> : null}
                              </DesignBetWorkbenchLeg>)}
                              {lastRemovedPartialLayLeg ? <div className="leg-remove-undo"><button className="button-link" onClick={undoRemovePartialLayLeg} type="button">Undo</button></div> : null}
                            </DesignBetWorkbenchRecordedLegs> :
	                          <div className={visualV2 ? "field-span-2 stack partial-lay-panel" : "field-span-2 content-subpanel stack partial-lay-panel"} aria-label={visualV2 ? undefined : partialLayPanelTitle}>
	                            <div className="section-heading-row">
	                              {visualV2 ? <strong className={labStyles.placementCardHeading}>Recorded legs</strong> : <span className="eyebrow">{partialLayPanelTitle}</span>}
                              <span className="table-chip">{partialLayLegs.length} {partialLayLegs.length === 1 ? "leg" : "legs"}</span>
	                            </div>
                            <div className="stack">
                              {partialLayLegs.map((leg, index) => (
                                <div className="partial-lay-leg-item" key={leg.id}>
                                  <div className="partial-lay-leg-row">
                                    <label className="field-control">
                                      <span>{leg.isFinal ? `Final leg ${index + 1}` : `Partial leg ${index + 1}`}</span>
                                      <select
                                        onChange={(event) =>
                                          updatePartialLayLeg(leg.id, "exchangeName", event.target.value)
                                        }
                                        value={leg.exchangeName}
                                      >
                                        <option value="">Select exchange</option>
                                        {exchangeOptions.map((option) => (
                                          <option key={option} value={option}>
                                            {option}
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                      <label className="field-control">
                                        <span>Lay odds</span>
                                        <input
	                                      aria-label={`${leg.isFinal ? `Final leg ${index + 1}` : `Partial leg ${index + 1}`} lay odds`}
	                                        aria-describedby={oddsIssueMap.has(`partial_lay_${leg.id}_odds`) ? `sportsbook-partial-lay-odds-error-${index}` : undefined}
	                                        aria-invalid={oddsIssueMap.has(`partial_lay_${leg.id}_odds`)}
	                                        inputMode="decimal"
                                          onChange={(event) =>
                                            updatePartialLayLeg(leg.id, "layOdds", event.target.value)
                                          }
                                          value={leg.layOdds}
                                        />
	                                      {oddsIssueMap.has(`partial_lay_${leg.id}_odds`) ? (
	                                        <span className="field-validation-text" id={`sportsbook-partial-lay-odds-error-${index}`} role="alert">
	                                          {oddsIssueMap.get(`partial_lay_${leg.id}_odds`)}
	                                        </span>
	                                      ) : null}
                                      </label>
                                    <label className="field-control">
                                      <span>{leg.isFinal ? "Final matched stake" : "Matched stake"}</span>
                                      <div className="inline-field-action">
                                        <input
                                          onChange={(event) =>
                                            updatePartialLayLeg(leg.id, "matchedStake", event.target.value)
                                          }
                                          value={leg.matchedStake}
                                        />
	                                        {partialLayLegs.length > 1 && index > 0 ? (
	                                          <button
	                                            aria-label={leg.isFinal ? "Remove final lay leg" : "Remove lay leg"}
	                                            className="icon-button icon-button-destructive table-action-button"
	                                            onClick={() => requestRemovePartialLayLeg(leg.id)}
	                                            title={leg.isFinal ? "Remove final lay leg" : "Remove lay leg"}
	                                            type="button"
	                                          >
	                                            <span
	                                              aria-hidden="true"
	                                              className="material-symbols-outlined"
	                                            >
	                                              delete
	                                            </span>
	                                          </button>
	                                        ) : null}
                                      </div>
                                    </label>
                                  </div>
                                  {pendingLegRemovalId === leg.id ? (
                                    <div className="leg-remove-warning" role="alert">
                                      <p className="field-validation-text">
                                        Are you sure? lay has been entered.
                                      </p>
                                      <div className="tracker-nav">
                                        <button
                                          className="review-chip review-chip-danger"
                                          onClick={() => confirmRemovePartialLayLeg(leg.id)}
                                          type="button"
                                        >
                                          Remove Lay Leg
                                        </button>
                                        <button
                                          className="button-link"
                                          onClick={() => setPendingLegRemovalId(null)}
                                          type="button"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                              ))}
                              {lastRemovedPartialLayLeg ? (
                                <div className="leg-remove-undo">
                                  <button
                                    className="button-link"
                                    onClick={undoRemovePartialLayLeg}
                                    type="button"
                                  >
                                    Undo
                                  </button>
                                </div>
                              ) : null}
                            </div>
                            <div className="summary-list">
	                              <p className="lede">
	                                <span className="summary-label">Matched so Far</span>
	                                <strong>{formatPreviewFinancialValue(partialLayExecutionSummary.matchedTotal)}</strong>
	                              </p>
                              <p className="lede">
                                <span className="summary-label">Target Lay</span>
                                <strong>
	                                  {partialLayExecutionSummary.targetLayStake === null
	                                    ? "—"
	                                    : formatPreviewFinancialValue(partialLayExecutionSummary.targetLayStake)}
	                                </strong>
	                              </p>
                              <p className="lede">
                                <span className="summary-label">Remaining to Match</span>
                                <strong>
	                                  {partialLayExecutionSummary.remainingToMatch === null
	                                    ? "—"
	                                    : formatPreviewFinancialValue(partialLayExecutionSummary.remainingToMatch)}
	                                </strong>
	                              </p>
                              <p className="lede">
                                <span className="summary-label">Recommended Next Lay Stake</span>
                                <span className="summary-value-with-action">
                                  <button
                                    aria-label="Copy Recommended Next Lay Stake"
                                    className="review-chip review-chip-copy"
                                    disabled={!canCopyRecommendedNextLayStake}
                                    onClick={() => void copyRecommendedNextLayStake()}
                                    type="button"
                                  >
                                    {recommendedNextLayStakeDisplay}
                                  </button>
                                </span>
                              </p>
                            </div>
                            {hasPartialLayShortfall ? (
                              <p className="field-validation-text" role="status">
                                Remaining lay exposure is still open. Use Recommended Next Lay Stake to place the next leg and re-check liability.
                              </p>
                            ) : null}
                            {hasPartialLayOvermatch ? (
                              <p className="field-validation-text" role="status">
                                Matched lay stake exceeds target. Review exchange entries and confirm this overmatch is intentional.
                              </p>
                            ) : null}
                          </div>}
                          </SportsbookPlacementDetailDisclosure>
  );

  return (
    <section className={visualV2 && workflowVisible && !quickCaptureOpen && !cellEditor.active ? undefined : "stack"}>
      {feeReviewContext ? (
        <FeeReviewResolutionBanner
          context={feeReviewContext}
          hasUnsavedChanges={isDirty}
          onSaveAndLeave={() => persistForm(formState, { returnToLedgerOnSuccess: false })}
        />
      ) : null}
      {!workflowVisible || cellEditor.active ? (
        <StatusToast message={statusMessage} onDismiss={clearStatusMessage} />
      ) : null}
      {(!visualV2 || !workflowVisible || cellEditor.active || quickCaptureOpen) ? <section
        aria-busy={isInitialLoading}
        className={visualV2 ? "stack sportsbook-page-shell ledger-v2-page" : "content-panel stack sportsbook-page-shell"}
      >
        {visualV2 ? <DesignPageHead><div><h1>Sportsbook Bets</h1></div><div className={designPageHeadClasses.actions}><TrackerRangeCard activePreset={trackerSettings?.active_date_preset ?? "Week (Mon-Sun)"} isActionView={Boolean(initialIssueFilter)} isReady={Boolean(trackerSettings)} isSaving={isTrackerRangeSaving} onPresetChange={(preset) => void updateTrackerDatePreset(preset)} rangeDetail={quickViewRangeDetail} rangeContext={quickViewRangeContext} visualV2 /></div></DesignPageHead> : <div className="sportsbook-page-header"><h1 className="sportsbook-page-title">Sportsbook Bets</h1></div>}
        {isInitialLoading ? (
          <LedgerLoadingIndicator label="Loading sportsbook ledger" />
        ) : null}
        {!visualV2 ? quickViewPanel : null}
        <DesignLedgerScreen
          actions={visualV2 ? <div className={labStyles.actionRow}>
            <DesignLedgerToolbarAction dataPdId="sportsbook.toolbar.quick-capture" onClick={() => void startNewRow("quick")}>Quick Capture</DesignLedgerToolbarAction>
            <DesignLedgerToolbarAction dataPdId="sportsbook.toolbar.open-selected" disabled={!selectedGridRow} onClick={() => { if (selectedGridRow) void selectRow(selectedGridRow.sportsbook_bet_id); }} title={!selectedGridRow ? "Select a Sportsbook row first" : undefined}>Open Bet Workbench</DesignLedgerToolbarAction>
            <DesignLedgerPrimaryAction dataPdId="sportsbook.toolbar.add-row" onClick={() => void startNewRow()}>New Sportsbook Bet</DesignLedgerPrimaryAction>
          </div> : null}
          dataPdId="sportsbook.design-screen"
          description={`${filteredRows.length} of ${rows.length} rows · ${activeTableControlCount ? `${activeTableControlCount} active table controls` : query.trim() ? "Search active" : "No filters"} · Current Profile`}
          enabled={visualV2}
          title="Sportsbook Bets"
        >
        <DesignLedgerToolbar ariaLabel="Sportsbook ledger controls" className={visualV2 ? "" : "sportsbook-review-bar"} enabled={visualV2}>
          <DesignLedgerSearch dataPdId="sportsbook.toolbar.search" label="Search sportsbook rows" onChange={event => { setQuery(event.target.value); setCurrentPage(1); }} placeholder="Search sportsbook rows" value={query} />
          {!visualV2 ? <LedgerAddRowButton label="Add sportsbook row" onClick={() => void startNewRow()} /> : null}
          {visualV2 ? <>
            <DesignLabSelect compact dataPdId="sportsbook.toolbar.status-filter" label="Status Filter" onChange={status => updateTableFilter("status", status)} options={[{ value: "", label: "All statuses" }, ...activeLedgerStatusOption("sportsbook-bets"), ...sportsbookFilterOptions.statuses.map(value => ({ value, label: value }))]} value={tableFilters.status} />
            <DesignLedgerToolbarAction dataPdId="sportsbook.toolbar.filter" onClick={() => { setFilterDialogView("filters"); setIsFilterModalOpen(true); }}>Filters</DesignLedgerToolbarAction>
          </> : <div className="table-filter-button-wrap">
            <button aria-label="Open sportsbook filter and column controls" className={`icon-button table-filter-button${hasActiveTableControls ? " has-active-table-controls" : ""}`} onClick={() => setIsFilterModalOpen(true)} title="Filter and columns" type="button">
              <svg aria-hidden="true" className="table-filter-icon" fill="none" viewBox="0 0 24 24"><path d="M4 6h16l-6.5 7.3v4.9l-3 1.8v-6.7L4 6Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>
              {hasActiveTableControls ? <span aria-label={`${activeTableControlCount} active table controls`} className="table-filter-badge">{activeTableControlCount > 9 ? "9+" : activeTableControlCount}</span> : null}
            </button>
            {hasActiveTableControls ? <button aria-label="Clear active sportsbook filters and hidden-column states" className="table-filter-clear" onClick={() => { clearTableFilters(); setVisibleColumnKeys(new Set(defaultVisibleSportsbookColumns)); }} type="button">×</button> : null}
          </div>}
          {visualV2 ? <><DesignLedgerToolbarAction dataPdId="sportsbook.toolbar.columns" onClick={() => { setFilterDialogView("columns"); setIsFilterModalOpen(true); }}>Columns</DesignLedgerToolbarAction><LedgerSavedViewActions id="sportsbook-bets" view={savedView} /></> : null}
        </DesignLedgerToolbar>
        <LedgerQuickActions
          ledgerType="Sportsbook"
          onSelect={async (action: LedgerQuickAction) => {
            await startNewRow();
            const defaults = action.defaults;
            setFormState((current) => ({
              ...current,
              offer_text: defaults.offerName ?? current.offer_text,
              offer_name: defaults.offerName ?? current.offer_name,
              bookmaker: action.bookmaker || defaults.bookmaker || current.bookmaker,
              bet_type: defaults.betType ?? current.bet_type,
              offer_type: defaults.offerType ?? current.offer_type,
              fixture_type: defaults.fixtureType ?? current.fixture_type,
              event_name: defaults.event ?? current.event_name,
              market: defaults.market ?? current.market,
              back_stake: defaults.stake ?? current.back_stake,
              back_odds: defaults.backOdds ?? current.back_odds,
              exchange_name: defaults.exchange ?? current.exchange_name,
              match_strategy: defaults.layMode ?? current.match_strategy,
            }));
          }}
          profileId={profileId}
        />
        {errorMessage ? (
          <p className="error-text" role="alert">
            {errorMessage}
          </p>
        ) : null}
        {!tableCollapsed ? (
          <>
            {!visualV2 ? <LedgerViewContext
              activeControls={activeTableControlCount}
              ledger="sportsbook"
              searchActive={query.trim().length > 0}
              totalRows={rows.length}
              visibleRows={filteredRows.length}
            /> : null}
            {visualV2 ? <DesignLedgerPagination
              currentPage={effectivePage}
              dataPdId="sportsbook.pagination.top"
              label="Sportsbook"
              onPageChange={setCurrentPage}
              onPageSizeChange={(nextPageSize) => { setPageSize(nextPageSize); setCurrentPage(1); }}
              pageCount={pageCount}
              pageSize={pageSize}
              totalRows={filteredRows.length}
            /> : <LedgerPagination
              ariaLabel="Sportsbook pagination"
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
            <LedgerTableScroll dataPdId="sportsbook.table-scroll" protectedCellId="sportsbook.protected-cell" visualV2={visualV2} narrowDetail={visualV2 && mobileDetail} cellNavigation={{ label: "Sportsbook", onSelect: visualV2 ? setSelectedGridRowId : undefined, onActivate: (rowId, column, anchor) => {
              const record = rows.find(entry => entry.sportsbook_bet_id === rowId);
              if (visualV2 && !canInlineSportsbookField(record, column)) return {
                ...(record && (column === "back_bet_status" || column === "status") ? sportsbookCellReview(column, record as unknown as Record<string, unknown>, profileName ?? profileId, rowId) : {
                  reason: `${tableColumns.find(entry => entry.key === column)?.label ?? column}: ${ledgerCellDecision("sportsbook-bets", column, (record ?? {}) as unknown as Record<string, unknown>, false).reason}`,
                }),
                onReview: () => { void (async () => {
                  const review = record && (column === "back_bet_status" || column === "status")
                    ? sportsbookCellReview(column, record as unknown as Record<string, unknown>, profileName ?? profileId, rowId)
                    : null;
                  const target: SportsbookEditorTabId = review?.stage ?? (["lay_status", "back_bet_status"].includes(column) ? "placement" : ["status", "date_settled"].includes(column) ? "settlement" : ["offer_details", "bookmaker"].includes(column) ? "setup" : "matching");
                  await selectRow(rowId, { returnFocus: anchor });
                  activateEditorTab(target);
                })(); },
              };
              void selectRow(rowId, { cell: column in inlineCellFields || column === "lay_status" ? { column, anchor } : undefined });
            } }}>
              <table className="data-table sportsbook-data-table">
                <colgroup>
                  {tableColumns.map((column) => {
                    const key = column.key as SportsbookColumnKey;
                    const width = visualV2 && key === "actions" ? ledgerV2ActionColumnWidth : columnWidths[key] ?? defaultSportsbookColumnWidths[key];
                    return <col key={column.key} style={{ width: `${width}px` }} />;
                  })}
                </colgroup>
                <thead>
                  <tr>
                    {tableColumns.map((column) => (
                      (() => {
                        const sortable = isSortableSportsbookColumn(column.key);
                        const sortableKey = sortable ? (column.key as SportsbookSortKey) : null;
                        const isActiveSort = sortable && tableSort?.key === column.key;
                        const sortDirection = isActiveSort ? tableSort?.direction : null;
                        const sortMarker =
                          sortDirection === "asc"
                            ? "▲"
                            : sortDirection === "desc"
                              ? "▼"
                              : "↕";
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
                                    column.key as SportsbookColumnKey,
                                    headerCell,
                                    tableElement
                                  );
                                }}
                                onMouseDown={(event) => {
                                  const headerCell = event.currentTarget.closest("th");
                                  startColumnResize(
                                    event,
                                    column.key as SportsbookColumnKey,
                                    headerCell
                                  );
                                }}
                              />
                            </div>
                          </th>
                        );
                      })()
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.length === 0 ? (
                    <tr>
                      <td className="empty-cell" colSpan={tableColumns.length}>
                        No sportsbook rows match the current filter.
                      </td>
                    </tr>
                  ) : (
                    pagedRows.map((row, index) => {
                      const rowId = String(row.sportsbook_bet_id);
                      const isSelected = (visualV2 ? selectedGridRowId : selectedId) === rowId;
                      const sourceRow = sportsbookRowsById.get(rowId);
                      const rowStateClassName = sourceRow
                        ? getSportsbookRowStateClassName(sourceRow)
                        : "";
                      const rowIssueBadges = sourceRow
                        ? sortIssueBadgesByPriority(getSportsbookIssueBadges(sourceRow))
                        : [];
                      return (
                        <Fragment key={`${rowId}-${index}`}>
                        <FinancialValueReplayRow
                          className={[isSelected ? "is-selected-row" : "", rowStateClassName]
                            .filter(Boolean)
                            .join(" ") || undefined}
                          key={`${rowId}-${index}`}
                          onClick={visualV2 ? undefined : () => void selectRow(rowId)}
                          onDoubleClick={visualV2 ? undefined : () => void selectRow(rowId, { collapseTable: true })}
                        >
                          {tableColumns.map((column) => (
                            <td
                              data-ledger-row={column.key !== "actions" ? rowId : undefined}
                              data-ledger-column={column.key !== "actions" ? column.key : undefined}
                              data-pd-id={column.key !== "actions" ? `sportsbook.cell.${rowId}.${column.key}` : undefined}
                              className={
                                column.key === "actions"
                                  ? "align-center"
                                  : column.key === "displayed_value"
                                    ? "align-center"
                                    : "align-center"
                              }
                              key={column.key}
                            >
                              {!visualV2 && column.key === "date_settled" && rowIssueBadges.length > 0 ? (
                                <div className="row-issue-overlay" aria-hidden="true">
                                  {rowIssueBadges.map((badge) => (
                                    <span
                                      className={`table-chip${
                                        badge.tone === "danger"
                                          ? " table-chip-warning"
                                          : " table-chip-lay-partial"
                                      }`}
                                      key={badge.label}
                                    >
                                      {badge.label}
                                    </span>
                                  ))}
                                </div>
                              ) : null}
                              {visualV2 && column.key === "date_settled" ? <div className="ledger-warning-date">{renderTableCell(row, column)}{!sourceRow ? <span aria-label="Warning classification unavailable" className="ledger-warning-unavailable">?</span> : <LedgerWarningTrigger identity={`${profileId}:${rowId}`} count={rowIssueBadges.length} tone={highestLedgerWarningTone(rowIssueBadges)} open={warningRows.expandedId === rowId} record={String(row.event_name || rowId)} profile={profileName ?? profileId} onToggle={() => warningRows.toggle(rowId)} triggerRef={warningRows.triggerRef(rowId)} />}</div> : renderTableCell(row, column)}
                            </td>
                          ))}
                        </FinancialValueReplayRow>
                        {visualV2 ? <LedgerWarningDetailsRow identity={`${profileId}:${rowId}`} colSpan={tableColumns.length} open={warningRows.expandedId === rowId} record={String(row.event_name || rowId)} profile={profileName ?? profileId} warnings={rowIssueBadges.map(badge => ({ ...badge, ...ledgerWarningPresentation("sportsbook-bets", badge.label) }))} onClose={() => warningRows.close(rowId)} onReview={warning => { warningReturn.capture(rowId, warning.label); void selectRow(rowId, { collapseTable: true, warning: warning.label }); }} /> : null}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </LedgerTableScroll>
            {visualV2 ? <DesignLedgerMobileRows dataPdId="sportsbook.labelled-details" expanded={mobileDetail} rows={pagedRows.map(row => {
              const rowId = String(row.sportsbook_bet_id ?? "");
              return { id: rowId, title: String(row.event_name ?? "").trim() || rowId, status: String(row.status ?? ""), subtitle: String(row.offer_name ?? "").trim(), fields: sportsbookTableColumns.filter(column => column.key !== "actions").map(column => ({ key: column.key, label: column.label, value: renderTableCell(row, column) })), onOpen: () => void selectRow(rowId) };
            })} /> : null}
            {visualV2 ? <DesignLedgerPagination
              currentPage={effectivePage}
              dataPdId="sportsbook.pagination.bottom"
              label="Sportsbook"
              onPageChange={setCurrentPage}
              onPageSizeChange={(nextPageSize) => { setPageSize(nextPageSize); setCurrentPage(1); }}
              pageCount={pageCount}
              pageSize={pageSize}
              totalRows={filteredRows.length}
            /> : null}
            {!visualV2 ? <LedgerPagination
              ariaLabel="Sportsbook pagination"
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
        <LedgerControlOverlay anchorId={filterDialogView === "columns" ? "sportsbook.toolbar.columns" : "sportsbook.toolbar.filter"} label={filterDialogView === "columns" ? "Columns" : "Filters"} onClose={() => setIsFilterModalOpen(false)} visualV2={visualV2}>
          <section
            aria-label={visualV2 && filterDialogView === "columns" ? "Sportsbook column controls" : "Sportsbook filter controls"}
            aria-modal={visualV2 ? undefined : "true"}
            className={visualV2 ? "modal-panel stack ledger-controls-native" : "modal-panel stack"}
            onClick={(event) => event.stopPropagation()}
            role={visualV2 ? undefined : "dialog"}
          >
            <div className="workflow-panel-header">
              <div className="stack">
                <span className="eyebrow">Table controls</span>
                <strong>{visualV2 && filterDialogView === "columns" ? "Sportsbook columns" : "Filter sportsbook rows"}</strong>
              </div>
              <button
                aria-label={visualV2 && filterDialogView === "columns" ? "Close Sportsbook column controls" : "Close sportsbook filter controls"}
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
                  aria-label="Sportsbook review mode"
                  onChange={(event) => {
                    setTableMode(event.target.value as SportsbookTableMode);
                    setCurrentPage(1);
                  }}
                  value={tableMode}
                >
                  {sportsbookTableModes.map((mode) => (
                    <option key={mode.value} value={mode.value}>
                      {mode.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Bookmaker</span>
                <select
                  onChange={(event) => updateTableFilter("bookmaker", event.target.value)}
                  value={tableFilters.bookmaker}
                >
                  <option value="">All</option>
                  {sportsbookFilterOptions.bookmakers.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Offer type (promotion mechanism)</span>
                <select
                  disabled={!offerDetailsColumnVisible}
                  onChange={(event) => updateTableFilter("offer_type", event.target.value)}
                  value={tableFilters.offer_type}
                >
                  <option value="">All</option>
                  {sportsbookFilterOptions.offerTypes.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Fixture type</span>
                <select
                  disabled={!offerDetailsColumnVisible}
                  onChange={(event) => updateTableFilter("fixture_type", event.target.value)}
                  value={tableFilters.fixture_type}
                >
                  <option value="">All</option>
                  {sportsbookFilterOptions.fixtureTypes.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Bet type</span>
                <select
                  disabled={!offerDetailsColumnVisible}
                  onChange={(event) => updateTableFilter("bet_type", event.target.value)}
                  value={tableFilters.bet_type}
                >
                  <option value="">All</option>
                  {sportsbookFilterOptions.betTypes.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Strategy</span>
                <select
                  disabled={!strategyColumnVisible}
                  onChange={(event) => updateTableFilter("match_strategy", event.target.value)}
                  value={tableFilters.match_strategy}
                >
                  <option value="">All</option>
                  {sportsbookFilterOptions.strategies.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Lay bet</span>
                <select
                  onChange={(event) => updateTableFilter("lay_status", event.target.value)}
                  value={tableFilters.lay_status}
                >
                  <option value="">All</option>
                  {sportsbookFilterOptions.layStatuses.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Back bet</span>
                <select
                  onChange={(event) => updateTableFilter("back_bet_status", event.target.value)}
                  value={tableFilters.back_bet_status}
                >
                  <option value="">All</option>
                  {sportsbookFilterOptions.backBetStatuses.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Status</span>
                <select
                  onChange={(event) => updateTableFilter("status", event.target.value)}
                  value={tableFilters.status}
                >
                  <option value="">All</option>
                  {sportsbookFilterOptions.statuses.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className={`field-control${tableFilters.issue_type !== "any" ? " is-active-filter" : ""}`}>
                <span>Issue type</span>
                <select
                  onChange={(event) =>
                    updateTableFilter("issue_type", event.target.value as SportsbookIssueFilter)
                  }
                  value={tableFilters.issue_type}
                >
                  <option value="any">All rows</option>
                  <option value="all-issues">All issues</option>
                  <option value="back-unplaced">Back Unplaced</option>
                  <option value="no-settle-date">No Settle Date</option>
                  <option value="outcome-needed">Outcome Needed</option>
                  <option value="lay-recheck">Lay Recheck</option>
                </select>
              </label>
              <label className="field-control">
                <span>Value min</span>
                <input
                  inputMode="decimal"
                  onChange={(event) => updateTableFilter("min_value", event.target.value)}
                  placeholder="0"
                  value={tableFilters.min_value}
                />
              </label>
              <label className="field-control">
                <span>Value max</span>
                <input
                  inputMode="decimal"
                  onChange={(event) => updateTableFilter("max_value", event.target.value)}
                  placeholder="0"
                  value={tableFilters.max_value}
                />
              </label>
            </div> : null}
            {visualV2 && filterDialogView === "columns" ? <LedgerColumnOrderControls module="sportsbook-bets" order={columnOrder} onChange={setColumnOrder} presentation={{ isVisible: key => visibleColumnKeys.has(key as SportsbookColumnKey), onToggleVisibility: key => toggleColumnVisibility(key as SportsbookColumnKey), widthOf: key => columnWidths[key as SportsbookColumnKey] ?? defaultSportsbookColumnWidths[key as SportsbookColumnKey], onWidthChange: (key, width) => setColumnWidths(current => ({ ...current, [key]: width })), onRestore: () => { setVisibleColumnKeys(new Set(defaultVisibleSportsbookColumns)); setColumnOrder(ledgerColumnContracts["sportsbook-bets"].map(column => column.key)); setColumnWidths(defaultSportsbookColumnWidths); }, restoreId: "sportsbook.toolbar.restore-columns" }} /> : null}
            {!visualV2 ? <section className="stack">
              <strong>Visible columns</strong>
                  {visualV2 ? <DesignLedgerToolbarAction dataPdId="sportsbook.toolbar.restore-columns" onClick={() => { setVisibleColumnKeys(new Set(defaultVisibleSportsbookColumns)); setColumnOrder(ledgerColumnContracts["sportsbook-bets"].map(column => column.key)); setColumnWidths(defaultSportsbookColumnWidths); }}>Restore Default Columns</DesignLedgerToolbarAction> : null}
              <LedgerColumnOrderControls module="sportsbook-bets" order={columnOrder} onChange={setColumnOrder} />
              <div className="review-chip-row">
                {sportsbookTableColumns.map((column) => {
                  const key = column.key as SportsbookColumnKey;
                  const hideable = columnHideableKeys.has(key);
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
              {(!visualV2 || filterDialogView === "filters") ? <button className="button-link" onClick={clearTableFilters} type="button">
                Clear filters
              </button> : null}
              {!visualV2 ? <button className="modal-primary-button" onClick={() => setIsFilterModalOpen(false)} type="button">
                Done
              </button> : null}
            </div>
          </section>
        </LedgerControlOverlay>
      ) : null}

      {multiProfileCopySource ? (
        <MultiProfileSportsbookCopyDialog
          onClose={() => setMultiProfileCopySource(null)}
          onComplete={(message) => {
            setMultiProfileCopySource(null);
            setStatusMessage(message);
          }}
          profileId={profileId}
          source={multiProfileCopySource}
        />
      ) : null}

      {outcomeModalState ? (
        <div className="modal-backdrop" onClick={() => setOutcomeModalState(null)}>
          <section
            aria-label="Update sportsbook outcome"
            aria-modal="true"
            className="modal-panel stack"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="workflow-panel-header">
              <div className="stack">
                <span className="eyebrow">Outcome action</span>
                <strong>Update settlement and outcome</strong>
              </div>
              <button
                aria-label="Close outcome modal"
                className="modal-close-button"
                onClick={() => setOutcomeModalState(null)}
                type="button"
              >
                ×
              </button>
            </div>
            <div className="form-grid">
              <label className="field-control">
                <span>Status</span>
                <select
                  onChange={(event) =>
                    setOutcomeModalState((current) =>
                      current ? applyOutcomeModalStatusDefaults(current, event.target.value) : current
                    )
                  }
                  value={outcomeModalState.status}
                >
                  {sportsbookStatusOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control">
                <span>Outcome</span>
                <select
                  onChange={(event) =>
                    setOutcomeModalState((current) =>
                      current ? applyOutcomeModalResultDefaults(current, event.target.value) : current
                    )
                  }
                  value={outcomeModalState.result}
                >
                  {(rows.find((row) => row.sportsbook_bet_id === outcomeModalState.rowId)
                    ? getSportsbookResultOptions(
                        rows.find((row) => row.sportsbook_bet_id === outcomeModalState.rowId)?.offer_type ?? "",
                        rows.find((row) => row.sportsbook_bet_id === outcomeModalState.rowId)?.match_strategy ?? "",
                        rows.find((row) => row.sportsbook_bet_id === outcomeModalState.rowId)?.bonus_trigger ?? ""
                      )
                    : getSportsbookResultOptions("", "", "")).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-control field-span-2">
                <span>Settles</span>
                <input
                  onChange={(event) =>
                    setOutcomeModalState((current) =>
                      current ? { ...current, date_settled: event.target.value } : current
                    )
                  }
                  type="datetime-local"
                  value={outcomeModalState.date_settled}
                />
              </label>
            </div>
            <div className="tracker-nav">
              <button className="button-link" onClick={() => setOutcomeModalState(null)} type="button">
                Close
              </button>
              <button
                aria-describedby="sportsbook-outcome-validation"
                className="modal-primary-button"
                disabled={Boolean(getSettlementValidationMessage(outcomeModalState.status, outcomeModalState.result, outcomeModalState.date_settled))}
                onClick={() => void submitOutcomeModal()}
                type="button"
              >
                Save
              </button>
            </div>
            <span className="field-help field-span-2" id="sportsbook-outcome-validation" role="status">
              {getSettlementValidationMessage(outcomeModalState.status, outcomeModalState.result, outcomeModalState.date_settled)}
            </span>
          </section>
        </div>
      ) : null}

      {visualV2 && workflowVisible && cellEditor.session?.column === "lay_status" && selectedRoutineLay ? <LedgerFloatingCellEditor compact wide commitOnTab={false} dirty={cumulativeLayDraft !== selectedRoutineLay.matched.toFixed(2)} error={errorMessage} label="Matched so far" ledger="Sportsbook" onCancel={() => { cellEditor.close(); setWorkflowVisible(false); setSelectedId(null); setErrorMessage(""); }} onReview={() => { cellEditor.close(); setMatchedLayConfirmationDraft(cumulativeLayDraft); activateEditorTab("placement"); revealEditor(); }} onSave={saveRoutineLayCell} pending={cumulativeLayPending} session={cellEditor.session}><DesignCumulativeLayCellFields matched={selectedRoutineLay.matched} onCancel={() => { cellEditor.close(); setWorkflowVisible(false); setSelectedId(null); setErrorMessage(""); }} onChange={setCumulativeLayDraft} pending={cumulativeLayPending} remaining={selectedRoutineLay.remaining} requested={selectedRoutineLay.requested} value={cumulativeLayDraft} /></LedgerFloatingCellEditor> : null}
      {workflowVisible && cellEditor.session && inlineField ? <LedgerFloatingCellEditor
        compact
        cellBound={inlineField.type === "composite"}
        commitOnTab={inlineField.type !== "composite"}
        session={cellEditor.session}
        ledger="Sportsbook"
        label={inlineField.label}
        dirty={(inlineField.type === "composite" || inlineField.type === "strategy" ? Object.keys(formState) as Array<keyof SportsbookFormState> : [inlineField.key]).some(key => formState[key] !== pristineFormState[key])}
        pending={isPersisting}
        error={errorMessage}
        onSave={async () => { const saved = await saveEditorDraft(true); if (saved) cellEditor.close(); return saved; }}
        onCancel={() => {
          // The native Offer Type and Strategy handlers can reset dependent result,
          // calculator and placement draft fields. Escape restores that complete
          // prospective change; a single scalar restores only its own field.
          const keys: Array<keyof SportsbookFormState> = inlineField.type === "composite" || inlineField.type === "strategy" ? Object.keys(formState) as Array<keyof SportsbookFormState> : [inlineField.key];
          const affected = new Set<keyof SportsbookFormState>(keys);
          const otherDraftChanges = awardDraftIsDirty || (Object.keys(formState) as Array<keyof SportsbookFormState>).some(field => !affected.has(field) && formState[field] !== pristineFormState[field]);
          setFormState(current => {
            const next = { ...current };
            for (const key of keys) (next as Record<string, unknown>)[key] = pristineFormState[key];
            return next;
          });
          if (inlineField.type === "strategy") setSelectedLayWorkflowMode(getLayWorkflowModeForStrategy(pristineFormState.match_strategy));
          setErrorMessage("");
          cellEditor.close();
          if (otherDraftChanges) revealEditor();
          else { setWorkflowVisible(false); setSelectedId(null); selectedIdRef.current = null; restoreEditorReturnFocus(); }
        }}
        onReview={() => { cellEditor.close(); revealEditor(); }}
      >
        {inlineField.type === "composite" ? <DesignOfferDetailsCellFields dataPdId="sportsbook.cell-editor.offer_details" value={{ offerType: formState.offer_type, betType: formState.bet_type, fixtureType: formState.fixture_type }} offerTypes={offerTypeOptions} betTypes={betTypeOptionsResolved} fixtureTypes={fixtureTypeOptionsResolved} onOfferTypeChange={value => { setErrorMessage(""); setFormState(current => applyOfferTypeDefaults(current, value, defaultBonusRetentionRate)); }} onBetTypeChange={value => { setErrorMessage(""); setFormState(current => ({ ...current, bet_type: value })); }} onFixtureTypeChange={value => { setErrorMessage(""); setFormState(current => ({ ...current, fixture_type: value })); }} /> : inlineField.type === "strategy" ? <label><span className="sr-only">Strategy</span><select aria-label="Strategy" className={designFloatingCellInputClass} data-pd-id="sportsbook.cell-editor.match_strategy" onChange={event => { const next = event.target.value; setErrorMessage(""); setSelectedLayWorkflowMode(getLayWorkflowModeForStrategy(next)); setFormState(current => applyStrategyDefaults(current, next)); }} value={formState.match_strategy}>{["Standard", "Underlay", "Overlay", "Custom", "No Lay"].map(option => <option key={option} value={option}>{option}</option>)}</select></label> :
        <label><span className="sr-only">{inlineField.label}</span>{inlineField.type === "enum" ? <select className={designFloatingCellInputClass} data-pd-id={`sportsbook.cell-editor.${inlineField.key}`} aria-label={inlineField.label} value={formState.bookmaker} onChange={event => { setErrorMessage(""); setFormState(current => ({ ...current, bookmaker: event.target.value })); }}><option value="">Select bookmaker</option>{bookmakerOptions.map(option => <option key={option} value={option}>{option}</option>)}</select> : <input className={designFloatingCellInputClass} data-pd-id={`sportsbook.cell-editor.${inlineField.key}`} aria-label={inlineField.label} value={formState[inlineField.key]} onChange={event => { setErrorMessage(""); setFormState(current => ({ ...current, [inlineField.key]: event.target.value })); }} type={inlineField.type === "datetime" ? "datetime-local" : "text"} />}</label>}
      </LedgerFloatingCellEditor> : null}
      {workflowVisible && quickCaptureOpen && !cellEditor.active ? <ModalBoundary onDismiss={() => void closeEditor()}><div className="modal-backdrop" onClick={() => void closeEditor()}><section aria-label="Quick Capture Sportsbook offer" aria-modal="true" className={labStyles.entryModal} data-pd-id="sportsbook.quick-capture.dialog" onClick={event => event.stopPropagation()} role="dialog"><div className={labStyles.modalHead}><h2>Quick Capture</h2><button aria-label="Close quick capture" className={labStyles.secondaryButton} onClick={() => void closeEditor()} type="button"><span aria-hidden="true" className="material-symbols-outlined">close</span></button></div><div className={labStyles.modalBody}><div className={labStyles.entry}><div className={labStyles.entryTop}><div><strong>Sportsbook offer</strong><p>Capture known details, then complete the governed bet workbench.</p></div></div><div className={labStyles.entryFields}><fieldset><legend>Offer</legend><label>Original Offer text<textarea data-pd-id="sportsbook.quick-capture.offer-text" onChange={event => setFormState(current => ({ ...current, offer_text: event.target.value }))} rows={3} value={formState.offer_text}/></label><div className={labStyles.fieldPair}><label>Bookmaker<input data-pd-id="sportsbook.quick-capture.bookmaker" onChange={event => setFormState(current => ({ ...current, bookmaker: event.target.value }))} value={formState.bookmaker}/></label><label>Offer Name<input data-pd-id="sportsbook.quick-capture.offer-name" onChange={event => setFormState(current => ({ ...current, offer_name: event.target.value }))} value={formState.offer_name}/></label><label>Event Name<input data-pd-id="sportsbook.quick-capture.event-name" onChange={event => setFormState(current => ({ ...current, event_name: event.target.value }))} value={formState.event_name}/></label></div></fieldset></div><p className="muted">These details remain an unsaved draft until the full workbench validates and saves a record.</p><div className={labStyles.entryFooter}><button className={labStyles.secondaryButton} onClick={() => void closeEditor()} type="button">Cancel</button><button className={labStyles.primaryButton} onClick={() => { setQuickCaptureOpen(false); requestAnimationFrame(() => revealEditor({ expandLedger: true })); }} type="button">Open full workbench</button></div></div></div></section></div></ModalBoundary> : null}
      {workflowVisible && !quickCaptureOpen && !cellEditor.active ? (
        <SportsbookWorkbenchHost visualV2={visualV2} onDismiss={() => void closeEditor()}>
          {visualV2 ? <DesignPageHead dataPdId="sportsbook.workbench.page-head" showTrackedBanner={false}><div><h1>{selectedId ? `Edit Sportsbook Bet · ${selectedId}` : "Add Sportsbook Bet"}</h1><p>Offer first · prepare and confirm external placement later</p></div></DesignPageHead> : null}
          <section
            aria-label={visualV2 ? (selectedId ? "Edit Sportsbook Bet workbench" : "Add Sportsbook Bet workbench") : (selectedId ? "Edit sportsbook row" : "Create sportsbook row")}
            aria-modal={visualV2 ? undefined : "true"}
            className={visualV2 ? `sportsbook-v2-workbench ${designBetWorkbenchEntryClass} ${financialWorkbenchSurfaceClass}` : "content-panel stack workflow-editor-panel modal-panel workflow-editor-modal sportsbook-tabbed-editor-modal"}
            data-pd-id={visualV2 ? "sportsbook.editor.workbench-surface" : "sportsbook.editor.dialog"}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={visualV2 ? event => { if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); event.stopPropagation(); void closeEditor(); } } : undefined}
            ref={editorRef}
            role={visualV2 ? "region" : "dialog"}
          >
            <div className={`workflow-panel-header workflow-editor-header${visualV2 ? ` ${financialWorkbenchHeaderClass}` : ""}`} data-pd-id="sportsbook.editor.header">
              {!visualV2 ? <div className="stack workflow-editor-title-stack">
                <span className="eyebrow">
                  {selectedId ? "Edit sportsbook row" : "Create sportsbook row"}
                </span>
                <strong className="workflow-header-title" title={editorHeaderFullTitle}>{editorHeaderTitle}</strong>
              </div> : null}
              {!visualV2 ? <section
                aria-label="Sportsbook editor context"
                className="editor-compact-summary"
                data-pd-id="sportsbook.editor.compact-summary"
              >
                <span
                  className="table-chip editor-summary-value-chip"
                  title={`${activeDisplayedValueLabel}: ${formatPreviewFinancialValue(activeDisplayedValue)}`}
                >
                  {activeDisplayedNumericValue === null ? (
                    <span className="ledger-financial-value ledger-financial-value-unavailable">
                      £ -
                    </span>
                  ) : (
                    <FinancialValue
                      className="ledger-financial-value editor-summary-financial-value"
                      label={activeDisplayedValueLabel}
                      value={activeDisplayedNumericValue}
                    />
                  )}
                </span>
                <span className="table-chip">{formState.status || "Prospecting"}</span>
                {showMatchRatingPill && activeMatchRatingDisplay ? (
                  <span
                    className={`table-chip calculator-match-rating-pill calculator-match-rating-pill-${activeMatchRatingTone ?? "neutral"}`}
                    title={activeMatchRatingInterpretation ?? "Match rating"}
                  >
                    Match {activeMatchRatingDisplay}%
                  </span>
                ) : null}
                <span className={`table-chip${getStrategyToneClass(formState.match_strategy)}`}>
                  {editorMatchStrategyLabel || "Standard"}
                </span>
                <span
                  className={`table-chip${
                    editorLayStatus === "Fully Laid"
                      ? " table-chip-lay-full"
                      : editorLayStatus === "Part Laid"
                        ? " table-chip-lay-partial"
                        : " table-chip-muted"
                  }`}
                >
                  {visualV2 && editorLayStatus === "Part Laid" ? "Partial lay" : editorLayStatus}
                </span>
              </section> : null}
              {!visualV2 ? <div className="tracker-nav workflow-editor-header-actions">
                <div
                  aria-label="Editor tab navigation"
                  className="workflow-editor-header-nav"
                  data-pd-id="sportsbook.editor.tab-actions"
                  role="group"
                >
                  <button
                    className="review-chip review-chip-action-previous"
                    disabled={!previousEditorTab}
                    onClick={() => {
                      if (previousEditorTab) {
                        activateEditorTab(previousEditorTab.id as SportsbookEditorTabId);
                      }
                    }}
                    type="button"
                  >
                    Previous
                  </button>
                  <button
                    className="review-chip review-chip-action-next"
                    disabled={!nextEditorTab}
                    onClick={() => {
                      if (nextEditorTab) {
                        activateEditorTab(nextEditorTab.id as SportsbookEditorTabId);
                      }
                    }}
                    type="button"
                  >
                    Next
                  </button>
                </div>
                <button
                  aria-label="Close sportsbook editor"
                  className="workflow-editor-cancel-button"
                  onClick={() => void closeEditor()}
                  title="Close editor"
                  type="button"
                >
                  <span aria-hidden="true" className="material-symbols-outlined">close</span>
                </button>
              </div> : null}
              {visualV2 ? <DesignBetWorkbenchContext title="Bet Workbench" context={`${profileName || profileId} · ${selectedId ? formState.status || "Prospecting" : "New offer"}`} controls={!selectedId ? <button className={labStyles.linkButton} data-pd-id="sportsbook.workbench.quick-capture" onClick={() => setQuickCaptureOpen(true)} type="button">Compare Quick Capture</button> : undefined} /> : null}
              {visualV2 ? <DesignBetWorkbenchStageRail activeId={visualStageId} stages={visualStages} onSelect={stage => {
                if (stage === "requirements") { setPlacementVisualOnly(false); setRequirementsVisible(true); return; }
                setRequirementsVisible(false);
                if (stage === "placement") {
                  activateEditorTab(showsPlacementSection ? "placement" : "matching");
                  setPlacementVisualOnly(true);
                  return;
                }
                setPlacementVisualOnly(false);
                activateEditorTab(stage === "offer" ? "setup" : stage === "finish" ? "settlement" : stage as SportsbookEditorTabId);
              }} /> : <LedgerEditorTabRail
                activeTabId={safeActiveEditorTabId}
                financialWorkbench={visualV2}
                labPageWorkbench={visualV2}
                ariaLabel="Sportsbook editor sections"
                guidedTargetTabId={guidedEntryVisible ? guidedEntryTargetTabId : null}
                onActiveTabChange={(tabId) => activateEditorTab(tabId as SportsbookEditorTabId)}
                tabs={editorTabs}
                visualV2={visualV2}
              />}
            </div>
            <div className="workflow-editor-body">
          {!visualV2 ? guidedEntryPanel : null}
          <DesignBetWorkbenchGrid dataPdId="sportsbook.editor.workbench" enabled={visualV2}>
          <form className={visualV2 ? `form-grid ${labStyles.entryFields}` : "form-grid"} data-pd-bet-workbench-fields={visualV2 || undefined} id="sportsbook-workbench-form" onSubmit={(event) => void handleSubmit(event)}>
            {visualV2 && warningContext && selectedId ? <LedgerWarningContextNotice key={`${profileId}:${selectedId}:${warningContext.label}`} field={warningContext.field} instruction={warningContext.instruction} label={warningContext.label} /> : null}
            {/* The Lab entry presents the active field card directly; guidance remains in native validation. */}
            {visualV2 && requirementsVisible ? <fieldset className={labStyles.requirementsCard} data-pd-id="sportsbook.workbench.requirements"><legend>Recorded requirements</legend><p>Review recorded offer conditions and source readiness. Missing evidence remains Unknown; this stage does not confirm external activity.</p><dl><div><dt>Offer setup</dt><dd>{betSetupComplete ? "Recorded" : `${missingBetSetupFields.length} required setup fields need review`}</dd></div><div><dt>Qualifying source</dt><dd>{formState.bet_role !== "Standalone" ? formState.offer_group_id ? "Recorded" : "Unknown" : "Not required"}</dd></div><div><dt>Reward conditions</dt><dd>{formState.promotion_json ? "Recorded" : "Unknown"}</dd></div><div><dt>External Back placement</dt><dd>{backPlacementConfirmed ? "Recorded" : "Unknown"}</dd></div><div><dt>External Lay placement</dt><dd>{formState.match_strategy === "No Lay" ? "Not required" : layPartiallyConfirmed ? "Partially matched" : layFullyConfirmed ? "Recorded" : "Unknown"}</dd></div></dl><button className={labStyles.secondaryButton} onClick={() => activateEditorTab("setup")} type="button">Review Offer fields</button></fieldset> : null}
            {visualV2 && !showsPlacementSection ? <LedgerEditorTabPanel activeTabId={displayEditorTabId} tabId="placement"><div data-pd-id="sportsbook.workbench.placement"><EditorSection visualV2 labFieldset collapsible={false} title="Placement" headerAside={renderEditorSectionAside()}><p>Record actual external placement separately from the Matching plan. An event date is not a settlement deadline.</p><fieldset className="section-fieldset" disabled={isSettledReadOnly}><div ref={setPlacementPortalTarget} />{usesCorePlannerInMatching ? <><div className={labStyles.fieldPair}><label className="field-control"><span>Back placement</span><input readOnly value={backPlacementConfirmed ? "Confirmed externally" : "Not recorded"} /></label><label className="field-control"><span>Lay placement</span><input readOnly value={layPlacementConfirmed ? "Recorded" : "Not recorded"} /></label><label className="field-control"><span>Actual back stake</span><input readOnly value={recordedBackStake} placeholder="Not recorded" /></label><label className="field-control"><span>Actual matched lay stake</span><input readOnly value={recordedLayStake} placeholder="Not recorded" /></label></div><button className={labStyles.secondaryButton} disabled={!backPlacementReady || backPlacementConfirmed} onClick={() => applyPlacementAction("back-placed")} type="button">Confirm external Back</button><p>Back: {backPlacementConfirmed ? "Confirmed" : "Not recorded"} · Lay: {layPlacementConfirmed ? "Confirmed" : "Not recorded"}</p></> : null}{!usesCorePlannerInMatching ? <><div className={labStyles.fieldPair}>
              <label className="field-control"><span>Actual back stake</span><input readOnly value={recordedBackStake} placeholder="Not recorded" /></label>
              <label className="field-control"><span>Actual matched lay stake</span><input readOnly value={recordedLayStake} placeholder="Not recorded" /></label>
              <label className="field-control"><span>Back placement</span><input readOnly value={backPlacementConfirmed ? "Confirmed externally" : "Not recorded"} /></label>
              <label className="field-control"><span>Lay placement</span><input readOnly value={layFullyConfirmed ? "Fully matched" : layPartiallyConfirmed ? "Partially matched" : "Not recorded"} /></label>
            </div>{!isNoLayStrategy && !layPlacementConfirmed ? <label className="field-control"><span>Matched Lay amount to confirm</span><input aria-label="Matched Lay amount to confirm" inputMode="decimal" onChange={event => setMatchedLayConfirmationDraft(event.target.value)} placeholder="Enter exact matched amount" value={matchedLayConfirmationDraft} /></label> : null}<div className="review-chip-row" role="group" aria-label="External placement confirmations"><button className={labStyles.secondaryButton} disabled={!backPlacementReady || backPlacementConfirmed} onClick={() => applyPlacementAction("back-placed")} type="button">Confirm external Back</button>{!isNoLayStrategy ? <button className={labStyles.secondaryButton} disabled={!layPlacementReady || layPlacementConfirmed || !matchedLayConfirmationDraft.trim()} onClick={() => addPartialLayLeg({ isFinal: false, matchedStake: matchedLayConfirmationDraft })} type="button">Confirm external Lay · £{matchedLayConfirmationDraft || "—"}</button> : null}</div><p>Back: {backPlacementConfirmed ? "Confirmed" : "Not recorded"} · Lay: {layFullyConfirmed ? "Confirmed" : layPartiallyConfirmed ? "Partially matched" : "Not recorded"}</p>
            <details data-pd-id="sportsbook.workbench.partial-fill"><summary>Actual stakes and partial-fill details</summary><div className={labStyles.fieldPair}><label className="field-control"><span>Back stake · if known</span><input aria-label="Back stake · if known" aria-invalid={Boolean(financialInputErrors.back_stake)} inputMode="decimal" onChange={event => updateBackStakeField(event.target.value)} placeholder="Not recorded" value={formState.back_stake} />{financialInputError("back_stake")}</label><label className="field-control"><span>Matched Lay stake · if known</span><input aria-label="Matched Lay stake · if known" aria-invalid={Boolean(financialInputErrors.lay_matched_stake_1)} inputMode="decimal" onChange={event => updateDecimalFormField("lay_matched_stake_1", event.target.value)} placeholder="Not recorded" value={formState.lay_matched_stake_1} />{financialInputError("lay_matched_stake_1")}</label><label className="field-control"><span>Actual lay amount</span><input inputMode="decimal" onChange={event => updateDecimalFormField("lay_actual", event.target.value)} placeholder="Not recorded" value={formState.lay_actual} /></label><label className="field-control"><span>Exchange</span><select onChange={event => void applyDropdownChange(current => ({ ...current, exchange_name: event.target.value }), "Exchange change")} value={formState.exchange_name}><option value="">Not recorded</option>{exchangeOptions.map(option => <option key={option} value={option}>{option}</option>)}</select></label></div>{!isNoLayStrategy ? <button className={labStyles.secondaryButton} disabled={!backPlacementConfirmed || !layPlacementReady || layPlacementConfirmed} onClick={() => addPartialLayLeg({ isFinal: false })} type="button">Record partial Lay fill</button> : null}{partialLayLegs.length > 0 ? <p>{partialLayLegs.length} recorded partial Lay leg{partialLayLegs.length === 1 ? "" : "s"}</p> : null}</details>
            </> : null}</fieldset></EditorSection></div></LedgerEditorTabPanel> : null}
            <LedgerEditorTabPanel activeTabId={displayEditorTabId} tabId="setup">
            <EditorSection visualV2={visualV2} labFieldset={visualV2}
              collapsible={false}
              headerAside={
                renderEditorSectionAside()
              }
              invalid={betSetupValidationActive && missingBetSetupFields.length > 0}
              title={visualV2 ? "Offer" : "Bet Setup"}
            >
              {betSetupValidationActive && missingBetSetupFields.length > 0 ? (
                <EditorValidationBanner
                  dismissKey={betSetupValidationBannerKey}
                  id="sportsbook.editor.bet-setup-validation"
                  message={`Complete these fields before saving: ${missingBetSetupFields.join(", ")}.`}
                  title="Bet setup incomplete"
                />
              ) : null}
              <fieldset className="section-fieldset" disabled={isSettledReadOnly}>
              <div className="form-grid">
                <label className={getGuidedFieldClass("offer")} {...getGuidedFieldData("offer")}>
                  <span>{visualV2 ? "Original Offer text" : "Offer"}</span>
                  {visualV2 ? <textarea
                    aria-describedby={getGuidedDescribedBy("offer")}
                    onChange={(event) => setFormState((current) => ({ ...current, offer_text: event.target.value }))}
                    placeholder="Paste original offer text verbatim"
                    rows={5}
                    value={formState.offer_text}
                  /> : <input
                    aria-describedby={getGuidedDescribedBy("offer")}
                    onChange={(event) =>
                      setFormState((current) => ({ ...current, offer_text: event.target.value }))
                    }
                    value={formState.offer_text}
                  />}
                </label>
                <div className={visualV2 ? `field-span-2 ${labStyles.fieldPair} sportsbook-offer-pair` : "field-span-2"} style={!visualV2 ? { display: "contents" } : undefined}>
                <label
                  className={`${getGuidedFieldClass("bookmaker")}${
                    betSetupValidationActive && !formState.bookmaker.trim() ? " is-invalid" : ""
                  }`}
                  {...getGuidedFieldData("bookmaker")}
                >
                  <span>Bookmaker</span>
                  <select
                    aria-describedby={getGuidedDescribedBy("bookmaker")}
                    aria-invalid={betSetupValidationActive && !formState.bookmaker.trim()}
                    onChange={(event) =>
                      void applyDropdownChange(
                        (current) => ({ ...current, bookmaker: event.target.value }),
                        "Bookmaker change"
                      )
                    }
                    value={formState.bookmaker}
                  >
                    <option value="">Select bookmaker</option>
                    {bookmakerOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                {visualV2 ? <label className="field-control" data-pd-id="sportsbook.editor.offer-name">
                  <span>Offer Name</span>
                  <input
                    maxLength={120}
                    onBlur={() => void applyDropdownChange((current) => current, "Offer Name change")}
                    onChange={(event) => setFormState((current) => ({ ...current, offer_name: event.target.value }))}
                    type="text"
                    value={formState.offer_name}
                  />
                </label> : null}
                </div>
                  <label
                    className={`${getGuidedFieldClass("offer_type")}${
                      betSetupValidationActive && !formState.offer_type.trim() ? " is-invalid" : ""
                    }`}
                    {...getGuidedFieldData("offer_type")}
                  >
                  <span>{visualV2 ? "Offer Type" : "Offer type (promotion mechanism)"}</span>
                  <select
                    aria-describedby={getGuidedDescribedBy("offer_type")}
                    aria-invalid={betSetupValidationActive && !formState.offer_type.trim()}
                    onChange={(event) => {
                      resetPayoutOddsHelper();
                      void applyDropdownChange(
                        (current) =>
                          applyOfferTypeDefaults(
                            current,
                            event.target.value,
                            defaultBonusRetentionRate
                        ),
                        "Offer type change"
                      );
                    }}
                    value={formState.offer_type}
                  >
                    <option value="">Select offer type</option>
                    {offerTypeOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  {!visualV2 ? <p className="field-help-text">
                    Offer type describes the promotion mechanics, for example Bet &amp; Get, Price Boost, or Cashback.
                  </p> : null}
                </label>
                  <label
                    className={`${getGuidedFieldClass("bet_type")}${
                      betSetupValidationActive && !formState.bet_type.trim() ? " is-invalid" : ""
                    }`}
                    {...getGuidedFieldData("bet_type")}
                  >
                  <span>{visualV2 ? "Bet Type" : "Bet type (bet shape / placement)"}</span>
                  <select
                    aria-describedby={getGuidedDescribedBy("bet_type")}
                    aria-invalid={betSetupValidationActive && !formState.bet_type.trim()}
                    onChange={(event) =>
                      void applyDropdownChange(
                        (current) =>
                          applyBetTypeDefaults(current, normalizeSportsbookBetType(event.target.value)),
                        "Bet type change"
                      )
                    }
                    value={formState.bet_type}
                  >
                    <option value="">Select bet type</option>
                    {betTypeOptionsResolved.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  {!visualV2 ? <p className="field-help-text">
                    Use bet type for wager shape or placement context, for example Single, In Play + Single, Bet Builder, Correct Score, or First Goalscorer.
                  </p> : null}
                </label>
                {!visualV2 ? <label className="field-control">
                  <span>Campaign tag (optional)</span>
                  <input
                    maxLength={120}
                    onBlur={() =>
                      void applyDropdownChange((current) => current, "Campaign tag change")
                    }
                    onChange={(event) =>
                      setFormState((current) => ({ ...current, offer_name: event.target.value }))
                    }
                    placeholder="Enter a campaign tag"
                    type="text"
                    value={formState.offer_name}
                  />
                </label> : null}
                <div className={visualV2 ? `field-span-2 ${labStyles.fieldPair} sportsbook-offer-pair` : "field-span-2"} style={!visualV2 ? { display: "contents" } : undefined}>
                  <label
                    className={`${getGuidedFieldClass("fixture_type")}${
                      betSetupValidationActive && !formState.fixture_type.trim() ? " is-invalid" : ""
                    }`}
                    {...getGuidedFieldData("fixture_type")}
                  >
                  <span>{visualV2 ? "Fixture Type" : "Fixture type"}</span>
                  <select
                    aria-describedby={getGuidedDescribedBy("fixture_type")}
                    aria-invalid={betSetupValidationActive && !formState.fixture_type.trim()}
                    onChange={(event) =>
                      void applyDropdownChange(
                        (current) => ({ ...current, fixture_type: event.target.value }),
                        "Fixture type change"
                      )
                    }
                    value={formState.fixture_type}
                  >
                    <option value="">Select fixture type</option>
                    {fixtureTypeOptionsResolved.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  {!visualV2 ? <div aria-label="Common fixture type shortcuts" className="field-choice-pills">
                    {commonFixtureQuickPicks
                      .filter((option) => fixtureTypeOptionsResolved.includes(option))
                      .map((option) => (
                        <button
                          aria-pressed={formState.fixture_type === option}
                          className={`field-choice-pill${
                            formState.fixture_type === option ? " is-selected" : ""
                          }`}
                          key={option}
                          onClick={() =>
                            void applyDropdownChange(
                              (current) => ({ ...current, fixture_type: option }),
                              "Fixture type quick pick"
                            )
                          }
                          type="button"
                        >
                          {option}
                        </button>
                      ))}
                  </div> : null}
                </label>
                  {visualV2 ? <label className="field-control" data-pd-id="sportsbook.editor.offer-back-stake"><span>Back Stake · if known</span><input aria-label="Back Stake · if known" aria-invalid={Boolean(financialInputErrors.back_stake)} inputMode="decimal" onChange={(event) => updateBackStakeField(event.target.value)} value={formState.back_stake} />{financialInputError("back_stake")}</label> : null}
                </div>
                <details className="field-span-2" data-pd-id="sportsbook.editor.additional-offer-details" onToggle={(event) => setAdditionalOfferDetailsOpen(event.currentTarget.open)} open={!visualV2 || additionalOfferDetailsOpen} ref={additionalOfferDetailsRef} style={!visualV2 ? { display: "contents" } : undefined}>
                  <summary style={!visualV2 ? { display: "none" } : undefined}>Additional offer details</summary>
                  <div className={visualV2 ? `form-grid ${labStyles.fieldPair}` : "form-grid"} style={!visualV2 ? { display: "contents" } : undefined}>
                  <label
                    className={`${getGuidedFieldClass("event_name")}${
                      betSetupValidationActive && !formState.event_name.trim() ? " is-invalid" : ""
                    }`}
                    {...getGuidedFieldData("event_name")}
                  >
                  <span>Event name</span>
                  <input
                    aria-describedby={getGuidedDescribedBy("event_name")}
                    aria-invalid={betSetupValidationActive && !formState.event_name.trim()}
                    onChange={(event) =>
                      setFormState((current) => ({ ...current, event_name: event.target.value }))
                    }
                    value={formState.event_name}
                  />
                </label>
                <label className="field-control">
                  <span>Market (optional)</span>
                  <input
                    onChange={(event) =>
                      setFormState((current) => ({ ...current, market: event.target.value }))
                    }
                    value={formState.market}
                  />
                </label>
                {!formState.sportsbook_bet_id && !selectedId ? (
                  <div className="field-span-2 stack-tight">
                    <label className="field-control">
                      <span>Common combo (optional)</span>
                      <select
                        aria-label="Apply common bet combo to new sportsbook draft"
                        data-pd-id="sportsbook.editor.common-combo"
                        onChange={(event) => applyCommonBetCombo(event.target.value)}
                        value={formState.source_combo_preset_id}
                      >
                        <option value="">No combo</option>
                        {commonBetCombos.map((combo) => <option key={combo.preset_id} value={combo.preset_id}>{combo.name}</option>)}
                      </select>
                    </label>
                    {comboBookmakerCandidates.length > 1 ? <div aria-label="Eligible combo bookmakers" className="common-combo-candidate-row" data-pd-id="sportsbook.editor.combo-bookmakers">{comboBookmakerCandidates.map((bookmaker) => <button className={`common-combo-candidate${formState.bookmaker === bookmaker ? " is-selected" : ""}`} key={bookmaker} onClick={() => setFormState((current) => ({ ...current, bookmaker }))} type="button">{bookmaker}</button>)}</div> : null}
                  </div>
                ) : null}
                <div className={visualV2 ? "field-span-2 sportsbook-account-review-row" : undefined} style={!visualV2 ? { display: "contents" } : undefined}>
                  <AccountReviewButton className={visualV2 ? financialWorkbenchSecondaryActionClass : ""} profileId={profileId} accounts={accountAuthorities} accountName={formState.bookmaker} />
                </div>
	                {specialOfferBookmakerSuggestion ? (
	                  <div className="field-span-2 special-offer-suggestion-panel">
	                    <div className="section-heading-row">
	                      <span className="eyebrow">Common combo bookmaker coverage</span>
	                      <button
	                        aria-expanded={comboCoverageExpanded}
	                        className="review-chip special-offer-suggestion-toggle"
	                        onClick={() =>
	                          setComboCoveragePreference({
	                            expanded: !comboCoverageExpanded,
	                            key: comboCoverageKey,
	                          })
	                        }
	                        type="button"
	                      >
	                        <span className="table-chip">
	                          {getCompactSportsbookLabel(specialOfferBookmakerSuggestion.resolvedOfferKey)}
	                        </span>
	                        <span
	                          aria-label={`${specialOfferBookmakerSuggestion.availableBookmakers.length} available, ${specialOfferBookmakerSuggestion.unavailableBookmakers.length} unavailable, ${specialOfferBookmakerSuggestion.warningBookmakers.length} warning`}
	                          className="coverage-notification-indicators"
	                        >
	                          {specialOfferBookmakerSuggestion.availableBookmakers.length > 0 ? (
	                            <span className="notification-count notification-count-positive">
	                              {specialOfferBookmakerSuggestion.availableBookmakers.length}
	                            </span>
	                          ) : null}
	                          {specialOfferBookmakerSuggestion.warningBookmakers.length > 0 ? (
	                            <span className="notification-count notification-count-warning">
	                              {specialOfferBookmakerSuggestion.warningBookmakers.length}
	                            </span>
	                          ) : null}
	                          {specialOfferBookmakerSuggestion.unavailableBookmakers.length > 0 ? (
	                            <span className="notification-count notification-count-danger">
	                              {specialOfferBookmakerSuggestion.unavailableBookmakers.length}
	                            </span>
	                          ) : null}
	                        </span>
	                        <span aria-hidden="true" className="material-symbols-outlined">
	                          {comboCoverageExpanded ? "expand_less" : "expand_more"}
	                        </span>
	                      </button>
	                    </div>
	                    {comboCoverageExpanded ? (
	                      <div
	                        aria-label="Known bookmakers for this offer"
	                        className="special-offer-suggestion-groups"
	                        role="group"
	                      >
	                        <div className="review-chip-row" aria-label="Known bookmaker coverage summary">
	                          <span className="review-chip review-chip-action-positive">
	                            Available {specialOfferBookmakerSuggestion.availableBookmakers.length}
	                          </span>
	                          <span className="review-chip review-chip-state-unavailable">
	                            Unavailable {specialOfferBookmakerSuggestion.unavailableBookmakers.length}
	                          </span>
	                          <span className="review-chip review-chip-state-warning">
	                            Warning {specialOfferBookmakerSuggestion.warningBookmakers.length}
	                          </span>
	                          <span className="review-chip review-chip-state-muted">
	                            Missing {specialOfferBookmakerSuggestion.missingKnownBookmakers.length}
	                          </span>
	                        </div>
	                        {specialOfferBookmakerSuggestion.availableBookmakers.length > 0 ? (
	                          <div className="special-offer-chip-group">
	                            <span className="field-help-text">Available on this profile</span>
	                            <div className="review-chip-row">
	                              {specialOfferBookmakerSuggestion.availableBookmakers.map((option) => (
	                                <button
	                                  aria-pressed={formState.bookmaker === option}
	                                  className={`review-chip review-chip-action-positive${
	                                    formState.bookmaker === option ? " is-active" : ""
	                                  }`}
	                                  key={option}
	                                  onClick={() =>
	                                    void applyDropdownChange(
	                                      (current) => ({ ...current, bookmaker: option }),
	                                      "Bookmaker suggestion"
	                                    )
	                                  }
	                                  type="button"
	                                >
	                                  {option}
	                                </button>
	                              ))}
	                            </div>
	                          </div>
	                        ) : null}
	                        {specialOfferBookmakerSuggestion.unavailableBookmakers.length > 0 ? (
	                          <div className="special-offer-chip-group">
	                            <span className="field-help-text">Unavailable on this profile</span>
	                            <div className="review-chip-row">
	                              {specialOfferBookmakerSuggestion.unavailableBookmakers.map((option) => (
	                                <span className="review-chip review-chip-state-unavailable" key={option}>
	                                  {option}
	                                </span>
	                              ))}
	                            </div>
	                          </div>
	                        ) : null}
	                        {specialOfferBookmakerSuggestion.warningBookmakers.length > 0 ? (
	                          <div className="special-offer-chip-group">
	                            <span className="field-help-text">Needs attention on this profile</span>
	                            <div className="review-chip-row">
	                              {specialOfferBookmakerSuggestion.warningBookmakers.map((option) =>
	                                option.selectable ? (
	                                  <button
	                                    aria-label={`${option.bookmaker}: ${option.reason}`}
	                                    className="review-chip review-chip-state-warning"
	                                    key={option.bookmaker}
	                                    onClick={() =>
	                                      void applyDropdownChange(
	                                        (current) => ({ ...current, bookmaker: option.bookmaker }),
	                                        "Bookmaker suggestion"
	                                      )
	                                    }
	                                    title={option.reason}
	                                    type="button"
	                                  >
	                                    <span aria-hidden="true" className="material-symbols-outlined">
	                                      warning
	                                    </span>
	                                    {option.bookmaker}
	                                  </button>
	                                ) : (
	                                  <span
	                                    aria-label={`${option.bookmaker}: ${option.reason}`}
	                                    className="review-chip review-chip-state-warning"
	                                    key={option.bookmaker}
	                                    title={option.reason}
	                                  >
	                                    <span aria-hidden="true" className="material-symbols-outlined">
	                                      warning
	                                    </span>
	                                    {option.bookmaker}
	                                  </span>
	                                )
	                              )}
	                            </div>
	                          </div>
	                        ) : null}
	                        {specialOfferBookmakerSuggestion.missingKnownBookmakers.length > 0 ? (
	                          <div className="special-offer-chip-group">
	                            <span className="field-help-text">Not yet linked on this profile</span>
	                            <div className="review-chip-row">
	                              {specialOfferBookmakerSuggestion.missingKnownBookmakers.map((option) => (
	                                <span className="review-chip review-chip-state-info" key={option}>
	                                  <span aria-hidden="true" className="material-symbols-outlined">
	                                    info
	                                  </span>
	                                  {option}
	                                </span>
	                              ))}
	                            </div>
	                          </div>
	                        ) : null}
	                      </div>
	                    ) : null}
	                    {specialOfferBookmakerSuggestion.profileKnownBookmakers.length === 0 ? (
	                      <p className="field-help-text" role="status">
	                        Add one of these bookmakers in Settings before using this offer on this profile.
	                      </p>
	                    ) : null}
	                    {specialOfferBookmakerSuggestion.selectedBookmakerState === "blocked" ? (
	                      <p className="field-validation-text" role="status">
	                        The selected bookmaker is known for this offer but unavailable on this profile.
	                      </p>
	                    ) : null}
	                    {specialOfferBookmakerSuggestion.selectedBookmakerState === "not_signed_up" ? (
	                      <p className="field-help-text" role="status">
	                        The selected bookmaker is known for this offer family but is not currently linked on this profile.
	                      </p>
	                    ) : null}
	                    {specialOfferBookmakerSuggestion.allKnownBookmakersUnavailableOnProfile ? (
	                      <p className="field-validation-text" role="status">
	                        All known bookmakers for this special offer are unavailable on this profile.
	                      </p>
	                    ) : null}
	                  </div>
	                ) : null}
                <fieldset className="form-section-fieldset promotion-link-fields" data-pd-id="sportsbook.promotion.link">
                  <legend>Promotion Link</legend>
                  <div className="form-grid form-grid-compact">
                    <label className="field-control"><span>Bet role</span><select value={formState.bet_role} onChange={(event) => setFormState((current) => { const role = event.target.value as SportsbookFormState["bet_role"]; return { ...current, bet_role: role, offer_group_id: role === "Standalone" ? "" : (current.offer_group_id || makeOfferGroupId()), promotion_json: role === "Trigger" ? (current.promotion_json || serializePromotionDraft(promotionDraft(null))) : null }; })}><option value="Standalone">Standalone</option><option value="Trigger">Trigger</option><option value="Wagering">Wagering</option><option value="RewardUse">Reward Use</option></select></label>
                    {formState.bet_role === "Wagering" ? <label className="field-control"><span>Wagering contribution (optional)</span><input inputMode="decimal" onChange={(event) => updateDecimalFormField("wagering_contribution", event.target.value)} placeholder={formState.back_stake || "Defaults to eligible actual stake"} value={formState.wagering_contribution} /><small>Leave blank to use the eligible actual stake.</small></label> : null}
                  </div>
                  {formState.bet_role !== "Standalone" && !formState.offer_group_id ? <p className="form-error">Promotion link is required.</p> : null}
                  {formState.bet_role === "Trigger" ? (() => { const promotion = promotionDraft(formState.promotion_json); return <details open className="progressive-disclosure"><summary>Refund And Wagering Terms</summary><div className="form-grid form-grid-compact">
                    <label className="field-control"><span>Refund percentage</span><input inputMode="decimal" value={promotion.refund_percent} onChange={(event) => updatePromotionField("refund_percent", event.target.value)} /></label>
                    <label className="field-control"><span>Maximum refund</span><input inputMode="decimal" value={promotion.reward_cap} onChange={(event) => { updatePromotionField("reward_cap", event.target.value); updateDecimalFormField("maximum_bonus", event.target.value); }} /></label>
                    <label className="field-control"><span>Reward type</span><select value={promotion.reward_type} onChange={(event) => updatePromotionField("reward_type", event.target.value)}><option>Unknown</option><option>Cash</option><option>BonusFunds</option><option>SiteCredit</option><option>FreeBetSNR</option><option>FreeBetSR</option></select></label>
                    <label className="field-control"><span>Reward status</span><select value={promotion.reward_status} onChange={(event) => updatePromotionField("reward_status", event.target.value)}>{["Pending","Not Earned","Awarded","Locked","Wagering","Released","Expired","Forfeited"].map((value) => <option key={value} value={value}>{value === "Released" ? "Released (Confirmed)" : value}</option>)}</select><small>Choose Released only after the bookmaker confirms the promotional value is withdrawable.</small></label>
                    <label className="field-control"><span>Reward awarded</span><input inputMode="decimal" value={promotion.reward_face_value} onChange={(event) => updatePromotionField("reward_face_value", event.target.value)} /></label>
                    <label className="field-control"><span>Bonus retention %</span><input inputMode="decimal" value={promotion.bonus_retention_percent} onChange={(event) => { updatePromotionField("bonus_retention_percent", event.target.value); updateDecimalFormField("bonus_retention_rate", event.target.value); }} /></label>
                    <label className="field-control"><span>Wagering required?</span><select value={promotion.wagering_required ? "yes" : "no"} onChange={(event) => updatePromotionField("wagering_required", event.target.value === "yes")}><option value="no">No</option><option value="yes">Yes</option></select></label>
                    {promotion.wagering_required ? <><label className="field-control"><span>Wagering multiplier</span><input inputMode="decimal" value={promotion.wagering_multiplier} onChange={(event) => updatePromotionField("wagering_multiplier", event.target.value)} /></label><label className="field-control"><span>Wagering basis</span><select value={promotion.wagering_basis} onChange={(event) => updatePromotionField("wagering_basis", event.target.value)}><option>Reward</option><option>Deposit</option><option>DepositPlusReward</option><option>FixedAmount</option><option>Other</option></select></label><label className="field-control"><span>Minimum wagering odds</span><input inputMode="decimal" value={promotion.minimum_wagering_odds} onChange={(event) => updatePromotionField("minimum_wagering_odds", event.target.value)} /></label></> : null}
                    <label className="field-control"><span>Expiry</span><input type="datetime-local" value={promotion.expiry} onChange={(event) => updatePromotionField("expiry", event.target.value)} /></label>
                  </div></details>; })() : null}
                </fieldset>
                {formState.bet_role === "Trigger" && formState.offer_group_id ? (() => {
                  const promotion = promotionDraft(formState.promotion_json);
                  const trigger = selectedSportsbookRow;
                  const lossCash = Number(trigger?.scenario_pnl_if_lay_wins ?? 0);
                  const winCash = Number(trigger?.scenario_pnl_if_back_wins ?? 0);
                  const face = Number(
                    promotion.reward_face_value ||
                      Math.min(
                        (Number(formState.back_stake || 0) * Number(promotion.refund_percent || 0)) /
                          100,
                        Number(promotion.reward_cap || 0),
                      ),
                  );
                  const estimated =
                    (face * Number(promotion.bonus_retention_percent || 0)) / 100;
                  const linked = rows.filter(
                    (row) =>
                      row.offer_group_id === formState.offer_group_id &&
                      row.bet_role === "Wagering",
                  );
                  const localCompleted = linked
                    .filter(
                      (row) =>
                        ["Placed", "Settled", "Free Bet Awarded"].includes(row.status) &&
                        Number(row.back_odds || 0) >=
                          Number(promotion.minimum_wagering_odds || 0),
                    )
                    .reduce(
                      (total, row) =>
                        total + Number(row.wagering_contribution || row.back_stake || 0),
                      0,
                    );
                  const localTarget = face * Number(promotion.wagering_multiplier || 0);
                  const authoritative =
                    !isDirty && promotionPosition?.offer_group_id === formState.offer_group_id
                      ? promotionPosition
                      : null;
                  const rewardStatus = authoritative?.reward_status ?? promotion.reward_status;
                  const canAddWagering =
                    ["Awarded", "Locked", "Wagering"].includes(rewardStatus) &&
                    promotion.wagering_required;
                  return (
                    <section
                      aria-label="Live promotion position"
                      className="review-summary-card promotion-position-card"
                      data-pd-id="sportsbook.promotion.position"
                    >
                      <h3>Offer Position</h3>
                      <p>
                        <strong>Bookmaker wins:</strong> {formatPreviewFinancialValue(winCash)} now;
                        no reward.
                      </p>
                      <p>
                        <strong>Qualifying loss:</strong> {formatPreviewFinancialValue(lossCash)} cash
                        now + {formatPreviewFinancialValue(face)} locked reward ({formatPreviewFinancialValue(estimated)} estimated convertible) ={" "}
                        <strong>{formatPreviewFinancialValue(lossCash + estimated)} projected</strong>.
                      </p>
                      {promotionPositionError?.offerGroupId === formState.offer_group_id ? (
                        <p className="form-error" role="status">{promotionPositionError.message}</p>
                      ) : null}
                      <dl className="summary-definition-list">
                        <div><dt>Cash P&amp;L Now</dt><dd>{renderPreviewFinancialValue(authoritative?.cash_pnl_now ?? (trigger?.status === "Settled" ? trigger.reporting_value : null))}</dd></div>
                        <div><dt>Locked Reward</dt><dd>{renderNeutralPreviewFinancialValue(authoritative?.locked_reward_face_value ?? (["Awarded", "Locked", "Wagering"].includes(promotion.reward_status) ? face : 0))}</dd></div>
                        <div><dt>Estimated Convertible Value</dt><dd>{renderNeutralPreviewFinancialValue(authoritative?.estimated_convertible_value ?? (["Awarded", "Locked", "Wagering"].includes(promotion.reward_status) ? estimated : 0))}</dd></div>
                        <div><dt>Projected Final Offer P&amp;L</dt><dd>{renderPreviewFinancialValue(authoritative?.projected_final_offer_pnl ?? (lossCash + estimated))}</dd></div>
                        <div><dt>Wagering</dt><dd>£{Number(authoritative?.wagering_completed ?? localCompleted).toFixed(2)} / £{Number(authoritative?.wagering_target ?? localTarget).toFixed(2)}</dd></div>
                      </dl>
                      {authoritative?.wagering_remaining === "0.00" && rewardStatus !== "Released" ? (
                        <p className="field-help-text">Turnover target reached. Confirm Released only after the bookmaker makes the value withdrawable.</p>
                      ) : null}
                      {canAddWagering ? (
                        <button
                          className="button button-primary"
                          data-pd-id="sportsbook.promotion.add-wagering"
                          onClick={startWageringBet}
                          type="button"
                        >
                          Add Wagering Bet
                        </button>
                      ) : null}
                    </section>
                  );
                })() : null}
                  </div>
                </details>
              </div>
              </fieldset>
            </EditorSection>
            </LedgerEditorTabPanel>

            <LedgerEditorTabPanel activeTabId={displayEditorTabId} tabId="matching">
            <EditorSection visualV2={visualV2} labFieldset={visualV2}
              collapsible={false}
              headerAside={renderEditorSectionAside(
                !isSettledReadOnly && !calculatorUnlocked ? (
                  <span className="section-lock-chip">Complete bet setup</span>
                ) : null
              )}
              invalid={
                (calculatorUnlocked && missingCalculatorFields.length > 0) ||
                (betSetupValidationActive &&
                  placementPlanRequired &&
                  missingPlacementFields.length > 0)
              }
              title={visualV2 ? "Matching" : "Odds and matching"}
            >
              {placementPlanRequired && missingPlacementFields.length > 0 ? (
                <EditorValidationBanner
                  dismissKey={placementValidationBannerKey}
                  id="sportsbook.editor.placement-validation"
                  message={
                    betSetupValidationActive
                      ? `Complete these fields before saving: ${missingPlacementFields.join(", ")}.`
                      : `Save remains blocked until these are filled: ${missingPlacementFields.join(", ")}.`
                  }
                  title={
                    betSetupValidationActive
                      ? "Placed or settled row needs required fields"
                      : "Placement currently incomplete"
                  }
                />
              ) : null}
              {visualV2 && !usesCorePlannerInMatching && !usesRecordedPartialMatchingSummary ? <dl className={labStyles.detailGrid} data-pd-id="sportsbook.workbench.matching-overview"><div><dt>Exchange</dt><dd>{formState.exchange_name || "Not recorded"}</dd></div><div><dt>Strategy</dt><dd>{formState.match_strategy || "Not recorded"}</dd></div><div><dt>Lay Stake</dt><dd>{formState.requested_lay_stake ? formatPreviewFinancialValue(formState.requested_lay_stake) : "Not recorded"}</dd></div>{activeLayPlan?.reviewed_planned_lay_stake ? <div><dt>Recommended Lay Stake · plan</dt><dd>{formatPreviewFinancialValue(activeLayPlan.reviewed_planned_lay_stake)}</dd></div> : null}</dl> : null}
              <fieldset
                className="section-fieldset stack"
                disabled={!calculatorUnlocked || isSettledReadOnly}
              >
                {visualV2 && !usesCorePlannerInMatching && !usesRecordedPartialMatchingSummary && !isNoLayStrategy ? <label className="field-control"><span>Lay Stake</span><input aria-label="Lay Stake" inputMode="decimal" onChange={event => setFormState(current => ({...current, requested_lay_stake: event.target.value || null}))} placeholder="Not recorded" value={formState.requested_lay_stake ?? ""} />{activeLayPlan?.reviewed_planned_lay_stake ? <small>Recommended Lay Stake · plan: {formatPreviewFinancialValue(activeLayPlan.reviewed_planned_lay_stake)}</small> : null}</label> : null}
                {!isNoLayStrategy &&
                !["Profit Boost", "Bonus Lock-In", "Cashback", "2UP", "Early Payout"].includes(formState.offer_type) && !usesRecordedPartialMatchingSummary ? (
                  <label className="field-control ledger-calculator-mode-field">
                    <span>Hedge calculator</span>
                    <select
                      aria-label="Sportsbook hedge calculator"
                      disabled={Boolean(multiLayPrimaryPlacement.execution)}
                      onChange={(event) =>
                        applyLayWorkflowMode(event.target.value === "multi-lay" ? "Multilay" : "Standard")
                      }
                      value={usesMultiLayStrategy ? "multi-lay" : "single-lay"}
                    >
                      <option value="single-lay">Single lay</option>
                      <option value="multi-lay">Multi-Lay</option>
                    </select>
                  </label>
                ) : null}
                {!selectedId && usesMultiLayStrategy && !usesV2MultiLayPlanning &&
                  formState.offer_type === "Bet & Get" &&
                  ["Prospecting", "Not Placed"].includes(formState.status) &&
                  formState.result === "Pending" ? (
                    <button
                      className="button-link icon-text-action"
                      data-pd-id="sportsbook.multi-lay.enable-v2-planning"
                      type="button"
                      disabled={Boolean(formState.lay_actual || formState.lay_matched_stake_1 ||
                        !["", "0"].includes(formState.profit_boost_percent) || formState.actual_accepted_back_odds ||
                        formState.base_back_odds || formState.maximum_boost_winnings || formState.bonus_trigger ||
                        formState.maximum_bonus || formState.manual_override_value || partialLayLegs.length ||
                        multiLayPrimaryPlacement.placementState === "placed" || multiLayPrimaryPlacement.placedMatchedStake ||
                        multiLayOutcomes.some((entry) => entry.placementState === "placed" || entry.placedMatchedStake))}
                      title="Normal Standard/Underlay reference plan with explicit actual recording."
                      onClick={() => {
                        setMultiLayPrimaryPlacement((current) => ({ ...current,
                          calculationVersion: "multi-lay-v2", backingType: "normal",
                          commission: current.commission ?? resolvedCommission,
                        }));
                        setMultiLayOutcomes((current) => current.map((entry) => ({ ...entry,
                          commission: entry.commission ?? resolvedCommission,
                        })));
                      }}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">calculate</span>
                      Use v2 per-leg commission planning
                    </button>
                  ) : null}
                {usesV2MultiLayPlanning ? <><p className="field-help">Reference plan — actual matches are recorded separately below.</p><fieldset className="section-fieldset" disabled={Boolean(multiLayPrimaryPlacement.execution)}><MultiLayCalculator planning key={selectedId || "new-v2"} exchanges={exchangeSettings.map((entry) => ({ catalogue_id: entry.exchange_name, name: entry.exchange_name, default_commission_rate: entry.commission_rate }))} onState={updateVersionedPlanner} search={versionedPlannerSearch} /></fieldset>
                  {renderActualPlacement(<MultiLayActualEditor accounts={accountAuthorities}
                    startDisabled={visualV2 && !backPlacementConfirmed}
                    legs={[{ id: "outcome1", label: multiLayOutcome1Label }, ...multiLayOutcomes]}
                    execution={multiLayPrimaryPlacement.execution}
                    savedExecution={selectedSportsbookRow ? parseMultiLayOutcomes(selectedSportsbookRow.multi_lay_outcomes_json, { outcome1Label: selectedSportsbookRow.multi_lay_outcome_1_name, layOdds1: selectedSportsbookRow.lay_odds_1, exchangeName: selectedSportsbookRow.exchange_name, layActual: selectedSportsbookRow.lay_actual }).primaryPlacement.execution : undefined}
                    actual={activePreviewCalculation?.multi_lay_actual}
                    correctionReason={formState.multi_lay_correction_reason ?? ""}
                    onCorrectionReason={value => setFormState(current => ({ ...current, multi_lay_correction_reason: value }))}
                    onChange={execution => {
                      setMultiLayPrimaryPlacement(current => ({ ...current, execution }));
                      const account = accountAuthorities.find(a => a.account_id === execution.exchangeAccountId);
                      if (account) setFormState(current => ({ ...current, exchange_name: account.account }));
                    }}
                    onStart={() => {
                      if (visualV2 && !backPlacementConfirmed) return;
                      setFormState(current => ({ ...current, status: "Placed" }));
                      setMultiLayPrimaryPlacement(current => ({ ...current, execution: { version: "multi-lay-actual-v1", revision: 0, exchangeAccountId: "", market: "", commission: "", fills: [], unmatched: Object.fromEntries(["outcome1", ...multiLayOutcomes.map(l => l.id)].map(id => [id, ""])) } }));
                    }} />)}
                </> : <>
                <div className={`calculator-panel-shell${visualV2 ? " sportsbook-lab-matching" : ""}`}>
                  {!visualV2 || (showMatchRatingPill && !usesRecordedPartialMatchingSummary) ? <div className="calculator-panel-heading">
                      <div className="calculator-panel-heading-row">
                        <strong>{getCalculatorPanelTitle(formState)}</strong>
                        {showMatchRatingPill ? (
                          <span
                            className={`table-chip calculator-match-rating-pill calculator-match-rating-pill-${activeMatchRatingTone}`}
                            aria-label={`Match rating ${activeMatchRatingDisplay} percent. ${activeMatchRatingInterpretation}.`}
                            title={
                              activeMatchRatingTone === "arp"
                                ? "100%+ can indicate ARP profile risk on some bookmakers."
                                : "Back odds divided by lay odds; higher is a closer qualifying match."
                            }
                          >
                            Match Rating {activeMatchRatingDisplay}% · {activeMatchRatingInterpretation}
                          </span>
                        ) : null}
                      </div>
                  </div> : null}
                  {!formState.lay_plan_json && !isNewCoreIntent && selectedId && !isSettledReadOnly && !Number(formState.lay_actual || formState.lay_matched_stake_1) && !["Profit Boost", "Bonus Lock-In", "Cashback", "2UP", "Early Payout"].includes(formState.offer_type) && ["Standard", "Underlay", "Overlay", "Custom"].includes(formState.match_strategy) ? <CoreLayPlannerUpgrade onReplan={() => setIsNewCoreIntent(true)} /> : null}
                  {usesCorePlannerInMatching && shouldShowLayPlacementLegDetails ? renderActualPlacement(recordedLegDetails) : null}
                  {usesCorePlannerInMatching ? <CoreLayPlanner
                    accounts={accountAuthorities} basis="Normal" defaultCommission={resolvedCommission} exchangeCommissions={exchangeSettings}
                    labPresentation={visualV2}
                    actualLiability={activePreviewCalculation?.calculated_liability_1 ?? (selectedSportsbookRow?.lay_actual === formState.lay_actual && selectedSportsbookRow?.lay_odds_1 === formState.lay_odds_1 && selectedSportsbookRow?.lay_commission_1 === formState.lay_commission_1 ? selectedSportsbookRow?.calculated_liability_1 : null)}
                    form={formState} inspectionId="sportsbook.matching.core-planner" onValidity={handleCoreValidity}
                    actualPlacementTarget={null} deferActualPlacement={visualV2}
                    actualConfirmLabel={visualV2 ? "Confirm external Lay" : undefined}
                    actualConfirmDisabled={false}
                    readOnly={isSettledReadOnly} onPatch={patch => setFormState(current => { const next = {...current, ...patch}; formStateRef.current = next; return next; })}
                  /> : (<>
                  {usesRecordedPartialMatchingSummary ? <div className={labStyles.fieldPair} data-pd-id="sportsbook.workbench.recorded-matching-fields">
                    <label className="field-control"><span>Back stake</span><input readOnly value={formState.back_stake || ""} placeholder="Not recorded" /></label>
                    <label className="field-control"><span>Back odds</span><input readOnly value={formState.back_odds || ""} placeholder="Not recorded" /></label>
                    <label className="field-control"><span>Lay odds</span><input readOnly value={formState.lay_odds_1 || ""} placeholder="Not recorded" /></label>
                    <label className="field-control"><span>Commission</span><input readOnly value={formState.lay_commission_1 ? String(Number(formState.lay_commission_1) * 100) : ""} placeholder="Not recorded" /></label>
                    <label className="field-control"><span>Exchange</span><input readOnly value={formState.exchange_name || ""} placeholder="Not recorded" /></label>
                    <label className="field-control"><span>Strategy</span><input readOnly value={formState.match_strategy || ""} placeholder="Not recorded" /></label>
                    <label className="field-control"><span>Lay Stake</span><input aria-label="Lay Stake" inputMode="decimal" onChange={event => setFormState(current => ({ ...current, requested_lay_stake: event.target.value || null }))} placeholder="Not recorded" value={formState.requested_lay_stake ?? ""} />{activeLayPlan?.reviewed_planned_lay_stake ? <span className="field-hint">Recommended Lay Stake · plan: {formatPreviewFinancialValue(activeLayPlan.reviewed_planned_lay_stake)}</span> : null}</label>
                  </div> : null}
                  <SportsbookAdvancedCalculatorOptions visualV2={usesRecordedPartialMatchingSummary}>
                  {usesRecordedPartialMatchingSummary ? <div className="stack stack-tight"><label className="field-control"><span>Hedge calculator</span><select aria-label="Sportsbook hedge calculator" disabled={Boolean(multiLayPrimaryPlacement.execution)} onChange={event => applyLayWorkflowMode(event.target.value === "multi-lay" ? "Multilay" : "Standard")} value={usesMultiLayStrategy ? "multi-lay" : "single-lay"}><option value="single-lay">Single lay</option><option value="multi-lay">Multi-Lay</option></select></label>{showMatchRatingPill ? <span className={`table-chip calculator-match-rating-pill calculator-match-rating-pill-${activeMatchRatingTone}`} aria-label={`Match rating ${activeMatchRatingDisplay} percent. ${activeMatchRatingInterpretation}.`}>Match Rating {activeMatchRatingDisplay}% · {activeMatchRatingInterpretation}</span> : null}</div> : null}
                  <div className="calculator-shell">
                    <div className="calculator-band calculator-band-primary">
                      <span className="eyebrow">Calculator</span>
                      {calculatorUnlocked &&
                      !isPreviewReady &&
                      missingCalculatorFields.length > 0 ? (
	                        <EditorValidationBanner
	                          dismissKey={calculatorValidationBannerKey}
	                          id="sportsbook.editor.calculator-validation"
	                          message={`Complete these calculator inputs: ${missingCalculatorFields.join(", ")}.`}
	                          title="Calculator inputs incomplete"
	                        />
	                      ) : null}
	                      <div className="ledger-calculator-mode-bar" data-pd-id="sportsbook.matching.calculator-mode">
	                        <label className="field-control ledger-calculator-mode-field">
	                          <span>Calculator Type</span>
	                          <input
	                            aria-label="Sportsbook calculator bet type"
	                            readOnly
	                            value={isFreeBetAwardableRow ? "Qualifying" : formState.offer_type || "Normal"}
	                          />
	                        </label>
	                        <label className="field-control ledger-calculator-mode-field">
	                          <span>{isProfitBoostOffer || isConditionalCashbackOffer ? "Presentation Mode" : "Lay mode"}</span>
	                          <select
	                            aria-label="Sportsbook lay workflow mode"
	                            onChange={(event) =>
	                              applyLayWorkflowMode(event.target.value as LayWorkflowMode)
	                            }
	                            value={layWorkflowMode}
	                          >
                              {sportsbookLayWorkflowModeOptions.filter((option) =>
                                !(isProfitBoostOffer || isConditionalCashbackOffer) || ["Standard", "Advanced"].includes(option)
                              ).map((option) => (
                                <option key={option} value={option}>
                                  {option === "Multilay" ? "Multi Lay" : option === "Standard" && (isProfitBoostOffer || isConditionalCashbackOffer) ? "Simple" : option}
                                </option>
                              ))}
	                          </select>
	                        </label>
	                      </div>
	                      <div className="form-grid calculator-input-grid">
                        <div className="field-span-2 calculator-segment calculator-segment-back">
                          <div className="calculator-segment-heading">
                            <span className="eyebrow">Back bet</span>
                          </div>
                          <div className="calculator-segment-grid calculator-segment-grid-back">
                            {isProfitBoostOffer ? (
                              <label className="field-control">
                                <span>Profit Boost entry</span>
                                <select
                                  onChange={(event) => {
                                    setAppliedPayoutOdds(null);
                                    const mode = event.target.value;
                                    setFormState((current) => {
                                      const source = { ...getProfitBoostSourceDraft(current), mode };
                                      return {
                                        ...current,
                                        profit_boost_mode: mode,
                                        profit_boost_source_json: JSON.stringify(source),
                                      };
                                    });
                                  }}
                                  value={formState.profit_boost_mode}
                                >
                                  <option value="displayed_odds">Bookmaker displays boosted odds</option>
                                  <option value="total_return">Bookmaker displays total potential return</option>
                                  <option value="profit_only">Bookmaker displays potential profit</option>
                                  <option value="percentage">Original odds and boost percentage</option>
                                </select>
                              </label>
                            ) : null}
                            <label
                              className={`${getGuidedFieldClass("back_stake")}${
                                financialInputErrors.back_stake || payoutStakeError ||
                                (calculatorUnlocked && missingCalculatorFields.includes("Back stake"))
                                  ? " is-invalid"
                                  : ""
                              }`}
                              {...getGuidedFieldData("back_stake")}
                            >
                              <span>Back stake</span>
                              <input
                                aria-label="Back stake"
                                aria-describedby={[
                                  getGuidedDescribedBy("back_stake"),
                                  financialInputErrors.back_stake ? "sportsbook-money-back-stake-error" : "",
                                  payoutStakeError ? "sportsbook-payout-stake-error" : "",
                                ].filter(Boolean).join(" ") || undefined}
	                                aria-invalid={Boolean(
                                  financialInputErrors.back_stake || payoutStakeError ||
                                    (calculatorUnlocked &&
                                      missingCalculatorFields.includes("Back stake"))
                                )}
	                                inputMode="decimal"
	                                onChange={(event) => updateBackStakeField(event.target.value)}
	                                value={formState.back_stake}
	                              />
                              {financialInputErrors.back_stake ? <span className="field-validation-text" id="sportsbook-money-back-stake-error" role="alert">{financialInputErrors.back_stake}</span> : null}
                              {payoutStakeError ? (
                                <span
                                  className="field-validation-text"
                                  id="sportsbook-payout-stake-error"
                                  role="alert"
                                >
                                  {payoutStakeError}
                                </span>
                              ) : null}
                            </label>
                            {!isProfitBoostOffer || formState.profit_boost_mode === "displayed_odds" ? (
                              <label
                                className={`${getGuidedFieldClass("back_odds")}${
                                  oddsIssueMap.has("back_odds") ||
                                  (calculatorUnlocked &&
                                    missingCalculatorFields.some((field) =>
                                      field === "Back odds" || field === "Boosted back odds"
                                    ))
                                    ? " is-invalid"
                                    : ""
                                }`}
                                {...getGuidedFieldData("back_odds")}
                              >
                                <span>{isProfitBoostOffer ? "Entered boosted odds" : "Back odds"}</span>
                                <input
	                              aria-label={isProfitBoostOffer ? "Entered boosted odds" : "Back odds"}
                                  aria-describedby={[
                                    getGuidedDescribedBy("back_odds"),
                                    oddsIssueMap.has("back_odds") ? "sportsbook-back-odds-error" : "",
                                  ].filter(Boolean).join(" ") || undefined}
                                  aria-invalid={
                                    oddsIssueMap.has("back_odds") ||
                                    (calculatorUnlocked &&
                                      missingCalculatorFields.some((field) =>
                                        field === "Back odds" || field === "Boosted back odds"
                                      ))
                                  }
	                                  inputMode="decimal"
	                                  onChange={(event) => isProfitBoostOffer
                                      ? updateProfitBoostSourceField("boosted_back_odds", event.target.value)
                                      : updateOddsFormField("back_odds", event.target.value)}
	                                  value={isProfitBoostOffer ? profitBoostSourceDraft.boosted_back_odds : formState.back_odds}
	                                />
	                                {oddsIssueMap.has("back_odds") ? (
	                                  <span className="field-validation-text" id="sportsbook-back-odds-error" role="alert">
	                                    {oddsIssueMap.get("back_odds")}
	                                  </span>
	                                ) : null}
                              </label>
                            ) : formState.profit_boost_mode === "percentage" ? (
                              <>
                                <label
                                  className={`field-control${
                                    oddsIssueMap.has("base_back_odds") ||
                                    missingCalculatorFields.includes("Base back odds")
                                      ? " is-invalid"
                                      : ""
                                  }`}
                                >
                                  <span>Base back odds</span>
                                  <input
	                                aria-label="Base back odds"
	                                    aria-describedby={oddsIssueMap.has("base_back_odds") ? "sportsbook-base-back-odds-error" : undefined}
	                                    aria-invalid={oddsIssueMap.has("base_back_odds")}
	                                    inputMode="decimal"
	                                    onChange={(event) => updateProfitBoostSourceField("base_back_odds", event.target.value)}
	                                    value={formState.base_back_odds}
	                                  />
	                                  {oddsIssueMap.has("base_back_odds") ? (
	                                    <span className="field-validation-text" id="sportsbook-base-back-odds-error" role="alert">
	                                      {oddsIssueMap.get("base_back_odds")}
	                                    </span>
	                                  ) : null}
                                </label>
                                <label
                                  className={`field-control${
                                    missingCalculatorFields.includes("Profit boost %")
                                      ? " is-invalid"
                                      : ""
                                  }`}
                                >
                                  <span>Profit boost %</span>
                                  <input
                                    aria-label="Profit boost %"
                                    aria-invalid={Boolean(financialInputErrors.profit_boost_percent)}
                                    aria-describedby={financialInputErrors.profit_boost_percent ? "sportsbook-money-profit_boost_percent-error" : undefined}
	                                    inputMode="decimal"
	                                    onChange={(event) => updateProfitBoostSourceField("profit_boost_percent", event.target.value)}
	                                    value={formState.profit_boost_percent}
	                                  />
                                  {financialInputError("profit_boost_percent")}
                                </label>
                                <label className="field-control">
                                  <span>Maximum boost winnings</span>
                                  <input
                                    aria-label="Maximum boost winnings"
                                    aria-invalid={Boolean(financialInputErrors.maximum_boost_winnings)}
                                    aria-describedby={financialInputErrors.maximum_boost_winnings ? "sportsbook-money-maximum_boost_winnings-error" : undefined}
	                                    inputMode="decimal"
	                                    onChange={(event) => updateProfitBoostSourceField("maximum_boost_winnings", event.target.value)}
	                                    value={formState.maximum_boost_winnings}
	                                  />
                                  {financialInputError("maximum_boost_winnings")}
                                </label>
                              </>
                            ) : formState.profit_boost_mode === "total_return" ? (
                              <label className="field-control">
                                <span>Total potential return, including stake</span>
                                <input
                                  aria-label="Total potential return, including stake"
                                  aria-describedby={financialInputErrors.total_potential_return ? "sportsbook-money-total_potential_return-error" : undefined}
                                  aria-invalid={Boolean(financialInputErrors.total_potential_return)}
                                  inputMode="decimal"
                                  onChange={(event) => updateProfitBoostSourceField("total_potential_return", event.target.value)}
                                  value={profitBoostSourceDraft.total_potential_return}
                                />
                                {financialInputError("total_potential_return")}
                              </label>
                            ) : (
                              <label className="field-control">
                                <span>Potential profit, excluding stake</span>
                                <input
                                  aria-label="Potential profit, excluding stake"
                                  aria-describedby={financialInputErrors.potential_profit ? "sportsbook-money-potential_profit-error" : undefined}
                                  aria-invalid={Boolean(financialInputErrors.potential_profit)}
                                  inputMode="decimal"
                                  onChange={(event) => updateProfitBoostSourceField("potential_profit", event.target.value)}
                                  value={profitBoostSourceDraft.potential_profit}
                                />
                                {financialInputError("potential_profit")}
                              </label>
                            )}
                            {isProfitBoostOffer ? (
                              <label className={`field-control${oddsIssueMap.has("actual_accepted_back_odds") ? " is-invalid" : ""}`}>
                                <span>Actual accepted back odds</span>
                                <input
	                              aria-label="Actual accepted back odds"
	                                  aria-describedby={oddsIssueMap.has("actual_accepted_back_odds") ? "sportsbook-accepted-back-odds-error" : undefined}
	                                  aria-invalid={oddsIssueMap.has("actual_accepted_back_odds")}
	                                  inputMode="decimal"
	                                  onChange={(event) => updateOddsFormField("actual_accepted_back_odds", event.target.value)}
	                                  value={formState.actual_accepted_back_odds}
	                                />
	                                {oddsIssueMap.has("actual_accepted_back_odds") ? (
	                                  <span className="field-validation-text" id="sportsbook-accepted-back-odds-error" role="alert">
	                                    {oddsIssueMap.get("actual_accepted_back_odds")}
	                                  </span>
	                                ) : null}
                              </label>
                            ) : null}
                            {isProfitBoostOffer && activePreviewCalculation?.effective_back_odds ? (
                              <div className="field-control" role="status">
                                <span>Effective boosted odds</span>
                                <strong>{activePreviewCalculation.effective_back_odds}</strong>
                                <small>
                                  {activePreviewCalculation.profit_boost_source === "calculated"
                                    ? "Reference calculation"
                                    : activePreviewCalculation.profit_boost_source === "accepted"
                                      ? "Accepted by bookmaker"
                                      : payoutAssociationActive
                                        ? "Calculated from payout"
                                        : "Entered boosted odds"}
                                </small>
                              </div>
                            ) : null}
                            {isProfitBoostOffer && activePreviewCalculation?.effective_back_odds ? (
                              <section
                                aria-label="Profit Boost calculation breakdown"
                                className="content-subpanel stack stack-tight field-span-2"
                              >
                                <span className="eyebrow">How this was calculated</span>
                                <span>Original odds: {profitBoostSourceDraft.base_back_odds || "Not provided"}</span>
                                <span>
                                  Source: {formState.profit_boost_mode === "displayed_odds"
                                    ? `Displayed odds ${profitBoostSourceDraft.boosted_back_odds}`
                                    : formState.profit_boost_mode === "total_return"
                                      ? `Bookmaker total return £${profitBoostSourceDraft.total_potential_return}`
                                      : formState.profit_boost_mode === "profit_only"
                                        ? `Bookmaker profit £${profitBoostSourceDraft.potential_profit}`
                                        : `${profitBoostSourceDraft.profit_boost_percent}% boost`}
                                </span>
                                <span>Raw derived odds: {activePreviewCalculation.profit_boost_raw_derived_odds || "Not required"}</span>
                                <span>Effective hedge odds: {activePreviewCalculation.effective_back_odds}</span>
                                <span>Bookmaker total return: £{activePreviewCalculation.profit_boost_bookmaker_total_return ?? "—"}</span>
                                <span>Potential profit: £{activePreviewCalculation.profit_boost_potential_profit ?? "—"}</span>
                                <small>{activePreviewCalculation.profit_boost_equation}</small>
                              </section>
                            ) : null}
                          </div>
                          {!visualV2 ? <div className="review-chip-row" role="group" aria-label="Back placement actions">
                            <button
                              aria-pressed={backPlacementConfirmed}
                              className="review-chip review-chip-action-placement"
                              disabled={!backPlacementReady || backPlacementConfirmed}
                              onClick={() => applyPlacementAction("back-placed")}
                              type="button"
                            >
                              Back Bet Placed
                            </button>
                            {backPlacementConfirmed && !isSettledReadOnly && !pendingBackPlacementRevert ? (
                              <button
                                aria-label="Revert back bet placement"
                                className="icon-button"
                                data-pd-id="sportsbook.placement.revert-back"
                                onClick={requestRevertBackPlacement}
                                title="Revert back bet placement"
                                type="button"
                              >
                                <span aria-hidden="true" className="material-symbols-outlined">undo</span>
                              </button>
                            ) : null}
                            {pendingBackPlacementRevert ? (
                              <>
                                <button
                                  className="review-chip review-chip-danger"
                                  onClick={revertBackPlacement}
                                  type="button"
                                >
                                  Remove Back Placement
                                </button>
                                <button
                                  className="review-chip review-chip-action-previous"
                                  onClick={() => setPendingBackPlacementRevert(false)}
                                  type="button"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : null}
                          </div> : null}
                          {!visualV2 && pendingBackPlacementRevert ? (
                            <p className="placement-confirmation-text" role="alert">
                              Are you sure? back bet has been recorded.
                            </p>
                          ) : null}
                          {!visualV2 && backPlacementConfirmed && !formState.date_settled.trim() ? (
                            <div className="placement-settlement-inline">
                              <label className="field-control" {...getGuidedFieldData("settlement")}>
                                <span>Settles</span>
                                <input
                                  aria-invalid={betSetupValidationActive && missingPlacementFields.includes("Settles")}
                                  onChange={(event) =>
                                    setFormState((current) => ({
                                      ...current,
                                      date_settled: event.target.value,
                                      status: current.status === "Prospecting" ? "Placed" : current.status,
                                      result: current.result || "Pending",
                                    }))
                                  }
                                  type="datetime-local"
                                  value={formState.date_settled}
                                />
                              </label>
                              {formState.fixture_type === "Football" ? (
                                <button
                                  aria-label="Add 90 minutes to football settlement time"
                                  className="review-chip review-chip-action-previous placement-settlement-assist"
                                  disabled={!canUseFootballSettlesAssist || footballSettlesAssistUsed}
                                  onClick={applyFootballSettlesAssist}
                                  title="Add 90 minutes to football settlement time"
                                  type="button"
                                >
                                  <span aria-hidden="true" className="material-symbols-outlined">timer</span>
                                  <span>+90m</span>
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>

                        {!isNoLayStrategy && !usesMultiLayStrategy ? (
                        <div className="field-span-2 calculator-segment calculator-segment-lay">
                          <div className="calculator-segment-heading">
                            <span className="eyebrow">Lay bet</span>
                            <span
                              className={`table-chip${
                                editorLayStatus === "Fully Laid"
                                  ? " table-chip-lay-full"
                                  : editorLayStatus === "Part Laid"
                                    ? " table-chip-lay-partial"
                                    : " table-chip-muted"
                              }`}
                            >
                              {visualV2 && editorLayStatus === "Part Laid" ? "Partial lay" : editorLayStatus}
                            </span>
                          </div>
                          <div className="calculator-segment-grid calculator-segment-grid-lay">
                            {!isNoLayStrategy ? (
                              <label
                                className={`${getGuidedFieldClass("exchange")}${
                                  calculatorUnlocked && missingCalculatorFields.includes("Exchange")
                                    ? " is-invalid"
                                    : ""
                                }`}
                                {...getGuidedFieldData("exchange")}
                              >
                                <span>Exchange</span>
                                <select
                                  aria-describedby={getGuidedDescribedBy("exchange")}
                                  aria-invalid={calculatorUnlocked && missingCalculatorFields.includes("Exchange")}
                                  onChange={(event) =>
                                    void applyDropdownChange(
                                      (current) => ({ ...current, exchange_name: event.target.value }),
                                      "Exchange change"
                                    )
                                  }
                                  value={formState.exchange_name}
                                >
                                  <option value="">Select exchange</option>
                                  {exchangeOptions.map((option) => (
                                    <option key={option} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            ) : null}
                            {(isProfitBoostOffer || isConditionalCashbackOffer) && !usesMultiLayStrategy ? (
                              <label className="field-control">
                                <span>Commission (%)</span>
                                <CommissionInput
                                  aria-label="Commission (%)"
                                  onRatioChange={(value) => {
                                    const strategy = (["Standard", "Underlay", "Overlay", "Custom"].includes(formState.match_strategy)
                                      ? formState.match_strategy : "Standard") as LayPlan["selected_strategy"];
                                    const nextPlan = buildOfferLayPlan(strategy, "", value,
                                      strategy === "Custom" ? formatPreviewMoney(customSliderCurrentFloat) : "");
                                    if (nextPlan) setFormState((current) => ({...current, back_odds:nextPlan.back_odds,
                                      lay_plan_json:JSON.stringify(nextPlan), match_strategy:strategy}));
                                  }}
                                  value={offerPlanningCommission}
                                />
                              </label>
                            ) : null}
                            {!isNoLayStrategy && !usesMultiLayStrategy ? (
                              <label
                                className={`${getGuidedFieldClass("lay_odds_1")}${
                                  oddsIssueMap.has("lay_odds_1") ||
                                  (calculatorUnlocked && missingCalculatorFields.includes("Lay odds 1"))
                                    ? " is-invalid"
                                    : ""
                                }`}
                                {...getGuidedFieldData("lay_odds_1")}
                              >
                                <span>Lay odds 1</span>
                                <input
	                              aria-label="Lay odds 1"
                                  aria-describedby={[
                                    getGuidedDescribedBy("lay_odds_1"),
                                    oddsIssueMap.has("lay_odds_1") ? "sportsbook-lay-odds-error" : "",
                                  ].filter(Boolean).join(" ") || undefined}
	                                  aria-invalid={oddsIssueMap.has("lay_odds_1") || (calculatorUnlocked && missingCalculatorFields.includes("Lay odds 1"))}
	                                  inputMode="decimal"
	                                  onChange={(event) => updateOddsFormField("lay_odds_1", event.target.value)}
	                                  value={formState.lay_odds_1}
	                                />
	                                {oddsIssueMap.has("lay_odds_1") ? (
	                                  <span className="field-validation-text" id="sportsbook-lay-odds-error" role="alert">
	                                    {oddsIssueMap.get("lay_odds_1")}
	                                  </span>
	                                ) : null}
                              </label>
                            ) : null}
                            {!visualV2 && !isNoLayStrategy && !usesMultiLayStrategy ? (
                              <label
                                className={`${getGuidedFieldClass("lay_actual")}${
                                  calculatorUnlocked && missingCalculatorFields.includes("Lay actual")
                                    ? " is-invalid"
                                    : ""
                                }`}
                                {...getGuidedFieldData("lay_actual")}
                              >
                                <span>Lay actual</span>
                                <input
                                  aria-label="Lay actual"
                                  aria-describedby={[getGuidedDescribedBy("lay_actual"), financialInputErrors.lay_actual ? "sportsbook-money-lay-actual-error" : ""].filter(Boolean).join(" ") || undefined}
                                  aria-invalid={Boolean(financialInputErrors.lay_actual) || (calculatorUnlocked && missingCalculatorFields.includes("Lay actual"))}
	                                  inputMode="decimal"
	                                  onChange={(event) => updateDecimalFormField("lay_actual", event.target.value)}
	                                  value={formState.lay_actual}
	                                />
                                {financialInputErrors.lay_actual ? <span className="field-validation-text" id="sportsbook-money-lay-actual-error" role="alert">{financialInputErrors.lay_actual}</span> : null}
                              </label>
                            ) : null}
                            {isRefundOffer ? (
                              <label className="field-control">
                                <span>Bonus trigger</span>
                                <select
                                  onChange={(event) =>
                                    void applyDropdownChange(
                                      (current) => {
                                        const nextTrigger = event.target.value;
                                        const nextResultOptions = getSportsbookResultOptions(
                                          current.offer_type,
                                          current.match_strategy,
                                          nextTrigger
                                        );
                                        const nextResultValues = new Set(
                                          nextResultOptions.map((option) => option.value)
                                        );
                                        return {
                                          ...current,
                                          bonus_trigger: nextTrigger,
                                          result: nextResultValues.has(current.result)
                                            ? current.result
                                            : "Pending",
                                        };
                                      },
                                      "Bonus trigger change"
                                    )
                                  }
                                  value={formState.bonus_trigger}
                                >
                                  <option value="Lay Wins">Bet loses / lay wins</option>
                                  <option value="Back Wins">Bet wins / back wins</option>
                                </select>
                              </label>
                            ) : null}
                            {isConditionalCashbackOffer ? (
                              <>
                                <label className="field-control">
                                  <span>Refund kind</span>
                                  <select
                                    onChange={(event) => updateConditionalBenefitField("refund_kind", event.target.value)}
                                    value={conditionalBenefitDraft.refund_kind}
                                  >
                                    <option value="cash">Cash</option>
                                    <option value="free_bet">Free Bet credit</option>
                                  </select>
                                </label>
                                <label className="field-control">
                                  <span>Eligible refund amount</span>
                                  <input
                                    aria-label="Eligible refund amount"
                                    aria-describedby={financialInputErrors.eligible_amount ? "sportsbook-money-eligible_amount-error" : undefined}
                                    aria-invalid={Boolean(financialInputErrors.eligible_amount)}
                                    inputMode="decimal"
                                    onChange={(event) => updateConditionalBenefitField("eligible_amount", event.target.value)}
                                    value={conditionalBenefitDraft.eligible_amount}
                                  />
                                  {financialInputError("eligible_amount")}
                                </label>
                                <label className="field-control">
                                  <span>Offer cap</span>
                                  <input
                                    aria-label="Offer cap"
                                    aria-describedby={financialInputErrors.refund_cap ? "sportsbook-money-refund_cap-error" : undefined}
                                    aria-invalid={Boolean(financialInputErrors.refund_cap)}
                                    inputMode="decimal"
                                    onChange={(event) => updateConditionalBenefitField("refund_cap", event.target.value)}
                                    value={conditionalBenefitDraft.refund_cap}
                                  />
                                  {financialInputError("refund_cap")}
                                </label>
                                <label className="field-control">
                                  <span>Eligibility</span>
                                  <select
                                    onChange={(event) => updateConditionalBenefitField("eligibility", event.target.value)}
                                    value={conditionalBenefitDraft.eligibility}
                                  >
                                    <option value="pending">Not yet confirmed</option>
                                    <option value="eligible">Eligible result confirmed</option>
                                    <option value="not_eligible">Not eligible</option>
                                  </select>
                                </label>
                              </>
                            ) : isRefundOffer ? (
                              <label className="field-control">
                                <span>Maximum bonus</span>
                                <input
                                  aria-label="Maximum bonus"
                                  inputMode="decimal"
                                  onChange={(event) => updateDecimalFormField("maximum_bonus", event.target.value)}
                                  value={formState.maximum_bonus}
                                />
                              </label>
                            ) : null}
                            {isRefundOffer ? (
                              <label
                                className={`field-control${
                                  calculatorUnlocked && missingCalculatorFields.includes("Bonus retention %")
                                    ? " is-invalid"
                                    : ""
                                }`}
                              >
                                <span>Bonus retention %</span>
                                <input
                                  aria-label="Bonus retention %"
                                  aria-describedby={financialInputErrors.bonus_retention_rate ? "sportsbook-money-bonus_retention_rate-error" : undefined}
                                  aria-invalid={Boolean(financialInputErrors.bonus_retention_rate) || (calculatorUnlocked && missingCalculatorFields.includes("Bonus retention %"))}
	                                  inputMode="decimal"
	                                  onChange={(event) => updateDecimalFormField("bonus_retention_rate", event.target.value)}
	                                  value={formState.bonus_retention_rate}
	                                />
                                {financialInputError("bonus_retention_rate")}
                              </label>
                            ) : null}
                          </div>

                          {!isNoLayStrategy && !usesMultiLayStrategy ? (
                            <>
                              {!visualV2 ? <div className="review-chip-row" role="group" aria-label="Lay placement actions">
                                <button
                                  aria-pressed={layPartiallyConfirmed}
                                  className="review-chip review-chip-action-negative"
                                  disabled={!layPlacementReady || layPlacementConfirmed}
                                  onClick={() => addPartialLayLeg({ isFinal: false })}
                                  type="button"
                                >
                                  Lay Placed but Partially Matched
                                </button>
                                <button
                                  aria-pressed={layFullyConfirmed}
                                  className="review-chip review-chip-action-positive"
                                  disabled={!layPlacementReady || layFullyConfirmed}
                                  onClick={() => addPartialLayLeg({ isFinal: true })}
                                  type="button"
                                >
                                  Lay Fully Placed
                                </button>
                                {layPlacementConfirmed && !isSettledReadOnly && !pendingLayPlacementRevert ? (
                                  <button
                                    aria-label="Revert lay placement"
                                    className="icon-button"
                                    data-pd-id="sportsbook.placement.revert-lay"
                                    onClick={requestRevertLayPlacement}
                                    title="Revert lay placement"
                                    type="button"
                                  >
                                    <span aria-hidden="true" className="material-symbols-outlined">
                                      undo
                                    </span>
                                  </button>
                                ) : null}
                                {pendingLayPlacementRevert ? (
                                  <>
                                    <button
                                      className="review-chip review-chip-danger"
                                      onClick={revertLayPlacement}
                                      type="button"
                                    >
                                      Remove Lay
                                    </button>
                                    <button
                                      className="review-chip review-chip-action-previous"
                                      onClick={() => setPendingLayPlacementRevert(false)}
                                      type="button"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : null}
                              </div> : null}
                              {!visualV2 && pendingLayPlacementRevert ? (
                                <p className="placement-confirmation-text" role="alert">
                                  Are you sure? lay has been entered.
                                </p>
                              ) : null}
                            </>
                          ) : null}
                          {!visualV2 && !isNoLayStrategy && !usesMultiLayStrategy ? (
                            <p className="field-help-text">
                              Confirm lay execution from these actions as each leg is matched.
                            </p>
                          ) : null}
                        </div>
                        ) : null}

                        {shouldShowLayPlacementLegDetails ? renderActualPlacement(recordedLegDetails) : null}
                      </div>
                    </div>

                    {!usesMultiLayStrategy ? (
                      <SportsbookAdvancedCalculatorOptions visualV2={visualV2 && !usesRecordedPartialMatchingSummary}><div className="calculator-band calculator-band-secondary sportsbook-calculator-grid">
	                        {!isNoLayStrategy ? (
	                          <div className="calculator-panel-card calculator-result-panel">
                            {singleLayResultCards.some((card) => card.layStake !== null) ? (
	                              <div
	                                className={`calculator-result-card-grid calculator-result-card-grid-${singleLayCalculatorMode.toLowerCase()}`}
	                                data-pd-id="sportsbook.matching.result-cards"
	                              >
	                                {singleLayResultCards.map((card) => (
	                                  <article
	                                    className={`calculator-result-card calculator-result-card-${card.mode.toLowerCase()}`}
	                                    key={card.mode}
	                                  >
	                                    <div className="calculator-result-card-heading">
	                                      <strong>{card.mode}</strong>
	                                    </div>
	                                    <dl className="calculator-result-card-values">
	                                      <div>
	                                        <dt>Lay Stake</dt>
	                                    <dd><CopyableFinancialValue actionLabel={(isProfitBoostOffer || isConditionalCashbackOffer) ? `Copy and apply ${card.mode} planned lay stake` : `Copy ${card.mode} lay stake and mark placed`} disabled={!card.canCopy || layFullyConfirmed} label={`${card.mode} lay stake`} onCopy={(value) => card.mode === "Custom" ? applyCustomLayValue() : applySuggestedLayValue(card.mode, value)} value={card.layStake} /></dd>
	                                      </div>
	                                      <div>
	                                        <dt>Liability</dt>
	                                        <dd>{formatPreviewFinancialValue(card.liability)}</dd>
	                                      </div>
	                                      <div>
	                                        <dt>Back Win</dt>
	                                        <dd>{renderPreviewFinancialValue(card.backWin)}</dd>
	                                      </div>
	                                      <div>
	                                        <dt>Lay Win</dt>
	                                        <dd>{renderPreviewFinancialValue(card.layWin)}</dd>
	                                      </div>
	                                    </dl>
	                                    {card.mode === "Custom" ? (
	                                      <SingleLayCustomSlider
	                                        current={customSliderCurrentFloat}
	                                        maximum={customSliderBoundedMax}
	                                        maximumText={customSliderMax || formatPreviewMoney(customSliderBoundedMax)}
	                                        minimum={customSliderEffectiveMin}
	                                        minimumText={customSliderMin || formatPreviewMoney(customSliderEffectiveMin)}
	                                        onCommit={commitCustomSliderValue}
	                                        onDraft={(value) => setCustomSliderDraftValue(formatPreviewMoney(Number(value)))}
	                                        onMaximumChange={(value) => { if (isDecimalCalculatorInput(value)) setCustomSliderMax(value); }}
	                                        onMinimumChange={(value) => { if (isDecimalCalculatorInput(value)) setCustomSliderMin(value); }}
	                                      />
	                                    ) : null}
	                                  </article>
	                                ))}
	                              </div>
	                            ) : (
	                              <p className="lede">{calculatorGuidance}</p>
	                            )}
	                            {calculatorCopyFeedback ? (
	                              <p className="calculator-copy-feedback" role="status">
	                                <span aria-hidden="true" className="material-symbols-outlined">
	                                  check_circle
	                                </span>
	                                <span>{calculatorCopyFeedback}</span>
	                              </p>
	                            ) : null}
	                          </div>
	                        ) : null}
                      </div></SportsbookAdvancedCalculatorOptions>
                    ) : (
                      <div className="calculator-band calculator-band-primary calculator-band-single calculator-band-multilay">
                        <div className="calculator-panel-card calculator-panel-card-multilay">
                          <div className="multi-lay-calculator-title-row">
                            <span className="eyebrow">Multi-Lay Calculator</span>
                          </div>
                          <div className="stack">
                            <div className="multi-lay-planner-toolbar">
                              <button
                                aria-checked={formState.match_strategy === "Multilay-Underlay"}
                                className={`material-switch${
                                  formState.match_strategy === "Multilay-Underlay" ? " is-selected" : ""
                                }`}
                                onClick={() =>
                                  void applyDropdownChange(
                                    (current) =>
                                      applyStrategyDefaults(
                                        current,
                                        current.match_strategy === "Multilay-Underlay"
                                          ? "Multilay"
                                          : "Multilay-Underlay"
                                      ),
                                    "Multi-lay underlay change"
                                  )
                                }
                                role="switch"
                                type="button"
                              >
                                <span aria-hidden="true" className="material-switch-track">
                                  <span className="material-switch-thumb" />
                                </span>
                                <span>Underlay</span>
                              </button>
                              <span
                                className={`table-chip${
                                  visibleMultiLayPlacementStatus === "Fully Laid"
                                    ? " table-chip-lay-full"
                                    : visibleMultiLayPlacementStatus === "Part Laid"
                                      ? " table-chip-lay-partial"
                                      : ""
                                }`}
                              >
                                {visibleMultiLayPlacementStatus}
                              </span>
                            </div>
                            <div
                              aria-describedby={getGuidedDescribedBy("multi_lay_outcomes")}
                              className={`multi-lay-grid-wrap${
                                guidedEntryVisible && guidedEntry.nextRequiredField === "multi_lay_outcomes"
                                  ? " is-guided-next"
                                  : ""
                              }`}
                            >
                              <CalculatorSectionHeading className="calculator-result-card-heading multi-lay-table-heading" title="Outcome Table" />
                              <table className="data-table multi-lay-planner-grid">
                                <thead>
                                  <tr>
                                    <th>#</th>
                                    <th>Outcome</th>
                                    <th>Exchange</th>
                                    <th>Odds</th>
                                    <th>
                                      <span className="multi-lay-column-label">
                                        {formState.match_strategy === "Multilay-Underlay"
                                          ? "Underlay Stake"
                                          : "Lay Stake"}
                                      </span>
                                    </th>
                                    <th>Liability</th>
                                    <th>Actions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr>
                                    <td>1</td>
                                    <td>
                                      <label className="field-control">
                                        <span className="sr-only">Outcome 1 name</span>
                                        <input
                                          placeholder="Outcome 1 name"
                                          onChange={(event) =>
                                            updatePrimaryMultiLayOutcomeLabel(event.target.value)
                                          }
                                          maxLength={20}
                                          value={multiLayOutcome1Label}
                                        />
                                      </label>
                                    </td>
                                    <td>
                                      <label className={`${getGuidedFieldClass("exchange")} multi-lay-branch-exchange`}>
                                        <span className="sr-only">Outcome 1 exchange</span>
                                        <select
                                          aria-describedby={getGuidedDescribedBy("exchange")}
                                          onChange={(event) =>
                                            updateMultiLayPlacementField("outcome1", "placedExchange", event.target.value)
                                          }
                                          value={multiLayPrimaryPlacement.placedExchange || formState.exchange_name}
                                        >
                                          <option value="">Select exchange</option>
                                          {exchangeOptions.map((option) => (
                                            <option key={option} value={option}>
                                              {option}
                                            </option>
                                          ))}
                                        </select>
                                      </label>
                                    </td>
                                    <td>
                                      <label className="field-control">
                                        <span className="sr-only">Outcome 1 lay odds</span>
                                        <input
	                                      aria-label="Outcome 1 lay odds"
                                          placeholder="Odds for outcome 1"
	                                      aria-describedby={oddsIssueMap.has("lay_odds_1") ? "sportsbook-multi-lay-primary-odds-error" : undefined}
                                          aria-invalid={
	                                            oddsIssueMap.has("lay_odds_1") ||
	                                            (calculatorUnlocked && parseSportsbookOddsInput(formState.lay_odds_1) === null)
                                          }
	                                      inputMode="decimal"
                                          onChange={(event) =>
                                            setFormState((current) => ({
                                              ...current,
                                              lay_odds_1: event.target.value,
                                            }))
                                          }
                                          value={formState.lay_odds_1}
                                        />
	                                    {oddsIssueMap.has("lay_odds_1") ? (
	                                      <span className="field-validation-text" id="sportsbook-multi-lay-primary-odds-error" role="alert">
	                                        {oddsIssueMap.get("lay_odds_1")}
	                                      </span>
	                                    ) : null}
                                      </label>
                                    </td>
                                    <td>
                                      <div className="multi-lay-stake-cell">
                                        {multiLayPrimaryPartialOpen ? (
                                          <div className="multi-lay-partial-edit">
                                            <label className="field-control multi-lay-partial-input">
                                              <span className="sr-only">Outcome 1 currently matched lay stake</span>
                                              <input
                                                inputMode="decimal"
                                                onChange={(event) => {
                                                  updateMultiLayPlacementField(
                                                    "outcome1",
                                                    "placedMatchedStake",
                                                    event.target.value
                                                  );
                                                  updateMultiLayPlacementField(
                                                    "outcome1",
                                                    "placementState",
                                                    parseNumericInput(event.target.value) !== null ? "placed" : "pending"
                                                  );
                                                }}
                                                value={multiLayPrimaryPlacement.placedMatchedStake}
                                              />
                                            </label>
                                            <button
                                              aria-label="Reset outcome 1 partial lay to calculated stake"
                                              className="icon-button multi-lay-partial-reset"
                                              onClick={() => resetMultiLayPartialEntry("outcome1", multiLayPrimaryEffectiveStake)}
                                              title="Reset partial lay"
                                              type="button"
                                            >
                                              <span aria-hidden="true" className="material-symbols-outlined">
                                                restart_alt
                                              </span>
                                            </button>
                                          </div>
                                        ) : (
                                          renderNeutralPreviewFinancialValue(multiLayPrimaryEffectiveStake)
                                        )}
                                        <label className="multi-lay-partial-control">
                                          <input
                                            checked={multiLayPrimaryPartialOpen}
                                            onChange={(event) => {
                                              setMultiLayPartialEntry(
                                                "outcome1",
                                                event.target.checked,
                                                multiLayPrimaryEffectiveStake
                                              );
                                            }}
                                            type="checkbox"
                                          />
                                          <span>Partial</span>
                                        </label>
                                      </div>
                                    </td>
                                    <td>
                                      {renderNeutralPreviewFinancialValue(multiLayPrimaryLeg?.liability)}
                                    </td>
                                    <td>
                                      <div className="multi-lay-row-actions">
                                        <button
                                          aria-label="Copy lay for outcome 1 and mark placed"
                                          className="icon-button multi-lay-action-button"
                                          disabled={!multiLayPrimaryLeg}
                                          onClick={() => {
                                            if (multiLayPrimaryLeg) {
                                              void copyMultiLayStake(multiLayPrimaryLeg);
                                            }
                                          }}
                                          title="Copy lay and mark placed"
                                          type="button"
                                        >
                                          <span aria-hidden="true" className="material-symbols-outlined">
                                            copy_all
                                          </span>
                                        </button>
                                        <span aria-hidden="true" className="multi-lay-action-placeholder" />
                                      </div>
                                    </td>
                                  </tr>
                                  {multiLayOutcomes.map((outcome, index) => {
                                    const leg = multiLayPlannerSummary?.legs.find((entry) => entry.key === outcome.id);
                                    const effectiveStake = leg
                                      ? getEffectiveMultiLayStakeForLeg(formState.match_strategy, leg)
                                      : undefined;
                                    const partialEntryOpen = isMultiLayPartialEntryOpen(
                                      outcome.id,
                                      outcome.placedMatchedStake || "",
                                      effectiveStake
                                    );
                                    return (
                                      <tr key={outcome.id}>
                                        <td>{index + 2}</td>
                                        <td>
                                          <label className="field-control">
                                            <span className="sr-only">{`Outcome ${index + 2} name`}</span>
                                            <input
                                              placeholder={`Outcome ${index + 2} name`}
                                              onChange={(event) =>
                                                setMultiLayOutcomes((current) =>
                                                  current.map((entry) =>
                                                    entry.id === outcome.id
                                                      ? {
                                                          ...entry,
                                                          label: sanitizeMultiLayOutcomeLabel(event.target.value),
                                                        }
                                                      : entry
                                                  )
                                                )
                                              }
                                              maxLength={20}
                                              value={outcome.label}
                                            />
                                          </label>
                                        </td>
                                        <td>
                                          <label className={`${getGuidedFieldClass("exchange")} multi-lay-branch-exchange`}>
                                            <span className="sr-only">{`Outcome ${index + 2} exchange`}</span>
                                            <select
                                              aria-describedby={getGuidedDescribedBy("exchange")}
                                              onChange={(event) =>
                                                setMultiLayOutcomes((current) =>
                                                  current.map((entry) =>
                                                    entry.id === outcome.id
                                                      ? { ...entry, placedExchange: event.target.value }
                                                      : entry
                                                  )
                                                )
                                              }
                                              value={outcome.placedExchange || formState.exchange_name}
                                            >
                                              <option value="">Select exchange</option>
                                              {exchangeOptions.map((option) => (
                                                <option key={option} value={option}>
                                                  {option}
                                                </option>
                                              ))}
                                            </select>
                                          </label>
                                        </td>
                                        <td>
                                          <label className="field-control">
                                            <span className="sr-only">{`Outcome ${index + 2} lay odds`}</span>
                                            <input
	                                          aria-label={`Outcome ${index + 2} lay odds`}
                                              placeholder={`Odds for outcome ${index + 2}`}
	                                          aria-describedby={oddsIssueMap.has(`multi_lay_${outcome.id}_odds`) ? `sportsbook-multi-lay-odds-error-${index}` : undefined}
                                              aria-invalid={
	                                                oddsIssueMap.has(`multi_lay_${outcome.id}_odds`) ||
	                                                (calculatorUnlocked &&
	                                                  missingCalculatorFields.includes("Outcome 2 lay odds") &&
	                                                  index === 0 &&
	                                                  parseSportsbookOddsInput(outcome.layOdds) === null)
                                              }
	                                          inputMode="decimal"
                                              onChange={(event) =>
                                                setMultiLayOutcomes((current) =>
                                                  current.map((entry) =>
                                                    entry.id === outcome.id
                                                      ? { ...entry, layOdds: event.target.value }
                                                      : entry
                                                  )
                                                )
                                              }
	                                        value={outcome.layOdds}
	                                      />
	                                      {oddsIssueMap.has(`multi_lay_${outcome.id}_odds`) ? (
	                                        <span className="field-validation-text" id={`sportsbook-multi-lay-odds-error-${index}`} role="alert">
	                                          {oddsIssueMap.get(`multi_lay_${outcome.id}_odds`)}
	                                        </span>
	                                      ) : null}
                                        </label>
                                      </td>
                                        <td>
                                          <div className="multi-lay-stake-cell">
                                            {partialEntryOpen ? (
                                              <div className="multi-lay-partial-edit">
                                                <label className="field-control multi-lay-partial-input">
                                                  <span className="sr-only">{`Outcome ${index + 2} currently matched lay stake`}</span>
                                                  <input
                                                    inputMode="decimal"
                                                    onChange={(event) =>
                                                      setMultiLayOutcomes((current) =>
                                                        current.map((entry) =>
                                                          entry.id === outcome.id
                                                            ? {
                                                                ...entry,
                                                                placedMatchedStake: event.target.value,
                                                                placementState:
                                                                  parseNumericInput(event.target.value) !== null
                                                                    ? "placed"
                                                                    : "pending",
                                                              }
                                                            : entry
                                                        )
                                                      )
                                                    }
                                                    value={outcome.placedMatchedStake || ""}
                                                  />
                                                </label>
                                                <button
                                                  aria-label={`Reset ${outcome.label || `outcome ${index + 2}`} partial lay to calculated stake`}
                                                  className="icon-button multi-lay-partial-reset"
                                                  onClick={() => resetMultiLayPartialEntry(outcome.id, effectiveStake)}
                                                  title="Reset partial lay"
                                                  type="button"
                                                >
                                                  <span aria-hidden="true" className="material-symbols-outlined">
                                                    restart_alt
                                                  </span>
                                                </button>
                                              </div>
                                            ) : (
                                              renderNeutralPreviewFinancialValue(effectiveStake)
                                            )}
                                            <label className="multi-lay-partial-control">
                                              <input
                                                checked={partialEntryOpen}
                                                onChange={(event) =>
                                                  setMultiLayPartialEntry(
                                                    outcome.id,
                                                    event.target.checked,
                                                    effectiveStake
                                                  )
                                                }
                                                type="checkbox"
                                              />
                                              <span>Partial</span>
                                            </label>
                                          </div>
                                        </td>
                                        <td>{renderNeutralPreviewFinancialValue(leg?.liability)}</td>
                                        <td>
                                          <div className="multi-lay-row-actions">
                                            <button
                                              aria-label={`Copy lay for ${outcome.label || `outcome ${index + 2}`} and mark placed`}
                                              className="icon-button multi-lay-action-button"
                                              disabled={!leg}
                                              onClick={() => {
                                                if (leg) {
                                                  void copyMultiLayStake(leg);
                                                }
                                              }}
                                              title="Copy lay and mark placed"
                                              type="button"
                                            >
                                              <span aria-hidden="true" className="material-symbols-outlined">
                                                copy_all
                                              </span>
                                            </button>
                                            {index >= 1 ? (
                                              <button
                                                aria-label={`Remove ${outcome.label || `outcome ${index + 2}`}`}
                                                className="icon-button icon-button-destructive multi-lay-action-button"
                                                onClick={() => removeMultiLayOutcome(outcome.id)}
                                                title="Remove outcome"
                                                type="button"
                                              >
                                                <span aria-hidden="true" className="material-symbols-outlined">
                                                  delete
                                                </span>
                                              </button>
                                            ) : (
                                              <span aria-hidden="true" className="multi-lay-action-placeholder" />
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                            <div className="tracker-nav multi-lay-add-row">
                              <button className="button-link" onClick={addMultiLayOutcome} type="button">
                                Add outcome
                              </button>
                            </div>
                          </div>
                          {multiLayPlannerSummary ? (
                            <div className="stack">
                              <div className="multi-lay-grid-wrap">
                                <CalculatorSectionHeading className="calculator-result-card-heading multi-lay-table-heading" title="Result Table" />
                                <table className="data-table multi-lay-results-grid">
                                  <thead>
                                    <tr>
                                      <th>Outcome</th>
                                      <th>Bookmaker</th>
                                      {multiLayPlannerSummary.legs.map((leg) => (
                                        <th key={`branch-${leg.key}`}>{leg.label}</th>
                                      ))}
                                      <th>Profit</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {multiLayResultsGridRows.map((row) => (
                                      <tr key={row.key}>
                                        <td>{row.outcomeLabel}</td>
                                        <td>{renderPreviewFinancialValue(row.bookmakerValue)}</td>
                                        {multiLayPlannerSummary.legs.map((leg) => (
                                          <td key={`${row.key}-${leg.key}`}>
                                            {renderPreviewFinancialValue(row.branchValues[leg.key])}
                                          </td>
                                        ))}
                                        <td>{renderPreviewFinancialValue(row.profit)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                  <tfoot>
                                    <tr>
                                      <td colSpan={multiLayPlannerSummary.legs.length + 3}>
                                        <span className="multi-lay-heading-values">
                                          Liability {renderNeutralPreviewFinancialValue(multiLayPlannerSummary.totalLiability)}
                                          <span aria-hidden="true"> · </span>
                                          Current {renderPreviewFinancialValue(multiLayPlannerSummary.currentValue)}
                                        </span>
                                      </td>
                                    </tr>
                                  </tfoot>
                                </table>
                              </div>
                            </div>
                          ) : (
                            <p className="lede">{calculatorGuidance}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  </SportsbookAdvancedCalculatorOptions></>)}
                </div>
                </>}
              </fieldset>
            </EditorSection>
            </LedgerEditorTabPanel>

            {showsPlacementSection ? (
              <LedgerEditorTabPanel activeTabId={displayEditorTabId} tabId="placement">
              <EditorSection visualV2={visualV2} labFieldset={visualV2}
                collapsible={false}
                headerAside={
                  renderEditorSectionAside()
                }
                invalid={
                  betSetupValidationActive &&
                  placementPlanRequired &&
                  missingPlacementFields.length > 0
                }
                title="Placement"
              >
                <fieldset className="section-fieldset" disabled={isSettledReadOnly}>
                  {visualV2 ? <div className="stack" data-pd-id="sportsbook.workbench.placement-controls">
                    <p>Record external Back and Lay placement separately. Planned amounts do not confirm an actual stake.</p>
                    <div className={labStyles.fieldPair}>
                      <label className="field-control"><span>Back placement</span><input readOnly value={backPlacementConfirmed ? "Confirmed externally" : "Not recorded"} /></label>
                      <label className="field-control"><span>Lay placement</span><input readOnly value={layFullyConfirmed ? "Fully matched" : layPartiallyConfirmed ? "Partially matched" : "Not recorded"} /></label>
                      <label className="field-control"><span>Actual back stake</span><input readOnly value={recordedBackStake} placeholder="Not recorded" /></label>
                      <label className="field-control"><span>Actual matched lay stake</span><input readOnly value={recordedLayStake} placeholder="Not recorded" /></label>
                    </div>
                    {!usesV2MultiLayPlanning && !isNoLayStrategy && !layFullyConfirmed ? <label className="field-control"><span>Matched Lay amount to confirm</span><input aria-label="Matched Lay amount to confirm" inputMode="decimal" onChange={event => setMatchedLayConfirmationDraft(event.target.value)} placeholder="Enter exact matched amount" value={matchedLayConfirmationDraft} /></label> : null}
                    <div className="review-chip-row" role="group" aria-label="External placement confirmations">
                      <button className={labStyles.secondaryButton} disabled={!backPlacementReady || backPlacementConfirmed} onClick={() => applyPlacementAction("back-placed")} type="button">Confirm external Back</button>
                      {!usesV2MultiLayPlanning && !isNoLayStrategy ? <button className={labStyles.secondaryButton} disabled={!layPlacementReady || layFullyConfirmed || !matchedLayConfirmationDraft.trim()} onClick={() => addPartialLayLeg({ isFinal: false, matchedStake: matchedLayConfirmationDraft })} type="button">Confirm external Lay · £{matchedLayConfirmationDraft || "—"}</button> : null}
                    </div>
                    <p>Back: {backPlacementConfirmed ? "Confirmed" : "Not recorded"} · Lay: {layFullyConfirmed ? "Confirmed" : layPartiallyConfirmed ? "Partially matched" : "Not recorded"}</p>
                  </div> : null}
                  {usesMultiLayStrategy ? (
                    <div
                      aria-describedby={getGuidedDescribedBy("multi_lay_placements")}
                      className={`multi-lay-grid-wrap${
                        guidedEntryVisible && guidedEntry.nextRequiredField === "multi_lay_placements"
                          ? " is-guided-next"
                          : ""
                      }`}
                    >
                      <table className="data-table multi-lay-placement-grid">
                        <thead>
                          <tr>
                            <th>Outcome</th>
                            <th>Exchange</th>
                            <th>Lay Odds</th>
                            <th>Matched Stake</th>
                            <th>State</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
	                          {multiLayPlacementRows.map((row, placementIndex) => (
                            <tr key={`placement-${row.key}`}>
                              <td>{row.label}</td>
                              <td>
                                <label className="field-control">
                                  <span className="sr-only">{`${row.label} exchange`}</span>
                                  <select
                                    onChange={(event) =>
                                      updateMultiLayPlacementField(row.key, "placedExchange", event.target.value)
                                    }
                                    value={row.placedExchange}
                                  >
                                    <option value="">Select exchange</option>
                                    {exchangeOptions.map((option) => (
                                      <option key={option} value={option}>
                                        {option}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </td>
                              <td>
                                <label className="field-control">
                                  <span className="sr-only">{`${row.label} placed lay odds`}</span>
                                  <input
	                                aria-label={`${row.label} placed lay odds`}
	                                aria-describedby={oddsIssueMap.has(row.key === "outcome1" ? "multi_lay_primary_placed_odds" : `multi_lay_${row.key}_placed_odds`) ? `sportsbook-multi-lay-placed-odds-error-${placementIndex}` : undefined}
	                                aria-invalid={oddsIssueMap.has(row.key === "outcome1" ? "multi_lay_primary_placed_odds" : `multi_lay_${row.key}_placed_odds`)}
	                                inputMode="decimal"
                                    onChange={(event) =>
                                      updateMultiLayPlacementField(row.key, "placedLayOdds", event.target.value)
                                    }
                                    value={row.placedLayOdds}
                                  />
	                                {oddsIssueMap.has(row.key === "outcome1" ? "multi_lay_primary_placed_odds" : `multi_lay_${row.key}_placed_odds`) ? (
	                                  <span className="field-validation-text" id={`sportsbook-multi-lay-placed-odds-error-${placementIndex}`} role="alert">
	                                    {oddsIssueMap.get(row.key === "outcome1" ? "multi_lay_primary_placed_odds" : `multi_lay_${row.key}_placed_odds`)}
	                                  </span>
	                                ) : null}
                                </label>
                              </td>
                              <td>
                                <label className="field-control">
                                  <span className="sr-only">{`${row.label} matched stake`}</span>
                                  <input
                                    onChange={(event) => {
                                      updateMultiLayPlacementField(row.key, "placedMatchedStake", event.target.value);
                                      updateMultiLayPlacementField(
                                        row.key,
                                        "placementState",
                                        parseNumericInput(event.target.value) !== null ? "placed" : "pending"
                                      );
                                    }}
                                    value={row.placedMatchedStake}
                                  />
                                </label>
                              </td>
                              <td>{row.placementState === "placed" ? "Placed" : "Pending"}</td>
                              <td>
                                <button
                                  className="button-link"
                                  onClick={() => void removeMultiLayPlacement(row.key)}
                                  type="button"
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (!visualV2 || !shouldShowLayPlacementLegDetails) ? (
                    <div className="form-grid">
                      <label className="field-control">
                        <span>Lay matched stake 1</span>
                        <input
                          aria-label="Lay matched stake 1"
                          aria-invalid={Boolean(financialInputErrors.lay_matched_stake_1)}
                          aria-describedby={financialInputErrors.lay_matched_stake_1 ? "sportsbook-money-lay_matched_stake_1-error" : undefined}
                          onChange={(event) =>
                            setFormState((current) => ({
                              ...current,
                              lay_matched_stake_1: event.target.value,
                            }))
                          }
                          value={formState.lay_matched_stake_1}
                        />
                        {financialInputError("lay_matched_stake_1")}
                      </label>
                    </div>
                  ) : null}
                </fieldset>
                {visualV2 ? <DesignBetWorkbenchPlacementDetails
                  fields={<div className={labStyles.fieldPair}>
                    <label className="field-control"><span>Recommended Lay Stake · plan</span><input readOnly value={activeLayPlan?.reviewed_planned_lay_stake ?? (formState.match_strategy === "Standard" ? selectedSportsbookRow?.reference_lay_stake_standard : null) ?? ""} placeholder="Not recorded" />{!activeLayPlan?.reviewed_planned_lay_stake ? <small>Calculator reference, not external placement evidence.</small> : null}</label>
                    <label className="field-control"><span>Lay Stake</span><input readOnly value={formState.requested_lay_stake ?? ""} placeholder="Not recorded" /></label>
                    <label className="field-control"><span>Matched so far</span><input readOnly value={partialLayLegs.length ? formState.lay_matched_stake_1 : ""} placeholder="Not recorded" /></label>
                    <label className="field-control"><span>Actual lay amount</span><input aria-label="Actual lay amount" aria-invalid={Boolean(financialInputErrors.lay_actual)} disabled={isSettledReadOnly} inputMode="decimal" onChange={event => updateDecimalFormField("lay_actual", event.target.value)} placeholder="Not recorded" value={formState.lay_actual} />{financialInputError("lay_actual")}</label>
                  </div>}
                  legs={<fieldset className="section-fieldset" disabled={isSettledReadOnly}><div ref={setPlacementPortalTarget}>{partialLayLegs.length === 0 && !usesMultiLayStrategy ? <p>No recorded Lay legs.</p> : null}</div></fieldset>}
                  followUp={<div ref={setReminderPortalTarget}>{!(selectedSportsbookRow && (selectedSportsbookRow.lay_status === "Part Laid" || selectedSportsbookRow.partial_lay_reminder_state === "Active")) ? <p>No follow-up reminder recorded.</p> : null}</div>}
                  reversal={<div className={labStyles.placementReversalActions}>
                    <div className={labStyles.placementReversalAction}>
                      {layPlacementConfirmed && !pendingLayPlacementRevert ? <button className={labStyles.secondaryButton} disabled={isSettledReadOnly} onClick={requestRevertLayPlacement} type="button">Review Lay reversal</button> : null}
                      {pendingLayPlacementRevert ? <><p>Remove the recorded Lay placement?</p><button className={labStyles.dangerButton} disabled={isSettledReadOnly} onClick={revertLayPlacement} type="button">Remove Lay</button><button className={labStyles.secondaryButton} onClick={() => setPendingLayPlacementRevert(false)} type="button">Cancel reversal</button></> : null}
                      {!layPlacementConfirmed ? <p>No Lay confirmation to reverse.</p> : null}
                    </div>
                    <div className={labStyles.placementReversalAction}>
                      {backPlacementConfirmed && !pendingBackPlacementRevert ? <button className={labStyles.secondaryButton} disabled={isSettledReadOnly} onClick={requestRevertBackPlacement} type="button">Review Back reversal</button> : null}
                      {pendingBackPlacementRevert ? <><p>Remove the recorded Back confirmation?</p><button className={labStyles.dangerButton} disabled={isSettledReadOnly} onClick={revertBackPlacement} type="button">Remove Back Placement</button><button className={labStyles.secondaryButton} onClick={() => setPendingBackPlacementRevert(false)} type="button">Cancel reversal</button></> : null}
                      {!backPlacementConfirmed ? <p>No Back confirmation to reverse.</p> : null}
                    </div>
                  </div>}
                /> : null}
                {selectedSportsbookRow &&
                (selectedSportsbookRow.lay_status === "Part Laid" ||
                  selectedSportsbookRow.partial_lay_reminder_state === "Active") ? renderPlacementReminder(
                  <section
                    aria-label="Partial-lay follow-up reminder"
                    className={visualV2 ? labStyles.placementReminderContent : "stack"}
                    data-pd-id="sportsbook.partial-lay-reminder.summary"
                  >
                    <div className="section-heading-row">
                      {visualV2 ? <strong className={labStyles.placementCardHeading}>Follow-up reminder</strong> : <span className="eyebrow">Lay follow-up</span>}
                      {!visualV2 ? <span
                        className={`table-chip${
                          selectedSportsbookRow.partial_lay_reminder_state === "Active"
                            ? " table-chip-lay-partial"
                            : ""
                        }`}
                      >
                        {selectedSportsbookRow.partial_lay_reminder_state}
                      </span> : null}
                    </div>
                    {visualV2 ? <>
                      <p>{selectedSportsbookRow.partial_lay_reminder_state === "Active" ? `Recheck due ${formatEditorSettlesDate(selectedSportsbookRow.partial_lay_reminder_due_at)}` : selectedSportsbookRow.partial_lay_reminder_state === "Not Set" ? "Not set" : selectedSportsbookRow.partial_lay_reminder_state}</p>
                      {selectedSportsbookRow.partial_lay_reminder_state === "Active" && selectedSportsbookRow.partial_lay_reminder_reason ? <p>{selectedSportsbookRow.partial_lay_reminder_reason}</p> : null}
                    </> : selectedSportsbookRow.partial_lay_reminder_state === "Active" ? (
                      <div className="summary-list">
                        <p className="lede">
                          <span className="summary-label">Due</span>
                          <strong>
                            {formatEditorSettlesDate(
                              selectedSportsbookRow.partial_lay_reminder_due_at
                            )}
                          </strong>
                        </p>
                        <p className="lede">
                          <span className="summary-label">Reason</span>
                          <span>{selectedSportsbookRow.partial_lay_reminder_reason}</span>
                        </p>
                      </div>
                    ) : null}
                    <div className="tracker-nav">
                      <button
                        aria-label={
                          selectedSportsbookRow.partial_lay_reminder_state === "Active"
                            ? "Review partial-lay reminder"
                            : selectedSportsbookRow.partial_lay_reminder_state === "Not Set"
                              ? "Set partial-lay reminder"
                              : "Set new partial-lay reminder"
                        }
                        className={visualV2 ? `${labStyles.secondaryButton} ${labStyles.placementReminderButton}` : "button-link icon-text-action"}
                        data-pd-id="sportsbook.partial-lay-reminder.open"
                        onClick={() => openPartialLayReminderEditor(selectedSportsbookRow)}
                        type="button"
                      >
                        {!visualV2 ? <span aria-hidden="true" className="material-symbols-outlined">
                          {selectedSportsbookRow.partial_lay_reminder_state === "Active"
                            ? "notifications_active"
                            : "notification_add"}
                        </span> : null}
                        {selectedSportsbookRow.partial_lay_reminder_state === "Active"
                          ? "Review Reminder"
                          : selectedSportsbookRow.partial_lay_reminder_state === "Not Set"
                            ? "Set Reminder"
                            : "Set New Reminder"}
                      </button>
                    </div>
                    {partialLayReminderEditorState?.rowId ===
                    selectedSportsbookRow.sportsbook_bet_id ? (
                      <div
                        aria-label="Partial-lay reminder controls"
                        className="stack partial-lay-reminder-editor"
                        data-pd-id="sportsbook.partial-lay-reminder.inline-editor"
                      >
                        <div className="form-grid">
                          <label className="field-control">
                            <span>Recheck due</span>
                            <input
                              data-pd-id="sportsbook.partial-lay-reminder.due"
                              disabled={isPartialLayReminderSaving}
                              onChange={(event) =>
                                setPartialLayReminderEditorState((current) =>
                                  current ? { ...current, due_at: event.target.value } : current
                                )
                              }
                              type="datetime-local"
                              value={partialLayReminderEditorState.due_at}
                            />
                          </label>
                          <label className="field-control">
                            <span>Reason (optional)</span>
                            <input
                              data-pd-id="sportsbook.partial-lay-reminder.reason"
                              disabled={isPartialLayReminderSaving}
                              onChange={(event) =>
                                setPartialLayReminderEditorState((current) =>
                                  current ? { ...current, reason: event.target.value } : current
                                )
                              }
                              value={partialLayReminderEditorState.reason}
                            />
                          </label>
                          {partialLayReminderEditorState.wasActive ? (
                            <label className="field-control field-span-2">
                              <span>Resolution or dismissal note</span>
                              <textarea
                                data-pd-id="sportsbook.partial-lay-reminder.resolution-note"
                                disabled={isPartialLayReminderSaving}
                                onChange={(event) =>
                                  setPartialLayReminderEditorState((current) =>
                                    current
                                      ? { ...current, resolution_note: event.target.value }
                                      : current
                                  )
                                }
                                rows={3}
                                value={partialLayReminderEditorState.resolution_note}
                              />
                            </label>
                          ) : null}
                        </div>
                        <div className="tracker-nav">
                          <button
                            className="button-link"
                            disabled={isPartialLayReminderSaving}
                            onClick={() => setPartialLayReminderEditorState(null)}
                            type="button"
                          >
                            Close
                          </button>
                          {partialLayReminderEditorState.wasActive ? (
                            <>
                              <button
                                className="review-chip review-chip-danger tracker-nav-right-action"
                                disabled={
                                  isPartialLayReminderSaving ||
                                  !partialLayReminderEditorState.resolution_note.trim()
                                }
                                onClick={() => void submitPartialLayReminder("Dismissed")}
                                type="button"
                              >
                                Dismiss
                              </button>
                              <button
                                className="modal-primary-button"
                                disabled={
                                  isPartialLayReminderSaving ||
                                  !partialLayReminderEditorState.resolution_note.trim()
                                }
                                onClick={() => void submitPartialLayReminder("Resolved")}
                                type="button"
                              >
                                Resolve
                              </button>
                            </>
                          ) : (
                            <button
                              className="modal-primary-button tracker-nav-right-action"
                              disabled={
                                isPartialLayReminderSaving ||
                                !partialLayReminderEditorState.due_at.trim()
                              }
                              onClick={() => void submitPartialLayReminder("Active")}
                              type="button"
                            >
                              {selectedSportsbookRow.partial_lay_reminder_state === "Not Set"
                                ? "Save Reminder"
                                : "Save New Reminder"}
                            </button>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </section>
                ) : null}
              </EditorSection>
              </LedgerEditorTabPanel>
            ) : null}

            <LedgerEditorTabPanel activeTabId={displayEditorTabId} tabId="settlement">
            <EditorSection visualV2={visualV2} labFieldset={visualV2}
              collapsible={false}
              defaultOpen={Boolean(selectedId)}
              headerAside={renderEditorSectionAside()}
              key={selectedId ?? "sportsbook-settlement-new"}
              title={visualV2 ? "Finish / Review" : "Settlement"}
            >
                {visualV2 && isSettledBet ? <DesignBetWorkbenchProtectedNotice /> : null}
              <fieldset className="section-fieldset" disabled={isSettledReadOnly}>
                <div className="form-grid">
                  <SportsbookFinishCoreFields visualV2={visualV2}>
                  <label className="field-control">
                    <span>Status</span>
                    <select
                      onChange={(event) =>
                        void applyDropdownChange(
                          (current) => applyStatusDefaults(current, event.target.value),
                          "Status change"
                        )
                      }
                      value={formState.status}
                    >
                      {sportsbookStatusOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className={`field-control ${visualV2 ? labStyles.settlesField : ""}`} {...getGuidedFieldData("settlement")}>
                    <label htmlFor="sportsbook-workbench-settles">Settles</label>
                    <div className={visualV2 ? labStyles.settlesRow : "tracker-nav"}>
                    <input id="sportsbook-workbench-settles"
                      aria-invalid={betSetupValidationActive && missingPlacementFields.includes("Settles")}
                      onChange={(event) =>
                        setFormState((current) => ({
                          ...current,
                          date_settled: event.target.value,
                        }))
                      }
                      type="datetime-local"
                      value={formState.date_settled}
                    />
                    {formState.fixture_type === "Football" ? (
                      <>
                        <button
                          className={visualV2 ? labStyles.secondaryButton : "button-link"}
                          disabled={!canUseFootballSettlesAssist || footballSettlesAssistUsed}
                          onClick={applyFootballSettlesAssist}
                          type="button"
                        >
                          +90m Football
                        </button>
                        {footballSettlesAssistUsed ? (
                          <button
                            className="button-link"
                            onClick={resetFootballSettlesAssist}
                            type="button"
                          >
                            Reset
                          </button>
                        ) : null}
                        {footballSettlesAssistUsed ? (
                          <span className="table-chip">Football +90m Applied</span>
                        ) : null}
                      </>
                    ) : null}
                    </div>
                  </div>
                  <label className="field-control">
                    <span>Result</span>
                    <select
                      onChange={(event) =>
                        void applyDropdownChange(
                          (current) => applyResultDefaults(current, event.target.value),
                          "Result change"
                        )
                      }
                      value={formState.result}
                    >
                      {resultOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  </SportsbookFinishCoreFields>
                  {isConditionalCashbackOffer ? (
                    <>
                      <label className="field-control">
                        <span>Actual receipt amount</span>
                        <input
                          aria-label="Actual cashback receipt amount"
                          aria-describedby={financialInputErrors.actual_receipt_amount ? "sportsbook-money-actual_receipt_amount-error" : undefined}
                          aria-invalid={Boolean(financialInputErrors.actual_receipt_amount)}
                          inputMode="decimal"
                          onChange={(event) => updateConditionalBenefitField("actual_receipt_amount", event.target.value)}
                          value={conditionalBenefitDraft.actual_receipt_amount}
                        />
                        {financialInputError("actual_receipt_amount")}
                        <small>
                          {conditionalBenefitDraft.refund_kind === "cash"
                            ? "Confirmed cash only; this is added once when the cashback result is selected."
                            : "Promotional credit only; later Free Bet profit is reported by its linked row."}
                        </small>
                      </label>
                      <label className="field-control">
                        <span>Receipt reference</span>
                        <input
                          aria-label="Cashback receipt reference"
                          aria-describedby={financialInputErrors.receipt_identity ? "sportsbook-money-receipt_identity-error" : undefined}
                          aria-invalid={Boolean(financialInputErrors.receipt_identity)}
                          onChange={(event) => updateConditionalBenefitField("receipt_identity", event.target.value)}
                          value={conditionalBenefitDraft.receipt_identity}
                        />
                        {financialInputError("receipt_identity")}
                      </label>
                      <label className="field-control">
                        <span>Receipt date</span>
                        <input
                          aria-label="Cashback receipt date"
                          aria-describedby={financialInputErrors.receipt_date ? "sportsbook-money-receipt_date-error" : undefined}
                          aria-invalid={Boolean(financialInputErrors.receipt_date)}
                          onChange={(event) => updateConditionalBenefitField("receipt_date", event.target.value)}
                          type="date"
                          value={conditionalBenefitDraft.receipt_date}
                        />
                        {financialInputError("receipt_date")}
                      </label>
                      {conditionalBenefitDraft.refund_kind === "free_bet" ? (
                        <label className="field-control">
                          <span>Linked awarded Free Bet</span>
                          <select
                            aria-label="Linked awarded Free Bet"
                            aria-describedby={financialInputErrors.linked_awarded_credit_id ? "sportsbook-money-linked_awarded_credit_id-error" : undefined}
                            aria-invalid={Boolean(financialInputErrors.linked_awarded_credit_id)}
                            onChange={(event) => updateConditionalBenefitField("linked_awarded_credit_id", event.target.value)}
                            value={conditionalBenefitDraft.linked_awarded_credit_id}
                          >
                            <option value="">Select awarded credit</option>
                            {linkedFreeBetRows.map((row) => (
                              <option key={row.free_bet_id} value={row.free_bet_id}>
                                {row.offer_text || row.event_name} · £{row.free_bet_value}
                              </option>
                            ))}
                          </select>
                          {financialInputError("linked_awarded_credit_id")}
                        </label>
                      ) : null}
                    </>
                  ) : null}
                  {!visualV2 && quickSettlementOptions.length > 0 ? (
                    <div
                      aria-label="Quick settlement outcomes"
                      className="settlement-quick-actions field-span-2"
                      role="group"
                    >
                      {quickSettlementOptions.map((option) => (
                        <button
                          className={`review-chip settlement-quick-action${
                            formState.result === option.value ? " is-active" : ""
                          }`}
                          key={option.value}
                          onClick={() =>
                            void applyDropdownChange(
                              (current) => applyResultDefaults(current, option.value),
                              "Settlement quick action"
                            )
                          }
                          type="button"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {settledEditEnabled &&
                  hasSettledFinancialCorrection(formState, pristineFormState) ? (
                    <label className="field-control field-span-2">
                      <span>Correction reason</span>
                      <textarea
                        aria-describedby="sportsbook-correction-reason-help"
                        aria-required="true"
                        data-pd-id="sportsbook.settlement.correction-reason"
                        onChange={(event) =>
                          setFormState((current) => ({
                            ...current,
                            correction_reason: event.target.value,
                          }))
                        }
                        rows={2}
                        value={formState.correction_reason ?? ""}
                      />
                      <small id="sportsbook-correction-reason-help">
                        Recorded with the original and corrected financial values in History.
                      </small>
                    </label>
                  ) : null}
                  {isPreviewReady && activePreviewCalculation && (!visualV2 || settlementHasFinalOutcome || usesMultiLayStrategy || Boolean(activePreviewCalculation.multi_lay_actual)) ? (
                    <DesignFinancialOutcomeSurface
                      aria-label={
                        settlementHasFinalOutcome
                          ? "Final settlement value"
                          : "Potential settlement outcomes"
                      }
                      enabled={visualV2}
                      className={`settlement-outcome-panel field-span-2${
                        settlementHasFinalOutcome ? " settlement-outcome-panel-final" : ""
                      }`}
                      data-pd-id="sportsbook.settlement.outcomes"
                    >
                      {settlementHasFinalOutcome ? (
                        <><div className="settlement-outcome-primary"><span className="eyebrow">Final value</span><strong>{renderPreviewFinancialValue(settlementPrimaryValue)}</strong></div><div className="settlement-outcome-status"><span className="summary-label">Outcome</span><strong>{formState.result}</strong></div></>
                      ) : activePreviewCalculation.multi_lay_actual ? (
                        <CalculatorOutcomes inspectionId="sportsbook.calculator.actual-outcomes" rows={activePreviewCalculation.multi_lay_actual.scenarios.map(s => ({ ...s, copyableTotal: true }))} />
                      ) : usesMultiLayStrategy && multiLayPlannerSummary ? (
                        <CalculatorOutcomes inspectionId="sportsbook.calculator.outcomes" rows={multiLayResultsGridRows.map((row, index) => ({ key: row.key, label: row.outcomeLabel, tone: index === 0 ? "primary" : "exchange", total: row.profit }))} summary={<span>Current value <CalculatorOutcomeValueDisplay label="Current value" value={settlementPrimaryValue} /></span>} />
                      ) : (
                        <CalculatorOutcomes inspectionId="sportsbook.calculator.outcomes" rows={([
                          { key: "back-wins", label: getScenarioBranchText(scenarioBranchLabels.backWinLabel, formState.result), tone: "positive", total: activePreviewCalculation.scenario_pnl_if_back_wins },
                          { key: "lay-wins", label: getScenarioBranchText(scenarioBranchLabels.layWinLabel, formState.result), tone: "exchange", total: activePreviewCalculation.scenario_pnl_if_lay_wins },
                          ...(scenarioBranchLabels.outcome2Label && activePreviewCalculation.scenario_pnl_if_outcome_2_wins !== null ? [{ key: "outcome-2", label: getScenarioBranchText(scenarioBranchLabels.outcome2Label, formState.result), tone: "warning", total: activePreviewCalculation.scenario_pnl_if_outcome_2_wins }] : []),
                          ...(scenarioBranchLabels.outcome3Label && activePreviewCalculation.scenario_pnl_if_outcome_3_wins !== null ? [{ key: "outcome-3", label: getScenarioBranchText(scenarioBranchLabels.outcome3Label, formState.result), tone: "neutral", total: activePreviewCalculation.scenario_pnl_if_outcome_3_wins }] : []),
                        ] as CalculatorOutcomeScenario[])} summary={<span>Current value <CalculatorOutcomeValueDisplay label="Current value" value={settlementPrimaryValue} /></span>} />
                      )}
                    </DesignFinancialOutcomeSurface>
                  ) : null}
                  {settlementReviewRule ? (
                    <label className="field-control field-span-2">
                      <span>Settlement review</span>
                      <input readOnly value={settlementReviewRule} />
                    </label>
                  ) : null}
                </div>
              </fieldset>
              {visualV2 ? <details className="field-span-2" data-pd-id="sportsbook.workbench.linked-free-bets">
                <summary>Linked Free Bets</summary>
                {!selectedId ? <p>No linked reward is recorded for this unsaved bet.</p>
                  : isLinkedFreeBetsLoading ? <p role="status">Loading linked Free Bets</p>
                  : linkedFreeBetReadError ? <p role="alert">Linked Free Bets are unavailable. <button className={labStyles.linkButton} onClick={() => void loadLinkedFreeBets(selectedId)} type="button">Retry</button></p>
                  : <><p>{linkedFreeBetRows.length === 0 ? "No linked reward is recorded for this bet." : `${linkedFreeBetRows.length} linked Free Bet${linkedFreeBetRows.length === 1 ? "" : "s"} recorded for this bet.`}</p>
                    {linkedFreeBetRows.map(row => <p key={row.free_bet_id}>{row.offer_name || row.offer_text || row.event_name || "Linked Free Bet"} · {row.status}</p>)}
                    {canUseFreeBetBridge ? <button className={labStyles.linkButton} onClick={() => { const record = selectedSportsbookRow; if (record) { openFreeBetBridgeModal(record); activateEditorTab("free_bet"); } }} type="button">{linkedFreeBetRows.length === 0 ? "Create linked Free Bet" : "Review linked Free Bets"}</button> : null}
                  </>}
              </details> : null}
              <fieldset className="section-fieldset" disabled={isSettledReadOnly}>
                <SportsbookAdditionalReviewDetails visualV2={visualV2}>
                  <div className="form-grid">
                    <label className="field-control field-span-2">
                      <span>Manual override value</span>
                      <input
                        aria-label="Manual override value"
                        aria-invalid={Boolean(financialInputErrors.manual_override_value)}
                        aria-describedby={financialInputErrors.manual_override_value ? "sportsbook-money-manual_override_value-error" : undefined}
                        onChange={(event) =>
                          setFormState((current) => ({
                            ...current,
                            manual_override_value: event.target.value,
                          }))
                        }
                        value={formState.manual_override_value}
                      />
                      {financialInputError("manual_override_value")}
                    </label>
                    <label className="field-control field-span-2">
                      <span>Manual override reason</span>
                      <input
                        onChange={(event) =>
                          setFormState((current) => ({
                            ...current,
                            manual_override_reason: event.target.value,
                          }))
                        }
                        value={formState.manual_override_reason}
                      />
                    </label>
                    <label className="field-control field-span-2">
                      <span>Notes</span>
                      <textarea
                        onChange={(event) =>
                          setFormState((current) => ({ ...current, user_notes: event.target.value }))
                        }
                        rows={visualV2 ? 3 : 5}
                        value={formState.user_notes}
                      />
                    </label>
                  </div>
                </SportsbookAdditionalReviewDetails>
              </fieldset>
            </EditorSection>
            {selectedSportsbookRow ? <FinancialHistoryPanel activityId={selectedSportsbookRow.sportsbook_bet_id} ledger="sportsbook" presentation={visualV2 ? "workbench-disclosure" : "panel"} profileId={profileId} /> : null}
            </LedgerEditorTabPanel>
            <LedgerEditorTabPanel activeTabId={displayEditorTabId} tabId="free_bet">
              {visualV2 ? <button className={labStyles.secondaryButton} onClick={() => activateEditorTab("settlement")} type="button">Back to Finish / Review</button> : null}
              <EditorSection visualV2={visualV2}
                collapsible={false}
                defaultOpen
                headerAside={renderEditorSectionAside()}
                key={`${selectedId ?? "sportsbook-free-bet-new"}-bridge`}
                title="Free-Bet Bridge"
              >
                {!canUseFreeBetBridge ? (
                  <div className="empty-state compact-empty-state" data-pd-id="sportsbook.free-bet-bridge.locked">
                    {isFreeBetAwardableRow
                      ? "Save this sportsbook row before creating free-bet award rows."
                      : "This sportsbook workflow does not create a free bet."}
                  </div>
                ) : freeBetBridgeModalState ? (
                  <div
                    className="free-bet-bridge-inline form-grid"
                    data-guided-field="free_bet_bridge"
                    data-pd-id="sportsbook.free-bet-bridge.inline"
                  >
                    <label className="field-control">
                      <span>Bookmaker</span>
                      <select
                        onChange={(event) =>
                          setFreeBetBridgeModalState((current) =>
                            current ? { ...current, bookmaker: event.target.value } : current
                          )
                        }
                        value={freeBetBridgeModalState.bookmaker}
                      >
                        {bookmakerOptions.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-control">
                      <span>{visualV2 ? "Offer Name" : "Campaign tag"}</span>
                      <select
                        onChange={(event) =>
                          setFreeBetBridgeModalState((current) =>
                            current
                              ? {
                                  ...current,
                                  offer_name: event.target.value,
                                  splits: current.splits.map((split, index) =>
                                    index === 0 ? { ...split, offer_name: event.target.value } : split
                                  ),
                                }
                              : current
                          )
                        }
                        value={freeBetBridgeModalState.offer_name}
                      >
                        {freeBetBridgeOfferNameOptions.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-control">
                      <span>Bet type</span>
                      <select
                        onChange={(event) =>
                          setFreeBetBridgeModalState((current) =>
                            current
                              ? {
                                  ...current,
                                  bet_type: event.target.value,
                                  splits: current.splits.map((split, index) =>
                                    index === 0 ? { ...split, bet_type: event.target.value } : split
                                  ),
                                }
                              : current
                          )
                        }
                        value={freeBetBridgeModalState.bet_type}
                      >
                        {freeBetBridgeBetTypeOptions.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-control">
                      <span>Fixture type</span>
                      <select
                        onChange={(event) =>
                          setFreeBetBridgeModalState((current) =>
                            current
                              ? {
                                  ...current,
                                  fixture_type: event.target.value,
                                  splits: current.splits.map((split, index) =>
                                    index === 0 ? { ...split, fixture_type: event.target.value } : split
                                  ),
                                }
                              : current
                          )
                        }
                        value={freeBetBridgeModalState.fixture_type}
                      >
                        {fixtureTypeOptionsResolved.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-control">
                      <span>Status</span>
                      <select
                        onChange={(event) =>
                          setFreeBetBridgeModalState((current) =>
                            current ? { ...current, free_bet_status: event.target.value } : current
                          )
                        }
                        value={freeBetBridgeModalState.free_bet_status}
                      >
                        {freeBetStatusOptions.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-control">
                      <span>Free-bet value</span>
                      <input
                        inputMode="decimal"
                        onChange={(event) =>
                          setFreeBetBridgeModalState((current) =>
                            current
                              ? {
                                  ...current,
                                  free_bet_value: event.target.value,
                                  expected_award_value: event.target.value,
                                  splits: current.splits.map((split, index) =>
                                    index === 0 ? { ...split, free_bet_value: event.target.value } : split
                                  ),
                                }
                              : current
                          )
                        }
                        value={freeBetBridgeModalState.free_bet_value}
                      />
                    </label>
                    <label className="field-control">
                      <span>Expiry</span>
                      <input
                        onChange={(event) =>
                          setFreeBetBridgeModalState((current) =>
                            current
                              ? {
                                  ...current,
                                  expiry_datetime: event.target.value,
                                  splits: current.splits.map((split, index) =>
                                    index === 0 ? { ...split, expiry_datetime: event.target.value } : split
                                  ),
                                }
                              : current
                          )
                        }
                        type="datetime-local"
                        value={freeBetBridgeModalState.expiry_datetime}
                      />
                    </label>
                    <label className="field-control">
                      <span>Retention mode</span>
                      <select
                        onChange={(event) =>
                          setFreeBetBridgeModalState((current) =>
                            current
                              ? {
                                  ...current,
                                  retention_mode: event.target.value,
                                  splits: current.splits.map((split, index) =>
                                    index === 0 ? { ...split, retention_mode: event.target.value } : split
                                  ),
                                }
                              : current
                          )
                        }
                        value={freeBetBridgeModalState.retention_mode}
                      >
                        {freeBetRetentionModeOptions.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-control">
                      <span>Expected award value</span>
                      <input
                        inputMode="decimal"
                        onChange={(event) =>
                          setFreeBetBridgeModalState((current) =>
                            current ? { ...current, expected_award_value: event.target.value } : current
                          )
                        }
                        value={freeBetBridgeModalState.expected_award_value}
                      />
                    </label>
                    <label className="field-control field-span-2">
                      <span>Notes</span>
                      <textarea
                        maxLength={1000}
                        onChange={(event) =>
                          setFreeBetBridgeModalState((current) =>
                            current ? { ...current, user_notes: event.target.value } : current
                          )
                        }
                        rows={3}
                        value={freeBetBridgeModalState.user_notes}
                      />
                    </label>
                    {hasFreeBetBridgeVariance(freeBetBridgeModalState) ? (
                      <label className="field-control field-span-2">
                        <span>Split variance reason</span>
                        <input
                          maxLength={500}
                          onChange={(event) =>
                            setFreeBetBridgeModalState((current) =>
                              current ? { ...current, variance_reason: event.target.value } : current
                            )
                          }
                          placeholder="Example: award split into football and racing free bets"
                          value={freeBetBridgeModalState.variance_reason}
                        />
                      </label>
                    ) : null}
                    <div className="field-span-2 bridge-split-panel stack" data-pd-id="sportsbook.free-bet-bridge.splits">
                      <div className="bridge-split-panel-header">
                        <div className="stack">
                          <strong>Free-bet awards</strong>
                          <span className="field-help">
                            {freeBetBridgeModalState.splits.length} award{freeBetBridgeModalState.splits.length === 1 ? "" : "s"} · Total{" "}
                            {formatCurrencyValue(getFreeBetBridgeSplitTotal(freeBetBridgeModalState.splits))}
                          </span>
                        </div>
                        <div className="bridge-split-panel-actions">
                          <button
                            aria-expanded={freeBetBridgeSplitsExpanded}
                            aria-label={
                              freeBetBridgeSplitsExpanded
                                ? "Collapse free-bet award splits"
                                : "Expand free-bet award splits"
                            }
                            className="button-link compact-action-button"
                            onClick={() => setFreeBetBridgeSplitsExpanded((current) => !current)}
                            type="button"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined">
                              {freeBetBridgeSplitsExpanded ? "expand_less" : "expand_more"}
                            </span>
                            {freeBetBridgeSplitsExpanded ? "Collapse" : "Expand"}
                          </button>
                          <button
                            aria-label="Clear free-bet bridge defaults"
                            className="button-link compact-action-button"
                            onClick={clearFreeBetBridgeDefaults}
                            type="button"
                          >
                            Clear defaults
                          </button>
                          <button
                            aria-label="Add split free bet"
                            className="button-link compact-action-button"
                            onClick={() => {
                              setFreeBetBridgeSplitsExpanded(true);
                              setFreeBetBridgeModalState((current) =>
                                current
                                  ? {
                                      ...current,
                                      splits: [
                                        ...current.splits,
                                        createFreeBetBridgeSplit({
                                          value: "",
                                          offerName: current.offer_name,
                                          betType: current.bet_type,
                                          fixtureType: current.fixture_type,
                                          expiry: current.expiry_datetime,
                                          retentionMode: current.retention_mode,
                                          index: current.splits.length + 1,
                                        }),
                                      ],
                                    }
                                  : current
                              );
                            }}
                            type="button"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined">add</span>
                            Add split
                          </button>
                        </div>
                      </div>
                      {freeBetBridgeSplitsExpanded ? (
                      <div className="bridge-split-list">
                        {freeBetBridgeModalState.splits.map((split, index) => {
                          const updateSplit = (changes: Partial<FreeBetBridgeSplitState>) =>
                            setFreeBetBridgeModalState((current) =>
                              current
                                ? {
                                    ...current,
                                    splits: current.splits.map((entry) =>
                                      entry.split_id === split.split_id ? { ...entry, ...changes } : entry
                                    ),
                                  }
                                : current
                            );
                          const hasMultipleSplits = freeBetBridgeModalState.splits.length > 1;
                          return (
                            <div
                              className={`bridge-split-row${
                                hasMultipleSplits ? " bridge-split-row-multiple" : " bridge-split-row-single"
                              }`}
                              key={split.split_id}
                            >
                              {hasMultipleSplits ? (
                                <span className="bridge-split-index">{index + 1}</span>
                              ) : null}
                              <label className="field-control bridge-split-value">
                                <span>Split value</span>
                                <input
                                  inputMode="decimal"
                                  onChange={(event) => updateSplit({ free_bet_value: event.target.value })}
                                  value={split.free_bet_value}
                                />
                              </label>
                              <label className="field-control bridge-split-retention">
                                <span>Retention</span>
                                <select
                                  onChange={(event) => updateSplit({ retention_mode: event.target.value })}
                                  value={split.retention_mode}
                                >
                                  {freeBetRetentionModeOptions.map((option) => (
                                    <option key={option} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className="field-control bridge-split-deadline">
                                <span>Award deadline</span>
                                <input
                                  onChange={(event) => updateSplit({ expiry_datetime: event.target.value })}
                                  type="datetime-local"
                                  value={split.expiry_datetime}
                                />
                              </label>
                              <label className="field-control bridge-split-bet-type">
                                <span>Bet type</span>
                                <select
                                  onChange={(event) => updateSplit({ bet_type: event.target.value })}
                                  value={split.bet_type}
                                >
                                  {freeBetBridgeBetTypeOptions.map((option) => (
                                    <option key={option} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className="field-control bridge-split-fixture">
                                <span>Fixture type</span>
                                <select
                                  onChange={(event) => updateSplit({ fixture_type: event.target.value })}
                                  value={split.fixture_type}
                                >
                                  {fixtureTypeOptionsResolved.map((option) => (
                                    <option key={option} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className="field-control bridge-split-campaign">
                                <span>{visualV2 ? "Offer Name" : "Campaign tag"}</span>
                                <select
                                  onChange={(event) => updateSplit({ offer_name: event.target.value })}
                                  value={split.offer_name}
                                >
                                  {freeBetBridgeOfferNameOptions.map((option) => (
                                    <option key={option} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className="field-control bridge-split-note">
                                <span>Restriction note</span>
                                <input
                                  maxLength={500}
                                  onChange={(event) => updateSplit({ user_notes: event.target.value })}
                                  placeholder="Example: football bet builder only"
                                  value={split.user_notes}
                                />
                              </label>
                              {hasMultipleSplits ? (
                                <button
                                  aria-label={`Remove split free bet ${index + 1}`}
                                  className="icon-button icon-button-destructive bridge-split-remove"
                                  onClick={() =>
                                    setFreeBetBridgeModalState((current) =>
                                      current && current.splits.length > 1
                                        ? {
                                            ...current,
                                            splits: current.splits.filter(
                                              (entry) => entry.split_id !== split.split_id
                                            ),
                                          }
                                        : current
                                    )
                                  }
                                  title="Remove this split free bet"
                                  type="button"
                                >
                                  <span aria-hidden="true" className="material-symbols-outlined">delete</span>
                                </button>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                      ) : null}
                    </div>
                    <span className="field-help field-span-2" role="status">
                      {getFreeBetBridgeValidationMessage(freeBetBridgeModalState)}
                    </span>
                    {visualV2 && showFreeBetBridgeFooterAction ? <button
                      className={labStyles.primaryButton}
                      disabled={isFreeBetBridgeSubmitting || Boolean(getFreeBetBridgeValidationMessage(freeBetBridgeModalState))}
                      onClick={() => void handleFreeBetBridgeFooterAction()}
                      type="button"
                    >{isFreeBetBridgeSubmitting ? "Creating Free Bet" : freeBetBridgeComplete ? "Create Another Free Bet" : freeBetBridgeModalState?.splits.length === 1 ? "Create Free Bet" : `Create ${freeBetBridgeModalState?.splits.length ?? 0} Free Bets`}</button> : null}
                  </div>
                ) : (
                  <div className="empty-state compact-empty-state" data-pd-id="sportsbook.free-bet-bridge.ready">
                    Use the footer action to prepare the free-bet bridge for this sportsbook row.
                  </div>
                )}
                {canUseFreeBetBridge ? (
                  <section
                    className="linked-free-bets-panel field-span-2 stack"
                    data-pd-id="sportsbook.free-bet-bridge.linked-free-bets"
                  >
                    <div className="section-heading-row">
                      <div>
                        <span className="eyebrow">Linked Free Bets</span>
                        <h3>Created From This Sportsbook Row</h3>
                      </div>
                      <span className="table-chip">{linkedFreeBetRows.length}</span>
                    </div>
                    {isLinkedFreeBetsLoading ? (
                      <LedgerLoadingIndicator label="Loading linked free bets" />
                    ) : linkedFreeBetRows.length > 0 ? (
                      <div className="linked-free-bets-list">
                        {linkedFreeBetRows.map((linkedFreeBet) => {
                          const blockReason = getLinkedFreeBetRemovalBlockReason(linkedFreeBet);
                          const removalPending = linkedFreeBetRemovalId === linkedFreeBet.free_bet_id;
                          return (
                            <article className="linked-free-bet-row" key={linkedFreeBet.free_bet_id}>
                              <div className="linked-free-bet-main">
                                <strong>{linkedFreeBet.offer_text || linkedFreeBet.event_name || linkedFreeBet.free_bet_id}</strong>
                                {linkedFreeBet.award_review_required ? (
                                  <span className="field-validation-text" role="status">
                                    {linkedFreeBet.award_review_notes?.join(" ")}
                                  </span>
                                ) : null}
                                <span>
                                  {linkedFreeBet.bookmaker || "Bookmaker not set"} · {linkedFreeBet.status}
                                  {linkedFreeBet.source_award_split_total > 1
                                    ? ` · Split ${linkedFreeBet.source_award_split_index}/${linkedFreeBet.source_award_split_total}`
                                    : ""}
                                </span>
                              </div>
                              <FinancialValue value={linkedFreeBet.free_bet_value} />
                              <div className="linked-free-bet-actions">
                                {removalPending ? (
                                  <>
                                    <span className="placement-confirmation-text" role="alert">
                                      Remove linked free bet?
                                    </span>
                                    <button
                                      className="review-chip review-chip-danger"
                                      disabled={isLinkedFreeBetRemoving}
                                      onClick={() => void removeLinkedFreeBet(linkedFreeBet)}
                                      type="button"
                                    >
                                      Remove
                                    </button>
                                    <button
                                      className="review-chip review-chip-action-previous"
                                      disabled={isLinkedFreeBetRemoving}
                                      onClick={() => setLinkedFreeBetRemovalId(null)}
                                      type="button"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    aria-label={`Remove linked free bet ${linkedFreeBet.free_bet_id}`}
                                    className="icon-button icon-button-destructive"
                                    disabled={Boolean(blockReason)}
                                    onClick={() => setLinkedFreeBetRemovalId(linkedFreeBet.free_bet_id)}
                                    title={blockReason || "Remove this linked free bet"}
                                    type="button"
                                  >
                                    <span aria-hidden="true" className="material-symbols-outlined">delete</span>
                                  </button>
                                )}
                              </div>
                              {blockReason ? (
                                <span className="field-help linked-free-bet-reason">{blockReason}</span>
                              ) : null}
                            </article>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="empty-state compact-empty-state">
                        {freeBetBridgeComplete
                          ? "No linked free-bet rows were found for this sportsbook row."
                          : "No free-bet rows have been created from this sportsbook row yet."}
                      </div>
                    )}
                  </section>
                ) : null}
              </EditorSection>
            </LedgerEditorTabPanel>
		            {!visualV2 ? editorFooter : null}
          </form>
          {visualV2 ? <DesignBetWorkbenchSummary dataPdId="sportsbook.editor.financial-context" title="Outcome Comparison">
            <p>{editorMatchStrategyLabel || "Standard"} · source-backed calculation</p>
            {comparisonSource && comparisonScenarios.length > 0 ? <dl>{comparisonScenarios.slice(0, 2).map(scenario =>
              <div data-pd-id={`sportsbook.editor.outcome.${scenario.key}`} key={scenario.key}><dt>{scenario.label}</dt><dd>{scenario.amount === null || scenario.amount === undefined || scenario.amount === "" || scenario.amount === "—" ? "Unavailable" : formatPreviewFinancialValue(scenario.amount)}</dd></div>
            )}</dl> : <p role="status">Outcome unavailable until the native calculation has complete, validated inputs.</p>}
            <details data-pd-id="sportsbook.editor.detailed-outcomes">
              <summary>Detailed outcomes</summary>
              {comparisonSource ? <dl>
                {comparisonScenarios.slice(2).map(scenario => <div data-pd-id={`sportsbook.editor.outcome.${scenario.key}`} key={scenario.key}><dt>{scenario.label}</dt><dd>{scenario.amount === null || scenario.amount === undefined || scenario.amount === "" || scenario.amount === "—" ? "Unavailable" : formatPreviewFinancialValue(scenario.amount)}</dd></div>)}
                {formState.match_strategy !== "No Lay" ? <><div><dt>Reference Lay Stake</dt><dd>{comparisonSource.reference_lay_stake_standard === null || comparisonSource.reference_lay_stake_standard === undefined || comparisonSource.reference_lay_stake_standard === "" ? "Unavailable" : formatPreviewFinancialValue(comparisonSource.reference_lay_stake_standard)}</dd></div><div><dt>Liability</dt><dd>{comparisonSource.calculated_liability_1 === null || comparisonSource.calculated_liability_1 === undefined || comparisonSource.calculated_liability_1 === "" ? "Unavailable" : formatPreviewFinancialValue(comparisonSource.calculated_liability_1)}</dd></div></> : null}
                <div><dt>{activeDisplayedValueLabel}</dt><dd>{activeDisplayedValue === null || activeDisplayedValue === undefined || activeDisplayedValue === "" || activeDisplayedValue === "—" ? "Unavailable" : formatPreviewFinancialValue(activeDisplayedValue)}</dd></div>
              </dl> : <p>No additional governed amounts are recorded for this state.</p>}
            </details>
          </DesignBetWorkbenchSummary> : null}
          </DesignBetWorkbenchGrid>
            </div>
            {visualV2 ? editorFooter : null}
          </section>
        </SportsbookWorkbenchHost>
      ) : null}

    </section>
  );
}
