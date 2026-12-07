# #72 — Profile free-to-play prize recording proposal

Status: **design decision required; no financial implementation or migration approved**. This is the separate `FTP-PRIZE-001` slice. All examples are fictional.

## Existing authorities checked

- `cash_adjustments.py` accepts Correction, Deduction, Deposit, Subscription, TopUp, Withdrawal and fee withdrawals. There is no promo-win type. The approved cash-adjustment contract treats these as operational cash movements; the selected-range P&L contract excludes them from `total_pnl`. `linked_account` is recorded text and a Cash Adjustment Save does not update the Account balance. Deposit, TopUp or Correction would misclassify a quiz prize.
- `free_bet_awards.py` issues linked tokens only from a Profile-owned, placed qualifying Sportsbook bet. The independent Free Bets editor can hold an Available token, but has no structured quiz/round, score, award or credit evidence and is not an award operation for a no-stake competition. No qualifying bet may be fabricated.
- Profile opportunities and quick actions create Prospecting Sportsbook or Free Bet rows/reminders. They do not record a received prize or a cash credit. Casino `Prize / Mystery Reward` is a casino-offer type, not evidence that a football quiz produced withdrawable cash.
- Account current balance is an independently entered/observed value with its own audit. The fee-base reader currently consumes settled Sportsbook, Free Bet and Casino records; it has no promotional-prize input. Existing Cash Adjustment withdrawals are physical cash movements, not a second win.

No approved existing path can record all requested prize facts and report credited cash as a promo win exactly once. The proposed flow below must not be built by reclassifying a financial row.

Focused, read-only validation on this isolated source confirmed that `CashAdjustmentPayload` rejects fictional `adjustment_type="Promo Win"`. This was not a saved workflow test and did not mutate a database.

## Smallest proposed entry

Add **Record free-to-play prize** under the winning Profile's offer/activity context. One governed Profile-owned record contains:

| Field | Proposed meaning |
| --- | --- |
| Prize identity | Stable server identity and idempotent operation identity; optional external reference for duplicate review. |
| Profile, bookmaker and Account | Owning Profile; canonical bookmaker; optional linked Account in that same Profile when the credit destination is known. |
| Game / round and score | Plain descriptive game/round and optional score, such as `Football quiz — round 1`, `6/6`. No wager or odds fields. |
| Prize type | `Withdrawable cash`, `Free-bet token`, `Restricted bonus`, or `Unknown`. Type changes require an audited correction. |
| Award and credit evidence | Separately recorded award date and optional actual credit date, with unknown precision retained. `Pending`, `Awarded / credit unverified`, `Credited`, and `Revoked` remain distinct. Do not infer a credit date from an award notice. |
| Amount and source | Entered amount when known, currency, optional source link and note. A token's face value remains non-cash. |

The card shows **Recorded prize**, **Credit status**, **Account reconciliation**, and an audit/history disclosure. `Save prize` records evidence; it never creates a bet, changes Account balance, credits a token, or sends a withdrawal. Correcting a confirmed amount/type/date requires a reason and keeps the original evidence. Permissions and Profile isolation follow existing financial records. Portable export/restore must include the new record and audit links before activation.

### Fictional review example

`PROFILE-FTP-001` wins a Bookmaker A football quiz with `6/6`, no stake, and a verified £45 withdrawable-cash prize. Award date and actual credit date are entered separately. Once credited, the proposal displays **Promo win £45.00** for that Profile and period. The Account balance is reviewed through its existing balance observation; the prize does not add £45 to the cash snapshot a second time. A later £45 withdrawal remains a Cash Adjustment Out and never creates another win.

Pending, unknown and restricted rewards carry no realised cash amount. A free-bet token may be linked to an existing independently authorised Free Bet record once its provenance is represented; its £45 face value is never recognised as cash or realised profit. The current linked-award command cannot issue a no-stake quiz token because it requires placed qualifying activity.

## Proposed reporting rule and decisions

Recommended initial rule: count **verified withdrawable cash only after actual credit** once in a distinct `Promotional wins` line, using the recorded credit date for realised reporting. Preserve award date as source evidence. Do not add the prize to Cash Adjustment Net or directly to Account balance. Show the credited prize in Profile reporting and the cross-Profile aggregate only through the Profile-scoped source. A withdrawal changes cash/retained position under the existing withdrawal contract but does not reverse or repeat the promo win.

Owner decisions before implementation:

1. **P&L scope:** approve adding credited promotional cash to realised Profile/combined P&L as a separately labelled component, or keep it outside P&L in a distinct income report. The current approved `total_pnl` formula has no such component.
2. **Fees:** confirm whether promotional cash enters the management/investment fee base. Recommendation: exclude it initially and show the exclusion explicitly; the current fee-base contract admits only settled Sportsbook, Free Bet and Casino sources. Any inclusion needs its own contract and fixtures.
3. **Credit proof and Account link:** confirm the minimum evidence for `Credited` (manual confirmation plus date and Account, or a separately observed balance movement) and how to present a discrepancy. Recommendation: require explicit manual credit confirmation and show Account balance observation as independent reconciliation; never infer credit from the current balance alone.
4. **Standalone token lineage:** approve a separately sourced Free Bet award/attachment rule if no-stake tokens must be tracked as awarded credit. Until then, retain the prize evidence without converting its face value to cash or fabricating a Sportsbook parent.

## Next implementation tranche after decisions

Approve a versioned Profile-owned prize store and audit, one native entry/reopen/correction journey, a read-only reconciliation link to the Account, Profile/combined reporting adapters for the chosen rule, portable export/restore, and deterministic isolation/idempotency/reporting tests. Rehearse any additive migration in disposable storage; normal-owner migration and deployment require separate approval. The #72 recurring offer-review and task scheduling scope remains open and separate.
