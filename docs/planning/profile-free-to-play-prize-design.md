# #72 — Profile free-to-play prize recording proposal

Status: **owner-approved for isolated implementation and migration rehearsal on 8 December 2026; normal-local activation not approved**. This is the separate `FTP-PRIZE-001` slice. All examples are fictional. The calculation authority is [FTP Promotional wins](../calculation-contracts/ftp-promotional-wins-calculation-contract.md).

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

## Approved isolated reporting, correction and clawback rules

The owner approved verified withdrawable cash in realised Profile and authorised combined P&L on the actual credit date as a distinct Promotional wins component; exclusion from the fee base; and explicit external transaction/statement confirmation with actual credit date and same-Profile bookmaker Account. Pending, token, restricted and unknown awards remain evidence only. Standalone token issuance is out of this slice.

The approved rule counts **verified withdrawable cash only after actual credit** once in a distinct `Promotional wins` line, using the recorded credit date for realised Profile and authorised combined reporting. Award date remains separate source evidence. It never enters Cash Adjustment Net or Account balance. A later withdrawal changes the separate cash movement/retained position and does not reverse or repeat the promo win. Promotional wins are excluded from the fee base. Credited requires the operator to check an external transaction or statement, enter its actual date, and link a same-Profile bookmaker Account.

The 8 December follow-up approves two distinct paths in the isolated candidate. A reasoned factual correction changes current original credit evidence and restates its credit period, retaining the prior snapshot in the immutable audit. A verified actual later clawback appends one linked negative Promotional wins entry in its reversal period; a notice alone is insufficient. The first tranche supports a full clawback only and rejects duplicates. A post-clawback factual correction needs separate reconciliation, as does any externally issued or locked P&L statement; neither is silently rewritten. Standalone token lineage and recurring offer reviews remain separate.

## Isolated candidate and normal activation boundary

The candidate implements the Profile-owned prize store and append-only audit, entry/reopen/uncredited and credited factual correction, external-credit confirmation, verified later full clawback, Profile/combined reporting, and portable v4 export/restore. The reversal table is installed or upgraded only in disposable storage. Normal-owner migration, API/web flag activation and deployment require a separate reviewed procedure and approval. The #72 recurring offer-review and task-scheduling scope remains open and separate.
