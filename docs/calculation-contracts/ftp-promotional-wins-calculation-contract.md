# FTP-PRIZE-001 — Promotional wins calculation contract

Status: **owner-approved isolated correction and clawback candidate, 8 December 2026**. Normal-local migration and activation remain unapproved. Related issue: [#72](https://github.com/wolney8/OpenForge/issues/72).

## Authority and purpose

The workbook remains authoritative for Sportsbook, Free Bet, Casino, Extra Place, Cash Adjustment, Account balances and fees. This owner-approved extension records a no-stake free-to-play award without inventing a bet or reclassifying a cash movement. One Profile-owned `ftp_prizes` row is the award and credit source. An append-only `ftp_prize_audit` row records each successful operation. The separately maintained Account balance and balance observations remain the cash reconciliation authority.

## Inputs and eligibility

| Input | Type | Authority |
| --- | --- | --- |
| `profile_id`, `prize_id`, bookmaker, game/round, optional score | identity/text | Server-owned identity; operator award evidence within owning Profile. |
| `prize_type` | enum | Withdrawable cash, free-bet token, restricted bonus or unknown. |
| `amount` | decimal money, at most 2 places | Operator award evidence; unknown remains null. |
| `award_date` | date only | Award evidence, never substituted for credit date. |
| `credit_status`, `credit_date`, `account_id` | enum/date/foreign identity | Credited only after explicit external transaction/statement check, actual date and same-Profile bookmaker Account. |

The server accepts a cash credit only when type is withdrawable cash and the amount is positive and known. A win notice, Account balance or partial evidence does not meet the credit rule. Free-bet token face value, restricted bonus and unknown prizes have no realised cash value and do not create a token here.

## Output and formula

For Profile `p` and selected reporting period `R`:

`Promotional wins(p,R) = SUM(current credited cash amount on actual credit date in R) - SUM(verified linked clawback amount on actual reversal date in R)`.

A factual correction to the original credited amount, credit date or classification replaces the applicable current source evidence for that original credit period. It requires a reason, optimistic revision and immutable before/after audit; the previous value remains visible in history. A correction does not create a new credit or reversal date. An actual later clawback is a separate append-only negative Promotional wins record linked to the prize, with verified external transaction or statement evidence, its own date, actor and idempotent operation. A revocation notice alone is not proof. This first slice allows one full clawback per prize; a second reversal is rejected, while an exact operation retry returns its original result.

`Realised Profile P&L = existing governed betting P&L + Promotional wins`.

`Authorised combined realised P&L = SUM(realised Profile P&L)` over the authorised Profile scope. `Promotional wins` appears as its own component. The existing gross betting P&L remains separately labelled and unchanged. Retained profit adds Promotional wins once, then applies the existing signed cost and withdrawal components. A later withdrawal does not add another win or reverse the prize source. The prize never enters Cash Adjustment Net or Account balance.

The fee-base reader continues to use only its approved settled Sportsbook, Free Bet and Casino sources. Promotional wins are excluded from management and investment fee bases, and UI copy states this exclusion. There is no current/projected prize value: pending, unknown, token and restricted evidence contribute zero realised cash without asserting that the award itself is worthless.

## Precision and deterministic examples

- Fictional six-of-six football quiz, no stake, £45 award on 1 December, external credit confirmed on 3 December: £0 promotional wins on 1 December; £45 on 3 December and in that reporting week/Profile/authorised combined view; £0 fee-base increment; no Account balance mutation.
- Same £45 award pending or unverified: £0 realised promotional wins.
- £45 token or restricted bonus evidence: £0 realised promotional wins and no synthetic Free Bet or wager.
- Later £45 withdrawal on 5 December: realised P&L remains £45; signed withdrawal is −£45 in the separate cash movement/retained-profit calculation, so this example's retained result is £0 before other items.
- Fictional credit on 23 November initially £45, factually corrected to £40: the November credit week shows £40, with £45 retained in audit. A separately verified £40 clawback on 8 December contributes −£40 only to the December reversal week. Neither entry changes the fee base, Account balance or Cash Adjustment Net.
- Matching operation retry returns the original result without another prize or history row. A conflicting reuse or stale revision returns conflict and retains the caller's draft.

Amounts are stored as exact decimal strings with two-place validation. No rounding or commission formula is added. The report uses the existing financial aggregate/readiness policy for other modules; an unavailable betting amount remains unavailable rather than being converted to a complete zero by a known promotional win.

## Correction and issued-report boundary

Uncredited evidence can still be corrected or retracted with a reason, revision check and immutable before/after audit. Credited corrections update current reports for the original period; clawbacks remain separately dated. The current formal P&L views are recomputed from source rows, and the fee period reader excludes Promotional wins. No separate immutable issued-report authority was found in this candidate. If an externally issued statement or later locked P&L artifact exists, this slice does not rewrite it; that conflict needs an explicit reconciliation decision before normal activation.

Portable Profile export/restore carries prize rows, linked reversal rows, credit links and audit snapshots with remapped Profile/Account/prize/operation identities. Version 2 backups without FTP history and version 3 backups without reversal history remain accepted; absence is not evidence that no prize or clawback existed.
