# Workflow Contract: Account Quick Popup and Bookmaker Hygiene

_Last updated: 2026-08-21_

## Status

- Status: Draft
- Scope: Fund Manager profile tracker workflows
- Related planning:
  - `docs/planning/account-extra-places-fund-manager-discovery.md`
  - `docs/planning/github-contract-coverage-audit-2026-08-21.md`
- Related contracts:
  - `docs/contracts/account-health-intelligence-contract.md`
  - `docs/contracts/account-health-review-contract.md`

## Purpose

Give the Fund Manager a fast, non-disruptive way to inspect and update bookmaker/exchange account
state while working inside profile-ledger workflows.

This popup is operational. It is not a replacement for the full Accounts route.

## Entry points

- click bookmaker/exchange identity from a Sportsbook, Free Bets or Casino row
- click a quick account action from the profile tracker shell
- later: access from subscriber-safe views only where explicitly approved

## Primary user goals

- confirm or adjust current bookmaker/exchange balance
- mark promo state, restriction state or customer-service state
- see recent operational context without leaving the current workflow
- jump to a fuller account view only when deeper work is needed

## Core popup contents

- account identity and profile context
- current balance
- promotional state
- restriction state
- support/live-chat request state
- recent placed/settled counts for the active tracker range
- recent offer count for the active tracker range
- quick account note field

## Workflow rules

- popup opens above the current workflow context; it must not create modal-on-modal confusion
- the current tracker modal remains the source workflow
- saving popup changes must autosave the account change only
- popup close must return focus to the invoking control
- no bookmaker password, session, cookie or sensitive credential fields are stored here

## Route and data rules

- account popup is profile-scoped
- tracker-range summaries shown in the popup must respect the current active tracker range
- popup balance is current-state account balance, not selected-range P&L
- later account reconciliation automation must remain explicit and auditable

## Acceptance criteria

- Fund Manager can open the popup from at least one ledger identity surface
- popup can update balance and status without leaving the current ledger
- recent account context respects the active tracker range
- popup does not introduce nested-scroll, focus-trap or hidden-footer regressions
- account quick actions remain distinct from full account-management routes


## Core balance observation slice — CP-047 owner-authorised

This bounded slice supersedes the earlier popup autosave wording for balance confirmation only:
enter an observed amount, optionally enter its genuine reason, then explicitly Confirm balance.
The bet draft remains independent and unchanged. Account access/restrictions remain visible;
quick settlement, speculative freshness prompts and trend aggregation are still later scope.

Reuse `balance_snapshots`, Account identity and `account_audit`; no SQL schema addition.
New observations have `snapshot_type=account-observation-v1:manual-confirmation` or
`account-observation-v1:account-editor`, canonical Profile/Account IDs, exact penny amount,
server UTC timestamp in both `snapshot_at`/`created_at`, and genuine free-text reason in `notes`.
Never backfill an observation from the mutable latest balance or infer an intervening balance.
Legacy/imported snapshots retain their original type/date and are labelled as such.

Explicit confirmation uses a UUID operation ID as its snapshot identity. Lock the Account and
atomically append observation, update current balance/server confirmation time, and audit.
An identical retry returns that same observation, without replaying its older balance after a
newer confirmation; changed payload under the same ID is rejected. Stale expected balance or
latest observation ID rejects without writes. Same-value new confirmation has a new timestamp
and zero balance change. Source is server-selected, never a guessed activity.

Ordinary Account edits append an observation only when a known current balance actually changes;
Notes/restriction edits do not confirm money. Client-authored confirmation timestamps are ignored.
Unknown/blank remains unknown; changing to unknown does not manufacture a zero observation.
Existing import/restore paths preserve their own original provenance and timestamps. Portable
Profile export/restore preserves existing snapshot IDs through its canonical ID remapping.

