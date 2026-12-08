# FTP-PRIZE-001 — Promotional wins calculation contract

Status: **owner-approved isolated candidate, 8 December 2026**. Normal-local migration and activation remain unapproved. Related issue: [#72](https://github.com/wolney8/OpenForge/issues/72).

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

`Promotional wins(p,R) = SUM(amount)` for distinct `prize_id` with `profile_id=p`, `prize_type=withdrawable_cash`, `credit_status=credited`, and actual `credit_date` in `R`.

`Realised Profile P&L = existing governed betting P&L + Promotional wins`.

`Authorised combined realised P&L = SUM(realised Profile P&L)` over the authorised Profile scope. `Promotional wins` appears as its own component. The existing gross betting P&L remains separately labelled and unchanged. Retained profit adds Promotional wins once, then applies the existing signed cost and withdrawal components. A later withdrawal does not add another win or reverse the prize source. The prize never enters Cash Adjustment Net or Account balance.

The fee-base reader continues to use only its approved settled Sportsbook, Free Bet and Casino sources. Promotional wins are excluded from management and investment fee bases, and UI copy states this exclusion. There is no current/projected prize value: pending, unknown, token and restricted evidence contribute zero realised cash without asserting that the award itself is worthless.

## Precision and deterministic examples

- Fictional six-of-six football quiz, no stake, £45 award on 1 December, external credit confirmed on 3 December: £0 promotional wins on 1 December; £45 on 3 December and in that reporting week/Profile/authorised combined view; £0 fee-base increment; no Account balance mutation.
- Same £45 award pending or unverified: £0 realised promotional wins.
- £45 token or restricted bonus evidence: £0 realised promotional wins and no synthetic Free Bet or wager.
- Later £45 withdrawal on 5 December: realised P&L remains £45; signed withdrawal is −£45 in the separate cash movement/retained-profit calculation, so this example's retained result is £0 before other items.
- Matching operation retry returns the original result without another prize or history row. A conflicting reuse or stale revision returns conflict and retains the caller's draft.

Amounts are stored as exact decimal strings with two-place validation. No rounding or commission formula is added. The report uses the existing financial aggregate/readiness policy for other modules; an unavailable betting amount remains unavailable rather than being converted to a complete zero by a known promotional win.

## Correction boundary and open decision

Uncredited evidence can be corrected or retracted with a reason, revision check and immutable before/after audit. A credited amount, type, date or revocation cannot be corrected in this isolated slice. Its history remains immutable, and the API rejects that request. The owner must decide whether a later correction restates the original credit period, posts a dated compensating adjustment, or maintains both an as-reported and current view. The chosen rule needs its own workbook comparison, calculation contract and fixtures before credited-prize corrections are enabled.

Portable Profile export/restore carries prize rows, credit links and audit snapshots with remapped Profile/Account/prize/operation identities. Version 2 backups without FTP history remain accepted; their absence is not evidence that no prizes existed.