Independent fixture: confirm £208.51, confirm £208.68, confirm £208.68 again. History retains all
three exact observations; changes are unknown, +£0.17 and £0.00. Latest balance £208.68, no Casino
activity or betting P&L. Cover negative/zero/malformed amounts, stale and changed retries, rollback,
same-name Account disambiguation, Profile isolation, retained snapshots and real XLSX restoration.
Use the accepted Account summary, field, table, FinancialValue and native ModalBoundary patterns.


Implemented entry points in this slice: Sportsbook table bookmaker, Sportsbook Bet Setup review,
and the existing Profile Account editor. The Account summary is extracted unchanged and reused.
Same-name choices use canonical Profile Account IDs and require selection when ambiguous.
Free Bets/Casino identity entry points remain a named follow-on; no quick settlement is claimed.
Account editor saves carry their original `updated_at` and reject a newer server version; this
prevents an old full editor overwriting a subsequent quick confirmation. New server write times
have microsecond precision. Clearing a balance retains unknown and creates no numeric snapshot;
older observations remain visible. Existing snapshot source/date labels are retained on restore.

## 2 December V2 Account Workbench money edits — #106/#118

The Account Workbench renders Current balance and Pending withdrawal as ordinary form values: both the persistent context display/input and Balances-stage inputs use the active theme's normal text colour for positive, negative and zero. This presentation does not change signed ledger readouts, unavailable values or validation. The shared date control keeps calendar/clock glyphs, native inputs and picker affordances aligned in one control; Sign-up date occupies one grid column while combined date/time fields retain two columns at desktop widths and stack responsively.

Current balance and Pending withdrawal in the persistent Account context are editable from every Account stage, including an unavailable value. Only the amount or unavailable placeholder is displayed. Double-clicking it, keyboard activation or a touch tap opens one inline input. Enter or valid click-away accepts a changed value into the existing Account draft; equivalent money formatting is a no-op. Escape cancels that field's session and restores its entry value without changing other draft fields or the selected stage. The value remains keyboard accessible, and its accessible description identifies an unsaved draft. There are no separate visible Edit, Apply or Cancel edit controls. The Balances-stage controls and context controls share the same draft and Account identity. Footer Save alone persists and audits the money change. Whole-draft Cancel, Revert, stale-version rejection and failed-save retention remain native.

Changed but unaccepted inline text is part of the Workbench dirty lifecycle: Cancel/navigation and browser unload guard it, Keep editing preserves the value and validation, and Revert/confirmed Discard clear both inline editors without changing saved Account data. Merely opening an editor or changing `10.00` to `10` is clean. Enter and blur share one acceptance path; Escape prevents a later blur from accepting cancelled text. Valid click-away does not reclaim focus from the clicked control. Clicking footer Save directly from a valid active input accepts it and saves the same draft in one submission. Invalid input remains editable and blocks persistence until corrected or cancelled. Both Account audit readers order mixed-precision timestamps as UTC instants, then by stable audit identity for equal instants; raw timestamps and payloads remain unchanged.

On a successful ordinary Account Save, compare Current balance and Pending withdrawal separately against the locked row inside the write transaction. Append field-level before/after evidence to the existing Account audit payload, with Profile/Account IDs, one server-authored timestamp shared with the row update, source `account-editor` and the authenticated actor when available. Render the full local date, time and timezone in both Account history presentations. Do not invent actor or old values for historical entries. A changed known Current balance also appends the established balance observation at that same instant; a Pending-withdrawal-only edit does not append one or advance last balance confirmation. Notes-only and unchanged ordinary saves create no financial-change evidence. Explicit same-value Confirm balance retains its separate confirmation semantics. Invalid, cancelled, failed and stale writes create no successful-change evidence. The existing audit export/restore retains this compatible payload without a schema change.

An aggregate Pending withdrawal amount does not identify a transfer, destination, request instant or receipt instant. The #106/#86 inactive/restricted Account money review and “Has £X reached Account Y?” occurrence work still require separate source identity and scheduling authority; the Account edit timestamp is not either of those financial events.
