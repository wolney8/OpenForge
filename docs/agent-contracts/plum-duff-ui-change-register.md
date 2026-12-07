# Plum Duff UI Change Register

## 7 December separate CP-117 outcomes — #118

| ID | Scope | Status |
| --- | --- | --- |
| PD-FIX-699 | Owner-approved Accounts toast web-only rollout. | COMPLETE FOR NORMAL-LOCAL DELIVERY — exact approved `3bb915205876f5ac7daafe0759d9aac9d2a8681a` checkout now serves localhost:3010; the former `800bd403` checkout/build remains the rollback reference. API 8010 remains `ccaf9678` and normal-owner. Read-only login/protected-route smoke passed. Prior 6/6 isolated toast browser checks, typecheck and production build are unchanged. Normal authenticated owner Save was not automated. This delivery does not include the Operations proposal. |
| PD-PR-117A-702 | Owner-approved review-only Back Bet / Status popouts in the isolated candidate. | COMPLETE IN ISOLATED CANDIDATE — the existing flat cell-review popover now shows exact Profile/record context, recorded Back or Status/Result state, and the missing review step. Owned and combined Back Bet enter Placement; Placed/Pending Status enters Finish / Review; Settled Status enters protected Finish with Review Correction. The combined return validator preserves Profile, search, horizontal scroll and cell focus through Cancel. Opening/dismissing makes no record command request; the Workbench still makes its existing read-only POST /preview calculation. Browser 6/6, existing Sportsbook exit 17/17, combined-return unit 6/6, web typecheck, and changed-source lint 0 errors (7 existing Workbench warnings). Native Confirm external Back still checks entered Back stake/odds even when independently displayed Actual back stake is blank; no popout text presents those entries as proof. Actual-evidence capture remains a separate owner decision. Positive Status transitions, native Back/Status writes and normal deployment are not included. |

## 7 December Accounts release and Operations design decisions — #118

| ID | Decision evidence and requested outcome | Status |
| --- | --- | --- |
| PD-FIX-699 | Normal-local release decision for the isolated shared Account toast correction. | READY FOR OWNER RELEASE DECISION — `feature/cp117-accounts-toast-release-candidate` at `3bb915205876f5ac7daafe0759d9aac9d2a8681a` is a clean cherry-pick of reviewed `7d715327` onto the normal web baseline `800bd403`. Its exact diff is `apps/web/app/globals.css` (13-line CSS change: flat V2 toast, top placement in an open Workbench, message wrapping, exclusion from Account page-shell child width) plus the focused six-test browser spec. No Operations Lab or disposable sign-in source is included; cherry-pick had no dependency/conflict. Signed-in isolated candidate on 3167/8167/9167 passed 6/6 browser checks, web typecheck and production build. Flag-OFF rollback passed 9/10; the sole failure is the previously documented Profile-directory expectation for a missing `Captured` fixture, with no changed-source failure signature. Account Bank A balance saved, reopened, and was restored to £25.00; rejected Save retained draft and history, retry wrote once, rapid repeat did not duplicate, short toast measured 306px at 1920/1366/390, long feedback remained contained, and combined return made no saved-view write. Normal 3010 remains on `800bd403`; no release was performed. Rollback after a future web-only release: restore the retained `800bd403` web source/build through the normal launcher, leaving API and database untouched. |
| PD-PR-117A-702 | Owner design decision on Back Bet / Status ledger actions. | READY FOR REVIEW-ONLY DESIGN DECISION — Lab Operations signed-in DEMO-003 retest passed at served `54456163`: valid Back confirmation clears the in-Workbench warning through Save; odds edit restores warning and blocks Save until reconfirmed; ledger retains separate Lay Stake warning. Four-state Lab action browser suite passed 2/2. Native read-only browser comparison: Prospecting `CP117-CELL-001` Back Bet opens a generic “Open record for review” popover then the owning Profile's Placement stage; Cancel returns to the owned ledger. The same row's Status opens Finish / Review; a disposable Placed/Pending row opened Finish with Result Pending; a synthetic Settled row opened protected Finish with Review Correction. Recommend first adopting the Lab's anchored, record-specific review-only Back/Status popouts: eligible Back → “Review Back confirmation in Placement”; missing Back evidence → “Open Placement to record Back evidence”; Placed/Pending → explain the missing result and “Review settlement in Finish”; Settled → “Review protected status in Workbench.” Each only navigates to the existing full Workbench and focuses the relevant control. Explicit confirmation, settlement and audited Save stay there under native validation. Positive in-grid Status transition and native quick-action writes remain unproven/unapproved. |

## 7 December isolated Operations in-Workbench warning — #118

| ID | Area and requested outcome | Status |
| --- | --- | --- |
| PD-FIX-705 | In the Operations Lab, the Back placement warning inside an open Workbench must clear on valid external confirmation, remain clear after synthetic Save, and return if supporting Back evidence changes. | COMPLETE for the Lab-only correction — reproduced in a signed-in DEMO-003 browser journey at the verified `680d71a4` candidate. With stake `5.00` and odds `3.20`, the pre-fix Workbench simultaneously showed “Back placement confirmation is not recorded” and “Confirmed externally” after Save. The in-Workbench warning now follows current Back confirmation, including immediate clearing, persistence through Save, and return on an odds edit requiring reconfirmation. Private before/after captures were inspected. All 15 focused Operations browser tests and web typecheck passed. Ledger warnings retain the separate missing Lay Stake. Native adoption remains unapproved. |

## 5 December isolated preview sign-in renewal — #118

| ID | Area and requested outcome | Status |
| --- | --- | --- |
| PD-FIX-704 | Keep the disposable CP-117 sign-in link usable after the synthetic session expires, without weakening normal authentication or changing 3010/8010. | COMPLETE for the isolated preview — a fresh Chromium context reproduced `3157/login?error=session_expired` from the 9157 bridge and Operations deep link. The bridge had cached the token issued at startup; its 12-hour expiry had passed while the runner remained available. It now issues a new server-backed synthetic session on each accepted sign-in visit, with the configured 12-hour cookie lifetime. Focused browser regression passed: two visits yielded distinct fresh session IDs, and a new context opened both Operations and Account deep links without redirect. Normal authentication and 3010/8010 were unchanged. |

## 4 December isolated Operations evidence guard — #118

| ID | Area and requested outcome | Status |
| --- | --- | --- |
| PD-FIX-703 | Synthetic Operations Back confirmation and Save must require actual stake and accepted odds, use current record/Profile evidence, and refresh Back warnings after valid confirmation. Keep partial Lay separate and protected Status review guarded. | COMPLETE for the isolated proposal correction — signed-in pre-fix DEMO-003 capture showed both Back inputs blank, confirmation disabled and `Save Existing Bet` falsely announcing “Synthetic review saved.” The preview now reuses the strict money and native odds validators at confirmation and Save, retains invalid drafts, prevents Save-and-close on rejection, and invalidates confirmation when either Back input changes. Valid confirmation updates the keyed Back warning immediately; DEMO-003 retains only its separate Lay Stake warning when that evidence is missing. Final-source browser run: 18/18 Operations and Account tests passed; flag-OFF: 9/10, with the previously recorded missing `Captured` fixture in the Profile directory check. Checks cover blank, Lay-only, partial, invalid amount, invalid odds, valid confirmation, post-confirmation clearing, Placed/Pending settlement block, Settled correction handoff, record/Profile context, guarded Cancel, keyboard and 390px containment. No native financial write was made or authorised. |

## 4 December isolated Accounts feedback, Sportsbook QA and Operations review — #118

| ID | Area and requested outcome | Status |
| --- | --- | --- |
| PD-FIX-699 | Shared save feedback stays content-sized, viewport-contained and accessible during Account and other ledger saves; preserve native Account draft, audit and retry authority. | COMPLETE in isolated candidate — signed-in synthetic one-penny Save reproduced a 1,905px toast at 1,920px: `.accounts-page-shell > *` overrode shared `max-width` with 100%. Excluding `.status-toast` from that content-width rule restores the shared 420px cap. Real short success measured 306px at 1,920/1,366/390; long feedback wrapped without footer overlap or horizontal overflow at laptop/mobile. Keyboard dismissal and polite live region passed. V2 toast shadow removed; a dark Sportsbook Workbench feedback surface was checked separately. No normal deployment. |
| PD-FIX-700 | Account balance Save/reopen/restore, equivalent-value no-op, rejected Save/retry and pending-repeat safety through owned and combined Workbenches. | COMPLETE in isolated candidate — Account Bank A one-penny Save/reopen/restore, equivalent-format no-op, rejected PUT with retained draft and retry (one audit change), and held PUT with repeat activation blocked (one write) passed. Combined Account balance Save targeted its owning Profile and returned with search intact and zero saved-view writes. Native commands, audit and financial values were not changed. |
| PD-FIX-701 | Signed-in Sportsbook exit, Save/Open, combined and Today returns from reviewed-plan and settlement-review fixtures; preserve the original missed-Open observation as unconfirmed unless reproduced. | COMPLETE for this regression pass — 10 of 12 existing signed-in Sportsbook tests passed in the first final-source combined run; Save/Open and external-link tests timed out while the disposable Next dev output had been disturbed by a concurrent production build. Restarting only the isolated 3157/8157/9157 runner returned those tests to 1/1 each (17.8s and 9.9s); the previous 10 cases passed. Reviewed-plan Matching untouched Cancel, real edits, combined working view, Today inspector/Free Bet Profile and fresh-session Save/Open are covered. The original intermittent missed-Open symptom remains unconfirmed, with no asserted cause or new fix. |
| PD-PR-117A-702 | Navigable synthetic Back Bet and Status quick-action proposal for eligible, missing-prerequisite, placed and protected records; native writes remain separate. | COMPLETE for proposal implementation, pending owner design decision — four keyed fictional rows demonstrate eligible Prospecting Back confirmation, missing stake/odds, Placed settlement prerequisites, and Settled audited correction handoff. Lab Workbench replaces the ledger, opens at the owning stage/field, retains independent synthetic drafts and returns to the row. Desktop and mobile keyboard/containment checks passed. No native lifecycle command is wired. |

The established nine-case Operations suite passed eight cases on first run; one old unscoped `Back not recorded` locator became ambiguous when the preview gained four rows. The DEMO-001-specific correction passed on rerun and in the final 29-case run. That final run passed 27 cases; two Sportsbook long journeys timed out because the production build had disturbed the disposable dev output. Both passed in fresh isolated reruns after restarting only the disposable runner. Focused Account no-op and combined working-layout checks passed 2/2; web units 779/779, web typecheck, production build and changed-component lint passed. Existing PD-FIX-661–662 native quick-action approval remains separate.

## 4 December Sportsbook Workbench exit — #118

| ID | Area and requested outcome | Status |
| --- | --- | --- |
| PD-FIX-694 | Existing Sportsbook Edit opened from owned and combined ledgers must cancel without an unsaved prompt when untouched, while a real draft still triggers Keep editing / Discard. | COMPLETE in isolated synthetic browser — a persisted API-reviewed lay plan reproduced the untouched Cancel prompt in Matching. The planner preview rewrote `lay_plan_json` without input, dropping the server-normalized `oddsmatcher_source: null` and changing JSON key order. A preview refresh now leaves a saved plan untouched until a deliberate planning edit. Owned and combined untouched Cancel, real Offer Name Keep editing / Discard, Save / reopen / restore, and a deliberate planning edit triggering the guard passed. The exact normal-owner row `SB-2DD73D05` was not read or copied; its matching plan condition is inferred, not verified. |
| PD-FIX-695 | Sportsbook Cancel / Discard returns directly to combined, owned or Today origin with working view intact; keep deliberate owning-ledger navigation distinct. | COMPLETE in isolated candidate — a one-time guarded exit routes to validated combined `returnTo`, recorded Today origin, or the same owned ledger. Combined search, Status filter and unsaved column order survived without a preference write; owned search/temporary order and Today scope/filter/inspector survived. Save and flag-OFF paths are unchanged. Normal app deployment is explicitly held. |
| PD-FIX-696 | Disposable Sportsbook preview sign-in must work when the owner opens its link from another site, without changing normal authentication or deployment. | COMPLETE in isolated browser — the fixture bridge previously returned 403 for all cross-site requests, including a user-clicked top-level link. It now accepts only a user-activated document navigation on the exact loopback host/path and issues a synthetic `SameSite=Lax` cookie so the redirect can use it. Wrong-host and cross-site subresource requests remain 403. A fresh browser context opened the external link, signed in, opened the disposable reviewed-plan record, and cancelled untouched Matching without a prompt. Normal 3010/8010 were not restarted. |
| PD-FIX-697 | Saving a deep-linked existing Sportsbook record must return to a coherent ledger URL and allow immediate Open of that same row, repeatedly. | NEEDS VERIFICATION of the reported no-open symptom — the exact disposable ID reopened through Actions Open in three consecutive pre-repair Save/Open cycles, including an external-link session, so that symptom was not reproduced. A related failure was reproduced: the Workbench closed after Save while `?record=` remained, and refresh reopened it. The V2 Save-close path now removes only that matching `record` parameter, preserving other return context. Post-repair browser checks passed two immediate Save/Open cycles, a reload staying on the ledger, saved Offer Name on each reopen, and restoration of the original value. Independent exploratory QA remains the next check for the reported click failure. |
| PD-FIX-698 | Provide one genuine synthetic Today Sportsbook task for independent Workbench return QA. | COMPLETE in isolated storage/browser — `CP117-TODAY-QA-001` is a fictional Placed/Pending Sportsbook source in `profile-demo-001`; the normal notification authority generates its settlement-review task. The real Today row/inspector opens the owning Workbench. Untouched Cancel returns to the same scoped/filter view; changed Offer Name shows the guard, Keep editing retains it, Discard returns with the original persisted value and inspector/filter context. The fixture is disposable and requires reseeding after an isolated-runner restart. |

The isolated browser failed before the return repair on owned and combined exit destinations, which kept the Workbench URL or required a second breadcrumb click. The corrected return uses the existing combined return token and a one-use Today view snapshot. The subsequent saved-plan fixture failed before PD-FIX-694 repair with an untouched unsaved prompt; the same journey passes after the read-only preview correction. Owner acceptance remains separate.

Executed candidate checks: Sportsbook exit 8/8, focused existing breadcrumb/guard 6/6, web units 779/779, typecheck and production build passed. Changed-source lint exited with zero errors; the large Sportsbook source retained seven unrelated warnings. Flag-OFF rollback passed 9/10: the unchanged synthetic Profile-directory fixture still lacks the expected `Captured` row. A final focused 3/3 rerun verified owned focus restoration plus combined and Today returns after the last source edit. No normal app restart, API/database write or deployment occurred.

4 December saved-plan follow-up: Sportsbook exit 9/9 and breadcrumb/guard 9/9 passed in isolated browser; web units 779/779, web typecheck, production build and changed component lint passed. The normal app and API were not restarted or deployed. Earlier rollback evidence remains unchanged; no owner data was used.

## 3 December ledger rollout regression batch — #118

| ID | Area and requested outcome | Status |
| --- | --- | --- |
| PD-FIX-690 | Position long Profile names stay inside their sticky column through scrolling; remove the redundant bottom analytics tabs and preserve Profiles, Performance, Exposure, Fees and Formal Reports through current navigation. Check Today separately. | COMPLETE (engineering) — long synthetic name fits at 2048 dark, 1440 light and 390 dark after scroll. V2 Position strip removed; current shortcuts and Reports section/deep links reach Exposure, Fees and Formal Reports; Profiles remains in the shell. Today scroll checked independently. |
| PD-FIX-691 | Owned and combined ledger sticky first cells share complete-row normal, hover, warning and selected paint; selected outline has equal thickness without weakening active-cell focus. | COMPLETE (engineering) — shared cell paint now matches adjacent cells at normal, hover and selected states; the outer 2px selection edge and separate warning stripe remain visible. Populated combined Sportsbook browser check and owned/combined spreadsheet regressions passed. |
| PD-FIX-692 | Value uses plain aligned signed financial text; remove legacy activity glyphs; keep lifecycle Status/filter distinct from warning severity; collapsed warning shows only icon/count, and expanded labels use per-issue severity with red > yellow > orange aggregation. | COMPLETE (engineering) — V2 Value pill/icon hidden, legacy flag-OFF component retained; explicit active-only Status option leaves default All statuses unchanged. Shared warnings use native issue tones; source-predicate priority and populated expanded-panel checks passed. |
| PD-FIX-693 | Reproduce and resolve the six reported site errors where available, beginning with duplicate React key `.0` in `DesignLedgerToolbar`; do not suppress console or dev overlay. | NEEDS VERIFICATION — pre-fix isolated owned Sportsbook emitted 16 duplicate `.0`/`.1` key errors; stable nested toolbar keys removed them. Post-fix console clean across Position, Today, Reports and all twelve ledgers. Five other distinct reported errors were not observable or individually identifiable in the authorised synthetic session; no console/overlay suppression was added. |

This batch preserves the deployed saved-view authority, native grid commands, owner data and API 8010. The separate Extra Place custom-range difference remains open.

Executed source checks: `pd-fix-690-693.spec.ts` 3/3, affected warning/saved-view/anchored-control browser suite 54/54, spreadsheet/six-ledger V2 21 passed with six expected flag-OFF skips, web units 779/779, typecheck and production build passed. Changed-source lint: zero errors, ten retained warnings in unchanged portions of financial editors. Independent flag-OFF rollback passed 9/10; the Profile-directory `Captured` assertion still fails against the existing synthetic fixture, while Position and six-ledger rollback checks passed. Synthetic browser captures and recordings remain private.

## 3 December shared ledger controls adoption — #118

| ID | Area and approved outcome | Status |
| --- | --- | --- |
| PD-FIX-689 | Accounts, Sportsbook, Free Bets, Casino, Extra Place and Cash owned/combined toolbars use the approved flat Lab hierarchy: Search and existing selectors, anchored Filters/Columns/My Views, explicit Save/Load, working-only Restore. Preserve native grids, editing guards, pagination and flag-OFF. Extend the same pattern to equivalent configurable Reports/Settings tables without inventing unsupported controls. | COMPLETE (engineering) — shared Lab/native controls are implemented across twelve contexts; synthetic 12-context desktop and 390px checks, delayed Load/dirty edit, saved-view journeys, Reports/Settings containment and paired Lab/native captures passed. Local service delivery is a separate verification step; owner Design Acceptance remains separate. |

The attached Lab patch is a synthetic design reference. Its embedded implementation notes and historical status claims do not replace this owner's deployment instruction. Normal API, authentication, preferences and financial authority stay unchanged.

Focused evidence: synthetic saved-view/controls run passed 43/44, with one stale drag-row selector corrected and its rerun passed. Fresh single-worker combined filters plus twelve controls passed 17/17; all twelve 390px dark contexts passed; five owned and one combined presentation checks passed after replacing stale control and empty-pager expectations. The broader parallel financial regression run passed 26, skipped 6 and failed 8. Fresh single-worker reruns passed for the affected filters and editors after updating one stale protected-Cash action locator. One separate custom-range comparison still fails for Extra Place: the combined view retains an out-of-range row with unresolved issues while the owned view omits it. That behaviour and wording already existed at the starting revision; this control-design batch does not change its financial/range semantics. Web units 777/777, typecheck and build passed; lint has no errors and retained unrelated warnings. Flag-OFF retained the established 9/10 result, with the Profile-directory “Captured” fixture absent. Private synthetic screenshots remain outside commits.

## CP-117 durable ledger views and column order — #118

| Existing ID | Scope | Status |
| --- | --- | --- |
| PD-PR-117A-26 | Pointer and accessible keyboard/touch column ordering across six owned and six combined ledgers; preserve resize, visibility, required keys, Profile-leading combined and Actions-last. | NORMAL-LOCAL ACTIVATED — twelve mounted Save/Load journeys and pointer drag passed synthetically; owner live check and Design Acceptance remain open. |
| PD-PR-115D-07 | One versioned saved snapshot per authenticated viewer, scope and ledger: order, widths, visibility, supported filters and sort; explicit Save/Load and working-only Restore Default Columns. | NORMAL-LOCAL ACTIVATED — reviewed additive migration, source and flags verified; owner live Save/reload remains unverified. |
| PD-FIX-687 | A delayed Load Saved View must consult the current native inline-edit and pending-save state before applying filters/layout. Keep editing retains draft, validation, focus and working layout; obsolete loads cannot apply. | COMPLETE in the isolated candidate — reproduced against `fa2055f`; final synthetic browser covered changed and invalid drafts, keyboard Load, deliberate Discard, pending Save, obsolete response and owned Workbench entry. |
| PD-FIX-688 | Combined Workbench return must restore the current unsaved order, widths and visibility with the existing row/warning return context, scoped to viewer and ledger. Fresh entry still requires explicit Load. | COMPLETE in the isolated candidate — reproduced against `fa2055f`; ordinary Cancel, successful Save, warning return and fresh reload passed with a one-use viewer/ledger-scoped working-layout handoff. |

The owner accepted 683.WB10/WB11 and the other reviewed Account corrections. This batch does not reopen their presentation scope. Financial records, editor drafts, selection and warning state remain outside saved views.

2 December normal-local activation: the reviewed four-file API patch was applied to clean `f01e3836` and pushed as `ccaf9678062d9a224f467be6277d650001fcbe19`; approved web code `3fa00a1d5aa13e4ca955ddd6d337faee7f22b3df` built and is served on 3010. A private protected backup passed checksum, read-only integrity, foreign-key, schema and all-table fingerprint checks. The offline migration added one empty preference table and its index while preserving all 77 existing table schemas and row fingerprints. Both normal saved-view flags are enabled; API health reports the same normal database fingerprint, and anonymous saved-view access returns 401. No automated owner Save was performed. See the [activation receipt](../planning/ledger-view-normal-activation.md); owner live persistence and acceptance are still pending.

PD-FIX-687/688 final-source saved-view browser suite **29/29** passed after correcting a new test's assumption that `layoutReturn` must be the first query parameter; the actual warning return correctly retains its preceding search query. The initial pre-repair tests failed for both requested defects. The suite uses independent synthetic authentication and disposable records. Final flag-OFF was **9/10**: the Profile directory test alone expects a `Captured` table row absent from this disposable fixture, the same documented baseline failure; all affected rollback paths passed. Web units **777/777**, web typecheck and isolated production build passed; changed-source lint reported **zero errors and ten existing warnings**. The unchanged four-file API patch checksum remains `61b0f8a5b4ff7671ce24ec9b7cd8bf3232f3dd4e8bacd1cdeb712a99636d9919`. Root/API mypy still reports two unchanged errors in Account capability chronology and task annotations; no API source changed. Normal activation and owner acceptance remain separate.

Candidate evidence on disposable data: exact four-file patch from normal API `f01e3836` has SHA-256 `61b0f8a5b4ff7671ce24ec9b7cd8bf3232f3dd4e8bacd1cdeb712a99636d9919`; `git apply --check` and 11/11 API tests passed on isolated rehearsal commit `db6be5c8`. A synthetic SQLite backup, additive migration, integrity/foreign-key checks and schema rollback passed without changing existing rows. Mounted V2 saved-view suite passed **22/22** after seeding the disposable authority catalogue before concurrent first reads, including failed Save/retry and new-session width/sort/visibility. The prior unseeded run was **20/21**: its owned Sportsbook case received a transient 500 while `fund_manager_lookup_values` attempted duplicate first-read inserts; the runner fix removes that synthetic setup race, not an API financial change. Flag-OFF remained **9/10**: the pre-existing Profile directory check expects a `Captured` fixture row absent from this isolated dataset; the nine other rollback checks passed. Captures at 2048 dark, 1440 light and 390 dark were inspected privately. The normal migration and source activation are recorded above. [Exact activation receipt](../planning/ledger-view-normal-activation.md).

Final-source nearby warning/spreadsheet selection: Sportsbook cell Save/retry, all twelve warning contexts, and combined corrective return passed. The Accounts notes handoff initially timed out because its older test searched Overview for a field now correctly housed in History / Notes; after targeting that existing stage, the same disposable save/reopen/identity case passed on a focused rerun. Web units **776/776**, typecheck and flagged production build passed. Changed Workbench/combined-source ESLint exited with **0 errors and 10 existing warnings**. API mypy on the two new modules and Ruff on the narrow delta passed. These are engineering checks, not owner Design Acceptance.

## 2 December Account Workbench presentation corrections — #118/#106

| ID | Requested outcome | Approved boundary | Status |
| --- | --- | --- | --- |
| 683.WB10 | Current balance and Pending withdrawal use the normal theme foreground in the Account Workbench aside and Balances stage for positive, negative and zero amounts; ledger readouts retain semantic colour. | Shared Workbench text token and existing financial ledger tokens | COMPLETE — isolated browser reproduced ledger-green text before repair; positive/negative/zero input and display computed colours match `--text` at 1440 light, 2048 dark and 390 dark. Ledger signed colour remains distinct. |
| 683.WB11 | Sign-up date and shared date/time controls keep the glyph, input and native affordance aligned, with one column for date-only fields; check equivalent Workbench adornments. | Shared Material date control and accepted Workbench field treatment | COMPLETE — isolated browser reproduced the two-column date and stacked glyph before repair; final CSS uses one date column, two datetime columns at desktop, vertically centred glyph/input, and an explicit native picker colour scheme. Six Workbench Add surfaces passed the shared adornment/action geometry scan. |

The owner accepts the other reviewed corrections in the bounded Account batch. This pass changes presentation only; normal API and financial/audit authority remain unchanged.

Focused synthetic evidence: both new parity tests failed on the starting source, then six affected V2 tests passed on the corrected candidate. Final dark/light/mobile full-page captures were inspected privately. A corrected-source flag-OFF run passed 10/10, but the last date-rule cleanup run passed 9/10: the unrelated Profile-directory test sometimes cannot find its fixture-specific “Captured” table, despite passing unchanged on the prior run. All Account and six-ledger rollback cases passed. The final cleanup's date-control browser check passed 1/1. Web units passed 764/764. Owner browser sessions and financial records were not used. Owner whole-editor acceptance remains separate.

## 2 December Account context inline-edit clarification — #118/#106

ACCOUNT-BALANCE-HISTORY-001a is **COMPLETE for the owner-approved inline interaction**. The previous visible Edit/Apply/Cancel row and “Apply or cancel” Save block were reproduced in source and replaced by amount-only double-click, keyboard and touch entry. Enter or valid click-away accepts into the native draft once; Escape cancels; equivalent formatting is clean; direct Save persists a valid active input in one click; invalid input remains editable. Synthetic browser verification passed 13/13, including desktop/mobile captures, no write or audit before Save, saved field-level audit, unavailable versus recorded zero, guard/Revert/Discard, failed Save and stale conflict. Flag-OFF passed 10/10; an earlier run's Profile-directory locator ambiguity was narrowed to the intended Account table, preserving the ordering assertion. Web units passed 764/764; typecheck, isolated production build and changed-component lint passed. The previously verified footer alignment, full-row paint, money audit/history, and Account guard/revert corrections are owner accepted. Whole-editor acceptance remains separate; no normal-owner Account write or browser-session access was used.

## 2 December 10:20 source-review follow-up — Account aside lifecycle and audit readers (#118, #106)

The delivered 683.WB8 footer, 684.ROW2 full-row paint and atomic Account money-write evidence remain preserved. Reopened only ACCOUNT-BALANCE-HISTORY-001a for changed-but-unapplied inline draft guard/reset and nested Escape, ACCOUNT-BALANCE-HISTORY-001b for mixed-precision ordering across both history readers and strict Request injection, and 683.WB9 for the three new aside actions' flat shared styling. **Scoped implementation COMPLETE; owner acceptance outstanding.** Before repair, the browser found the 999px pill radius and the source-level dirty/reset/Escape gap; the API endpoint test returned the old whole-second audit first, and API mypy reported the nonoptional Request/None error. After repair, the Account aside registers changed local text with the native guard, Revert/confirmed Discard reset both editors, Keep editing retains text/error and Escape stays in the active field. The three aside controls reuse the flat Lab secondary action. Both history endpoints sort by parsed UTC instant and audit ID for equal instants; raw timestamps and payloads remain intact. The synthetic 7/7 affected V2 run and 10/10 flag-OFF run passed, as did 50/50 affected API tests in the feature and exact normal-API patch rehearsal. Web units 764/764, web typecheck/build and changed-source lint passed. Root API mypy improved from three errors to two unchanged errors in Account capability chronology and task annotations; these baseline typing errors remain open. The broad portable export/restore fixture failures remain separately documented. Private desktop/mobile captures were inspected and not committed.

## 2 December owner correction — Account money editing and full row paint (#118, #106, #86)

| ID | Area and requested outcome | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| 683.WB8 | Align More actions, Cancel and Save controls in all six Workbench footers, closed and expanded. | Sportsbook/connected Lab full-frame footer | COMPLETE; owner accepted this reviewed correction — direct control geometry checked at 2048 dark, 1440 light and 390 dark. |
| ACCOUNT-BALANCE-HISTORY-001a | Edit Current balance and Pending withdrawal in the persistent Account aside from every stage, using the native draft and footer Save. | Existing Balances controls and compact ledger editor | COMPLETE for the clarified amount-only interaction; 13/13 affected synthetic browser and 10/10 flag-OFF passed. Earlier draft/guard/audit evidence remains valid. |
| ACCOUNT-BALANCE-HISTORY-001b | Audit actual Account money changes with before/after, exact server time and source/actor where available; show both histories. | Existing Account audit and balance observation | COMPLETE; owner accepted this reviewed correction — synthetic API verified current-only, pending-only, combined, notes-only, Archived, invalid/stale, exact audit time and Account-only portable export/restore. |
| 684.ROW2 | Paint every direct record-row cell for hover and selection, including identity and Actions, across owned/combined ledgers. | Lab spreadsheet selection and warning row | COMPLETE; owner accepted this reviewed correction — actual browser checked all twelve contexts, horizontal ends, hover/selection/blur and Account Actions. |
| 683.WB9 | Check adjacent money/date, stage, summary, scroll and return parity across six Workbenches; fix demonstrated drift. | Accepted Sportsbook/connected Lab Workbench | COMPLETE for the bounded reviewed correction; owner accepted that scope. Whole-editor acceptance remains separate. |

The #106/#86 withdrawal follow-ups remain separate: editing an aggregate Pending withdrawal is not a transfer, request time, destination or receipt and does not activate scheduling.

Before repair, the synthetic browser found the Account More actions control 6.4px lower than its footer peers, absent aside Edit affordances and an unpainted Actions cell; the synthetic API failed on the missing `money_changes` payload. After repair, focused V2 browser checks passed 7/7 and final row/footer checks 2/2; nearby V2 checks passed 14/14. The corresponding flag-OFF runs passed 10/10 each. The earlier 9/10 flag-OFF Notification History failure remains historical evidence; its unchanged test passed in these later isolated runs. Web units passed 764/764; typecheck, build and changed-source lint passed. Patched API focused tests passed 37/37 plus the Account-only export/restore round trip. The broader portable export (4) and restore (9) failures reproduce identically on untouched `a264709` due the existing Sportsbook Account-eligibility fixture. Private captures and logs remain uncommitted. Manual spoken screen-reader and owner acceptance remain unverified.

## 1 December 10:05 source review follow-up — PD-FIX-683.WB5/WB7 (#118)

The reviewed `ab5273c` composition and its successful evidence remain intact. These three bounded source findings are corrected in the feature candidate; owner Design/Interaction Acceptance remains outstanding.

| ID | Observed gap and required correction | Status |
| --- | --- | --- |
| 683.WB7a | Account summary had a 16px sticky offset and 850px static breakpoint instead of the Sportsbook/Lab 0px and 700px rules. | COMPLETE in candidate — removed Account overrides; synthetic browser compared computed position/top with Sportsbook at 1440px and 780px, then scrolled a long Access stage and measured the summary at viewport top. Private scrolled captures retained. |
| 683.WB7b | Unscoped hiding of the Account Overview anchor broke flag-OFF scroll navigation. | COMPLETE in candidate — hide the anchor only in V2 and retain its legacy scroll margin. The flag-OFF browser scrolled the Account form, activated Overview, and found the visible anchor within the form viewport. The V2 first-field alignment remains covered by the affected suite. |
| 683.WB5a | Shared header replacement removed the accepted close control from synthetic Lab Free Bet/Casino. | COMPLETE in candidate — restored the Lab header/close component and gave the five native V2 adapters a distinct page-flow context component. Browser exercised both Lab dirty-exit guards and the native Free Bet context. |

Before repair, the new tests failed against untouched `ab5273c` on the Account 16px offset, hidden legacy Overview anchor and missing Lab header. After repair, the complete affected V2 browser suite passed 14/14; web units passed 762/762; typecheck and build passed; lint had zero errors and 12 existing warnings. Flag-OFF rollback passed 9/10: the sole Notification History narrow-layout geometry failure also reproduced on untouched `ab5273c` and is unrelated to these changes. Synthetic browser evidence is under ignored `data/private/evidence/cp117-fix683-685/` and `data/private/evidence/cp117-spreadsheet-integration/flag-off/`; it is not committed. The accepted six-ledger composition, capability history, warning returns, Extra Place widths/focus and PD-FIX-684/685 evidence remain in force. Manual spoken screen-reader and owner Design/Interaction Acceptance remain open.

## 30 November 15:30 owner rejection — PD-FIX-683 Workbench parity (#118)

The owner rejected the complete Account Workbench and the equivalent five-ledger composition at `8b2eeb8`. Its Review-button and Extra Place width/focus evidence remains valid for those bounded repairs; it did not establish whole-Workbench parity. **The shared Workbench correction is implemented and under final verification; owner Design/Interaction Acceptance remains outstanding.** Sportsbook's current accepted Workbench and the frozen connected Lab are the presentation reference. Normal API and Account capability authority remain unchanged.

| ID | Observed gap and required correction | Status |
| --- | --- | --- |
| 683.WB1 | Two composition families: Sportsbook page head/context/grid versus financial header/columns. Reuse the accepted full composition for the other five ledgers. | COMPLETE in candidate; shared page head, context, numbered rail, grid/card/aside and footer now render in all six V2 editors |
| 683.WB2 | Account and other V2 editors retain small header/circular close; the route inserts a duplicate Back to combined banner. Use accepted heading, context, breadcrumb and guarded return. | COMPLETE in candidate; full-page context replaces circular close and duplicate banner; guarded Cancel and return route retained |
| 683.WB3 | Account rail scrolls to a complete form rather than selecting Overview, Access, Balances, conditional Commission or History / Notes panels. Preserve drafts and warning/validation focus. | COMPLETE in candidate; actual selected, hidden/inert panels retain draft and target validation focus |
| 683.WB4 | Account is uncapped, has a grid-consuming overview anchor and noncanonical field/card geometry; other editors use different column proportions and card treatment. | COMPLETE in candidate; Account uses the Sportsbook 1500px inner frame and shared card/aside proportions, with the overview anchor removed |
| 683.WB5 | Free Bet, Casino and Cash footers sit in the form column; context asides and scroll/footers differ from Sportsbook. Preserve native commands in a full-frame footer. | COMPLETE in candidate; full-frame action rows and native commands, with Cash/Extra Place nested legacy surfaces corrected |
| 683.WB6 | Render and measure six ledgers in owned/combined Add and populated Edit at 2048 dark, 1440 light and 390 dark; inspect top and footer images with actual theme assertions. | COMPLETE for synthetic rendered comparison; 18 owned Add, 18 owned Edit and 36 combined-entry Add/Edit top/footer pairs are private; the six-ledger owned Add/Edit geometry regression asserts theme and frame/rail/card/aside/footer edges at all three sizes |
| 683.WB7 | Verify stages, draft retention, warning/validation focus and return, dirty Cancel, save/retry/reopen, capability history, Extra Place width/focus, 684/685 and flag-OFF; then commit/push/serve exact revision. | COMPLETE in feature candidate after focused synthetic and flag-OFF checks; owner Workbench acceptance remains outstanding |

1 December synthetic evidence: the new Account composition regression failed on untouched `8b2eeb8` before repair because its page head and selected panel were absent. The repaired affected Workbench browser suite passed 12/12; the final-source geometry rerun passed across all six owned Add/Edit surfaces at 2048 dark, 1440 light and 390 dark. Measured frame widths are 1500px, 1158.5px and 343px respectively, identical across the six editors; the main/aside/footer edges match Sportsbook to within 2px. Mobile Cash's previously clipped four-step rail now wraps with `scrollWidth = clientWidth = 343px`. Synthetic combined-route Add/Edit captures assert actual theme and no document overflow; the combined-entry regression also verifies that no duplicate return link appears above the Workbench. Account capability History / Notes was inspected expanded in the actual V2 card. Final focused runs: warning adoption 9/9, Account capability 6/6, owned/combined entry 1/1, Free Bet/Casino persisted Add/Edit 2/2, web units 762/762, typecheck and build passed, lint 0 errors/12 existing warnings, flag-OFF 9/9. The earlier broad visual failures remain historical evidence; this bounded correction used affected geometry assertions and 72 owned/combined states with 144 private top/footer captures. This paragraph is implementation evidence, not owner acceptance. Private captures and fixture identities are excluded from commits and public issue comments.


## 28 November Accounts and twelve-ledger correction — #118/#116

30 November bounded source review (#118, 12:58 GMT): PD-FIX-683 was reopened for two compatibility findings. `AccountReviewButton` replaces its base `button-link` when a V2 class is supplied, while the Sportsbook secondary-action rule required both classes. Extra Place owned resized column widths inside the table that unmounts for the full Workbench. Focused synthetic regressions first failed with a 29.19px Sportsbook Review control against the approved 42px minimum and with a lower-row Extra Place field 179px above the viewport. The repair makes the shared V2 secondary-action class self-contained, preserves Extra Place widths in its ledger owner, and reveals entry focus once for that ledger. The two regressions now pass in dark/light Account and Sportsbook states and through Extra Place ordinary Escape, close and warning return with width, scroll, panel and focus assertions. The complete affected browser run passed **19/19**; web units **762/762**, typecheck, build and changed-source lint passed. The final-source flag-OFF phase passed **9/9** after its focused V2 entry check. PD-FIX-684/685 remain completed for supported interactions; native reorder, the archived 46-case log, prior broad visual failures and owner acceptance retain their prior limits.

29 November source-review follow-up (#118, 28 November 21:57 GMT): reopen PD-FIX-683 for ordinary Add/Edit keyboard entry and stable identity-based return focus, Account/Extra Place warning return, Account V2 legacy controls, Cash failed-save placement, and exact flag-OFF class geometry; reopen PD-FIX-684 verification for a selected non-first Account cell and full row boundary through scroll/resize/reorder; reopen PD-FIX-685 for Account-specific Type, Status, Group and Platform explanations in owned and combined views. Preserve the 28 November implementation evidence below; its earlier completion claim does not cover these findings. PD-FIX-686 cleanup stays blocked on exact workbook/import provenance. The 46 visual failures require per-case classification against the untouched `8ae1ab0` source and the four focused reruns before claims of baseline or closure.

29 November synthetic repair evidence: the new Account Add and combined Type regressions failed on untouched `00db784` and untouched `8ae1ab0` before repair and passed after it. An actual non-first Account Type selection on `8ae1ab0` left the entire row without selected background; only the Account ID had an unrelated separator shadow. The repaired-source `cp117-fix683-685.spec.ts` passed **8/8**: all twelve selected/blocked grid contexts; six owned Add and six combined Review entries; populated Account Edit with capability review and real footer at 2048 dark, 1440 light and 390 dark with asserted themes and form/aside alignment; every cell in the selected Account row after horizontal scroll and resize; exact Account/Extra Place warning-trigger return; and Cash failed Save, retained draft and persisted retry. The warning and Cash cases now use separate disposable Profiles, archived after use; a four-case sequential check passed with the two previously affected combined Account scope/read tests. Permanent deletion was correctly rejected by existing financial-history retention rules. The wider six-ledger V2 interaction suite passed **13/13** with four flag-OFF cases skipped in that V2 phase, and separate flag-OFF rollback passed **9/9**. Untouched `8ae1ab0` flag-OFF Account, Free Bet and Casino modals retained their original classes, 1240×860 geometry, 21.6px padding and overflow modes in a 1440×900 viewport; the repaired candidate has the same classes, width, height, padding, background and overflow, with final settled-position comparison queued. Web units **762/762**, web typecheck and production build passed. Root typecheck still reports two unchanged API mypy errors in `account_capabilities.py:169` and `task_annotations.py:370`.

The fresh full visual run was **339 passed / 22 failed** on the candidate, compared with **335 passed / 26 failed** on untouched `00db784` under equivalent isolated settings. Nineteen case identities failed in both. The three candidate-only cases (two opportunity journeys and a Sportsbook breadcrumb run that hit a synthetic web `ECONNRESET` before setup) passed **3/3** in an isolated final-source rerun; this does not turn the original broad run into a clean pass. Seven untouched-only failures were task annotation cases. The historical 28 November **46-failure** run retained its total and four named corrected assertions but not its individual case log; the other 42 cannot be extracted retrospectively. The complete fresh per-case comparison is kept in private evidence. No changed Account, Extra Place or Cash visual case failed. The full final-source V2 integration rerun passed **163 with five flag-OFF cases skipped in that V2 phase**, followed by **9/9 flag-OFF**. The legacy modal class, width, height, padding, background and overflow matched untouched `8ae1ab0`; the settled vertical-position probe missed the short rollback runtime window, so exact y-position parity is unverified.

The owner rejects remaining legacy editor and protected-cell presentation. The approved connected Lab and shared V2 Workbench patterns govern presentation; native ledger commands, Account capability authority and flag-OFF rollback retain their existing meaning. The separately committed Account activation record `d9620c531214c6059e0acbe2091fb2803aa2474f` is integrated into this branch before these changes. Owner acceptance remains separate.

| ID | Area and requested outcome | Approved equivalent / boundary | Status |
| --- | --- | --- | --- |
| PD-FIX-683 | Accounts V2 Add, populated Edit, row/toolbar Open, protected review, warning correction and combined handoff use the shared Workbench presentation, with Overview, Access, Balances, Commission and History / Notes including capability review. Check all six ledgers in owned and combined scope for equivalent legacy entry gaps. | Connected Lab/shared V2 workbench composition with native Account commands and each ledger's domain stages; old modal only under flag OFF. | COMPLETE for scoped implementation and supported journeys; owner acceptance and exact flag-OFF settled y-position remain unverified |
| PD-FIX-684 | First Account ID and every selected/read-only/sticky grid cell retain the approved active-cell outline and selected-row treatment through scroll, resize and reorder in twelve contexts. | Shared `LedgerTableScroll` selected-cell state and Lab grid focus/selection tokens. | COMPLETE for all twelve supported grids, non-first Account selection, panning and resize; user-driven native reorder state remains unverified because no native reorder command exists |
| PD-FIX-685 | Replace `LedgerCellReviewPopover` legacy pill, shadow and glow with flat Lab controls and specific restriction copy; preserve Escape, focus return and deliberate native review. | Shared Lab warning/action surfaces and protected-cell contract. | COMPLETE for specific Account Type, Status, Group and Platform copy and owned/combined protected-cell journeys; owner acceptance outstanding |
| PD-FIX-686 | Read-only exact Account identity, workbook/source and dependency reconciliation; prepare a private per-ID remediation proposal, with no owner mutation. | #116, CP-023/PD-FIX-256, accepted workbook/import/restore audit evidence and current Account/capability history. | COMPLETE for read-only audit; cleanup BLOCKED on provenance and separate owner authorisation |

Synthetic authenticated browser, theme/viewport, twelve-context entry and rollback evidence is required before any UI item is marked complete. Do not infer owner acceptance from a component import or a passing table test.
The real owned/combined ledger tables expose column resize and visibility controls, but no supported column-reorder command was found in the six native grid implementations. PD-FIX-684's non-first-cell, panning and resize checks exercise current behavior; an actual user-driven reordered-grid state remains **unverified** rather than being inferred from the Lab's separate reorder simulation.

The 28 November synthetic entry check exercised Add in each owned ledger and protected Review from each combined ledger. Accounts, Sportsbook, Free Bets, Casino Offers, Extra Place and Cash Adjustments each opened one V2 page-flow Workbench in owned and combined scope; no legacy primary modal remained mounted. The existing native stage/field and Save authorities remain ledger-specific. This is entry and presentation evidence, not a claim that every financial mutation or owner visual acceptance passed. Account Add/Edit, capability review, selected first/sticky cell, protected-cell focus return and flag-OFF rollback have separate focused checks in `cp117-fix683-685.spec.ts` and `cp117-account-capability.spec.ts`.

Final-source verification, 28 November: the complete V2 integration phase passed **159/164 with 5 flag-OFF cases intentionally skipped in that phase**; source-default-OFF rollback passed **9/9** in the separate focused run. Web units passed **762/762**, typecheck and build passed, and changed-source lint had zero errors and three pre-existing unused-label warnings. The full visual phase ran **361 cases: 315 passed, 46 failed**. Its six-ledger full-page and native-editor handoff checks, Account Lab route comparisons at 1440/900/390 in both themes, and the new Account/selected-cell/protected-popover checks passed. Older Position, Reports, Sportsbook workbench geometry, opportunity fixture-count and partial-fill comparison cases failed; these are not silently reclassified as accepted parity. Four stale assertions for the approved page-flow footer, ledger banner exclusion, flat protected action label and Account Add wording were corrected and passed **4/4** in a fresh synthetic visual rerun. The broad visual phase was not clean and did not reach its own rollback step; the separate rollback result is stated above.
The four focused rerun cases are traceable to test-only commit `cf801822`: `cp117-management-adoption` Account Workbench Add wording, `cp117-rejected-parity` protected action label, `cp117-sportsbook-followup` ledger/Workbench banner exclusion, and `cp117-visual-adoption` page-flow footer visibility. They were expectation updates for already approved behavior, not proof that the other 42 failed visual cases passed.

| Ledger | Owned entry | Combined entry | Native authority retained |
| --- | --- | --- | --- |
| Accounts | Add and populated Edit in page-flow Account Workbench | Protected Review hands exact Account to owning Profile Workbench | Account Save, balance review, capability history |
| Sportsbook Bets | Add in established full-page Sportsbook Workbench | Protected Review hands exact bet to owning Profile Workbench | Placement, settlement, audited correction |
| Free Bets | Add in page-flow Free Bet Workbench | Protected Review hands exact reward to owning Profile Workbench | Award, placement, settlement, correction |
| Casino Offers | Add in page-flow Casino Workbench | Protected Review hands exact offer to owning Profile Workbench | Offer-type workflow, wagering, settlement |
| Extra Place | Add in page-flow Extra Place Workbench | Protected Review hands exact position to owning Profile Workbench | Placement, result and correction |
| Cash Adjustments | Add in page-flow Cash Workbench | Protected Review hands exact adjustment to owning Profile Workbench | Explicit Edit, financial Save and audit |

PD-FIX-686 read-only normal Account reconciliation: the private per-ID report is `data/private/evidence/cp117-fix686/account-reconciliation.json` and is excluded from Git. Three repeated-label groups contain 28, 23 and 2 Account IDs, respectively. All 53 have Account audit history. One group has historical label-only Sportsbook/Free Bet/Casino dependencies that cannot be allocated safely to a particular Account ID by label alone. Current direct balance/capability/commission or import/restore identity links do not resolve these groups; the available local workbook hashes do not establish an exact source match. Preserve all IDs and their history until the exact provenance and dependency mapping is reviewed. No filtering, merge, deletion, reimport or owner write is authorised by this audit.

**Current CP-117 Sportsbook acceptance, 2026-11-18:** Owner Design and Interaction Acceptance are **REJECTED**. PD-FIX-601/605 below record historical synthetic evidence and are reopened by PD-FIX-606–613 at the end of this register. The current correction measures matching common shell/rail/card geometry, while required production-only Offer, Matching, Placement, protected record and footer content still needs the grouped Lab amendment decision in `plum-duff-ledger-modal-parity-contract.md`. No old pass count is owner approval.

## CP-117 rejected Sportsbook composition correction — 2026-11-17 / #118

The owner rejected the prior Sportsbook Design and Interaction candidate. Implementation evidence below does not imply owner acceptance. The approved Lab owns presentation; the Profile-owned native workflow owns financial Save, placement, settlement and correction.

| ID | Lab source and real boundary | Observed defect and correction | Implementation status |
| --- | --- | --- | --- |
| PD-FIX-601 | `renderBetEntry`, shared `DesignBetWorkbench*`, `.entryGrid`, `.entryFields`, `.calcSummary`, `.stepper`, `.entryFooter`; native Sportsbook workbench | The real body and footer scrolled independently inside a capped surface, and native conditional tabs replaced the five-stage rail. V2 now uses the shared five-stage rail, natural page scroll, shared field/summary surfaces and a normal-flow contextual footer. Requirements only reports recorded readiness; Matching/Placement retain native controls and review guards. Production-only fields and the coupled Matching/Placement form remain a visible extension, not a claim of identical content. | COMPLETE in implementation — paired populated stage captures, computed geometry, full integration and visual regression pass. Owner acceptance remains pending. |
| PD-FIX-602 | Lab `DesignLabLedgerGrid`, real `LedgerTableScroll`, shared `installLedgerGridPan` | Real text previously selected instead of panning. The same thresholded pointer interaction now pans over ordinary cell text in Lab and V2; selected cells use `cursor:cell`, editor inputs retain text selection, and keyboard/scrollbar movement remains. | COMPLETE in implementation — Lab/real drag, no-activation and read-only table regression checks pass. |
| PD-FIX-603 | Shared `DesignLedgerPagination`, Lab grid and six native/combined ledger shells | Removed horizontal arrow controls from V2 and Lab. Top and bottom pagination share page/size state and hide useless navigation on one-page or empty results. Financial rows and page-size choices remain native. | COMPLETE in implementation — six-ledger top/bottom synchronization and empty/single-page checks pass. |
| PD-FIX-604 | `LedgerFloatingCellEditor` and native Sportsbook draft | Escape now restores only the active field, closes the compact editor, returns focus and emits no Revert toast; unrelated workbench draft changes remain. Explicit Revert is separate. | COMPLETE in implementation — changed-but-unsaved browser case and persisted value check pass. |
| PD-FIX-605 | Frozen Lab populated states and disposable native records | Paired Offer/Requirements/Matching/Placement/Review captures at 900px dark, plus 1440px light and 390px dark Offer captures, compare actual workbench geometry and theme surfaces. Chromium zoom and protected journeys remain in the existing suite. | COMPLETE as synthetic evidence — full V2 integration 140 passed / 5 skipped; final-source visual 274/274; rollback 9/9. Owner Design/Interaction Acceptance remains pending. |

At 1440px light, the Lab/native rail is 44px, its active background is `rgba(0,91,99,.12)`, form/aside backgrounds are `rgb(255,255,255)`/`rgb(240,242,244)`, and both columns start at x=264/1005.86. At 390px dark, both rails are 148px with active background `rgba(104,212,216,.16)` and form/aside backgrounds `rgb(17,19,22)`/`rgb(27,30,34)`; the native outer gutter is 2px wider. Native body overflow is visible and footer position is static in both comparisons. These are synthetic presentation measurements, not financial-result parity or owner acceptance.

## CP-117 rejected Sportsbook workbench and typed cells — 2026-11-16 / #118

Owner Sportsbook Design and Interaction Acceptance remain **REJECTED** until the corrected candidate is reviewed. The statuses below describe implementation verification only.

| ID | Requested outcome and affected surface | Approved equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-121 | V2 Sportsbook Open, Add, Quick Capture and protected-review entries use exactly one full Lab-composed workbench surface, with native Save, correction and unsaved-change authority; flag OFF retains the old modal. | Design Lab Sportsbook workbench and shared financial-workbench components. | COMPLETE in implementation — application-level V2 workbench and zero legacy primary dialogs verified through all entry points, mobile, 200% zoom, full visual/integration suites and flag-OFF rollback. Owner Design Acceptance remains rejected pending review of the correction. |
| PD-PR-117A-122 | Eligible Sportsbook grid fields expose datatype-aware compact controls and persist through Profile-owned native validation/Save in owned and combined scope. Protected/calculated/lifecycle fields explain the restriction. | Lab floating-cell editor, native Sportsbook form controls and `real-ledger-cell-editing.md`. | COMPLETE for the displayed independently writable columns — Event Name/Campaign Tag text, authorised Bookmaker select and Settles datetime in eligible planning rows; owned/combined persisted Save/reload and failed-Save retry pass. Coupled offer/strategy/status/financial columns remain deliberate workbench review, not inline parity. No standalone writable numeric/boolean Sportsbook grid column exists. |
| PD-PR-117A-123 | Stage entry uses stored lifecycle evidence and preserves conditional financial stages, focus, return context and correction safeguards across all workbench entries. | `sportsbookWorkbenchEntry()` and approved Lab stepper presentation. | Historical CP-117A implementation evidence. The owner has now approved a five-stage visual rail in PD-FIX-601, while native conditional financial transitions and settlement/correction mutation acceptance remain governed and separately unverified. |

Final-source synthetic evidence: V2 integration 138 passed / five expected flag-OFF-phase skips; complete visual 266/266; legacy rollback 9/9; web units 748/748; typecheck and build passed; changed web source lint had zero errors and seven existing warnings. The first reused-storage visual run failed 14/266, including five stale modal assertions, one no-op retry fixture and long unrelated timeouts; focused reruns passed, then the fresh-storage full rerun passed 266/266. Private paired captures and recordings are indexed in `data/private/evidence/cp117-design-review/INDEX.md`.

## CP-117 persistent Today selection — 2026-11-15 / #118

| ID | Requested outcome and affected surface | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-119 | Today Needs Action, opportunity, tracked and shared Lab rows keep the selected tint, edge and chevron after click-away or focus transfer; only row transfer, X, Escape or invalidated selection clears it. | `DesignTodayTaskRow` explicit expanded/pressed state and shared Task Details inspector. | COMPLETE in implementation — the unfocused tint and stale filter selection failed before correction; light/dark, Lab Board, tracked/opportunity, transfer, X, Escape and filter lifecycle browser cases now pass. Owner visual acceptance remains outstanding. |
| PD-PR-117A-120 | Desktop and mobile Today inspector show one continuous cyan selection accent on the full outer left edge, including beneath the sticky header and during internal scrolling. | Shared `detailPane`/`mobileDetail` boundaries and semantic primary token. | COMPLETE in implementation — 3px outer semantic border sampled at top/middle/bottom before and after internal scroll; 900px, 390px and actual Chromium 200% checks pass. Owner visual acceptance remains outstanding. |

Current focused synthetic regression: 34/34 affected visual/interaction cases, eight Today integration cases, nine flag-OFF rollback cases and 747/747 web units passed; web typecheck/build passed. Lint reported zero errors and 12 existing unrelated warnings. No API, annotation, financial, authentication or desktop-width authority changed. Private paired captures are in `data/private/evidence/cp117-visual-adoption/playwright/cp117-selected-width-selec-*/persistent-selection-*.png`.

## CP-117 selected task and desktop width — 2026-11-15 / #118

| ID | Requested outcome and affected surface | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-117 | Today selected Needs Action, opportunity, tracked and future recurring rows visibly connect to their inspector in both supported selection modes; focus and source urgency remain distinct. | Shared `DesignTodayTaskRow`, Lab/real `DesignTodayDetail` and semantic primary/focus tokens. | COMPLETE in implementation — dark/light selected row, opportunity, tracked row, mobile drawer, focus and Lab pressed-mode browser checks passed. Owner visual acceptance remains outstanding. |
| PD-PR-117A-118 | Reclaim about half the unused full-desktop side gutters across V2 routes without changing sidebar, modal or narrow-screen geometry. | Shared V2 `.page-shell` boundary, existing mobile gutters and scroll-contained ledger grids. | COMPLETE in implementation — 2000px visible gutters measured 134.5px → 64.5px per side on Position and combined Sportsbook (52% reduction); 19 V2 routes and 1600/1280/900/390px plus 200% checks have no document overflow. Owner visual acceptance remains outstanding. |

The final-source synthetic run passed V2 integration 138 with five expected skips, visual 252/252, and flag-OFF rollback 9/9. Web units 747/747, typecheck and build passed; lint had zero errors and 12 existing unrelated warnings. Private paired screenshots and measurements are in `data/private/evidence/cp117-visual-adoption/playwright/cp117-selected-width-*`. The urgent red source cue remains on the inspector's inner content; the selected accent is on its outer pane.

## CP-117 Today opportunity regression correction — 2026-11-13 / #118

| ID | Requested outcome and affected surface | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-110 | Compact, nonrepeating Opportunity Details hierarchy, source properties, guidance and prominent personal fields | Shared `DesignTodayDetail` Task Details inspector | COMPLETE — populated four-opportunity and single-heading browser cases pass. |
| PD-PR-117A-111 | Bounded desktop/mobile inspector with reachable header, actions and internal scrolling at bottom scroll and 200% zoom | Shared Today detail pane and mobile drawer | COMPLETE — bottom-scroll, internal-action reachability, 900px/390px and actual 200% cases pass. |
| PD-PR-117A-112 | Needs Action and Tracked Tasks pager scoped to the collection, hidden for zero/one page; opportunities retain own disclosure | Shared Today collection | COMPLETE — empty, single-page and paginated collections pass. |
| PD-PR-117A-113 | Banner/header X uses current version and preserves pending personal notes, history and truthful failure/retry | Versioned annotation authority and shared tracked card | COMPLETE — pending note, external version advance, genuine 409, failed PATCH/Retry and count cases pass. |
| PD-PR-117A-114 | Stable Track/Untrack/Review buttons with busy, success, failure and focus feedback | Shared Task Details actions | COMPLETE for tested controls — held PATCH verifies stable width, disabled/busy state and acknowledgement; existing header focus regression passes. Manual screen-reader acceptance remains unverified. |
| PD-PR-117A-115 | Compact banner loading and acknowledged updates without expanded flash or avoidable layout jump | Shared tracked banner | COMPLETE — initial skeleton geometry, compact refresh and independent hide/show cases pass. |
| PD-PR-117A-116 | Synthetic browser journeys, matched geometry, timing and final-source regression evidence | CP-117 isolated runner and approved Lab | COMPLETE — V2 integration 138 passed/5 expected skips, visual 246/246, flag-OFF 9/9, web units 747/747, web typecheck/build and changed app-source lint passed. |

Before correction, focused synthetic browser checks reproduced the empty pager, repeating inspector hierarchy and stale-version banner X. The first complete integration run had five failures from superseded pager/banner assertions and a data-ready timing race; the first complete visual run had 11 failures from shared-fixture state and loading-skeleton assumptions. Those test fixtures/assertions were corrected without relaxing financial or permission checks; the final complete runs above are clean. A synthetic pending-note → Untrack sample acknowledged in 901 ms and settled after two frames in 931 ms; it includes two PATCH requests, one version preflight GET and source-context reads, and is not a server-latency claim. Owner visual acceptance and manual screen-reader verification remain separate.

## CP-117 actionable tracked opportunities — 2026-11-13 / #118

| ID | Requested outcome and affected surface | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-106 | Today opportunity row and tracked-card detail link open one Profile-owned Opportunity Details inspector, with explicit Accounts navigation and deep-link recovery. | Existing `DesignTodayDetail`, Today side pane/mobile drawer and typed opportunity occurrence. | COMPLETE in V2 — synthetic row/deep-link/Accounts journeys and responsive captures pass; owner visual acceptance outstanding. |
| PD-PR-117A-107 | Real and Lab tracked banners start compact, retain explicit hidden state, and stay stable during reads and annotation updates. | Shared tracked banner/header presentation and Lab compact variant. | COMPLETE in V2/Lab — old expanded preference ignored, manual expansion and hidden show-again verified. |
| PD-PR-117A-108 | Advisory cards use View details and concise truthful guidance; expanded cards show personal Next action when saved. | `DesignTrackedTaskRow` and existing opportunity suggestion row. | COMPLETE in V2 — synthetic banner/header deep-link and saved Next action verified; normal Next action awaits activation. |
| PD-PR-117A-109 | Viewer/Profile/occurrence-scoped Next action, Notes, Mark reviewed and Reopen persist with conflict safety and history, separate from source resolution. | Existing versioned task annotations and the approved additive normal activation. | ACTIVATED locally at API `a8f9ca1` and web `88e4b45`; protected migration and synthetic tests passed. Owner live persistence, fresh sign-in and Design Acceptance remain unverified. |


## CP-117 owner table and workbench interaction correction — 2026-11-12 / #118

The owner rejects the current Today/Opportunities and ledger interaction candidate. These IDs preserve the complete requested correction; earlier visual and scalar evidence does not close them.

| ID | Requested interaction | Status |
| --- | --- | --- |
| PD-PR-117A-97 | Today opportunity counts, scoped Track All, footer layout and exact separate normal activation proposal | NEEDS VERIFICATION — counts, scoped synthetic batch and footer pass final visual/integration; normal opportunity source activation awaits separate owner approval. |
| PD-PR-117A-98 | Lab Opportunities capture/Prospecting composition, real governed paths and secondary authorised source list | NEEDS VERIFICATION — shared overview, Profile choice and unsaved Quick Capture continuation pass final browser checks. Arbitrary-offer persistence has no approved authority; owner Design Acceptance is open. |
| PD-PR-117A-99 | Shared read-only/editable horizontal table drag with safe click/selection boundaries; Position spacing | COMPLETE for implemented scope — Position, Profiles directory and formal Period P&L/Explorer tables use the shared read-only boundary; editable Sportsbook drag does not select/open, and 390px report containment passes final suites. Other genuinely overflowing tables should reuse the same boundary when changed. |
| PD-PR-117A-100 | Explicit typed cell-capability map and native governed compact editors across six ledgers and both scopes | NEEDS VERIFICATION — every combined display column is typed; Account Access Channels, Extra Place Runner/Race, eligible Extra Place bookmaker/date/stake and Free Bet/Casino expiry use Profile-owned controls. Protected calculated, settled, placed and lifecycle-coupled fields retain a specific governed review path; handoff is not inline parity. Owner interaction/design acceptance remains separate. |
| PD-PR-117A-101 | Selected row, deliberate single workbench and no duplicate primary editor host | COMPLETE for implemented scope — all six owned and six combined selected-row paths open one owning-Profile workbench, with no-selection disabled and separate new-record entry; final V2 integration passed. |
| PD-PR-117A-102 | Per-ledger lifecycle initial stage, completion/required/urgency cues without new financial rules | NEEDS VERIFICATION — focused resolver cases cover incomplete setup, partially placed, ready for settlement, settled/correction, Free Bet and Casino offer variations; placed Extra Place opens native Settlement review. Sportsbook/Free Bet event dates no longer create false settlement-deadline urgency. Cash and Accounts retain native non-bet entry. Owner stage-navigation decision remains open. |
| PD-PR-117A-103 | Anchored vertical-dots row menu with permitted commands, focus and confirmation | COMPLETE for native row commands — Sportsbook/Free Bet/Casino/Extra Place/Cash anchored menus and keyboard dismissal pass browser checks. A 390px sticky Actions clipping regression was corrected and bounded in final integration; combined rows retain only their applicable owner-handoff command. |
| PD-PR-117A-104 | Persist eligible enum, date/time and numeric cell edits through native Profile-owned authority in owned and combined ledgers; use typed controls, record-state gates and retained failed drafts | COMPLETE for verified eligible fields — three missing-control journeys failed before correction; owned/combined Extra Place bookmaker/date/stake and Free Bet/Casino expiry now persist through the existing Profile-owned Save. Invalid/stale/rejected Save retains the draft, and foreign Profile/placed rows stay protected. Full final-source V2 138 passed/5 expected skips, visual 223/223, rollback 9/9. Other coupled financial fields and owner Design Acceptance remain separate. |
| PD-PR-117A-105 | Complete stored-evidence workbench entry and urgency verification across Sportsbook, Free Bet, Casino and Extra Place without inventing deadlines or completion | COMPLETE for the bounded stage-state check — resolver and browser cases cover incomplete, placed, partial lay, settled and conditional stages. Recorded event dates no longer create false settlement-deadline urgency. Sportsbook fixed-stage navigation remains an owner decision. |

Current correction evidence: V2 integration 138 passed with five expected flag-OFF-phase skips, visual 223/223, flag-OFF rollback 9/9, web units 747/747, typecheck and changed-file lint zero errors. The first complete V2 attempt was 137 passed/5 skipped/1 failure: the new enum test left one synthetic Account in the shared fixture. Its disposable Profile now archives after the journey; the two-test order check and complete final-source rerun pass. These checks do not confer owner Design Acceptance or normal opportunity-source activation.


## CP-117 rejected Today and ledger parity — 2026-11-11 / #118

The owner rejected the previous Today and ledger presentation candidate. The connected Lab is frozen as the reference at web `7629c801513909f3c60648cc027d7ea6158e2abd`; native financial commands remain authoritative. These items reopen affected acceptance without erasing prior implementation or owner decisions.

| ID | Affected surface and observed defect | Canonical reference and acceptance check | Status |
| --- | --- | --- | --- |
| PD-PR-117A-90 | Today Needs Action is one paginated list with no Past Recorded Date, Immediate Review, Date Today, Upcoming or No Recorded Date subgroup headings. | `DesignLabToday` urgency groups; source-derived dates and priorities, one eight-item page and inspector-open Track behaviour. | COMPLETE — source-derived groups, priority-first group ordering and eight-item page pass focused real-page checks and final visual 216/216. Owner visual acceptance remains separate. |
| PD-PR-117A-91 | Today rows/details use a generic due timestamp and plain provider/status evidence. | Lab date context, canonical bookmaker identity and ledger semantic status; exact typed source meaning, London clock and unknown-date treatment. | COMPLETE — typed date presenter and canonical provider/status components pass source, rendered and final visual checks. Owner visual acceptance remains separate. |
| PD-PR-117A-92 | Today and dedicated Opportunities use bespoke prose cards and links without the Lab suggestion icon/chevron; trackable source coverage is unproven. | Shared `DesignTodayTaskRow` suggestion variant and governed opportunity source/annotation authority; bounded list, accurate counts and truthful Track All. | NEEDS VERIFICATION — shared rows and shortlist pass; approved local normal API source extension is active at `4edc473`, and local web opportunity tracking is enabled. Synthetic batch tracking passes; owner authenticated read and Track/refresh remain unverified. Source default remains OFF. |
| PD-PR-117A-93 | Profile-owned and combined ledger composition omits working Lab range/status/action/secondary scroll hierarchy and source-derived row review treatment. | `DesignLabLedgerGrid` page head, toolbar, table and horizontal controls, with real required columns and owned commands. | IN PROGRESS — paired whole-page Lab/owned/combined captures now cover six modules at 900px and 390px in both themes. Extra Place titles, combined action placement, one wrapping Lab toolbar in native and combined V2, concise results and mobile default table now follow the Lab. Five dated modules passed owned-versus-combined custom-window, alternate-anchor, invalid-date and refresh comparisons. Required production columns, Profile ownership and governed handoffs remain. See the current module matrix below for unresolved presentation and action differences; owner Design Acceptance is open. |
| PD-PR-117A-94 | Quick Capture and Open Bet Workbench are not distinct real entry modes. | Lab compact/full entry composition; one native draft, explicit owner in All Profiles and no invalid partial write. | COMPLETE — distinct unsaved compact capture and governed workbench preserve one draft and owner selection; focused browser and full final-source suites pass. Owner visual acceptance remains separate. |
| PD-PR-117A-95 | Native editable cells use a labelled legacy popup with Save, close and full-editor footer; combined editable cells hand off to the full editor. | Lab anchored scalar input with async acknowledged native Save, keyboard/click-away and Profile+record identity; protected fields retain governed handoff. | IN PROGRESS — all nine allowlisted stored fields passed disposable source round-trips with unrelated-field assertions. Combined Cash Description now carries a stable audit idempotency key through a failed-save retry; resolved/fee rows retain native Edit. Coupled/invalid Free Bet drafts and multi-lay Sportsbook rows now retain native handoff rather than a misleading simple Save. Simple native and combined fields retain the compact input. Accounts Access Channels and composite Extra Place editing remain specialist interactions; complex lifecycle parity and owner acceptance remain open. |
| PD-PR-117A-96 | Existing tests accepted wrappers and handoffs without the rejected whole-page or scalar behaviours. | Failing real-mount synthetic reproductions first, then matched Lab/V2 desktop, split, mobile, themes and 200% plus financial/permission regression. | IN PROGRESS — six whole-page Lab/native/combined paths pass 4/4, disposable scalar and date invariants pass V2 103/5 phase skips, rollback 9/9 and web units 735/735. Final-source full visual passed 221/221. Earlier complete runs were 219/220 (range readiness) and 220/221 (transient synthetic tracker-settings HTTP 500 in comparison setup); both focused corrections and the complete rerun passed. Owner visual and spoken screen-reader acceptance remain separate. |

Normal opportunity-annotation activation was approved and performed locally on 2026-11-13; owner persistence confirmation remains open. The Sportsbook fixed-stage decision, saved views and recurring scheduling remain separate authority decisions. No current item is marked COMPLETE by the prior presentation suite alone.

### Current six-module ledger comparison and scalar boundary

All captures use disposable data and are private under `data/private/evidence/cp117-visual-adoption/comparison/`. “Compared” records rendered evidence, not owner Design Acceptance.

| Module | Lab / owned / combined | Supported combined scalar boundary | Exact open difference |
| --- | --- | --- | --- |
| Accounts | Compared at 900px/390px, light/dark; no invented range | Access Channels stays in the native governed editor | Combined account-context review is a Profile-owned handoff; no independent aggregate account mutation. |
| Sportsbook Bets | Compared at 900px/390px, light/dark; shared range and action layout | Event Name and Campaign Tag on eligible single-plan rows; multi-lay and settled/correction rows hand off | Combined ownership and required wider columns differ from the Lab fixture; multi-lay scalar preparation needs its native linked draft. |
| Free Bets | Compared at 900px/390px, light/dark; shared range | Event Name and Campaign Tag on complete Prospecting/Available/Not Yet Awarded drafts; placed/settled or invalid drafts hand off | Native award, placement and commission validation is not reproduced by a simplified full-record edit. |
| Casino Offers | Compared at 900px/390px, light/dark; shared range | Offer Name and Game only when native conditional-field normalization is unchanged | Legacy/conditional reward records needing normalization retain native editor. |
| Extra Place | Compared at 900px/390px, light/dark; V2 title now matches Lab | Runner and Race use one bounded composite cell and the existing Profile-owned PUT; stale pair and financial-field invariants are checked | Race is not a separately displayed combined column; a new column needs a separate column-contract review. |
| Cash Adjustments | Compared at 900px/390px, light/dark; shared range | Description only on unresolved non-fee rows, with native audit idempotency | Resolved and fee withdrawals retain explicit Edit. The API requires a valid amount and adjustment date on creation and consequently returns `resolved` for every supported newly created row. A persisted eligible compact-edit row cannot be produced by the supported synthetic create workflow; the eligible-row retry remains mocked interaction evidence, not persisted execution. |

Owned and combined date reads share `ledgerRangeAnchor`; a disposable browser comparison verifies Custom and refresh for all five dated ledgers, while existing tests cover All Dates and Week. The Accounts ledger has no invented date range. Existing native/combined financial-display tests retain the same source measure. The historical full visual result was 215/216 with an isolated-pass 390px dark case. The current final-source suite passed 221/221 after the documented readiness and synthetic setup corrections.

Across the six captures, native and combined routes retain Search, Status where the source defines it, Filters, Columns, restore defaults, compact paging, above-grid horizontal controls, sticky Actions and mobile labelled details. Combined routes add an authorised local Profile filter and a governed owner-choice Add handoff; owned routes retain specialist secondary actions and their native editor/return path. The direct disposable PUT probe checks each stored allowlisted scalar against its before record, including Profile/record identity and unchanged money, placement, settlement and unrelated fields. Browser checks cover F2, Enter, double-click, Escape, Tab/Shift+Tab, click-away, failed-save draft, retry, pending-write guard and protected handoff. These checks do not establish owner visual acceptance, unseeded lifecycle cases or new settlement/correction mutations.

The final bounded capture inspection found two concrete presentation differences: the combined Selected Range contracted on 390px screens because it omitted the shared page-head action slot, and the Profile-owned Accounts grid retained a circular pencil action instead of the Lab's minimal open action. Both now use the approved shared presentation boundary while preserving the existing commands and flag-OFF action. The older owned Extra Place capture was taken during range loading; comparison readiness now waits for its quick-view read to finish. Fixture counts, Profile ownership, required extra columns, governed page size and specialist controls explain remaining content and height differences. Frozen Lab captures remain unchanged.

The refreshed four-way whole-page comparison passed 4/4 at 900px/390px in both themes; inspected mobile Sportsbook and owned Extra Place captures confirm the corrected range and populated read. A disposable API-created Cash row returned `resolved`, the combined UI opened its governed editor, and an invalid amount was rejected. The first integration attempt failed one existing Accounts action test after its accessible name changed; restoring its established Edit/Review name kept the visual icon correction and made the complete final-source run pass. Final-source V2 integration: 104 passed, five flag-OFF-only skips; visual: 221 passed; flag-OFF rollback: nine passed; web units: 735 passed; typecheck, build and changed-source lint passed. Persisted eligible Cash compact Save/retry and owner Design Acceptance remain unverified.

## CP-117 remaining presentation batch — 2026-11-11 / #118

Each gap below is scoped to the approved connected Lab and the current real V2. Financial-editor candidates under PD-PR-117A-78–80 remain separate; an old broad `PARTIAL` label alone does not reopen them.

| ID | Route/state, reference and observable gap | Required correction and acceptance check | Status |
| --- | --- | --- | --- |
| PD-PR-117A-86 | Position, Today, a ledger and Reports at 900px Split View with Profile scope and tracked banner visible; Lab page head and shell. Existing 800/1024 shell captures pass, but a matched 900px whole-page gutter/spacing check is missing. | Measure header/Profile selector, breadcrumb, heading, banner, panel and toolbar boundaries at identical zoom/theme. Correct only a demonstrated shared-shell mismatch. | COMPLETE — 900px Lab/real Profile, breadcrumb and heading boundaries match; existing 900px tracked-surface and 800/1024 shell regressions pass. No shell offset or unrelated page patch was needed. Owner acceptance outstanding. |
| PD-PR-117A-87 | Full `/notifications` page, populated/history/error states; Lab `DesignLabNotifications`. Real page shares tabs/sections/rows but lacked the shell breadcrumb, appended full evidence text to compact rows, cleared V2 rows without the Lab confirmation, and treated a failed history read as total feed failure. | Restore the breadcrumb, keep the shared composition, use concise cards with detail available, confirm Clear, and distinguish current feed from unavailable history. Check read/clear/source actions and empty/error states. | COMPLETE — real breadcrumb, compact row detail, confirmed Clear, explicit retained-source and failed-history notices; focused 390px path, full visual and rollback pass. The real feed has no governed reporting-period filter, so its Today action remains instead of a decorative Lab range. Owner acceptance outstanding. |
| PD-PR-117A-88 | Five Profile-owned ledgers and six combined scopes, populated/narrow views; Lab `DesignLabLedgerGrid`. Real non-Accounts screens combine Filters & Columns in one action and keep legacy toolbar/pager structure; combined screens put sort before the Lab filter hierarchy. | Use canonical toolbar/filter/column presentation with existing native handlers and compact governed paging, preserving all columns, sort, mobile detail and owned handoffs. Verify per-module differences before changing each route. | COMPLETE — five native V2 toolbars no longer inherit the conflicting legacy grid; Filters/Columns and single compact pager use shared Lab presentation. Six combined scopes place sort/source filters in Filters and columns in Columns. Populated six-ledger captures, full visual, source-filter/owned-handoff integration and rollback pass. Owner acceptance outstanding. |
| PD-PR-117A-89 | `/reports`, advanced Profile/formal controls open and closed at 900px; Lab Reports heading, metrics and chart composition. Native duplicates Profile Scope beside Selected Range and puts dense advanced controls in legacy disclosures below the primary flow. | Keep advanced selection and formal reports discoverable through shared surfaces, remove duplicate primary scope emphasis, and measure open/closed containment without changing reporting authority. | COMPLETE — secondary Report Profiles control and shared Explorer/Formal disclosures stay contained at 900/390px and actual 200% zoom; governed chart, source and formal-report paths pass. Owner acceptance outstanding. |

Final-source visual 200/200, V2 integration 97 passed/five flag-OFF-only skips, and flag-OFF rollback 9/9 passed. The first full V2 run exposed two stale test clicks on the former combined Columns control; those paths now open Filters and retain their source-field, URL and native-return assertions. No financial source or API code changed. The private comparison and video index is `data/private/evidence/cp117-design-review/INDEX.md`.

## CP-117 management screen completion — 2026-11-11 / #118

The connected Lab Profiles directory, onboarding frame and Accounts ledger are the approved equivalents. Profile details, balance controls and Settings extend the same presentation for existing production commands. The Sportsbook conditional-stage decision remains open under PD-PR-117A-78.

| ID | Requested outcome and signed-off equivalent | Status |
| --- | --- | --- |
| PD-PR-117A-81 | Profiles directory and detail hierarchy, populated management controls and responsive navigation; Lab Profiles list and shared management surface | NEEDS VERIFICATION — shared Lab page/list composition and governed detail/analytics disclosures pass synthetic navigation and paired desktop/mobile captures; owner Design Acceptance outstanding. |
| PD-PR-117A-82 | Existing creation/import/restore presentation and validation without changing commands; Lab onboarding frame, progress, fields and footer | NEEDS VERIFICATION — Lab frame/field styling and existing setup paths pass scoped synthetic visual and creation checks; import/restore remain production extensions and owner Design Acceptance is outstanding. |
| PD-PR-117A-83 | Accounts management and balance/review dialogs retain actions and restrictions in the Lab ledger design | NEEDS VERIFICATION — native Add editor styling, validation and cancel pass; the Profile-owned toolbar gap is corrected under PD-PR-117A-85. Existing balance/review commands remain but were not re-exercised in this toolbar tranche; owner Design Acceptance outstanding. |
| PD-PR-117A-84 | Fund Manager and Profile Settings/reference controls remain navigable and contained at narrow widths; shared management surfaces and Lab design tokens | NEEDS VERIFICATION — shared management tabs and field treatment pass 390px, both themes and actual Chromium 200% zoom; full Lab equivalent is absent, so production controls remain a documented design-system extension. |
| PD-PR-117A-85 | Profile-owned Accounts toolbar: match Lab search/status/filter/column hierarchy; retain review modes, accurate counts, native paging and page size in a compact governed extension | NEEDS VERIFICATION — shared Lab toolbar order, separated filter/column controls and compact single pagination are implemented; focused Profile-owned journeys pass, and paired synthetic 1440/900/390 captures are in the consolidated private review index. Owner Design Acceptance outstanding. |

## CP-140 native financial editor completion — 2026-11-10 / #118

Starting reference: `6a60640d95682db019a79f348bc0b78335b98206`. Approved Lab workbenches are in `design-lab-connected.tsx` (Sportsbook) and `design-lab-financial-workflows.tsx` (Free Bet/Casino); paired synthetic starting captures are private under `data/private/evidence/cp140-editor-before/`. The native modal host and extra governed fields remain required production extensions.

| ID | Requested outcome and canonical equivalent | Status |
| --- | --- | --- |
| PD-PR-117A-78 | Complete Sportsbook native workbench chrome, field grouping, footer and populated Add/Edit/review journeys against the Lab bet workbench | NEEDS VERIFICATION — READY FOR OWNER REVIEW. The new 900px/dark populated Lab/native five-stage comparison passed 1/1, with native scrolled setup/matching/settlement and protected correction captures; source financial tuples differ and are not presented as calculation parity. Native conditional versus fixed Lab stage navigation remains an owner decision. Prior synthetic Add/rejected Save/retry/reopen/Edit, final-source V2 96 passed/5 skips, visual 175/175 and rollback 9/9 remain valid; owner Design Acceptance and new correction mutation remain unverified. |
| PD-PR-117A-79 | Complete Free Bet native workbench presentation and award/matching/placement/settlement journey against the connected Lab Free Bet workbench | NEEDS VERIFICATION — shared header and two-column composition; guided banner scrolls with the governed form at 200% zoom. Synthetic Add/retry/Edit, SNR/SR stages and settled correction handoff pass final-source browser checks. Owner Design Acceptance and new correction mutation remain unverified. |
| PD-PR-117A-80 | Complete Casino native workbench presentation and offer-type conditional journeys against the connected Lab Casino workbench | NEEDS VERIFICATION — shared header, field, footer and error placement use the native governed form. Four offer-type stages, Add/retry/Edit and settled correction handoff pass final-source browser checks. Owner Design Acceptance and new correction mutation remain unverified. |

## CP-140B rejected Today, tracking and notification parity — 2026-11-10 / #118

The owner rejected CP-140A visual and interaction acceptance for these surfaces. The connected Design Lab is the approved presentation reference, with explicit CP-140B amendments for banner status placement, queue Track visibility and personal annotation autosave. The normal API and financial authorities remain unchanged.

| ID | Requested outcome and canonical equivalent | Status |
| --- | --- | --- |
| PD-PR-117A-71 | One Lab/real tracked-card presentation, scoped tokens, urgency surface and styled source actions; Lab `trackedTaskRow` | COMPLETE — matched real/Lab computed urgency background in light/dark and actual popup mount. |
| PD-PR-117A-72 | Canonical expanded/compact banner and five-item popup, top-right banner state, governed action labels, history and hide/show commands; Lab tracked surfaces with owner amendment | COMPLETE — focused geometry, header/history, mobile and 200% zoom passed. |
| PD-PR-117A-73 | Notification popup action order, compact evidence, sections, five-more/twenty bound and View Today footer; Lab notification popup | COMPLETE — real popup and populated shortlist tests passed. |
| PD-PR-117A-74 | Today row/inspector Track handoff, source-specific primary action, concise rows and restored queue width; Lab Today with owner amendment | COMPLETE — inspector open/close, one-column row and primary-action tests passed. |
| PD-PR-117A-75 | Immediate versioned personal work-state persistence, date/reason rules, retry and acknowledgement feedback; existing annotation PATCH | COMPLETE — rapid coalescing, conflict/retry, refresh and new synthetic session passed. |
| PD-PR-117A-76 | Three real Today sections with truthful recurring/opportunity source states; Lab group composition without synthetic records | COMPLETE for presentation and existing source reads; production recurring scheduling remains BLOCKED by its absent authority. |
| PD-PR-117A-77 | Reconcile completed personal work-state autosave queues with subsequently acknowledged Track/Untrack writes; preserve version and membership together | COMPLETE — pre-fix isolated browser reproduction failed 1/1; fixed queue retirement/idle rebase passed tracked, untracked, header and banner sequences without Retry, plus real conflict/retry and delayed-read checks. Final V2 84 passed/five phase skips, flag-OFF 9/9 and focused visual 10/10. |

Final-source synthetic V2 integration passed 77 with five legacy-only skips, visual 169/169, focused CP-140B 10/10, and flag-OFF rollback 9/9. Owner Design Acceptance and manual spoken screen-reader review remain separate and unverified.

## CP-117 consolidated six-ledger adoption — 2026-11-03

Owner directs continuous implementation from CP-120 through a consolidated six-ledger candidate, without routine design-review stops. Existing Lab direction is provisionally accepted; Design Acceptance and Integration Acceptance remain distinct. [#118](https://github.com/wolney8/OpenForge/issues/118) stays open. No main merge, deployment, normal financial write or new schema/API authority.

| ID | Owner outcome / signed-off equivalent | Status |
| --- | --- | --- |
| PD-PR-117A-21 | Extend CP-120 shared cell navigation to Free Bets, Casino, Extra Place and Cash, preserving native actions/restrictions and essential columns | COMPLETE |
| PD-PR-117A-22 | Async floating edits for supported fields through existing typed drafts and native Save; Lab floating cell surface, native field controls and existing specialist editor fallback | COMPLETE |
| PD-PR-117A-23 | Small reusable synthetic fixture runner with independent credentials, disposable storage and normal runtime-safety checks; canonical runtime launchers | COMPLETE |
| PD-PR-117A-24 | Real six-ledger valid/invalid/save/reload/Profile/rollback evidence and meaningful recordings; no weakened money assertions | COMPLETE |
| PD-PR-117A-25 | Consolidated Calculators/Oddsmatcher/Reports navigation and truthful implemented/partial/unsupported matrix | COMPLETE |
| PD-PR-117A-26 | Assess Lab column customisation and saved views after ledger adoption; reuse existing persistence or present smallest amendment rather than invent browser-local authority | COMPLETE — assessment; new persistence authority awaits approval |

Presentation exception: the approved Lab floating surface is reused for asynchronous real Save. Save/pending/error/cancel/full-editor controls follow canonical action semantics. Inputs disable while the submitted snapshot is pending; invalid or failed saves retain the exact draft. Protected or unsupported fields use the populated specialist editor. Field allowlists and invariants are in [the cell editing contract](../contracts/real-ledger-cell-editing.md).

Integration evidence: CP-121, 21 V2/2 rollback paths, final gutter/AA/geometry checks, web 701 and focused API/runtime 152. Design Acceptance remains open. Saved-view/reorder persistence is BLOCKED on the explicit narrow amendment; full specialist replacement and Today tracking remain visible prior scope. #118 receives the consolidated receipt; no request is closed.

## CP-117 secure resumption and real cell navigation — 2026-11-03

Security closure accepted: normal signing-key rotation, session revocation and identified preview cleanup are recorded in the local sanitised recovery receipt. Prior owner-session seeding instructions are historical and unsafe; they must not be reused. Development now uses an independently authenticated synthetic identity, separate signing key/database and a different browser hostname. No normal-owner data is used. [Issue #118](https://github.com/wolney8/OpenForge/issues/118) remains open.

| ID | Requested outcome / canonical equivalent | Status |
| --- | --- | --- |
| PD-PR-117A-17 | Adopt real spreadsheet selection, arrow/Home/End navigation and Enter/F2/double-click editor handoff in Sportsbook and Accounts; reuse approved Lab cell selection plus existing `LedgerTableScroll` and native editors | COMPLETE — bounded increment code/browser verified; Design Acceptance remains open |
| PD-PR-117A-18 | Prove real save/reopen, failed-draft retention, Profile isolation and flag-OFF Add/Edit rollback; existing API and correction authorities remain unchanged | COMPLETE — bounded increment code/browser verified; Design Acceptance remains open |
| PD-PR-117A-19 | Record the real independently authenticated V2 application; preserve all six-ledger adoption requirements and distinct Design versus Integration Acceptance | COMPLETE — bounded increment code/browser verified; Design Acceptance remains open |
| PD-PR-117A-20 | Honour the owner’s no-deployment constraint while preserving source remotely; branch-scoped `git.deploymentEnabled` guard, documented Vercel equivalent | COMPLETE — bounded increment code/browser verified; Design Acceptance remains open |

Narrow-width invariant: retain the signed-off column and Actions widths. A fixed-width data cell can exceed the space remaining beside sticky Actions; keyboard reveal must maximise its visible portion and keep that portion pointer-reachable. Full content remains available through the semantic cell and existing editor. Do not shrink columns or action targets to force an impossible full-cell fit.

Bounded milestone: cell navigation and existing-editor handoff, starting with Sportsbook/Accounts. A single V2 cell click selects; explicit activation opens the existing populated editor. Interactive children, row actions, native text selection and drag-to-pan keep their own behaviour. Financial cells never become unvalidated direct writes. Floating field saves, column reorder, durable saved views and the remaining four-ledger interaction adapters remain visible unfinished scope; this increment neither closes nor narrows them. No new persistence, calculation, financial fixtures or modal variants are introduced.

## CP-117 Design Lab adoption — 2026-11-03

Owner authorises a reversible, non-main integration candidate and recordings, without financial/schema/API changes or promotion. Current app shell under `OPENFORGE_FUND_MANAGER_UX_V2`, legacy `/tasks`, `NotificationCentre`, existing workflow shells and the synthetic Design Lab are the comparison sources. `PROPOSED — FLAGGED REAL UI`: the first Today slice may replace the wide task table with compact rows and a detail pane while reusing the same authorised notification collection, filters, read/clear persistence and source recheck. The old `/tasks` presentation remains available with the flag OFF. Do not port lab-only tracking, Board work states, recurrence or priority-bell rules as new production authorities.

Live adoption tracking: [GitHub #118](https://github.com/wolney8/OpenForge/issues/118). The prior whole-platform audit remains [#114](https://github.com/wolney8/OpenForge/issues/114).

| ID | Owner request / integration boundary | Status |
| --- | --- | --- |
| PD-PR-117A-01 | Verify CP-116 and current source custody, normal-owner isolation and flag rollback | CODE-VERIFIED — source lineage and flag-off browser path; final database fingerprint receipt at handoff |
| PD-PR-117A-02 | Map every real route/module to lab evidence, authority, tests, parity and adoption decision | DOCUMENTED — [adoption coverage matrix](../audits/platform-quality-audit.md#cp-117-integrated-adoption-coverage--2026-11-03); owner decisions remain open |
| PD-PR-117A-03 | Integrate approved presentation through existing shell/primitives without synthetic money or duplicate route engines | IN PROGRESS — flagged real Today List/detail uses existing notification authority; other page designs remain unmigrated |
| PD-PR-117A-04 | Keep specialist ledgers, calculators, Oddsmatcher, auth, import/recovery and subscriber authorities intact while assessing adoption | CODE-VERIFIED for route/source retention; full functional parity UNVERIFIED |
| PD-PR-117A-05 | Verify real-route parity with disposable data; produce Playwright videos, screenshots and evidence index | IN PROGRESS — source edit, navigation and pinned Actions browser paths pass; specialist lifecycle recordings remain |
| PD-PR-117A-06 | Preserve a non-main candidate; prove flag OFF rollback and stop before main/deployment | CODE-VERIFIED rollback; remote checkpoint pending |
| PD-PR-117A-07 | PROPOSED — FLAGGED REAL UI: reuse the CP-116 complete sticky Actions column across the six existing ledger tables; preserve original column order, widths, row semantics and flag-off presentation | NEEDS VERIFICATION — real Sportsbook and Accounts scrolled geometry/browser pass; other ledgers share classes but lack populated-route captures |
| PD-PR-117A-08 | Serve preserved CP-117 Today Lab for owner visual review on an isolated authenticated local port, without replacing the normal-owner runtime | CODE-VERIFIED — 3117/8117 candidate health names exact `6d51e2d…` source and isolated database; owner visual review pending |
| PD-PR-117A-09 | PROPOSED — FLAGGED REAL UI: bring Sportsbook and Accounts ledger presentation closer to the approved grid using their existing real tables, filters, sorting, resizing, actions and API authority; use a compact Sportsbook summary by removing duplicated metric descriptions in V2 only; retain default columns and flag-OFF layout | NEEDS VERIFICATION — disposable real-route browser 7/7 and flag-OFF 2/2; owner visual assessment and full financial UI parity remain open |
| PD-PR-117A-10 | Capture disposable-data integrated ledger/navigation evidence and reconcile lab-versus-real differences in the adoption matrix | CODE-VERIFIED — private desktop/mobile/zoom screenshots and real-route videos indexed in the adoption matrix; source checkpoint pending |

### CP-117 continuous application adoption — 2026-11-03

Owner authorises sustained local adoption; intermediate checkpoints do not require renewed visual approval. Existing Lab direction is provisionally accepted. Canonical equivalents are the existing real ledger/editor primitives plus CP-114C neutral shell and CP-119 table interaction references.

| ID | Request / surface and equivalent | Status |
| --- | --- | --- |
| PD-PR-117A-11 | Verify 3010 running source/flag and flag-OFF isolation; existing server-owned flag and rollback tests | PROVEN — current process override ON at old source; OFF rollback 2/2 retains original tokens, table and shell |
| PD-PR-117A-12 | One authenticated V2 real-route preview with disposable database and current services; canonical runtime launchers | HISTORICAL UNSAFE SETUP — withdrawn after approved security recovery; independent synthetic authentication now required |
| PD-PR-117A-13 | PROPOSED — FLAGGED REAL UI: neutral shared surface/token treatment, compact six-ledger tables and editor surfaces; reuse existing panels, fields, dialogs, status/financial tokens and authoritative columns | CODE-VERIFIED — six real populated tables/editors and scoped neutral surfaces; complete Lab interaction adoption remains PARTIAL |
| PD-PR-117A-14 | Desktop sidebar collapse and released ledger width; shared persistent sidebar and existing mobile navigation | PROVEN — pointer interaction releases more than 100 CSS pixels; mobile navigation and focus retained |
| PD-PR-117A-15 | Shared real-ledger horizontal pointer/keyboard navigation; `LedgerTableScroll`, native scrolling and protected row actions | PROVEN — left/middle-pointer drag threshold, no release navigation, keyboard scroll and protected controls; text hit rectangles remain native |
| PD-PR-117A-16 | Integrated real-route Add/Edit, specialist, reporting/tool navigation evidence and meaningful rollback checkpoint; existing Playwright suites | CODE-VERIFIED — final integrated browser 21/21, OFF 2/2, build/typecheck and 3 navigation units; unchanged baseline financial fixture failures remain visible |

Personal tracking/Board persistence remains BLOCKED on a separately approved API/schema amendment. No synthetic state may stand in for real persistence. Extra Place's normal duplicate Status discrepancy remains deferred against the signed-off no-duplicate decision; this increment preserves existing columns pending its scoped reconciliation.

Production decisions still open: task annotation/tracking persistence, CP-049 bell prioritisation, spreadsheet save/correction authority and narrow ledger column treatment. Existing owner requests remain below; this batch does not close them.

## CP-118C Today tracked tasks and Board — 2026-11-02

Owner likes the CP-118B List/Board direction; visual acceptance remains pending. All changes below are `PROPOSED — LAB ONLY`. Existing Today rows/details, `DesignLabSelect`, Material status/focus tokens, notification authority and synthetic task IDs are the nearest equivalents. [Design Lab issue #114](https://github.com/wolney8/OpenForge/issues/114) is the existing scope link; live issue sync is unverified. The Board-only non-modal overlay drawer and indigo tracked tray are presentation exceptions; neither changes source resolution, Profile ownership or real task persistence.

| ID | Request | Status |
| --- | --- | --- |
| PD-PR-118C-01 | Track/untrack multiple unique tasks across lab navigation; bounded indigo tray | NEEDS VERIFICATION — browser pass; owner visual review pending |
| PD-PR-118C-02 | Semantic urgent row surfaces and shared five-state colour map in List, Board, detail and tray | NEEDS VERIFICATION — theme/browser pass; owner visual review pending |
| PD-PR-118C-03 | Five fixed-width Board columns with horizontal access; include advisory suggestions | NEEDS VERIFICATION — geometry/browser pass; owner visual review pending |
| PD-PR-118C-04 | Board detail overlays without resizing or locking the uncovered Board; focus return | NEEDS VERIFICATION — browser pass; manual screen reader pending |
| PD-PR-118C-05 | Keep Blocked reason and Do Later review date separate from source dates | NEEDS VERIFICATION — browser pass; owner review pending |
| PD-PR-118C-06 | Document future Manage Routines using existing Daily Tasks and notification authority | DOCUMENTED — persistence/scheduler/notification authority deferred |
| PD-PR-118C-07 | Complete lab regression, responsive/theme/zoom/keyboard evidence and source custody | NEEDS VERIFICATION — 78/78 browser pass; owner review pending; remote receipt in delivery checkpoint |

**UI handoff receipt:** Reused the existing Today row/detail, Material select, responsive dialog, Lab shell and shared task identities. A single lab work-chip component is used in List, Board, detail and tray. Browser geometry checks assert all five Board columns are 280 CSS px, drawer opening does not resize the Board, uncovered scroll and focus return work, and 390px/actual Chromium 200% zoom has no page overflow. Light/dark status text pairs calculate at 5.48:1 or higher. Full lab suite 78/78 passes; manual screen reader and owner visual judgement remain unverified. No ledger editor or financial authority changed.


## CP-118B Today revision — 2026-11-02

`CP-118 TODAY — OWNER REJECTED`: the expanded, two-column CP-118 task presentation is retained as private comparison evidence, not an accepted visual baseline. All entries below are `PROPOSED — LAB ONLY`; source task, Profile, notification and financial authorities remain protected. The existing Design Lab Today queue, `DesignLabSelect`, anchored overlays and normal `/tasks` list are the nearest equivalents. [Design Lab issue #114](https://github.com/wolney8/OpenForge/issues/114) is the local tracking link; live issue mutation is unverified.

| ID | Requested outcome | Status |
| --- | --- | --- |
| PD-PR-118B-01 | Compact urgency-first List, correct source-date meaning, secondary suggestions | NEEDS VERIFICATION — lab tests pass; owner visual review pending |
| PD-PR-118B-02 | Details pane and responsive return/focus, with source navigation context | NEEDS VERIFICATION — lab tests pass; manual screen reader pending |
| PD-PR-118B-03 | Per-Profile recurring grouping; List/Board over one task collection | NEEDS VERIFICATION — lab tests pass; owner review pending |
| PD-PR-118B-04 | Profile/type/urgency/state/provider/period filters and deterministic sort | NEEDS VERIFICATION — lab tests pass; owner review pending |
| PD-PR-118B-05 | Separate source resolution, workflow annotation and notification read/clear | NEEDS VERIFICATION — lab tests pass; normal authority unchanged |
| PD-PR-118B-06 | Reference comparison, responsive/keyboard/zoom/theme evidence and prior regression | NEEDS VERIFICATION — private comparison and browser suite pass; owner visual/screen-reader review pending |

Lab-only presentation exception: replace the CP-118 peer-column task cards and always-visible selectors/actions with a priority list and contextual task details. Retain the existing source action, manual-only completion rule, synthetic task identity and active-task tray. Board changes workflow annotations only; no drag-only interaction or new persistence authority.

## CP-118 Design Lab interaction batch — 2026-11-02

Owner-approved lab exploration only; normal CP-117 shell, business authorities and Wave 2–4 remain unchanged. Existing lab select, StatusToast, spreadsheet grid, workbench, Today and Reports are the nearest equivalents. `PD-UX-0.2` is proposed, not a normal-app contract.

| ID | Lab area / requested result | Existing equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-118-01 | Copy failure toast, inline Failed state and target-only recovery | StatusToast; CP-115 copy results | NEEDS VERIFICATION — automated lab evidence passed; owner visual/screen-reader review pending |
| PD-PR-118-02 | Shared two-column peer-card top alignment on every workbench step | CP-114 workbench grid/fieldsets | NEEDS VERIFICATION — automated lab evidence passed; owner visual/screen-reader review pending |
| PD-PR-118-03 | Hide Selected Range during Add/Edit while retaining range state | Lab context selector; real range authority unchanged | NEEDS VERIFICATION — automated lab evidence passed; owner visual/screen-reader review pending |
| PD-PR-118-04 | Governed direct cell editors and horizontal drag-to-pan with keyboard fallback | CP-114B spreadsheet grid | NEEDS VERIFICATION — automated lab evidence passed; owner visual/screen-reader review pending |
| PD-PR-118-05 | Today two-column layout, task states and compact persistent active-task panel | CP-115 Today queue | OWNER REJECTED for expanded two-column Today presentation; CP-118B lab revision under review. Annotation/source safeguards retained. |
| PD-PR-118-06 | Shared Reports Chart Type with truthful data compatibility | CP-113 report chart; financial fixtures | NEEDS VERIFICATION — automated lab evidence passed; owner visual/screen-reader review pending |
| PD-PR-118-07 | Free Bet, Casino, Extra Place and Cash Adjustment interactive concepts | Existing lab previews; protected ledger contracts | NEEDS VERIFICATION — automated lab evidence passed; owner visual/screen-reader review pending |
| PD-PR-118-08 | `PD-UX-0.2` Title Case, concise copy, action hierarchy and no decorative glow/pulse | PD-UX-0.1 tokens; Material status/focus | NEEDS VERIFICATION — automated lab evidence passed; owner visual/screen-reader review pending |
| PD-PR-118-09 | Connected regression, responsive/zoom/theme/keyboard evidence and isolation | CP-115C browser suite; UI checklist | NEEDS VERIFICATION — automated lab evidence passed; owner visual/screen-reader review pending |

Lab-only presentation exceptions proposed before implementation: hide reporting range on Add/Edit; use a task tray that persists in synthetic navigation; permit drag-to-pan only on non-interactive table surfaces; allow domain-specific specialist editor stages. No required fields, money meaning, save/role gates or normal-app presentation rules are changed.

UI handoff receipt: changed patterns reuse lab select, StatusToast, ledger grid and workbench; peer card top edges are asserted within 2 CSS px at 1440/900; browser checks cover narrow overflow, light/dark, actual 200% zoom, keyboard and pointer. Manual screen-reader review and owner visual assessment remain unverified. Normal-app equivalents and CP-117 flag are unchanged.

## CP-117 Wave 0/1 approved local shell batch — 2026-11-02

Owner authorises local-only shell migration from the CP-115D checkpoint. `PROPOSED — LAB ONLY` exceptions from CP-110–115C remain historical evidence; this batch approves only the listed real shell direction. Signed-off normal AppChrome, drawer, search, Profile/range and notification controls are the reuse references. Red Close and specialist editor exceptions remain deferred. No ledger or financial authority changes.

| ID | Area / requested result | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117-01 | Server-configured default-off UI flag; old shell and real deep links survive ON/OFF and rollback | AppChrome, existing real auth/route gate | NEEDS VERIFICATION — OFF/ON browser paths pass; owner-authenticated rollback and performance review pending |
| PD-PR-117-02 | Persistent Position/Today/Opportunities/Accounts/Tracker/Reports navigation with genuine route context | AppNavigationDrawer, CP-115C registry | NEEDS VERIFICATION — synthetic-session route/width checks pass; All Profiles ledger requires Profile selection |
| PD-PR-117-03 | Separate role-safe anchored launcher for real tools/management routes | Existing app menu, CP-114C overlay | NEEDS VERIFICATION — real routes enumerated; access remains server-gated; owner role walkthrough pending |
| PD-PR-117-04 | Right-aligned header, current authorised GlobalSearch, anchored notification/identity/Profile controls | TopAppBar, GlobalSearch, NotificationCentre, FundManagerIdentityMenu | NEEDS VERIFICATION — geometry, light/dark, keyboard and 200% browser checks pass; screen reader pending |
| PD-PR-117-05 | Hierarchical breadcrumbs and source-origin Back without changing Profile/range/ledger state | Profile route helper and current deep links | NEEDS VERIFICATION — report query/source Back browser path passes; route-level filter/scroll persistence pending |

**CP-117 checklist receipt:** Reused existing AppChrome, search, notification, Profile/range, identity, Material icon and theme primitives. The new registry and flag-scoped shell CSS replace only normal navigation composition. Browser checks cover mobile containment, no page overflow, overlay anchoring/dismissal, focus return, light/dark and actual 200% zoom; focused role/auth and financial read-value fixtures run separately. No ledger modal, financial input or normal data contract changed. Manual screen-reader and owner visual judgement remain unverified.

## CP-115D proposed design decisions — 2026-11-02

All entries are **DOCUMENTED proposals**, not normal-app approval. Owner evidence is CP-114 workflow description, CP-114C screenshot comparison, CP-115B/C feedback and the current CP-115D request. Lab examples and current rule references are in the [brief](../planning/plum-duff-design-lab-brief.md#cp-115d-proposed-shared-ux-contract-and-migration-gate--2026-11-02). Keep earlier IDs below open at their recorded acceptance level.

| ID / class | Current rule or source and purpose | Proposed treatment; acceptance check | Status / owner decision |
| --- | --- | --- | --- |
| PD-PR-115D-01 · LOCK CANDIDATE — OWNER POSITIVE | `AppChrome`/drawer and lab shell each arrange destinations; prior split intended to separate manager from tracker. | One persistent sidebar, expandable Tracker, separate launcher, right header cluster and anchored overlays; verify real deep links, roles, responsive/zoom and route return. | Proposed; approve hierarchy and launcher purpose for Wave 1. |
| PD-PR-115D-02 · LOCK CANDIDATE — OWNER POSITIVE | Current Profile navigation and route menus preserve Profile ownership but can change page context. | Hierarchical breadcrumbs plus source-origin Back; All Profiles and range remain independent. Verify cross-Profile source → Back restores filters, sort and scroll without cross-Profile data. | Proposed; approve context/return contract for Wave 1. |
| PD-PR-115D-03 · LOCK CANDIDATE — OWNER POSITIVE | Existing tokens, ledger tables and modal parity standardise presentation and save safety. | Neutral Material light/dark surfaces; spreadsheet controls, Quick Capture, non-linear entry, Today categories/source links, shared notifications/dialogs and full-page onboarding remain design directions. Verify each against real fields, lifecycle and WCAG before its wave. | Proposed direction only; no blanket layout or production approval. |
| PD-PR-115D-04 · PROTECTED BUSINESS AUTHORITY | Workbook, calculation, Profile/Account, lifecycle/audit, auth/role, import/recovery and fee contracts protect meaning and access. | Preserve required ledger fields/default columns, unknown/zero, rounding, current/final, fee crystallisation and audited writes. Run contract fixtures, API isolation/auth checks and data hashes per wave. | Protected; separate owner approval for any material change. |
| PD-PR-115D-05 · OPEN DESIGN | Free Bet/Casino are preview-level in lab; Extra Place/Cash have signed-off domain requirements. | CP-116 specialist slice decides conditional steps, SNR/SR/expiry, linked reporting and distinct editor shapes without a generic stepper. | Proposed CP-116; owner approval required before build/migration. |
| PD-PR-115D-06 · OPEN DESIGN | Normal edit/correction and Account observation authorities already guard money; lab grid is synthetic. | Decide which cells may edit in place, how placed/settled correction opens review/audit, and whether Account balance shortcut exposes observation history. Test server rejection and save failure. | Unverified for real data; no inline financial migration approval. |
| PD-PR-115D-07 · OPEN DESIGN | Lab saved views are memory-only; normal filters/columns have separate state. | Define versioned server-validated user view with ledger ID, optional Profile scope, filters/sort/order/widths, immutable required defaults and role checks before persistence. | No storage/schema approval; migration deferred. |
| PD-PR-115D-08 · OPEN DESIGN | Current tools and onboarding have distinct layouts; lab launcher tools are previews. | Decide tool-specific shell exceptions, final outcome comparison and onboarding corrections after route-by-route evidence. | No tool redesign or onboarding acceptance inferred. |
| PD-PR-115D-09 · SMALL CORRECTION CANDIDATES | Normal onboarding initial `starting_bankroll` is `"0.00"`; commission uses `PercentageTextInput`, with the exact displayed conversion still to verify. | Propose blank initial bankroll with required explicit entry, accepting £0.00; verify commission display in percentage points against stored rate before a separate normal change. | Starting default CODE-VERIFIED; rendered commission issue UNVERIFIED; neither implemented. |

**Lock-candidate detail.** Every row is *OWNER POSITIVE / NOT PRODUCTION APPROVED*. The current normal pattern is cited to expose migration conflict; lab evidence is synthetic.

| Candidate | Owner evidence; current normal rule | Proposal / acceptance check |
| --- | --- | --- |
| Persistent sidebar | CP-115C improvement; `AppNavigationDrawer` is conditional/opened from the header. | Stable destinations across all routes; role-safe deep links and no duplicate active item. |
| Expandable Tracker | CP-115C; current drawer has a separate Profile route list. | Parent group persists; exact child active; keyboard/collapsed/narrow checks. |
| Separate launcher | CP-115C; normal AppChrome menu/drawer overlaps tool navigation. | Distinct tools only; no enabled dead end or role leak; return to Position. |
| Right-aligned header | CP-114C screenshot direction; normal `top-app-bar` has its own layout. | Search then actions as one bounded cluster at 2048–390px/200% zoom. |
| Trigger-anchored overlays | CP-114C; identity, Profile command, search and notification overlays are separate. | Each panel tracks its trigger, clamps, dismisses and restores focus. |
| Breadcrumbs/source Back | CP-114B/C and CP-115C; normal route hierarchy and source query are separate. | Ancestors navigate; Back restores report/ledger origin, filters and scroll. |
| All Profiles/context | CP-114B/C; normal `resolveEquivalentProfileRoute` and selected range govern context. | Source inspection never silently changes aggregate scope; server ownership checked. |
| Neutral light/dark | CP-114C; `globals.css` has separate current semantic surfaces. | Map tokens rather than copy lab CSS; contrast and financial status in both themes. |
| Spreadsheet ledger | CP-114B; normal tables retain approved columns and `table-scroll`. | Direct sort/resize/reorder with keyboard fallback; default order and all fields accessible. |
| Quick Capture/workbench | CP-114 owner-grounded sequence; normal ledger modal parity provides single modal safety. | Offer-first and non-linear preparation; explicit placement/audit and Save/Discard preserved. |
| Today/source tasks | CP-115; normal `/tasks` and Notification Centre have real source authority. | Derived work resolves only at source; advisory/reminder uncertainty visible. |
| Shared notifications/dialogs | CP-115B; normal `NotificationCentre`, `ModalBoundary` and confirmation exist. | Read ≠ resolve; failure/retry, dirty guard, keyboard/focus/one scroll owner. |
| Full-page onboarding | CP-115B; normal `ProfileOnboarding` already uses full-page stages. | Retain fresh/import rules, fee/commission, unknown/£0 and audited creation. |

**Open decisions.** CP-114–115D owner requests establish the need, not a chosen normal-app solution. Each remains UNVERIFIED for production.

| Decision / current purpose and conflict | Proposed lab or contract check; owner decision |
| --- | --- |
| Free Bet complex entry: normal Free Bet workflow protects award/placement/settlement; lab is preview-only. | CP-116 tests SNR/SR, award linkage and expiry; choose conditional entry shape. |
| Casino complex entry: normal lifecycle varies by offer type; a universal stepper could add irrelevant stages. | CP-116 tests offer-specific Setup/Wagering/Reward/Settlement; approve conditions. |
| Extra Place/Cash presentation: signed-off EP fields and Cash Adjustment audit are protected; lab previews lack depth. | CP-116 tests distinct edit/correction layouts and every required field; approve narrow treatment. |
| Edit versus correction: real placed/settled writes require audit; lab inline editor is synthetic. | Define allowed cells by lifecycle and server validation; approve correction route and reason gate. |
| Saved-view persistence: lab memory has no real user/role authority. | Approve versioned, server-validated user/ledger/Profile scope contract and schema separately. |
| Account balance shortcut: Account observation differs from expected movement. | Test confirmed observation, timestamp, history and unknown/zero; approve shortcut placement. |
| Tool-specific layouts: Oddsmatcher/calculators have independent safety contracts. | Test shell escape/context without forcing ledger geometry; approve exception per tool. |
| Onboarding presentation: normal form has protected fresh/import validation; initial bankroll defaults to zero. | Review blank-required input and commission percentage-point display with £0 still valid; approve bounded change later. |
| Specialist outcome comparison: current financial calculators/ledger cells have separate meanings. | CP-116 compares contract-backed outcome values; approve disclosure and responsive presentation only after fixture parity. |

### Rule reconciliation before normal integration

| Existing exact rule / original purpose | Decision proposal and lab evidence | Risk / affected checks | Approval |
| --- | --- | --- | --- |
| [UI accessibility contract](plum-duff-ui-accessibility-contract.md#shared-action-semantics): Close uses **red Material `close`** to distinguish it from create/delete. | Neutral Close may better reserve red for danger; CP-111/112 lab retains dirty Save/Discard/Cancel, Escape and focus. Keep icon/name and safeguards. | Wrongly muted discard warning; modal parity, unsaved-dialog, colour/contrast tests. | Owner visual-semantics approval required. |
| [Ledger modal parity](plum-duff-ledger-modal-parity-contract.md): add/edit ledgers share one modal, stepper geometry and footer to prevent drift and lost saves. | Quick Capture can remain modal; complex Sportsbook workbench may be full page. Retain identical validation, draft protection, explicit save and lifecycle gates; do not impose one geometry on all domains. | Route recovery, modal focus/scroll, save/failure and ledger parity tests. | Approve domain-specific page exception before Wave 3. |
| [UI accessibility contract](plum-duff-ui-accessibility-contract.md#shared-action-semantics): positive/create uses green `Add Row`; destructive uses red `delete`. | Keep semantic positive/destructive states; label/context may become Quick Capture or New Bet where the action genuinely differs. Do not recolour financial results as action semantics. | Discoverability and mistaken destructive action; action/icon and WCAG checks. | Label/placement approval per affected workflow. |
| [UI accessibility contract](plum-duff-ui-accessibility-contract.md): reuse signed-off search/table/field patterns; protects consistency. | Adapt existing primitives to one `PD-UX-0.1` treatment instead of cloning lab controls. Required columns remain available; narrow list substitution is LAB ONLY until exact field access is approved. | Hidden fields, keyboard/touch parity, 200% overflow, table/edit regression. | Approve each required-column responsive treatment. |

No proposal relaxes authentication, ownership, financial calculations, audit, explicit Save/Discard, keyboard access or WCAG. Legacy presentation rules remain binding in the normal app until their replacement is approved and tested.

## CP-115C stable navigation batch — 2026-11-02

| ID | Surface / requested lab treatment | Established equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-115C-01 | Persistent Position/Today/Opportunities/Accounts/Tracker/Reports sidebar and expandable Tracker | CP-114C rounded navigation, mobile drawer | NEEDS VERIFICATION — lab browser checks pass; owner navigation review pending |
| PD-PR-115C-02 | App grid becomes a trigger-anchored tool launcher with explicit preview/working status | CP-114C anchored overlay and Material action rows | NEEDS VERIFICATION — lab browser checks pass; owner navigation review pending |
| PD-PR-115C-03 | One destination registry drives sidebar, launcher, breadcrumbs, active state and search destinations | Existing lab route/section state | NEEDS VERIFICATION — lab browser checks pass; owner navigation review pending |
| PD-PR-115C-04 | Canonical breadcrumbs and separate Back-to-source origin preserve Profile/range/ledger context | CP-114B source and ledger return | NEEDS VERIFICATION — lab browser checks pass; owner navigation review pending |
| PD-PR-115C-05 | Desktop/narrow/zoom/theme/keyboard geometry and CP-114B–115B regressions | Existing lab browser gates | NEEDS VERIFICATION — lab browser checks pass; owner navigation review pending |

Presentation exception: the formerly conditional manager/tracker menu and workspace switcher are replaced in this synthetic lab. This does not amend normal application navigation or grant access to the launcher destinations.

## CP-115B connected lab batch — 2026-11-02

| ID | Surface / proposed lab treatment | Established equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-115B-01 | Synthetic sign-in, expiry, temporary failure, denied and safe sign-out within the protected lab | Founder auth shell/session-state contract; no real auth calls | NEEDS VERIFICATION — 40 lab browser paths pass; owner review pending |
| PD-PR-115B-02 | Full-page fresh/import Profile onboarding, explicit money/fee/commission inputs, validation, dirty exit and retry | Founder Profile onboarding and shared confirmation | NEEDS VERIFICATION — fresh/import paths and zoom checked; owner review pending |
| PD-PR-115B-03 | CP-056 invited-subscriber review preview with no grant or funding action | Existing invited workflow contract | NEEDS VERIFICATION — preview boundary checked; production grant untested |
| PD-PR-115B-04 | Trigger-anchored bell feed tied to Today task IDs; read/clear separate from source resolution | CP-114C anchored overlay and Notification Centre contract | NEEDS VERIFICATION — read/clear/history/source path checked; owner review pending |
| PD-PR-115B-05 | Shared inline/status/dialog patterns and responsive, keyboard, theme verification | Existing Material/ModalBoundary/ConfirmationDialog primitives | NEEDS VERIFICATION — browser geometry/zoom and prior-theme regressions pass; manual screen reader review pending |

Presentation exception: the lab identity menu's former disabled Sign Out and Add Profile previews become simulation controls. They never invoke normal auth or creation endpoints. Real route guarding stays unchanged.

## CP-112 isolated visual-revision batch — 2026-11-01

| ID | Surface | Owner request / lab-only treatment | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-PR-112-01 / #114 | Lab money input | One composed focus ring and relational label/amount/help alignment; keep editing and zero/unknown semantics | Existing PD composed money fields; CDS TextInput reference | NEEDS VERIFICATION — code/browser checked; owner visual review pending |
| PD-PR-112-02 / #114 | Lab Profile and range | Explicit accessible anchored selection; no native opened-menu styling dependency | Existing PD single-select interaction and CDS Select Alpha/PopoverPanel | NEEDS VERIFICATION — keyboard/geometry checked; owner visual review pending |
| PD-PR-112-03 / #114 | Lab shell and full journey | Shared type/spacing/surface system, intentional navigation/context reflow and less repeated copy | Existing PD tokens; CDS NavigationBar/Sidebar/Text | NEEDS VERIFICATION — responsive/themes checked; owner visual review pending |
| PD-PR-112-04 / #114 | Lab visual evidence | Before/after at requested widths, themes, opened controls, focus and actual browser zoom | UI consistency-enforcer gate | NEEDS VERIFICATION — private captures checked; owner visual review pending |

CP-111 remains functionally verified and **OWNER REJECTED / REVISION REQUIRED** visually; its source and evidence are retained. No normal application presentation rule changes in this batch.

## CP-111 isolated lab batch — 2026-11-01

| ID | Lab surface and outcome | Signed-off equivalent / deliberate difference | Status |
| --- | --- | --- | --- |
| PD-PR-111-01 | Global/Profile shell, task navigation and return context | Current AppChrome, drawer and Profile switcher for route/auth behaviour; alternative hierarchy is `PROPOSED — LAB ONLY` | NEEDS VERIFICATION — owner design review |
| PD-PR-111-02 | Cash/P&L/exposure/task hierarchy | Account-money, exposure-membership and financial aggregate authorities; only synthetic inputs | NEEDS VERIFICATION — source tests pass |
| PD-PR-111-03 | Account review, Save/Discard/Keep editing and neutral Close | Account editor, ModalBoundary, ConfirmationDialog, Account money validation; neutral colour is `PROPOSED — LAB ONLY` | NEEDS VERIFICATION — browser path passes |
| PD-PR-111-04 | Responsive/theme/keyboard/focus/reduced-motion | Existing shared UI/accessibility contract, Material tokens and browser geometry gates | NEEDS VERIFICATION — native zoom/VoiceOver pending |
| PD-PR-111-05 | Local-only route and comparison | Existing session/proxy authority; separate CSS module and synthetic state | NEEDS VERIFICATION — owner comparison pending |


## CP-110 discovery batch — 2026-11-01

| ID / issue | Area and requested outcome | Current signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-110-01 / #114 / #92 | Fund Manager shell, navigation, density and responsive journey: compare one coherent synthetic Design Lab path before any normal redesign | Existing `AppChrome`, navigation drawer, Profile switcher, selected-range and shared modal/accessibility contracts | NEEDS VERIFICATION — initial owner-sourced brief and references documented; owner approval needed before a lab build |
| PD-FIX-504 / #114 | API connection error during canonical startup: retain exact symptom and runtime impact | Exact-revision launcher and current `/healthz` probes | NEEDS VERIFICATION — logged CP-109 occurrence explained; current services healthy; future recurrence unverified |

No normal UI or shared styling changed. Neutral Close is `PROPOSED — LAB ONLY`; the red Close and
unsaved-changes contract remain current until owner decision.

## Owner regression batch — 2026-10-12

| ID / issue | Surface and requested correction | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-FIX-304 / #105 | Profiles and Profile Operations: distinguish an empty betting range from malformed/unavailable P&L | Existing FinancialReadValue readiness and selected-range contract | COMPLETE |
| PD-FIX-305 / #116 | Account cash warning: optional pending values, governed cash membership, unique Profile/Account presentation and bounded correction links | Accounts contract, AccountMoneyStatus and shared pagination | COMPLETE |
| PD-FIX-306 / #76 | Summary Dashboard versus Profile Operations naming, page titles and accessible navigation | Existing shell/profile command menu | COMPLETE |
| PD-FIX-307 / #92 | Profile summary loading indicator must retain Material geometry and avoid the broken spinning line | Existing Material progress_activity treatment | COMPLETE |
| PD-FIX-308 / #76 | Profile/recent-Profile switching preserves the supported Profile sub-route without carrying record identity | Existing tracker route authority and navigation guard | COMPLETE |
| PD-FIX-309 / #111 | Selected Range Performance: remove synthetic future-expiry trend point, stabilise sizing and prevent hover replay flicker | Existing ReportPointChart and governed reporting dates | COMPLETE |
| PD-FIX-310 / #94 | Headless Last-month working-workbook check with exactly two owner-authorised synthetic Sportsbook seed rows | Existing protected synthetic Profile, Sportsbook authority and working-workbook export | COMPLETE |

This is one bounded batch. Reports redesign, workbook acceptance beyond the named export smoke, hosted work and unrelated features remain outside scope.

Verified 2026-10-12: the directory uses its visible Fund Manager range rather than each Profile's
saved all-time range; optional blank pending withdrawals and archived legacy Accounts no longer
create false cash warnings; four genuinely unknown Profile/Account balances remain as unique
correction links. Open Free Bet expiry
dates no longer become historical trend dates, and chart hover no longer replays the whole value
card. `BACKUP-0B3F7F2E` precedes the two authorised ALPHA-001 rows. The headless Last Month workbook
contains both as `IT1-QB-0009` and `IT1-QB-0010`; their retained PD identities are
`OWNER-SMOKE-SB-202609-A` and `OWNER-SMOKE-SB-202609-B`.

## CP-049 Daily tasks — 2026-09-25 16:55 BST

FUND-MANAGER-TASK-DECK-001 / #86: COMPLETE first current-evidence slice at09ef37e local/Preview. Reused Notification History cards/toolbar, Account editor and authenticated shell. Profile filtering, current-source routing/recheck, stale-response exclusion, durable clear/retry/History, compact/enlarged themes, keyboard/reduced motion and internal geometry pass. Seven actual workflows plus six fixture-backed notification checks per environment; no money animation/schema changes. Deferred route checks release the existing shell lock until valid navigation begins. Broader routines/dispositions/recurrence, normal-owner browser and VoiceOver remain explicit. [Evidence](../../docs/audits/platform-quality-audit.md#cp-049-private-import-rehearsal-and-daily-tasks--2026-09-25-1655-bst).

## CP-048 remaining reference forms — 2026-09-25 15:26 BST

| ID / issue | Actual screen and demonstrated repair | Existing equivalent / final state |
| --- | --- | --- |
| PD-FIX-302 / #92 | Account Catalogue Add/Edit Account: Tab escaped, edit field hid under footer at 200%, Back retained modal state | CP-046 shared focus/body-lock and native external form footer; COMPLETE local/Preview `a3afdfc` |
| PD-FIX-303 / #92 | Common Bet Combos Add/Edit Combo: rejected fetch stranded Saving; pending dialog could close | CP-046 draft/error/pending guard and existing focus lifecycle; COMPLETE local/Preview `a3afdfc` |

Two focused form journeys plus8 isolated/8 hosted combined workflows pass. Shared-reference browser writes intercepted;25 disposable API tests prove real persistence/validation. Create/edit, native validation,503/network retry, pending close,Save/Cancel/reopen, trigger focus,Tab, light/dark 1440/390/760 at 200%, internal clipping and reduced motion verified. No remaining implementation or engineering verification in this named batch. Broader owner acceptance, normal-owner browser and VoiceOver remain separate; #105 remains engineering-complete. [Evidence](../../docs/audits/platform-quality-audit.md#cp-048-personal-readiness-and-reference-forms--2026-09-25-1526-bst).

## CP-047 feature workflow containment — 2026-09-25 14:11 BST

| ID / issue | Actual screen and repair | Existing equivalent / final state |
| --- | --- | --- |
| PD-FIX-300 / #92 | Enlarged Multi-Lay/ledger editor: keep a whole focused field above the footer | Existing CP-046 modal scroll boundary and fallback; COMPLETE locally/Preview. Focused input/footer geometry, Notes/Reports and accepted calculator paths pass |
| PD-FIX-301 / #85 / #92 | Account review must not submit/close its parent bet or overflow its compact grid | Existing Account summary, FinancialValue and ModalBoundary; event containment and shared minmax column. COMPLETE locally/Preview: zero parent writes, retained draft, failure/retry, Copy, Discard/Escape/focus, light/dark/compact/200%/reduced motion |

No new form or animation system. Seven isolated/seven hosted affected workflows pass. Named #92 Catalogue/Combo verification remains queued; #105 coverage remains engineering-complete. [Evidence](docs/audits/platform-quality-audit.md#cp-047-operational-multi-lay-and-account-observations--2026-09-25-1411-bst).

## CP-046 forms and Profile Defaults — 2026-09-25 11:38 BST

| ID / issue | Actual screen and repair | Existing equivalent / final state |
| --- | --- | --- |
| PD-FIX-297 / #92 | Tracker Lists Add/Edit Value: readable selection, adaptive dialog and recoverable saves | Existing Settings shell/fields/inline table; COMPLETE locally/Preview`9e7cbd2`; three isolated/hosted workflows; global browser mutations intercepted |
| PD-FIX-298 / #92 | Profile Accounts Create/Edit account: complete footer and reachable focused fields | Existing simple header/modal scroll boundary/native form; COMPLETE locally/Preview; Create/validation/Save/Revert/Discard/reopen/ownership pass; retired Choose Accounts untouched |
| PD-FIX-299 / #92 | Profile Settings → Defaults: six title/help units, readable Default exchange and safe failed saves | Existing calculator heading geometry/ContextHelp/confirmation; COMPLETE locally/Preview; immediate/explicit save, scope/reload/HTTP/network/touch/keyboard pass |

No implementation or engineering verification remains in this named batch. Broader owner acceptance remains separate; #105 named engineering coverage is unchanged. [Evidence](docs/audits/platform-quality-audit.md#cp-046-settings-forms-and-account-editor--2026-09-25-1138-bst).

## CP-045 named financial coverage — 2026-09-25 09:51 BST

| ID / issue | Surface and bounded repair | Existing equivalent | State |
| --- | --- | --- | --- |
| PD-FIX-294 / #105 | Fee Position/Exposure nearest replay, truthful complete scope and required fee/liability outputs | CP-042 stat/replay groups, FinancialReadValue and required-money parser | COMPLETE — local/Preview`7dc975f`, isolated/hosted verified |
| PD-FIX-295 / #105 #92 | Profile header stale failure/clipping, directory/detail readiness, return to current Profiles tab | Existing summary event, header grid, Profile-owned FinancialReadValue and native tabs | COMPLETE — scope/Copy/replay/motion/geometry/keyboard verified |
| PD-FIX-296 / #105 #92 | Fee Review/Breakdown unknown/late states, stored-value independence, withdrawal replay and opener focus | Existing shared groups/parser and ModalBoundary close/focus semantics | COMPLETE —12 component and2 isolated/hosted browser checks |


## CP-044 Reports batch — 2026-09-24 19:46 BST

| ID / issue | Named group and requested outcome | Existing equivalent / exact scope | State |
| --- | --- | --- | --- |
| PD-FIX-292 / #105 | Reports header, module mix, Cash and formal period cards: shared nearest-card replay and legible accounting values | Existing FinancialValueReplayGroup/stat cards; 15 active money cards in TrackerSummaryShell, including its active Cash module/boundary cards. Do not enable the unreachable legacy Cash block | COMPLETE — app`0189434`; isolated/hosted rendered, readiness and replay checks pass |
| PD-FIX-293 / #105 | Truthful selected Profile/period and per-measure readiness, preserving known subtotals and independent costs/funding | CP-043 request ownership, existing summary contracts/FinancialReadValue; reproduce missing inputs and scope changes before the smallest display-boundary repair | COMPLETE — app`0189434`; isolated/hosted rendered, readiness and replay checks pass |


## CP-043 verified batch — 2026-09-24 16:00 BST

| ID / issue | Surface / request | Existing equivalent and exact scope | State |
| --- | --- | --- | --- |
| PD-FIX-290 / #105 #92 | Extra Places P&L, qualifying loss and weekly budget read-only summary | Existing FinancialReadValue/replay; preserve placed-at range, independent weekly budget, row meanings and table filters. Reproduce missing/failed values and large-value geometry | COMPLETE — app `3a7f0a3`; isolated/hosted readiness, values, replay and retained workflows pass |
| PD-FIX-291 / #105 | Single-Profile Dashboard financial cards and response ownership | PortfolioDashboardView already groups cards: verify unchanged replay. Reproduce missing/failed source, rapid Profile/date changes and partial-money handling in TrackerSummaryShell | COMPLETE — app `3a7f0a3`; isolated/hosted readiness, values, replay and retained workflows pass |


## CP-042 verified Preview/local batch — 2026-09-24 15:00 BST

| ID / issue | Surface and request | Reproduction target | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-288 / #92 | Extra Places toolbar and filter dialog: contained clear action, readable compact controls and keyboard focus | `.extra-place-toolbar-actions`, `[data-pd-id="extra-place.filter.dialog"]`: active-filter geometry and focus lifecycle | Accounts/Cash `.table-filter-button-wrap`; existing `useDialogFocusLifecycle` and modal actions | COMPLETE — app `cb4c1c4`; isolated and protected Preview geometry/focus/motion/readiness checks pass |
| PD-FIX-289 / #105 | All-profile headline cards: nearest-card replay and truthful Active-Profile readiness through archived-directory reads | `All-profile headline totals`: label replay, failed active source, unchanged archived refresh | CP-041 `FinancialReadValue`, existing `FinancialValueReplayGroup`; retain existing request scope | COMPLETE — app `cb4c1c4`; isolated and protected Preview geometry/focus/motion/readiness checks pass |


CP-041 PD-FIX-284–287 hosted gap closed: four actual Preview checks pass at `7763284`; retained local source/tests were not repeated.

## CP-041 verified local batch — 2026-09-24 13:52 BST

| ID / issue | Surface and supplied outcome | Observed defect / reference | Signed-off equivalent | Status |
|---|---|---|---|---|
| PD-FIX-284 / #92 | Profile directory controls: readable selected values, peer alignment, wrapping and keyboard access without changing active/archived scope | `.fund-manager-control-bar.is-directory`: 86px page overflow at 860px; 451px at 1440px/200%; explicit grid slots collapse Search at 390px | Existing M3 picker controls and container-aware calculator reflow; retain desktop layout | COMPLETE locally — app `7763284`, focused/combined browser PASS; Preview blocked |
| PD-FIX-285 / #105 | Account balances: truthful loading/error/zero, full accounting values and nearest-card replay; preserve observed balance meaning and explicit Notes Save/Discard | Held Account GET fabricated four zero values; no card replay groups; fixed-width cells clipped large text and 7.5rem outer badges | CP-039 readiness handling, existing FinancialValue/MotionReplayGroup/stat cards | COMPLETE locally — app `7763284`, focused/combined browser PASS; Preview blocked |
| PD-FIX-286 / #105 | Cash summaries: truthful selected-range readiness, signed governed values, replay and explicit correction/Notes workflow | Cash quick view shows three false-zero FinancialValues during held GET; no card replay groups; both rows and range settings own readiness | Same shared financial presentation plus current Cash type/range contracts | COMPLETE locally — app `7763284`, focused/combined browser PASS; Preview blocked |
| PD-FIX-287 / #92 | Account Catalogue search/filter/action peer alignment | At 1000px Search aligns 56px below selects when Add wraps; at 200% difference grows. Settled rendering confirms 56px offset at 1000px and 267px at 200% text | Existing Settings controls and accepted Notification History independent action-row composition | COMPLETE locally — app `7763284`, focused/combined browser PASS; Preview blocked |

Initial scope is three consumers: Profile directory, Profile Accounts and Cash Adjustments.
Catalogue was completed as the next bounded already-approved item after the initial slice. No equations, membership,
persistence, balances or eligibility change. The existing isolated runtime verified the source before local integration; owner sessions untouched.
Reproduction artifacts are private `cp041-before.*`; the first probe cleanup race is harness-only.


Final combined browser **12/12**, web **457/457**, types/build pass; both themes, 390–1440px, 200% text, keyboard, exact copy, motion intermediates/reduced/off, Account unknown and explicit Notes Save/Discard/reopen covered. Additional Catalogue fix completed after the initial three consumers. Shared Lists/Database/Quick Actions peer geometry also passes. Normal source is `7763284`; Preview remains `113d810` after automatic approval review rejected credential transmission. Broader issue/owner acceptance remains open.

## CP-039 active batch — 2026-09-24 11:35 BST

| ID | Surface | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|---|
| PD-FIX-281 / #92 | Shared Sportsbook, Free Bet and Casino ledger toolbars | Keep search/filter/add controls compact and usable when the shared toolbar changes axis | Existing desktop ledger toolbar and CP-038 responsive Reports reflow | COMPLETE — shared compact basis reset; real 480px/960px defect repaired; keyboard, filters, action geometry and rendered themes/text sizes pass |
| PD-FIX-282 / #105 | The same three ledger P&L cards | Never present loading/failed data as zero; replay from the nearest semantic card using approved motion rules | Existing FinancialValue, MotionReplayGroup and stat-card geometry | COMPLETE — shared readiness/replay card; unchanged refresh retains node/cycle; text-relative grid contains large amounts at 200%. Eight unit cases and real isolated/Preview populated/empty/failure/motion/copy checks |
| PD-FIX-283 / #117 | Casino Advanced tab / first Notes edit | An existing supported Casino row must allow its first Notes edit without requiring pre-existing Notes or a calculation override | Existing Casino capability-defined Advanced tab and explicit Save/Discard | COMPLETE — settled Free Spins with blank Notes, no advanced calculation and valid final result now exposes the existing capability-defined Advanced tab; explicit Notes save preserves financial meaning |

No formula, report membership, persistence, authentication or calculator redesign is authorised by
this batch. CP-038 isolated/Preview browser and local health/data evidence remain valid; fresh
authenticated normal-owner browser interaction remains unexecuted and is not a delivery blocker.

Verified **2026-09-24 12:11 BST**, application `113d810`: web 453/453; combined affected browser
6/6 each in isolated SQLite and protected Preview; types/build pass. Same app integrated locally
after verified backup, with unchanged owner records. Wider issues/owner acceptance remain open.
[CP-039 evidence](../audits/platform-quality-audit.md#cp-039-ledger-toolbars-and-financial-display--2026-09-24-1211-bst).

## CP-038 active batch — 2026-09-24 10:23 BST

| ID | Surface | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|---|
| PD-FIX-278 / #111 | Profile and combined Reports | Approved weekly period-P&L preset with exact formal-report record reconciliation and retained period/scope/point on return | Existing formal Reports period controls, shared Dashboard point inspection/drilldown and FinancialValue | COMPLETE — `516baf5`; independent weekly money/scope fixtures, full isolated/Preview workflow; integrated local source/health/data checks. Direct authenticated normal-owner browser recheck remains unexecuted |
| PD-FIX-279 / #92 | Shared formal Report headings/help at compact widths | Prevent desktop flex-basis becoming vertical whitespace; contain opened help within viewport | Existing shared formal-report heading, compact controls and ContextHelp | COMPLETE — actual 390px defects reproduced; shared reflow/containment repaired, geometry and rendered theme/text/keyboard/calculator regressions pass |
| PD-FIX-280 / #92 | Application brand subtitle | Remove the explicitly requested redundant “Tracker platform” subtitle without redesigning the header | Existing app-chrome wordmark/logo and responsive controls | COMPLETE — bounded copy removal; existing header controls/geometry verified in isolated and actual Preview browser |

Verified **2026-09-24 11:08 BST**: web 445/445, isolated affected browser 3/3, protected Preview 3/3,
types/lint/build pass. Same application integrated locally with owner records unchanged; direct
authenticated normal-owner browser check was not authorised and is not claimed. Broader #111/#92
remain open. [Evidence](../audits/platform-quality-audit.md#cp-038-period-pnl-preset-and-shared-report-geometry--2026-09-24-1108-bst).

## CP-037 verified batch — 2026-09-24 10:00 BST

| ID | Surface | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|---|
| PD-FIX-276 / #111 | Dashboard point inspection | Hover exposes the same exact date/value and record details as keyboard/click without changing totals or requiring a click | Existing `DashboardChartSurface` selected-point detail, `FinancialValue` and drilldown | COMPLETE — failing deployed hover reproduction repaired by the shared pointer handler; final protected-Preview hover/keyboard/drilldown/return and unchanged persisted rows pass on `86ee412`, now also local |
| PD-FIX-277 / #111 | Betting P&L trend and drilldown scope | Cash funding must not appear as betting profit or an artificial later loss | Existing selected-range P&L contract §9.1 and four-ledger headline | COMPLETE — two before-failing deterministic fixtures and hosted cash-only/mixed workflows pass; only this chart/drilldown scope changed, separate Cash reports preserved |

PD-FIX-274–275: authenticated Preview interaction COMPLETE on `86ee412` using the existing synthetic
session function with normal expiry. Retain CP-036 isolated evidence and CP-035 owner Save/Discard
acceptance separately. Final affected hosted group 2/2; web 437/437, TypeScript and build pass.
Rendered geometry/focus/overflow/theme/motion evidence inspected; no new CSS variant. Details:
[CP-037](../audits/platform-quality-audit.md#cp-037-issue-led-settled-editor-and-chart-verification--2026-09-24-1000-bst).

## CP-036 settled-editor stability and disclosure visibility

| ID | Surface | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|---|
| PD-FIX-274 | Settled ledger value presentation while editing Notes | Keep the confirmed settled Final Value mounted and unchanged throughout a Notes-only draft; no preview request or persistence occurs before explicit Save | Existing settled outcome panel, `FinancialValue`, and CP-035 explicit draft contract | COMPLETE — CP-037 closes the authenticated Preview gap: stable typing/pause value, zero automatic preview/write, Discard, explicit Save and independently persisted reopen pass |
| PD-FIX-275 | Shared editor disclosures inside bounded modal bodies | A deliberate expansion reveals the heading and first useful control by scrolling only the owning editor body; no repeat scroll during typing/render/restore | Shared `EditorSection`, canonical `.workflow-editor-body` scroll owner, and reduced-motion preference | COMPLETE — CP-037 authenticated pointer/keyboard, compact, enlarged-text, theme and reduced-motion checks pass; the background page and later manual scroll remain unchanged |

Issue coverage: GitHub #117 owns the settled-editor defects; #92 owns the shared disclosure rule.
CP-035 Save/Discard remains owner-confirmed and is not reopened.

## CP-035 explicit ledger Save / Discard contract

| ID | Surface | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|---|
| PD-FIX-273 | Sportsbook, Free Bet, Extra Place, Casino and Cash Adjustment editors | Keep draft and confirmed saved state separate; no blur/wait/step/close persistence; shared Keep editing, Discard changes and Save and close decision; explicit Save/Revert only | Existing shared ledger modal shell, app confirmation controller and CP-034 action-scoped validation | COMPLETE IN PREVIEW AND LOCAL — owner reproduction and five-ledger browser matrix pass on `75042e5`; normal 3010 is healthy on `093f18b+dirty` with unchanged owner ledger projections |

Issue coverage: GitHub #117 remains open; #92 and #114 retain shared UI and acceptance evidence.

## CP-033 owner-blocking ledger edit repair

| ID | Surface | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|---|
| PD-FIX-271 | Existing ledger record editing | Permit authorised Notes-only edits across supported lifecycle states without reselecting or revalidating unchanged financial/Account fields; retain drafts on failure and keep identity/financial meaning unchanged | Existing ledger editors, canonical Account identity and field-scoped mutation/history contracts | COMPLETE — Sportsbook, Free Bet, Extra Place, Casino and Cash Adjustment add/amend/clear pass on Preview at desktop/light and compact/dark; keyboard Save, reopen and persisted-value comparisons retain identity and money; normal 3010 now runs the same repair |
| PD-FIX-272 | Preview persistence startup | Prevent an ordinary cold request from competing with repeat table-changing schema setup after the approved migration marker exists | Fail-closed runtime/schema readiness and explicit migration boundary | COMPLETE — current schemas use a read-only marker check; 12 concurrent isolated-PostgreSQL connections and final hosted runs complete without deadlock |

Issue coverage: GitHub #117 owns the defect; #91, #36, #92 and #114 retain related ledger,
shared-UI and acceptance evidence. No duplicate issue created.

## CP-030 hosted Reports render correction

| ID | Surface | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|---|
| PD-FIX-266 | Reports interaction lifecycle | Remove the React update-depth loop while preserving Profile/date filters, chart inspection, drilldown, financial totals and the accepted Reports presentation | Locally accepted #111 Reports interaction and financial-value contracts | COMPLETE — local 600-row regression passes; protected Preview direct Reports and £6→£5 History/Reports proof pass on `b9e58e7` |

Issue coverage: GitHub #114 existing hosted-verification scope; no duplicate issue created.

## CP-026 calculator visual-contract enforcement

| ID | Surface | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|---|
| PD-FIX-263 | Calculator section headings | Keep every section help action inline with its visible heading through one shared heading primitive | Signed-off Standard reference-card heading geometry | COMPLETE — shared standalone/table/reference and embedded Sportsbook headings pass inline geometry and keyboard-help evidence |
| PD-FIX-264 | Multi-Lay section composition | Give Back Bet, Lay Outcomes, Result, disclosures and Outcomes one shared outer content grid | Signed-off calculator band/content geometry | COMPLETE — Back/Lay outer bounds match at desktop, half-width, narrow and 200% text without overflow |
| PD-FIX-265 | Calculator semantic surfaces | Apply the established bookmaker/back and exchange/lay accent tokens as a paired rule, with no one-off Multi-Lay border | Existing `calculator-segment-back` / `calculator-segment-lay` semantics | COMPLETE — paired semantic borders/backgrounds pass in light/dark; no formula or value changed |

Issue coverage: GitHub #35 and #92 (externally synced by ChatGPT). Google owner re-authentication
remains a separate #62 manual boundary; Hosted Preview remains paused.

## CP-025 local Google sign-in correction

| ID | Surface | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|---|
| PD-FIX-261 | Normal-owner runtime / Google sign-in initiation | Resolve the explicit normal-owner environment source so the local API can initiate the configured Google flow without weakening candidate/test isolation | Role-bound runtime contract and founder Google OAuth setup | COMPLETE — normal-owner startup loads the classified owner environment and fails closed if authentication is incomplete; candidate/test inheritance regressions pass |
| PD-FIX-262 | Public authentication failure | Return every application-owned OAuth failure to the branded Plum Duff login shell with a safe retry action rather than raw API JSON | Existing public login error panel | COMPLETE — configuration, state, provider, exchange, identity and persistence failures redirect to branded safe messages; desktop/narrow and keyboard regression pass |

Issue coverage: GitHub #62 and #116 (externally synced by ChatGPT). Hosted Preview remains paused.

## CP-024 Multi-Lay visual consistency correction

| ID | Surface | Requested outcome | Signed-off equivalent | State |
| --- | --- | --- | --- | --- |
| PD-FIX-258 | Multi-Lay table sections | Give Lay outcomes and Outcomes one shared section geometry while retaining input/result tone | Shared calculator result-card heading and responsive Outcomes geometry | COMPLETE — both sections use `CalculatorTableSection`; rendered desktop/half/narrow and light/dark evidence passes |
| PD-FIX-259 | Multi-Lay odds guidance | Move the outcome limit to accessible help and show effective odds only when a modifier changes it, using canonical two-decimal display | `ContextHelp` and sportsbook decimal-odds formatting | COMPLETE — ordinary odds are not repeated; Profit Boost displays a semantic label/value at two decimals |
| PD-FIX-260 | Multi-Lay financial results | Present stake, liability and final position as aligned semantic values with canonical financial tones | `CopyableFinancialValue` and `FinancialValue` | COMPLETE — stake/liability remain neutral; final positions use positive/negative/zero semantics consistently with Outcomes |

No formula or calculator-state behaviour changed. Advanced allocation remains secondary and the
Standard calculator remains the shared regression reference, not a redesign target.

## CP-023 owner-smoke correction batch

| ID | Surface | Requested outcome | Signed-off equivalent | State |
| --- | --- | --- | --- | --- |
| PD-FIX-255 | Session bootstrap | Delay brief fallback and give noticeable session validation one branded, accessible shared status without weakening expiry/error handling | Public auth branding plus `LedgerLoadingIndicator` | COMPLETE — 4/4 session browser states and rendered desktop/narrow/theme/reduced-motion evidence pass |
| PD-FIX-256 | Account health/summary lists | Preserve two same-label records with canonical identity and correct selection/mutation targets | Account tables keyed by `account_id` | COMPLETE — deterministic duplicate-label browser evidence passes with no React key warning |
| PD-FIX-257 | Multi-Lay | Lead with three Bet Types, direct lay inputs and copyable result; retain validated reward/allocation capability secondarily | Multi-Lay v2 engine, shared copy/value primitives and detailed Outcomes | COMPLETE — Normal/Underlay/SNR, 2/3-leg, commission, disclosure, Custom, narrow/theme/motion and Standard regression evidence pass |

The CP-023 change reuses existing tokens and shared primitives. It introduces no calculation, schema,
auth or persistence policy. The permanent Multi-Lay Mode layer is removed; reward modifiers and
Underlay/Standard/Overlay/Custom allocation remain available behind collapsed disclosures. Rendered
comparison was against the supplied Outplayed information hierarchy, not its branding.

## CP-020 active batch

| ID | Surface | Requested outcome | Signed-off equivalent | State |
| --- | --- | --- | --- | --- |
| PD-FIX-248 | Account access + reward journey | Prove imported Status/Stake/Promo precedence through award, report, export and restore | Existing Account access, native award and portable Profile workflows | COMPLETE — authenticated six-sheet import, award retry/settlement and portable restore pass |
| PD-FIX-249 | Global Search / loadout / Quick Action | Prove the existing Profile-scoped keyboard journey without adding a new search product | Canonical global search field and existing Quick Add loadout/editor | COMPLETE — authenticated save/reopen/prefill plus keyboard, narrow and stale-response search pass |
| PD-FIX-250 | Promotional Quick Action eligibility | Promo Access None blocks, Restricted/Not Checked warns, and hard Status still wins | Shared Account eligibility and loadout availability resolver | COMPLETE — API regressions and rendered normal-3010 warning/blocked states pass across shared consumers |

## CP-019 active batch

| ID | Surface | Requested outcome | Signed-off equivalent | State |
| --- | --- | --- | --- | --- |
| PD-FIX-245 | Guided Profile onboarding | Confirmed drawer navigation leaves once, while saved Profiles land and reopen with persisted values | Shared unsaved-change guard and normal Profile dashboard | COMPLETE — full eight-check browser journey passes, including save/reopen, confirmed discard, narrow and 200% text |
| PD-FIX-246 | Dashboard report chart | A selected keyboard/pointer point reveals its reconciled underlying records and Profile-scoped ledger destinations | Existing point-detail and compact dashboard list surfaces | COMPLETE — keyboard and pointer selection expose reconciled records, destinations and retained back context |
| PD-FIX-247 | Populated async report/list state | Newer Profile/range/filter state survives a delayed older response and service recovery | Existing request-version and committed-range guards | COMPLETE — deterministic 200-record browser evidence covers delayed A/B reads, 503 recovery and reload |


## 2026-09-17 CP-017 restored award-lineage consumer repair

PD-FIX-244 is COMPLETE locally. The Sportsbook editor's existing Linked Free Bets panel now uses
the proven remapped native parent identity after portable restore, while retaining the direct-ID
fallback only for native `not_applicable` rows. It never treats missing, ambiguous or
legacy-unresolved external IDs as a relationship. The shared panel, editor structure, actions and
styles are unchanged. Unit coverage and an authenticated 3010 browser import/export/restore run
prove two split children remain visible after native IDs are remapped; the rendered panel was
inspected in the established modal in light mode. No new UI primitive or CSS was introduced.

## 2026-09-16 CP-004 ledger-dialog evidence

PD-FIX-243 is COMPLETE locally: Cash Adjustment and Extra Place use the shared native
`ModalBoundary`; the boundary wraps Shift-Tab correctly when the ledger dialog container initially
owns focus. Cash API errors remain inside the active dialog, are associated with Amount, and preserve
the entered text. Shared sortable table headers retain a 24px minimum target. Actual browser evidence
passes Cash/Extra Place/Casino focus entry, containment, pristine Escape and focus return at desktop,
half-width, narrow and 200% text in both themes. Dirty/pending variants outside these exercised paths
and an actual screen-reader pass remain explicitly unverified.

## 2026-09-16 local integration evidence

The accepted plain reference-card contract is now served by the normal local application at
`http://localhost:3010` from product `2ba9993`. The three Multi-Lay ledger checks pass with their own
synthetic routes. A reviewed Simple/Advanced plan must patch `match_strategy` and `lay_plan_json`
together; a range control may not select Custom until a real pointer or keyboard interaction occurs;
manual Save supersedes any older queued calculator autosave. Main and Vercel remain unchanged.

## PD-CALC-UI-PARITY-20260915 — compact shared calculator references

Acceptance correction: product `8f5dc5876a2830947fbfb79a88a89b4da171858d` supersedes the
shortened-chevron design below. Standard-style reference cards are now plain equal summaries in
Underlay/Standard/Overlay order; Custom/input/Copy/slider and then Outcomes follow. Reference cards
have no chevrons, Total, preamble or Apply/Use-plan action. Multi-Lay retains only necessary all-leg
allocation actions. The rule is proven on standalone, pop-out and Sportsbook/Free Bet editors,
including 200% text reflow.

PD-FIX-231–236 replace two drifting result presentations with one shared reference-card rule.
Standard, pop-out and the Sportsbook/Free Bet calculators use short Standard/Underlay/Overlay/
Custom Lay headings, contextual keyboard help, a compact fixed chevron-label track and independent
value/copy columns. Reference cards have no `Total` heading; the full Exchange/Bookmaker/Total grid
remains exclusive to Outcomes. Custom keeps its editable stake, direct Copy and slider together.

Multi-Lay now puts Bet Type, Mode and Exchange before its Back/Lay content, keeps Back Stake/Odds
as a stack, and uses the same reference rows. Product `c7d923e` passes 1280/720/390, light/dark,
enlarged-text, keyboard and reduced-motion checks plus native and converted save/reopen flows. No
calculator formula, actual placement, historical record or global Outcomes semantics changed.

## PD-CALC-20260914 — visible core planner C04–C07 / core C09

2026-09-15 useful-bundle addendum: the same Sportsbook editor now exposes all four Profit Boost
source modes and conditional Cashback eligibility/cap/receipt fields. Matching shows source inputs,
raw and effective odds, bookmaker return/profit and accepted-odds precedence. Settlement records
cash receipt identity/date/amount or links existing awarded credit without treating credit as cash.
Offer switching clears incompatible drafts; latest-edit protection, shared footer errors, percentage
commission, modal focus and copy-only planning remain unchanged. Real 1440 light and 760 dark
browser checks show no page overflow; native/conversion save/reopen and report/reload pass.
Existing fields, tabs, FinancialValue, Outcomes, selectors and footer actions were reused—no new
visual primitive or local positional workaround. Screen-reader execution remains NOT TESTED.

2026-09-14 engineering continuation: shared focus lifecycle/native ModalBoundary now retain focus
through disabled Save and nested keyboard cycling, return the original opener, and expose Matching
HTTP/network errors in canonical footer alerts. Selected-record footer actions use explicit shared
tracks and constrained-container stacking; six selected plus eighteen empty modal variants cover
pairwise collision, pointer Save, keyboard, both themes and enlarged text. No hidden overflow or
route-specific positional patches. Profit Boost uses existing request revision/abort/input-key rules;
offer changes reset incompatible Custom/reward drafts without altering explicit saved/pop-out input.
Outgoing fixed-source evidence is recorded in the existing audit, not inferred from these components.

Canonical equivalents: accepted CalculatorSegmentedControl, CalculatorSegmentEyebrow,
CalculatorReferenceSection/CalculatorOutcomes, CommissionInput, CopyableFinancialValue,
SingleLayCustomSlider and existing ledger modal/footer. No family-specific financial engine/CSS.
New native/versioned Normal Sportsbook and SNR Free Bet reuse these standalone/pop-out components.
All Advanced references visible; slider follows Custom; percentages have explicit ratio units;
copy-only/apply-plan/explicit actual-confirmation semantics consume lay-plan-v1. Historical null
plans require explicit eligible replan. C08 and broader C01/C02 remain tracked, not superseded.

Implementation checklist: instructions/equivalent search completed; shared tokens/Material icons/
stable input IDs/inline errors reused; typecheck and targeted lint pass. Four hub/pop-out and six
embedded geometry/theme/keyboard cases pass, including desktop200% text separately from narrow
390px and combined half-width200%. No page/editor overflow, full-width references, focus trap,
dirty Escape preservation and pointer Save assertions. Changed shared Standard/Multi-Lay/Sequential/
Early Payout presentation has eight representative no-overflow/eyebrow checks. Final native/conversion
and award evidence resides in the current audit; screen-reader behaviour remains UNVERIFIED.

Record approved, durable UI requirements here when they alter a shared workflow or a
first-class ledger. This prevents implementation from silently drifting between request,
code, tests and parity review.

## 2026-08-24: Extra Place presentation contract

- The Extra Place table defaults to an **EP theme**. Its page-local left/right switch uses a
  horse icon for EP and a palette icon for the global Back/Lay theme.
- EP swatches are exact: Back light `#D4E6FF` / dark `#7DAAE8`; Win Lay light `#FAB6C2` /
  dark `#E18494`; Place Lay light `#FDE4E1` / dark `#E18E84`.
- The EP/Back-Lay selector is a left/right segmented control, not independent pills. Its options
  use the Material horse and palette icons and EP is the default.
- Column visibility belongs in the Extra Place Filter modal. Date/time, Runner/Race, Bookmaker,
  E/W Stake, Qualifying Loss, Extra Place Profit and Actions are always shown.
- Back-group columns include read-only derived **Place Odds**. It is calculated from the selected
  each-way term, never manually entered: `1 + ((back odds - 1) / term denominator)` for the
  current `1 / n` term model. For example, back odds `6.00` at `1 / 5` produces Place Odds
  `2.00`. It is the bookmaker's decimal odds for the place part of an each-way bet.
- Outcome values are always colour-coded: positive green, negative red and zero neutral. Stakes
  and liabilities remain neutral.
- Extra Place must inherit canonical Plum Duff modal/footer/action geometry before applying this
  page-specific presentation.
- The outcome-card heading uses the shared `calculator-result-card` geometry without a local
  vertical offset. Negative matrix components and totals are red; positive values are green.

## 2026-08-24: Extra Place contrast and action parity correction

- Approved EP swatches always use the dark foreground `#142533` for table headers and calculator
  section labels in both light and dark application modes. Grey copy is not permitted on these
  coloured surfaces.
- Outcome matrix components are semantic: positive is the shared success token, negative is the
  shared destructive token, and zero/unavailable is neutral. The value element owns this colour so
  parent outcome-row styles cannot override it.
- Extra Place uses the shared modal Save and Delete styles without page-specific overrides. Save
  retains the canonical blue shared action and Delete retains the canonical red destructive action.
## CP-078 Reports usability completion — 2026-10-09 12:01 BST

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-313 / #111 | Fund Manager Reports tabs | One visible primary home for every existing Reports block; no primary accordion shells | Existing analytics tabs and `content-subpanel` hierarchy | COMPLETE |
| PD-FIX-314 / #111 | Trend And Activity Explorer | Fourteen exact ledger-record recipes, compact filters and truthful active state | Existing canonical reporting fields, filter chips and London date resolver | COMPLETE |
| PD-FIX-315 / #111 | Reports tables and record detail | Shared 16-row pagination for growing parent and nested lists | `LedgerPagination` top/bottom controls | COMPLETE |
| PD-FIX-316 / #111 | Local owner handoff | Serve the verified change through the established authenticated 3010/8010 application | Existing normal-owner launcher and local backup gate | COMPLETE |

Focused evidence covers 64-Profile reflow, light/dark and 390px containment, keyboard-labelled
controls, exact recipe matching, unavailable/undated money states, parent/nested pagination and the
absence of primary `details/summary` wrappers. Financial authorities and API/schema contracts are
unchanged.

Owner acceptance recorded 2026-10-09 12:29:49 BST: CP-078 Reports passes for now.
This freezes the bounded Reports presentation for the CP-075 local integration; it does
not reopen or extend Reports scope.

## CP-079 working-workbook owner acceptance corrections — 2026-10-09 21:04 BST

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-321 | Working Workbook export scope | Default to All History; expose governed month/90-day/custom ranges and exact pre-download ledger counts | Existing report date-range controls and Europe/London date resolver | COMPLETE |
| PD-FIX-322 | Legacy Profile export | Preserve legitimate ledger history when the older Profile has no onboarding row; fail with owner-facing recovery only for genuinely required data | Existing legacy import compatibility and actionable Settings empty/error states | COMPLETE |
| PD-FIX-323 | Import/Export hierarchy | Separate Working Workbook, Portable Backup and Ledger Data; remove internal dry-run/domain wording from the owner surface | Existing peer `content-subpanel` Settings cards and canonical field/action controls | COMPLETE |
| PD-FIX-324 | Export feedback and safety | Show plain-English failure, unchanged-data assurance and an exact action; prove counts match the generated package without cross-Profile leakage | Existing actionable error panels and read-only export boundary | COMPLETE |

Verified 2026-10-09 21:25 BST on the canonical authenticated localhost:3010 application. The
installed summary and downloaded XLSX agree for the owner-shaped Last Month case (four Sportsbook
rows); the financial control fingerprint is unchanged. All History retains explicit blocks for
unsupported native Extra Place or fee-history state rather than omitting or coercing it.

## Owner smoke correction batch — 2026-10-14

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-325 | Selected Range authority | One Fund Manager-level persisted range across Profiles and all supported range-aware surfaces | Existing governed date presets and Europe/London resolver | NEEDS VERIFICATION |
| PD-FIX-326 | Financial readiness | Loading, no activity, valid activity, invalid source and load failure remain distinct across summary consumers | Existing `FinancialValue` readiness contract | NEEDS VERIFICATION |
| PD-FIX-327 | Profile switcher | Full-width Profile Operations row and 197 × 50 peer destinations without losing route/current-state behaviour | Existing command-panel route cards | NEEDS VERIFICATION |
| PD-FIX-328 | Selected Range Performance | Stable chart, fixed hover detail and accessible anchored record popover | Existing `ReportPointChart` and Material overlay treatments | NEEDS VERIFICATION |
| PD-FIX-329 | Working Workbook action | Use `Export as New Workbook` for the working-workbook action only | Existing positive export action | NEEDS VERIFICATION |
| PD-FIX-330 | Working Workbook package | Export a self-contained XLSX with no unintended external-workbook dependency | Existing versioned template-package validation boundary | NEEDS VERIFICATION |
| PD-FIX-331 | Working Workbook identity | Keep Dashboard B4 as Profile name, show Profile ID nearby and retain the same ID in machine metadata | Existing dashboard identity block and manifest | NEEDS VERIFICATION |

The universal Selected Range migration is additive and was applied locally at 2026-10-14 14:21
BST after verified backup `BACKUP-5DE8D6D5`. Historical Profile range fields remain for
compatibility but are no longer the active authority for this feature. Automated gates passed;
canonical runtime smoke and owner acceptance remain pending.

## Core Profile/range stabilisation — 2026-10-14

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-332 | Profile summary state | Every Profile/range request reaches ready, empty, unavailable or error; stale/cancelled work cannot strand loading | Existing combined tracker-summary projection and selected-range authority | COMPLETE |
| PD-FIX-333 | Profile header loader | Stable contained Material progress with `Updating summary…`; no rotating glyph/wire | Existing Material linear progress primitive | COMPLETE |
| PD-FIX-334 | Selected Range Performance | Compact empty/unavailable state outside the plotting area; preserve the accepted valid-data chart | Existing compact financial-readiness treatment | COMPLETE |
| PD-FIX-335 | Current Account Cash | Show known subtotal and missing-account evidence without presenting partial cash as complete | Existing Account money completeness authority; tracked Account repair scope #116 | COMPLETE |

This batch is limited to the canonical Profile/range workflow. Workbook acceptance and feature
development remain paused. The UI checklist below is the explicit local verification link; no new
GitHub issue or hosted mutation is authorised by this batch.

Evidence: 566 web unit/component regressions; focused lint, typecheck and production build; one
authenticated isolated browser gate with 26 terminal transitions, delayed/stale responses,
failure/recovery, zero/invalid activity, route/Profile changes, refresh and re-authentication.
Canonical owner interaction remains `NEEDS VERIFICATION` after installation.

## Profile Operations composition refinement — 2026-10-14

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-336 / #116 | Current Account Cash | Present known total, incompleteness and one aligned row per cash category without changing money readiness | Existing Account money completeness authority and dashboard metric-card typography | COMPLETE |
| PD-FIX-337 / #111 | Selected Range Performance | Align the performance card to exactly the first two operational-card rows and give its existing chart the remaining card area | Existing dashboard card grid, range pills and `ReportPointChart` interaction | COMPLETE |
| PD-FIX-338 / #111 | Profile Operations stability evidence | Preserve terminal range/Profile state and accepted chart interaction while proving desktop and narrow geometry headlessly | Existing authenticated Profile-range stability gate and UI checklist | COMPLETE |

Workbook acceptance remains paused. This batch changes presentation only: no financial authority,
summary request lifecycle, schema, owner data or hosted surface is in scope.
Headless authenticated evidence passed 26 range/Profile/route transitions at 1440px and 760px;
canonical owner visual verification remains outstanding.

## CP-075 Sportsbook promotion local integration — 2026-10-09 12:29 BST

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-317 | Sportsbook Trigger editor | Concise relevant refund/wagering terms and truthful current/projected position | Existing Sportsbook editor sections and financial-value treatments | COMPLETE |
| PD-FIX-318 | Linked wagering entry | Add Wagering Bet carries Profile, bookmaker and group context without repeating promotion terms | Existing Sportsbook create workflow | COMPLETE |
| PD-FIX-319 | Promotion lifecycle | Turnover progress does not auto-confirm external release | Existing explicit settlement/confirmation semantics | COMPLETE |
| PD-FIX-320 | Local owner handoff | Install the additive-schema feature through canonical authenticated 3010/8010 only | Existing normal-owner backup and launcher process | COMPLETE |

## CP-082 owner smoke corrections and Oddsmatcher parity — 2026-10-24

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-339 / #111 | Selected Range Performance | Financial-chart composition with restrained points, compact summary, layout-neutral hover and anchored record popover | Existing `ReportPointChart`, `FinancialValue` and bounded Material popover patterns | COMPLETE |
| PD-FIX-340 / #111 | Application header | Deliberate desktop, intermediate and narrow top-bar states without squashed controls or page overflow | Existing authenticated app-shell regions, icon actions and global-search primitive | COMPLETE |
| PD-FIX-341 / #116 | Accounts readiness navigation | `View affected Accounts` opens Accounts with governed `Needs attention` filtering and direct correction actions | Existing Account readiness authority, ledger toolbar and editor/review surface | COMPLETE |
| PD-FIX-342 / #52 | Oddsmatcher route/context | One canonical `/oddsmatcher` tool with optional Profile context; Profile entry delegates to it | Existing Calculators top-level placement, Profile selector and server authority | COMPLETE |
| PD-FIX-343 / #54 | Oddsmatcher desktop IA | MBB-observed toolbar/filter/table hierarchy expressed with Plum Duff Material components | Existing table toolbar, filter-drawer, branded quote and pagination patterns | COMPLETE |
| PD-FIX-344 / #54 | Oddsmatcher responsive IA | Filters collapse to one counted control and opportunities become stacked cards on narrow widths | Existing responsive ledger cards, modal containment and app-shell breakpoints | COMPLETE |
| PD-FIX-345 / #57 | CP-082 evidence and local install | Geometry, themes, keyboard/focus, Profile isolation and preserved Alpha boundaries verified before 3010/8010 install | UI consistency fail-closed gate and canonical normal-owner backup/install procedure | COMPLETE |

This batch changes presentation, route composition and Account issue navigation only. It does not
change financial calculations, provider polling/quota rules, ledger settlement, database schema,
owner data or the recorded owner-acceptance statuses.

Installed locally after verified backup `BACKUP-78C9A966`. Canonical 3010/8010 health reports the
bounded revision, `normal-owner` fingerprint `7246998d43722066` and unchanged
`invited-subscribers-v1`; Profile/ledger row counts, SQLite integrity and foreign-key integrity are
unchanged. Owner visual and workflow acceptance remains pending.

## CP-083 visual architecture and Oddsmatcher parity correction — 2026-10-25

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-346 / #111 | Application top bar | Three intentional wide/intermediate/narrow compositions with one context-appropriate search affordance and no overlap | Existing app-shell regions, Material icon actions and global-search authority | COMPLETE |
| PD-FIX-347 / #111 | Global search | Leading icon in the visible field, short-debounce automatic search, and expandable/cancellable compact search | Existing protected global-search API and keyboard/focus treatment | COMPLETE |
| PD-FIX-348 / #111 | Selected Range Performance | Replace the presentation component while preserving reporting data; compact zero/unavailable states and layout-neutral point detail | Existing reporting projection, `FinancialValue` semantics and Material overlay primitives | COMPLETE |
| PD-FIX-349 / #111 | Profile Operations readiness | Trace every displayed unavailable state to exact source records and provide an actionable affected-record path without coercing unknown values | Existing betting-readiness and authorised record-inspection authority | COMPLETE |
| PD-FIX-350 / #54 | Oddsmatcher controls | Match the retained MBB-observed mode/search/filter/status hierarchy using Plum Duff components | Existing filter drawer, Settings dialog and provider-status projection | COMPLETE |
| PD-FIX-351 / #54 | Oddsmatcher table | Seven-column information model with themed two-level quote blocks, nested liquidity, rating pills and compact actions | Existing Account branding, Material icons and result-table primitives | COMPLETE |
| PD-FIX-352 / #54 | Oddsmatcher responsive results | Preserve readable seven-column density until the governed breakpoint, then transform to contained stacked opportunities | Existing responsive ledger-card and drawer patterns | COMPLETE |
| PD-FIX-353 / #57 | CP-083 evidence and local install | Fail-closed geometry/theme/accessibility evidence, exact private captures, verified backup and canonical 3010/8010 installation | UI consistency gate and normal-owner backup/install procedure | COMPLETE |

This batch is presentation, inspection and navigation work. It does not change financial formulas,
provider polling/quota rules, ledger mutation semantics, database schema, owner records or owner
acceptance statuses.

Installed locally after verified backup `BACKUP-534DEA71`. Canonical health identifies
`normal-owner` fingerprint `7246998d43722066` and schema `invited-subscribers-v1`; SQLite integrity,
foreign keys and all 29 financial controls match the pre-install snapshot. The only row-count change
is the recorded backup itself. Owner visual acceptance remains pending.

## CP-084 Oddsmatcher density, responsive-row and filter/settings parity — 2026-10-25

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-354 / #54 | Desktop quote blocks | Measured MBB-like density, full bookmaker names and compact inline link affordances | Retained CP-081A evidence plus Plum Duff Account branding | COMPLETE |
| PD-FIX-355 / #54 | Desktop result table | Intentional seven-column proportions with compact Material actions and no clipped Actions column | Retained CP-081A table hierarchy and shared data-table actions | COMPLETE |
| PD-FIX-356 / #54 | Narrow opportunity rows | Reference order with top actions and side-by-side quotes until genuinely too narrow | Retained CP-081A narrow hierarchy and responsive ledger cards | COMPLETE |
| PD-FIX-357 / #54 | Selection filter | Supported Sport, Competition, Event, Market, Selection and Exclude draws controls | Existing contained Oddsmatcher filter drawer | COMPLETE |
| PD-FIX-358 / #54 | Start-time filter | Captured presets and inclusive Europe/London custom range | Existing governed date semantics | COMPLETE |
| PD-FIX-359 / #54 | Back/Lay filters | Provider multi-select, odds bounds and truthful unknown-liquidity handling | Existing provider feed and filter authority | COMPLETE |
| PD-FIX-360 / #54 | Rating filter | Minimum/maximum rating, default arb hiding and reversible hidden-results state | Existing rating authority and status treatment | COMPLETE |
| PD-FIX-361 / #54 | Oddsmatcher Settings | Persisted Fund Manager defaults with Profile Account/commission precedence | Existing `fund_manager_settings` authority | COMPLETE |
| PD-FIX-362 / #54 | My Filters | Persist named transient-filter selections without silently embedding Profile context | Existing settings authority and modal patterns | COMPLETE |
| PD-FIX-363 / #54 | CP-084 evidence/install | Private measured comparison, responsive captures, regression gate, backup and canonical install | UI consistency gate and local-install procedure | COMPLETE |

Owner approved the additive, server-validated `oddsmatcher_preferences_json` v1 authority on
2026-10-25. It is limited to the approved defaults and named filters; Profile context and Account
truth remain outside it. Normalized private comparison and the fail-closed UI gate passed. The
bounded change was installed after verified backup `BACKUP-51838512`; SQLite integrity, foreign
keys, database fingerprint and all 29 financial controls are unchanged. Owner visual acceptance
remains pending.

## CP-085 Oddsmatcher interaction and containment correction — 2026-10-25

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-364 / #54 | Rating and Actions columns | Keep both columns contained and switch to cards before either clips | CP-084 measured table plus retained MBB responsive hierarchy | COMPLETE |
| PD-FIX-365 / #54 | Rating presentation | Percentage-only pill with governed red/green/lower bands | Existing Oddsmatcher rating authority and semantic status tokens | COMPLETE |
| PD-FIX-366 / #54 | Opportunity rows | Row activation opens Bet Summary while interactive descendants retain their own actions | Existing selectable-row keyboard pattern and Bet Summary authority | COMPLETE |
| PD-FIX-367 / #54 | Desktop filters | Inline count badges and anchored Selection, Start time, Back, Lay and Rating dropdowns | Retained CP-081A MBB interaction evidence and Plum Duff anchored menus | COMPLETE |
| PD-FIX-368 / #54 | Filter utilities | Clear transient filters only; Refresh is icon-only | Existing client-filter authority and shared icon-button treatment | COMPLETE |
| PD-FIX-369 / #54 | My Filters | Anchored preset menu with load, update, edit and delete | Existing server-owned Oddsmatcher preference authority | COMPLETE |
| PD-FIX-370 / #54 | Save as preset | Small Name and optional Description dialog | Existing compact confirmation/form dialog pattern | COMPLETE |
| PD-FIX-371 / #54 | Saved-filter contract | Backward-compatible optional descriptions in versioned preferences JSON without SQL migration | Existing `oddsmatcher_preferences_json` v1 validation boundary | COMPLETE |
| PD-FIX-372 / #54 | CP-085 evidence/install | Responsive threshold tests, private MBB comparison, backup and canonical local installation | UI consistency gate and normal-owner install procedure | COMPLETE |

This batch does not change provider fetching, calculations, Profile Operations, workbook behaviour,
Accounts, markets, liquidity authority, placement boundaries or ledger mutation semantics.

Private geometry and captures are stored under
`data/private/evidence/cp085-oddsmatcher-parity-20261025/`. Focused API, component, browser,
accessibility, responsive, typecheck and build gates pass. Focused changed-file lint passes; the
repository-wide lint command remains blocked by the unchanged Free Bet ref-during-render error.
Installed after verified backup `BACKUP-9E41D0F8`; `normal-owner` fingerprint
`7246998d43722066`, integrity, foreign keys and all 29 financial controls remain unchanged. Owner
visual acceptance remains pending.

## CP-086 Oddsmatcher filter interaction parity — 2026-10-26

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-373 / #54 | Shared filter panels | Anchored, focus-managed panels with no duplicate heading and family-specific Reset | CP-085 anchored surface plus retained MBB filter evidence | COMPLETE |
| PD-FIX-374 / #54 | Searchable selectors | One reusable tokenised searchable combobox with mouse, touch and keyboard operation | Existing Plum Duff field, chip, listbox and Material action primitives | COMPLETE |
| PD-FIX-375 / #54 | Back filter | Searchable bookmaker tokens, friendly names and paired odds bounds | Retained MBB Back-filter evidence and provider option authority | COMPLETE |
| PD-FIX-376 / #54 | Lay filter | Searchable exchange tokens, paired odds bounds and truthful minimum-liquidity handling | Retained MBB Lay-filter evidence and UNKNOWN-liquidity contract | COMPLETE |
| PD-FIX-377 / #54 | Selection filter | Two-column dependent Sport, Competition, Event, Market and Selection controls plus Exclude draws | Retained MBB Selection evidence and loaded canonical opportunity data | COMPLETE |
| PD-FIX-378 / #54 | Start time | Grouped single-select presets and existing Europe/London custom range | Retained MBB Start-time evidence and governed date semantics | COMPLETE |
| PD-FIX-379 / #54 | Badges, Clear and Reset | Logical family counts, family Reset and global transient Clear without provider refresh | Existing CP-085 filter-state authority | COMPLETE |
| PD-FIX-380 / #54 | Saved-filter and responsive reuse | Persist/restore canonical state and reuse the same controls in the narrow sheet | Existing versioned preference contract and shared filter dialog | COMPLETE |
| PD-FIX-381 / #54 | CP-086 evidence/install | Focused interaction, responsive, accessibility, no-credit, build and local-install gates | UI consistency fail-closed gate and normal-owner install procedure | COMPLETE |

This batch changes Oddsmatcher filter presentation and interaction only. It does not change provider,
calculation, Profile, ledger, placement, liquidity or database-schema authorities.

Private captures are stored under
`data/private/evidence/cp086-oddsmatcher-filter-parity-20261026/`. Focused changed-file lint,
component, browser, accessibility, typecheck and build gates pass. Repository-wide lint remains
blocked by the unchanged Free Bet ref-during-render error. Verified backup `BACKUP-5125B5F7`
preserves integrity, zero foreign-key failures and all 29 financial controls. Owner interaction and
visual acceptance remain pending.

## CP-087 application control interaction contract — 2026-10-26

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-382 / #92 | Canonical control taxonomy | Record searchable, multi-searchable, ordinary-select and parent-surface interaction rules application-wide | CP-087 owner contract plus Material/WCAG semantics | COMPLETE |
| PD-FIX-383 / #92 | Shared selector primitives | Reuse an explicit CLOSED / SEARCH_RESULTS / SHOW_ALL state machine with nested-first Escape | CP-086 token field visual treatment corrected to CP-087 interaction rules | COMPLETE |
| PD-FIX-384 / #54 | Oddsmatcher filter selectors | Parent opens child closed; type/search, explicit show-all and selection-close behaviour | Supplied owner sequence and retained MBB evidence | COMPLETE |
| PD-FIX-385 / #92 | Global search | Focus stays closed, typed query alone opens results and clearing query closes results | Existing authenticated global-search authority | COMPLETE |
| PD-FIX-386 / #92 | Extra Place result selector | Explicit open, selection close, outside/Escape close and trigger focus restoration | Existing anchored row-action/listbox pattern | COMPLETE |
| PD-FIX-387 / #92 | Retroactive application audit | Classify representative selectors and record compliant controls and bounded exceptions | UI consistency inventory contract | COMPLETE |
| PD-FIX-388 / #92 | Rules and Definition of Done | Persist opening, keyboard, containment and no-side-effect evidence requirements | Existing AGENTS/UI/checklist/Definition of Done files | COMPLETE |
| PD-FIX-389 / #92 | Cross-app verification | Shared component plus Oddsmatcher, ledger and Account/Settings regression evidence | UI consistency fail-closed handoff gate | COMPLETE |
| PD-FIX-390 / #92 | CP-087 evidence/install | Private state captures, full gates and canonical local installation | Normal-owner backup/install procedure | COMPLETE |

This batch changes selector interaction and shared presentation only. It does not change financial,
provider, Profile-isolation, ledger-lifecycle, workbook or database-schema authorities.

Private state captures are stored under
`data/private/evidence/cp087-control-interaction-contract-20261026/`. Shared component,
Oddsmatcher, global-search, Account and Extra Place browser evidence passes; typecheck and
production build pass. Focused changed-file lint passes. Repository-wide web lint remains blocked by
the unchanged Free Bet ref-during-render error; independent API lint retains 268 pre-existing
violations. Changed API files pass focused Ruff. Verified backup `BACKUP-416DDD3C` preserves all
29 financial controls, integrity and zero foreign-key violations; owner interaction acceptance
is recorded for the shared combobox open/close, selection and focus-return contract. Oddsmatcher
overall and the other CP-087 representative surfaces remain pending.

## CP-088 Oddsmatcher status cleanup and Bet Summary parity — 2026-10-26

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-391 / #54 | CP-087 selector interaction | Record owner acceptance for the shared combobox/open-close contract without accepting Oddsmatcher overall | CP-087 component contract and owner smoke | COMPLETE |
| PD-FIX-392 / #54 | Rating filter fields | Compact numeric inputs with contained visible focus | Back/Lay filter numeric inputs | COMPLETE |
| PD-FIX-393 / #54 | Manual refresh | Contained busy state, duplicate prevention, stable geometry and last-good results | Shared compact action spinner | COMPLETE |
| PD-FIX-394 / #54 | Liquidity/Profile/commission status | Compact visible state with keyboard/tap-accessible explanation and governed commission precedence | Contextual-help and status primitives | COMPLETE |
| PD-FIX-395 / #54 | Bet Summary shell | Large contained header/control row and responsive two-pane composition | Existing modal boundary and calculator shell | COMPLETE |
| PD-FIX-396 / #54 | Bet Summary calculator | Back/Lay cards, normal controls retained in Advanced, strategy controls and live governed preview | Current matched-betting preview authority | COMPLETE |
| PD-FIX-397 / #54 | Bet Summary results/action | Event summary, outcome tables, conservative Total Profit and Profile-gated Prospecting action | FinancialValue, semantic table and primary action primitives | COMPLETE |
| PD-FIX-398 / #54 | Responsive/accessibility | Contracted mobile order, local scroll, focus return, tooltips and no overflow | ModalBoundary and Material controls | COMPLETE |
| PD-FIX-399 / #92 | Shared async rule | Persist contained busy-state and duplicate-invocation rule | UI contract and Definition of Done | COMPLETE |
| PD-FIX-400 / #54 | Evidence/install | Private comparisons, focused tests, backup and canonical local installation | UI consistency gate and normal-owner process | COMPLETE |

This batch is presentation and interaction work. It preserves the provider, calculator, Profile,
ledger, liquidity and placement authorities. Oddsmatcher owner acceptance remains pending.

Installed locally after verified backup `BACKUP-C17AE882`; `normal-owner` fingerprint
`7246998d43722066`, schema `invited-subscribers-v1`, all 13 financial-table row/hash projections,
SQLite integrity and zero foreign-key violations match the pre-install state.

## CP-088 owner-smoke follow-up — 2026-10-26

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-401 / #54 | Rating and Refresh | Preserve compact Rating focus and contained coalesced Refresh state | CP-088 compact inputs and shared button spinner | COMPLETE |
| PD-FIX-402 / #54 | Quote liquidity | Move compact unavailable state below the Lay quote and portal its accessible explanation above clipping ancestors | Retained MBB quote hierarchy and anchored-surface top layer | COMPLETE |
| PD-FIX-403 / #54 | Commission resolution | Apply Profile commission, then persisted default, then explicit 0% without making Profile context a calculation prerequisite | Existing preferences and calculator validation authorities | COMPLETE |
| PD-FIX-404 / #54 | Bet Summary composition | Preserve genuine desktop two-column hierarchy, compact Profile state and responsive ordering | Retained private MBB Advanced evidence and current Material modal shell | COMPLETE |
| PD-FIX-405 / #54 | Shared modal ownership | Lock document scroll and interaction, preserve position, prevent chaining and restore focus/scroll on dismissal | `ModalBoundary`, ledger editor scroll ownership and native modal semantics | COMPLETE |
| PD-FIX-406 / #54 | Evidence/install | Focused financial/UI regression, private comparison, verified backup and canonical installation | UI consistency gate and normal-owner procedure | COMPLETE |

This follow-up changes commission fallback only within the approved Oddsmatcher opportunity and
Bet Summary workflow. It does not change the matched-betting formula, provider integration,
filter state, ledger settlement or owner-acceptance status.

Verified backup `BACKUP-B2266D9C` precedes installation. Focused API, component and browser tests,
full web tests, typecheck, production build and changed-file lint pass. Private evidence is under
`data/private/evidence/cp088-owner-smoke-followup-20261026/`; owner visual acceptance remains pending.

## CP-089 Bet Summary lay-placement stub, biased outcomes and odds formats — 2026-10-26

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-407 / #54 | Place Lay parity area | Show calculated Stake/Liability in an explicitly disabled, non-mutating placement stub | Retained MBB placement hierarchy plus Plum Duff disabled-action semantics | COMPLETE |
| PD-FIX-408 / #54 | Biased outcomes | Show Total Profit only for canonical Standard stake while retaining both outcome tables in every mode | Existing matched-betting preview and strategy-reference authority | COMPLETE |
| PD-FIX-409 / #54 | Bet Summary odds formats | Add modal-local Decimal/Fractional/Moneyline presentation and strict canonical-decimal parsing | Approved M14 odds-conversion contract and existing odds normaliser | COMPLETE |
| PD-FIX-410 / #54 | Calculator Settings | Open a compact, focus-managed format surface from the existing Bet Summary Settings action | Shared `ModalBoundary` and compact settings dialog pattern | COMPLETE |
| PD-FIX-411 / #54 | Responsive/accessibility | Preserve two-column/narrow hierarchy, scroll ownership, field validation and disabled explanation | CP-088 Bet Summary/modal contract | COMPLETE |
| PD-FIX-412 / #54 | Evidence/install | Deterministic conversion/strategy tests, private captures, backup and canonical local installation | UI consistency and normal-owner install gate | COMPLETE |

This batch changes Bet Summary presentation and canonical-input conversion only. It does not alter
provider data, matched-betting formulas, ledger lifecycle, balances or placement capabilities.

Installed locally after verified backup `BACKUP-54F7D709`; `normal-owner` fingerprint
`7246998d43722066`, schema `invited-subscribers-v1`, integrity and all 1,366 governed financial /
settings rows remain unchanged. Focused component, conversion and browser tests, Alpha/CP-088
regressions, full web tests, typecheck, production build and changed-file lint pass. Repository-wide
web lint remains blocked by the pre-existing `react-hooks/refs` error in
`free-bet-workflow-shell.tsx:4869`. Private evidence is under
`data/private/evidence/cp089-bet-summary-format-parity-20261026/`; owner acceptance remains pending.

## CP-090 Oddsmatcher layout and Advanced range state — 2026-10-26

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-413 / #54 | Filter panels | Contain every control and focus ring without unintended horizontal scrolling while retaining necessary vertical option scrolling | Existing anchored filter surface plus bounded two-column form grid | COMPLETE |
| PD-FIX-414 / #54 | Filter density | Compact panel padding, gaps and field rhythm without reducing usable targets or labels | Current compact Oddsmatcher Rating fields and Material field tokens | COMPLETE |
| PD-FIX-415 / #54 | Opportunity quote cells | Use a shared quote-block plus reserved status-slot geometry on desktop and cards | Existing Back/Lay quote block and table-cell stack primitives | COMPLETE |
| PD-FIX-416 / #54 | Bet Summary geometry | Fit normal and Advanced content at the 1440×1000 owner-like viewport; scroll only at genuinely constrained heights | Existing modal boundary, safe viewport and two-column summary shell | COMPLETE |
| PD-FIX-417 / #54 | Advanced lay range | Initialise Min/Current/Max from governed Underlay/Standard/Overlay preview references and validate manual bounds | Existing matched-betting preview reference-lay-stake authority and `SingleLayCustomSlider` | COMPLETE |
| PD-FIX-418 / #54 | Evidence/install | Geometry, responsive, state, calculation-authority regression, private captures and canonical local installation | UI consistency gate and normal-owner install procedure | COMPLETE |

This batch is limited to Oddsmatcher layout and state presentation. It does not change provider,
filter, persistence, financial-formula, ledger, placement, liquidity or schema authorities.

Verification: focused CP-090 browser coverage passed on the installed canonical runtime, the full web unit suite passed (600 tests), typecheck and production build passed, and focused lint passed. Repository-wide lint remains blocked by the unchanged Free Bet render-time ref error at `free-bet-workflow-shell.tsx:4869`. Backup `BACKUP-A2177696` verified with checksum, manifest, SQLite integrity and zero foreign-key violations. Installed database identity/fingerprint remain `normal-owner` / `7246998d43722066`; all governed financial-control totals match the pre-install backup. Private evidence is under `data/private/evidence/cp090-oddsmatcher-layout-state-20261026/`. Owner acceptance remains pending.

## CP-091 Oddsmatcher liquidity, rating and popover containment — 2026-10-26

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-419 / #54 | Lay quote status | Centre known/unavailable liquidity in the reserved status slot on desktop and cards without changing quote geometry | CP-090 shared quote-cell/status-slot geometry | COMPLETE |
| PD-FIX-420 / #54 | Rating supporting text | Show effective rating only for non-zero applied commission whose two-decimal display differs | Existing display-rating pill and commission authority | COMPLETE |
| PD-FIX-421 / #54 | Anchored overlays | Clamp/shift overlays to a 16px viewport inset and support end alignment for right-edge actions | Existing Oddsmatcher anchored-surface portal | COMPLETE |
| PD-FIX-422 / #54 | My Filters | Open end-aligned beneath its trigger with rows/actions fully visible at desktop and contained responsive behaviour | Existing My Filters anchored menu | COMPLETE |
| PD-FIX-423 / #54 | Evidence/install | Verify widths, resize, focus, overflow, sibling consumers and canonical normal-owner install | UI consistency gate and local install procedure | COMPLETE |

This batch changes presentation and overlay positioning only. Provider, calculation, commission,
filter, persistence, ledger, liquidity and placement authorities remain unchanged.

Verification: CP-091 focused browser coverage passed in the feature and installed canonical runtimes; CP-090/091 Oddsmatcher regressions passed. Web unit tests passed (600), full typecheck and production build passed, and focused lint passed. Existing Profile/navigation and ledger overlays do not consume the local Oddsmatcher anchored-surface primitive; their attempted environment-level browser checks were blocked by the authenticated normal-owner harness, with no source change or data mutation. Backup `BACKUP-21542129` verified; installed financial controls match it, SQLite integrity is `ok`, and foreign-key violations remain zero. Private captures are under `data/private/evidence/cp091-oddsmatcher-containment-20261026/`. Owner acceptance remains pending.

## CP-092 Oddsmatcher empty-state copy and alert layout — 2026-10-26

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-424 / #54 | Provider empty/quota state | Render quota-blocked and refresh-permitted empty states as mutually exclusive states | Existing provider quota response and Material status banner | COMPLETE |
| PD-FIX-425 / #54 | Alert composition | Use explicit block structure and vertical rhythm without adjacent inline-copy concatenation | Existing Oddsmatcher boundary-note typography and spacing | COMPLETE |
| PD-FIX-426 / #54 | Accessibility/regression | Keep refresh availability, live status and last-good stale state aligned with the governed provider state | Existing refresh and stale-data authority | COMPLETE |

This batch is limited to provider-status presentation and refresh availability derived from the
existing quota authority. It does not change provider requests, quota limits, calculations,
filters, persistence, ledgers, liquidity or placement behaviour.

Verification: focused component coverage passed (9 tests), CP-092 rendered-browser coverage passed
(3 tests), the full web unit suite passed (603 tests), typecheck and production build passed, and
changed-component lint passed. Provider responses were mocked; no provider credit was consumed.

## CP-093 provider quota authority and saved snapshot replay — 2026-10-26

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-427 / #54 | Provider quota | Remove the local daily hard ceiling and use provider-reported usage, remaining credits and refresh cost | Existing manual-refresh and last-good provider authority | COMPLETE |
| PD-FIX-428 / #54 | Private snapshots | Atomically retain normalized successful refreshes in ignored private storage and list/load them newest first | Existing private evidence/data boundary and normalized provider model | COMPLETE |
| PD-FIX-429 / #54 | Data source control | Add a secondary Live / Saved snapshot control with explicit replay provenance | Existing compact segmented control and status-banner patterns | COMPLETE |
| PD-FIX-430 / #54 | Replay safety | Disable draft creation and external quote links while preserving filters and calculator inspection | Existing Prospecting-only and stale-data safety boundaries | COMPLETE |
| PD-FIX-431 / #54 | Regression/install | Prove quota, coalescing, snapshot, replay and last-good behaviour without live provider calls, then install canonically | Existing Oddsmatcher API/component/browser harness | COMPLETE |

This batch changes the provider quota and read-source authorities but not odds matching,
calculations, filters, ledgers, balances, polling, liquidity or placement behaviour.

Verification: provider/API coverage passed (11 tests), the full web unit suite passed (604 tests),
CP-088–093/Alpha browser regressions passed (13 tests), responsive replay checks passed at 430px
in light/dark presentation, web/API typechecks, production build and focused changed-file lint passed.
Provider responses were mocked and no live provider credits were consumed. Verified backup
`BACKUP-4B2018A3` preceded canonical installation; `normal-owner` fingerprint remains
`7246998d43722066`, SQLite integrity is `ok`, foreign-key violations remain zero, and all 3,438
rows across 18 governed financial/control tables retain their pre-install hashes. Owner verification
of one live refresh and a newly retained replay snapshot remains pending.

## CP-094 Oddsmatcher Bet Summary and universal settings — 2026-10-27

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-432 / #54 | Lay-reference calculation | Correct the authoritative Underlay / Standard / Overlay stake ordering without sorting presentation values | Existing qualifying calculator contract and deterministic Sportsbook fixtures | COMPLETE |
| PD-FIX-433 / #54 | Universal Oddsmatcher settings | Move data source, saved snapshot and automatic quote-update defaults into Fund Manager Settings using the existing versioned preferences authority | Existing Fund Manager settings panels and `oddsmatcher_preferences_json` validation boundary | COMPLETE |
| PD-FIX-434 / #54 | Replay safety | Apply the universal saved-snapshot choice without provider calls and force automatic quote updates, refresh, drafts and external links off in replay | Existing CP-093 replay boundary | COMPLETE |
| PD-FIX-435 / #54 | Bet Summary controls | Use shared field/select/switch controls, concise odds labels and an anchored settings surface | Existing calculator controls and Oddsmatcher anchored surfaces | COMPLETE |
| PD-FIX-436 / #54 | Advanced composition | Present lay stake, strategy controls, range slider and Min / Current / Max references in one stable hierarchy with Place Lay last | Existing single-lay slider and calculator segmented control | COMPLETE |
| PD-FIX-437 / #54 | Durable copy/consistency rules | Record concise field-label, anchored-settings and calculation-reference rules in existing contracts | Existing known-pitfalls and Oddsmatcher contract records | COMPLETE |
| PD-FIX-438 / #54 | Verification and canonical install | Prove calculations, preference round trip, replay safety, accessibility and responsive geometry before bounded localhost installation | Existing API/component/browser harness and canonical local install procedure | COMPLETE |

This batch is limited to the demonstrated lay-reference defect, existing Oddsmatcher preference
authority, Bet Summary control hierarchy and their direct tests/documentation. It does not change
provider acquisition, filters, liquidity, ledger money, placement permissions or owner financial
records.

Verification: 193 focused API tests, 605 web unit tests and six CP-089/090/093/094 browser tests
pass; full typecheck and production build pass; changed web files and API rules pass focused lint.
Repository-wide lint retains the unchanged Free Bet render-time ref error, and five unrelated full
API failures reproduce on the pre-change installed baseline. Verified backup `BACKUP-47FDCC0A`
preceded canonical installation. `normal-owner` fingerprint remains `7246998d43722066`, SQLite
integrity is `ok`, foreign-key violations remain zero and all 29 financial controls are unchanged.
Owner interaction and visual acceptance remain pending.

## CP-095 Oddsmatcher Underlay / Overlay financial authority — 2026-10-27

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-439 / #54 | Calculation provenance | Trace `0.928` / `1.300` and retain them only where independently sourced | Workbook-backed Free Bet settings and Oddsmatcher technical specification | COMPLETE |
| PD-FIX-440 / #54 | Qualifying lay references | Initialise Underlay / Overlay from the canonical 2% bias around rounded Standard stake | Oddsmatcher technical specification `defaultUnderlayPct` / `defaultOverlayPct` | COMPLETE |
| PD-FIX-441 / #54 | Advanced outcomes | Recalculate liability and both outcomes from the selected absolute lay stake without redefining global bias | Existing sportsbook current-value calculator and Advanced slider contract | COMPLETE |
| PD-FIX-442 / #54 | Regression/install | Preserve CP-094 UI/settings/replay behaviour, verify deterministic fixtures and install canonically without provider calls | Existing API/component/browser harness and normal-owner install procedure | COMPLETE |

This correction is limited to the qualifying/Sportsbook Underlay and Overlay reference authority,
its deterministic fixtures and direct documentation. The workbook-backed Free Bet factors remain a
separate authority and CP-094 presentation, persistence, replay and placement boundaries remain in
scope only for regression verification.

Verification: 190 focused qualifying/Sportsbook tests and 47 Free Bet/conversion/settings
regressions pass; all 605 web unit tests and three sequential CP-093/094 browser tests pass. Full
web/API typecheck and the production build pass; focused web-component and changed-test lint passes.
Python source lint retains 13 pre-existing formatting findings on unchanged lines. Verified backup
`BACKUP-01433E92` preceded canonical installation. `normal-owner` fingerprint remains
`7246998d43722066`, integrity is `ok`, foreign-key violations remain zero and all 29 financial
controls are unchanged. Owner interaction and acceptance remain pending.

## CP-096 Oddsmatcher Bet Summary background preview — 2026-10-27

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-443 / #54 | Preview request lifecycle | Keep a usable authoritative preview visible while debounced replacement requests run; abort and ignore stale responses | Existing background-refresh and latest-request-wins authorities | COMPLETE |
| PD-FIX-444 / #54 | Advanced lay interaction | Update slider, selected stake and named strategy immediately without dimming or blocking the modal | Existing single-lay slider and calculator segmented control | COMPLETE |
| PD-FIX-445 / #54 | Odds and commission fields | Match paired field geometry, typography, focus and suffix alignment with concise visible labels | Existing `field-control` and `PercentageTextInput` primitives | COMPLETE |
| PD-FIX-446 / #54 | Accessibility and responsive containment | Preserve focus, avoid repeated live announcements, respect reduced motion and retain paired fields at 430px | Existing modal and field accessibility contracts | COMPLETE |
| PD-FIX-447 / #54 | Verification and canonical install | Prove authoritative latest-response behaviour, calculations and geometry headlessly, then install without provider or owner-data writes | Existing Oddsmatcher component/browser harness and canonical local install procedure | COMPLETE |

This batch changes only Bet Summary preview interaction and paired field presentation. It does not
change the calculator formula, provider, filtering, liquidity, ledger or placement authorities.

Verification: 605 web unit tests, CP-094 and CP-096 sequential browser regressions, full web
typecheck, production build and focused component lint pass. The installed CP-096 browser receipt
passes against localhost:3010. Verified backup `BACKUP-9F42FF29` preceded installation; database
identity `normal-owner`, fingerprint `7246998d43722066` and schema `invited-subscribers-v1` remain
unchanged. Private evidence is under
`data/private/evidence/cp096-oddsmatcher-background-preview-20261027/`. Owner interaction and visual
acceptance remain pending.

## CP-097 Bet Summary micro alignment polish — 2026-10-28

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-448 / #54 | Lay Stake money field | Centre the currency prefix and editable numeric value as one composition without changing field geometry or behavior | Existing `FinancialTextInput` adorned-field primitive | COMPLETE |
| PD-FIX-449 / #54 | Outcome headings | Keep both headings left aligned and inset them by the result table's existing first-cell padding | Existing Oddsmatcher outcome table spacing | COMPLETE |
| PD-FIX-450 / #54 | Verification and local install | Verify editing, copy action, equal insets, responsive containment and calculation regression before canonical installation | Existing CP-096 Bet Summary browser harness | COMPLETE |

This batch changes presentation only. Calculator, API, Advanced, slider, commission, Profile,
snapshot/live, outcome-value and Place Lay behavior remain unchanged. Automated geometry found the money composition centred within 0.01px at desktop and 430px; both headings use the same 8.8px inset. The focused browser path passed against the canonical localhost runtime. Owner visual verification remains pending.

## CP-098 Bet Summary relational alignment and shared Outcomes — 2026-10-28

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-451 / #54 | Lay Stake relationship | Give the label, editable money value and liability one visual centre axis while keeping Copy adjacent without bias | Shared financial input plus balanced action-slot geometry | COMPLETE |
| PD-FIX-452 / #54 | Bet Summary Outcomes | Replace the two feature-local outcome tables with the established Calculator Outcomes primitive and two qualifying scenarios | `CalculatorOutcomes` | COMPLETE |
| PD-FIX-453 / #54 | CP-097 alignment regression | Remove the outcome-heading workaround and restore the fixture heading/card alignment | Existing Oddsmatcher right-column card alignment | COMPLETE |
| PD-FIX-454 / #54 | Shared calculator regression | Preserve Calculator Outcomes, promotion columns and legitimate matched-result summaries while adding the compact Bet Summary configuration | Existing calculator parity browser coverage | COMPLETE |
| PD-FIX-455 / #54 | Verification and local install | Verify relational axes, desktop/430px containment, strategy-specific Total Profit and canonical installation | Existing Bet Summary and Calculator browser harnesses | COMPLETE |

This batch is presentation-only. Calculation values, strategy maths, API, Profile, provider,
commission, Prospecting and placement behaviour remain unchanged.

Verification: all 605 web unit tests, full web typecheck, production build, focused lint, the
Bet Summary desktop/430px browser path and the existing Calculator Outcomes responsive regression
pass. The canonical localhost browser path also passes after installation. Measured label, money
and liability centres differ by less than 0.01px; the Copy action occupies its independent slot.
Private evidence is under `data/private/evidence/cp098-bet-summary-outcomes-20261028/`. Owner visual
acceptance remains pending.

## CP-099 Oddsmatcher consistency and session-state audit — 2026-10-28

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-456 / #54 | Fund Manager Oddsmatcher defaults | Keep each switch at the Bet Summary switch geometry even when its settings row spans the panel | Existing `material-switch` and `oddsmatcher-auto-switch` primitive | COMPLETE |
| PD-FIX-457 / #54 | Bet Summary Lay Stake | Reduce the money field width while retaining the label/value/liability centre axis and independent Copy action | Existing compact financial input and CP-098 balanced action slots | COMPLETE |
| PD-FIX-458 / #62 | Session-state accuracy | Distinguish an invalid/expired session from unavailable frontend validation configuration while remaining fail closed | Existing authoritative session bootstrap, branded Login alert and role-bound launcher | COMPLETE |
| PD-FIX-459 / #62 | Auth boundary verification and local install | Prove protected API denial, OAuth session renewal, logout, safe return and canonical web/API environment parity before installation | Existing auth fixtures, proxy tests and normal-owner launchers | COMPLETE locally — one genuine owner Google renewal remains owner verification |

This batch changes only the two named Oddsmatcher presentation details and session-state accuracy.
It does not change OAuth credentials, identity authority, calculations, provider behaviour,
financial data, schema or other Oddsmatcher UI.

Observed runtime cause: API 8010 used the role-bound owner environment while web 3010 had been
started directly with none of the required auth values. Next therefore rejected a valid API-issued
cookie before the authoritative session endpoint and labelled the configuration failure as expiry.
The proxy now keeps that state fail closed but presents validation-unavailable; true invalid/expired
sessions still present session-ended. Missing and invalid cookies remain HTTP 401 at protected APIs,
logout revokes the database-backed session, and OAuth callback tests prove state/PKCE, allowlist,
new application-session issuance and safe internal return paths. The Google authorization request
uses `prompt=select_account`; an existing upstream Google session can avoid another password entry
without bypassing the Plum Duff callback or session checks.

The installed boundary check also found `/oddsmatcher` absent from the Next route matcher. Its
client bootstrap still withheld authenticated content and its APIs returned 401, but the page shell
returned HTTP 200. The canonical route is now guarded by the same proxy as other Fund Manager tools.

Verification: 610 web unit tests, 26 focused API auth/launcher tests, 12 focused browser paths,
web/API typecheck, production build and focused changed-source lint pass. The settings switches use
the shared 52×32 track; Lay Stake reduced from 208px to 176px and retains its measured centre axis
at desktop and 430px. Backup `normal-owner-pre-cp099-20261028T103216Z.sqlite3` has SHA-256
`857cede0799ea5df77c42f7dcb2bb97f7325957f70c2455ab8c5953d50749ab1`, integrity `ok` and zero
foreign-key violations. Canonical web/API restarts now use matching role-bound auth fingerprints;
the existing owner session remained valid after restart. Database identity `normal-owner`,
fingerprint `7246998d43722066`, all 73 table hashes and all 6,738 rows remain unchanged.

## CP-104 Dashboard loading and partial financial readiness — 2026-10-29

| ID | Surface | Requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-FIX-460 / #111 | Selected Range Performance | Keep loading, complete, partial and unavailable states distinct; show a known subtotal plus unknown-record count without treating missing money as zero | Existing `FinancialReadValue`, partial-known Account cash and cross-profile reporting contract | COMPLETE — aggregate/unit/browser checks |
| PD-FIX-461 / #111 | Summary request ownership | A fresh authenticated load stays pending until the current no-store source request resolves; cached or superseded responses cannot appear as current | Existing latest-request-wins and section loading contract | COMPLETE — delayed-response browser receipt |
| PD-FIX-462 / #116 | Missing Account cash audit | Classify the four Matchbook/Smarkets rows from authoritative Account, audit and snapshot data without changing balances or lifecycle | Existing Account cash completeness authority | COMPLETE — read-only normal-owner audit; cleanup decision pending |
| PD-FIX-463 / #111 | Formal Reports boundary | Preserve formal-report completeness semantics while limiting known-subtotal presentation to operational selected-range consumers | Cross-profile reporting contract | COMPLETE — strict numeric outputs unchanged |
## CP-113 connected Design Lab batch — 2026-11-01

| ID | Lab surface | Requested behaviour / reference | Nearest equivalent | Status |
| --- | --- | --- | --- | --- |
| PD-PR-113-01 / #114 | Shell, search, navigation | Connected synthetic Fund Manager route; CDS NavigationBar/Sidebar/SearchInput | CP-112 lab shell, shared Plum Duff nav/search controls | NEEDS VERIFICATION — browser route/keyboard/responsive checks pass; owner review pending |
| PD-PR-113-02 / #114 | Accounts and six ledger previews | Required desktop fields, contained overflow, narrow labelled detail; CDS Table | Existing ledger table column authorities | NEEDS VERIFICATION — browser column/detail checks pass; narrow replacement needs owner decision |
| PD-PR-113-03 / #114 | Sportsbook entry | Same draft in quick modal and page stepper; CDS Modal/Stepper | Signed-off Sportsbook editor and calculator fixture | NEEDS VERIFICATION — fixture-bounded lifecycle/profile isolation checks pass; owner choice pending |
| PD-PR-113-04 / #114 | Reports and related records | Source drilldown and explicit partial-known values | Existing report/exposure authorities | NEEDS VERIFICATION — synthetic drilldown checks pass; owner review pending |
## CP-114B spreadsheet ledger/navigation batch — 2026-11-01

Recorded before UI edits. All variants are `PROPOSED — LAB ONLY`; signed-off equivalents remain normal AppChrome, ledger table/filters, Sportsbook editor, searchable Account selector and ModalBoundary. Required columns/order and financial/lifecycle controls are protected.

| ID | Surface | Requested behaviour | Status |
|---|---|---|---|
| PD-PR-114B-01 | Navigation | Functional breadcrumbs, reliable Sportsbook entry, preserved return context | NEEDS VERIFICATION — browser path passes |
| PD-PR-114B-02 | Combined ledger | Conditional Profile column and exact-owner operations | NEEDS VERIFICATION — synthetic isolation passes |
| PD-PR-114B-03 | Columns | Header drag resize/reorder, keyboard fallback, reset | NEEDS VERIFICATION — pointer/keyboard checks pass |
| PD-PR-114B-04 | Sorting | Typed three-state header sort | NEEDS VERIFICATION — focused browser checks pass |
| PD-PR-114B-05 | Cells | Bounded Prospecting editing and governed transitions | NEEDS VERIFICATION — focused browser checks pass |
| PD-PR-114B-06 | Views | Session saved view and responsive detail | NEEDS VERIFICATION — owner narrow-column judgement pending |

## CP-114 owner-grounded Design Lab batch — 2026-11-01

Recorded before lab UI edits. All exceptions are `PROPOSED — LAB ONLY`; owner review and normal-app integration remain separate. Signed-off normal equivalents are the current AppChrome, Accounts table/review, Sportsbook table/editor, account quick popup and ModalBoundary. Relevant local requests are PD-PR-114-01 through PD-PR-114-06 in the canonical register, tracked under GitHub #114. No protected column/calculation/lifecycle contract changes are approved.

| ID | Surface | Requested treatment | Reference / safeguard | Status |
| --- | --- | --- | --- | --- |
| PD-PR-114-01 | Shell, Position, Today | Distinct workspace, destination, Profile and identity controls; anchored notifications and source links | CDS Sidebar/NavigationBar/Popover; Profile isolation and focus | NEEDS VERIFICATION — lab browser paths pass, owner review pending |
| PD-PR-114-02 | Sportsbook entry | Offer-first capture plus non-linear workbench and partial placement | Existing Sportsbook lifecycle; explicit external confirmation | NEEDS VERIFICATION — synthetic browser paths pass |
| PD-PR-114-03 | Ledgers | Exact default columns/order, lab-only manipulation and governed edit gates | Normal Sportsbook/Accounts tables; no silent settled mutation | NEEDS VERIFICATION — desktop/narrow paths pass; normal contract unchanged |
| PD-PR-114-04 | Account balance | Timestamped synthetic observation popup | Existing Account quick popup; unknown ≠ zero | NEEDS VERIFICATION — synthetic observation path passes |
| PD-PR-114-05 | Outcomes | Fixture-backed only; partial lay unavailable without authority | Existing calculation contracts and fixtures | NEEDS VERIFICATION — CALC-001 only; owner review pending |
| PD-PR-114-06 | CP-115/116 | Trace proposals, no premature implementation | Owner CP-114 scope boundary | DOCUMENTED |
## CP-114C shell screenshot-fidelity batch — 2026-11-01

Recorded before UI edits. PD-PR-114C-01–05 map to the canonical request register and GitHub #114. Nearest equivalents: CP-114B lab shell, Oddsmatcher anchored surface, platform Material switch and theme provider. Level A owner screenshots govern lab header/menu geometry; normal AppChrome remains unchanged. CODE-VERIFIED in synthetic browser; owner visual acceptance pending. Exact Coinbase pixel measurement is UNVERIFIED because source image bytes are unavailable locally.
## CP-115 lab-only batch — 2026-11-01

Recorded before UI edits. PD-PR-115-01 through PD-PR-115-05 are `PROPOSED — LAB ONLY`. Reuse CP-114C anchored shell/menus, CP-114B ledger, normal Notification Centre read/clear versus source-completion semantics, governed offer eligibility and monthly fee vocabulary. Today grouping and the shared-offer copy preview are lab-specific presentation experiments; they do not alter the signed-off normal controls, protected financial values or Profile ownership. Owner approval for normal integration remains separate.
## CP-118D Today tracking and dismissal — 2026-11-02

Owner is positive about CP-118C's direction; visual acceptance remains pending. `PROPOSED — LAB ONLY`. Reuse `DesignLabHeaderOverlay`, `DesignLabSelect`, `ModalBoundary`, Today urgency/work-state tokens and the existing tracked-task tray. The desktop Board inspector may dismiss on an uncovered Board click; dirty or consequential dialogs retain their governed close path. Issue scope: [Design Lab #114](https://github.com/wolney8/OpenForge/issues/114); issue #114 verified open; CP-118D subitems are retained locally, with live subitem sync unverified.

| ID | Surface and requested outcome | Status |
| --- | --- | --- |
| PD-PR-118D-01 | Dedicated header tracked-task trigger, count and anchored panel | NEEDS VERIFICATION — browser pass; owner visual review pending |
| PD-PR-118D-02 | Expanded, compact and hidden banner with full-header toggle | NEEDS VERIFICATION — browser pass; owner visual review pending |
| PD-PR-118D-03 | Per-task X removal and independent urgency treatment | NEEDS VERIFICATION — browser pass; owner visual review pending |
| PD-PR-118D-04 | Shared non-modal click-away and safe modal exceptions | NEEDS VERIFICATION — browser pass; owner visual review pending |
| PD-PR-118D-05 | Today counts and typed date/filter meaning | NEEDS VERIFICATION — browser pass; owner visual review pending |
| PD-PR-118D-06 | Retain tracked source snapshot after resolution | NEEDS VERIFICATION — browser pass; owner visual review pending |
| PD-PR-118D-07 | Focused/full browser, responsive and accessibility evidence | 84/84 browser, actual 200% zoom and theme/width checks pass; manual screen reader pending |
| PD-PR-118D-08 | Non-main custody, isolation and CP-119 queue | CODE-VERIFIED isolation; remote receipt at handoff; CP-119 documented only |

## CP-119 spreadsheet ledger lab batch — 2026-11-02

Recorded before UI edits. `PROPOSED — LAB ONLY`; nearest equivalents are the six normal ledger tables, CP-114B shared lab grid, shared Account balance observation, Selection controls and CP-118 urgency tokens. The signed-off Extra Place no-Status rule controls the lab; its normal table's Status column is a documented conflict, not an approved change. Design Lab issue #114 is the existing umbrella link; live CP-119 subitem sync is unverified.

| ID | Surface and requested outcome | Status |
| --- | --- | --- |
| PD-PR-119-01 | Six source-derived display-column and editing-authority maps | CODE-VERIFIED synthetic; Extra Place normal-shell conflict open |
| PD-PR-119-02 | Shared selectable/editable grid and protected lifecycle gates | CODE-VERIFIED synthetic; specialist financial saves deferred |
| PD-PR-119-03 | Pointer/keyboard columns, typed sort and horizontal pan | CODE-VERIFIED synthetic; touch uses native scroll |
| PD-PR-119-04 | Relevant filters, memory-only saved views and return context | CODE-VERIFIED synthetic; production persistence and richer metadata filters deferred |
| PD-PR-119-05 | Financial/status/urgency presentation and fixture-backed outcomes | CODE-VERIFIED synthetic; only CALC-001 Sportsbook outcome and fixture-backed Cash signed amount |
| PD-PR-119-06 | Account balance shortcut and synthetic observation history | CODE-VERIFIED synthetic; no settlement-to-balance inference |
| PD-PR-119-07 | Specialist previews and narrow complete-field access | CODE-VERIFIED synthetic; narrow alternative and specialist workflows need owner review |
| PD-PR-119-08 | Browser regression, evidence, isolation and non-main custody | CODE-VERIFIED synthetic: 90/90 browser, 9 units, typecheck, changed-file lint, isolated build; private evidence; remote receipt at handoff; owner visual/screen-reader review open |

## CP-119B ledger editing correction — 2026-11-02

Owner rejects CP-119 editing. `PROPOSED — LAB ONLY`. Reuse the shared lab grid, Sportsbook workbench, specialist concept field layouts, Account observation dialog and approved default ledger columns. Field authority replaces lifecycle-wide locks; material financial changes still require reviewed correction and validated calculations. The full table remains the narrow default. Linked Design Lab scope: GitHub #114; live subitem sync unverified.

| ID | Requested correction | Status |
| --- | --- | --- |
| PD-PR-119B-01 | Explicit six-ledger field authority; descriptive edits on placed/settled rows | NEEDS VERIFICATION — focused browser pass; owner review pending |
| PD-PR-119B-02 | Working inline text, choice, date, numeric and composite entry with history | NEEDS VERIFICATION — focused browser pass; owner review pending |
| PD-PR-119B-03 | Populated Add/Edit reuse for Sportsbook and specialist concepts | NEEDS VERIFICATION — focused browser pass; owner review pending |
| PD-PR-119B-04 | Reviewed financial corrections; immutable and derived field protection | NEEDS VERIFICATION — focused browser pass; owner review pending |
| PD-PR-119B-05 | Middle-button horizontal table pan | NEEDS VERIFICATION — focused browser pass; owner review pending |
| PD-PR-119B-06 | Restore approved column order, widths and visibility independently of filters | NEEDS VERIFICATION — focused browser pass; owner review pending |
| PD-PR-119B-07 | Collapsed sidebar releases table width; full narrow table by default | NEEDS VERIFICATION — focused browser pass; owner review pending |
| PD-PR-119B-08 | Browser regression, isolation, source custody and owner review | NEEDS VERIFICATION — 97/97 browser, 11 units, typecheck and focused lint pass; isolated webpack build passes; remote receipt at handoff; owner visual and manual screen-reader review pending |

## CP-119C floating ledger editor — 2026-11-02

The owner rejected CP-119B's expanding in-cell editor. These are `PROPOSED — LAB ONLY` exceptions to the prior lab rendering; required ledger fields, normal routes, financial and audit authority remain protected. Nearest equivalents: the CP-119B shared grid, anchored header overlay, Sportsbook workbench, and governed normal Sportsbook lifecycle. Existing [Design Lab issue #114](https://github.com/wolney8/OpenForge/issues/114) is verified open; CP-119C subitem sync remains unverified.

| ID | Requested outcome | Status |
| --- | --- | --- |
| PD-PR-119C-01 | Floating single-cell editor with stable table geometry and spreadsheet keyboard/click-away semantics | NEEDS VERIFICATION — browser geometry/keys pass; owner visual review pending |
| PD-PR-119C-02 | Compact governed single-value dropdowns with eligible Accounts and keyboard selection | NEEDS VERIFICATION — pointer/keyboard browser pass; manual screen reader pending |
| PD-PR-119C-03 | Shared inline/workbench field validation, mutation, audit and explicit review outcomes | NEEDS VERIFICATION — synthetic browser/unit pass; production integration deferred |
| PD-PR-119C-04 | Typed synthetic Back/Lay execution evidence; no display-text inference or invented history | NEEDS VERIFICATION — typed fixture browser pass; real persistence mapping deferred |
| PD-PR-119C-05 | Dependency review cues and unavailable financial results where fixtures cannot validate | NEEDS VERIFICATION — synthetic browser/unit pass; owner review pending |
| PD-PR-119C-06 | Browser geometry, regression, accessibility, isolation and non-main custody | NEEDS VERIFICATION — 104/104 final browser pass, 18 focused units, typecheck, changed-file lint and isolated webpack build pass; remote receipt at handoff; manual screen reader pending |
| PD-PR-119C-07 | Contain a CP-112 lab icon's 3px overflow at actual Chromium 200% zoom, without changing normal UI | NEEDS VERIFICATION — full browser 200% case pass; owner visual review pending |

## CP-119F review cells, task linkage, status colours and inbox filters — 2026-11-02

`PROPOSED — LAB ONLY`. Owner accepted the CP-119E interaction direction; these corrections remain open. Reuse the CP-119C field command/review tracking, CP-118D Today task identity, normal ledger status chip semantics and CP-119E event collection. No production notification or financial authority changes. [Design Lab issue #114](https://github.com/wolney8/OpenForge/issues/114); live subitem sync unverified.

| ID | Requested outcome | Equivalent / status |
| --- | --- | --- |
| PD-PR-119F-01 | Compact red review-cell cue, populated step-focused review action, stable table geometry | Existing lab floating editor and governed Sportsbook workbench · NEEDS VERIFICATION — browser geometry passed; owner visual review pending |
| PD-PR-119F-02 | One Profile-owned Today task per unresolved dependency; revert/resolution clears it without notification | CP-118D Today source tasks and CP-119C review tracking · NEEDS VERIFICATION — browser and unit checks passed; owner review pending |
| PD-PR-119F-03 | Restore lifecycle-specific status chip colours without changing execution evidence | Normal ledger `table-chip-status-*`, `table-chip-lay-*`, `table-chip-back-placed` · NEEDS VERIFICATION — browser class/colour check passed; owner visual review pending |
| PD-PR-119F-04 | Full Notifications tabs/type filter and clickable compact heading over one event collection | CP-119E full inbox and anchored bell · NEEDS VERIFICATION — browser interaction passed; owner review pending |
| PD-PR-119F-05 | Focused geometry, state, accessibility, full browser regression and separate non-main checkpoint | CP-119E test baseline · NEEDS VERIFICATION — 116/116 complete browser and 9/9 units passed; manual screen reader and owner review pending |

## CP-119E cell selection and notification triage — 2026-11-02

`PROPOSED — LAB ONLY`. CP-119D interaction direction is accepted for continued lab work; these two refinements remain open. Reuse the shared floating grid editor, CP-118D Today/tracking source identities, CP-114C anchored bell and existing Notification Centre read/clear semantics. The real CP-049 notification feed remains authoritative. [Issue #114](https://github.com/wolney8/OpenForge/issues/114) covers the Design Lab; live CP-119E subitem sync is unverified.

| ID | Requested outcome | Status |
| --- | --- | --- |
| PD-PR-119E-01 | Clear selected-cell outline on outside/header/toolbar/blank click while preserving valid floating-editor commit and invalid draft | NEEDS VERIFICATION — pointer browser pass; owner review pending |
| PD-PR-119E-02 | Distinguish Today operational work, personal tracking and a selective attention/event bell without merging their state | NEEDS VERIFICATION — source/behavior tests pass; production policy approval pending |
| PD-PR-119E-03 | Compact Action Required/System & Results bell with unread, clear/history and direct source navigation; retain approved source events in All Notifications | NEEDS VERIFICATION — browser pass; owner review pending |
| PD-PR-119E-04 | Browser, accessibility and full regression; non-main custody and normal-app isolation | NEEDS VERIFICATION — 113/113 final browser pass including actual 200% zoom; 8 focused units, typecheck, isolated build and changed-file lint pass; broad lint has unchanged Free Bet error; manual screen reader and owner review pending |

## CP-119D Today and ledger inputs — 2026-11-02

`PROPOSED — LAB ONLY`. Owner observations remain open acceptance defects. Nearest equivalents: CP-118D tracked tray and task-state authority, CP-119C shared floating grid editor, workbook lookup options, normal Material picker fields and `financial-display.ts`. [Issue #114](https://github.com/wolney8/OpenForge/issues/114) is the open area link; individual items are tracked here pending live issue sync.

| ID | Requested outcome | Status |
| --- | --- | --- |
| PD-PR-119D-01 | Atomic Track All/Untrack All within filtered List and Board groups | NEEDS VERIFICATION — pointer browser cases pass; owner review pending |
| PD-PR-119D-02 | Governed Done action in banner/header for manual, advisory and source-backed work | NEEDS VERIFICATION — browser cases pass; owner review pending |
| PD-PR-119D-03 | One-time resolved-source tick, active fade and retained Profile-scoped history | NEEDS VERIFICATION — browser transition passes; manual screen reader pending |
| PD-PR-119D-04 | No numeric zero badge for empty active tracked tasks | NEEDS VERIFICATION — browser case passes; owner review pending |
| PD-PR-119D-05 | Six-ledger field/control map, visible controlled-choice affordances and authoritative options | NEEDS VERIFICATION — source/unit/browser checks pass; owner review pending |
| PD-PR-119D-06 | Date-only and datetime picker precision without inferred timestamps | NEEDS VERIFICATION — source/unit/browser checks pass; owner review pending |
| PD-PR-119D-07 | Canonical GBP display for edited money while preserving raw inputs and unknown/zero | NEEDS VERIFICATION — stake `2` browser case passes; owner review pending |
| PD-PR-119D-08 | Full final-source regression, isolated custody and owner review | NEEDS VERIFICATION — full browser run 108/109; one zoom launch timeout passed twice in isolation; owner review pending |
## CP-116 connected synthetic Free Bet and Casino journeys — 2026-11-02

Owner-authorised lab-only follow-on to verified CP-119F. Existing calculation and award/settlement contracts govern all financial values; unsupported tuples remain unavailable. Source checkpoint: `feature/cp119f-design-lab-review-notifications` at `20da4a77202146d041e83775061b896614b90ee7`. Issue #114 covers the lab; live issue subitem sync unverified.

| ID | Owner requirement | Authority / state |
| --- | --- | --- |
| PD-PR-116-01 | Connected qualifying source, reviewed single/split Free Bet award, stable identities and safe retry | Sportsbook–Free Bet award bridge · NEEDS VERIFICATION (owner) · PROPOSED — LAB ONLY |
| PD-PR-116-02 | Same Add/Edit Free Bet flow with SNR/SR, planning versus actual execution, supported settlement and report link | Free Bet workflow/current value and validated fixtures · NEEDS VERIFICATION (owner) · PROPOSED — LAB ONLY |
| PD-PR-116-03 | Conditional Casino setup, wagering, reward, confirmed net settlement and reporting | Casino offer types, wagering/EV and resolved-value contracts · NEEDS VERIFICATION (owner) · PROPOSED — LAB ONLY |
| PD-PR-116-04 | Strict input, draft/failure recovery, audit, Profile isolation, no invented financial outputs | Existing lab guards and financial safety rules · NEEDS VERIFICATION (owner) · PROPOSED — LAB ONLY |
| PD-PR-116-05 | Complete Design Lab regression, financial fixture parity, separate non-main checkpoint | 121/121 browser, 3/3 web unit, 1/1 pure-engine fixture, typecheck/build/changed-file lint pass · NEEDS VERIFICATION (owner) · PROPOSED — LAB ONLY |

## CP-116 focused workflow review — 2026-11-02

`PROPOSED — LAB ONLY`. Issue [#114](https://github.com/wolney8/OpenForge/issues/114) covers the Design Lab; live subitem sync is unverified. The existing award bridge and casino calculation helper remain the authorities. These are assessed candidates, not a new financial feature tranche.

| ID | Candidate / nearest equivalent | Assessment and action |
| --- | --- | --- |
| PD-PR-116-06 | Issued Free Bet award controls / reviewed award bridge | A — workflow representation defect. Issued split inputs and controls are disabled; issued £5.00 total remains visible; duplicate command guard retained. NEEDS VERIFICATION — browser/unit pass; owner review pending. |
| PD-PR-116-07 | Casino wagering base / normal Casino workflow and `calculateWagerTarget` | A — calculation presentation defect. Relevant Cash Stake/Deposit input and derived base are visible; existing helper yields Cash Stake £20.00 and Deposit + Bonus £30.00 for tested inputs. NEEDS VERIFICATION — browser pass; owner review pending. |
| PD-PR-116-08 | Casino lifecycle labels / casino workflow contract | CODE-VERIFIED: Prospecting, Started, In Progress and Settled match contract; workflow sections are separate. No implementation change. NEEDS VERIFICATION (owner). |
| PD-PR-116-09 | SNR/SR lay values / Free Bet pure engine fixtures | PROVEN by rerun pure-engine fixture; distinct SNR/SR outputs retained. No implementation change. NEEDS VERIFICATION (owner). |

## CP-116 pinned ledger Actions refinement — 2026-11-02

`PROPOSED — LAB ONLY`; Design Lab [issue #114](https://github.com/wolney8/OpenForge/issues/114), live subitem sync unverified. Nearest equivalent: the same shared ledger grid's sticky Actions header and existing pinned-column divider. No financial or normal-app authority changes.

| ID | Surface and request | Status |
| --- | --- | --- |
| PD-FIX-505 | `DesignLabLedgerGrid` body Actions cells must stay pinned with the header during horizontal scroll across all six lab ledgers, with aligned width, opaque row-aware background, divider, action access and zoom/theme support. | NEEDS VERIFICATION — browser geometry and before/after scrolled captures show the correction; owner visual review remains open. |

Evidence: at 900px and `scrollLeft=180`, the Sportsbook header/body Actions right edges both measured 853.5px after the fix; before, the row cell ended at 1336.5px. The 76px cell widths match and the 44px action target ends inside the 854.5px table viewport. Private local captures: `data/private/evidence/cp116-sticky-actions/`; no owner screenshot or financial data was committed. Final-source Design Lab browser suite 125/125, web typecheck and build passed. Broad web lint retains the unchanged Free Bet render-ref error and 12 warnings. Manual screen-reader review and owner visual approval remain open.

## CP-117 Today populated-state correction — 2026-11-03

`PROPOSED — LAB ONLY` for the Design Lab. Existing CP-118B compact Today rows, CP-118D tracked banner, CP-114C anchored overlay and CP-049 task/notification authority are the nearest equivalents. [CP-117 adoption issue #118](https://github.com/wolney8/OpenForge/issues/118) is the integration checklist; live subitem sync pending. No production task persistence or financial authority is approved by this presentation batch.

| ID | Surface and requested outcome | Status |
| --- | --- | --- |
| PD-FIX-506 | Today List: one bulk tracking action per primary section, without repeated urgency-subgroup controls; Board retains scoped bulk actions. | COMPLETE — synthetic pointer/browser regression; owner visual review open. |
| PD-FIX-507 | Header Tracked Tasks: bounded, actionable five-item preview with total count and full-banner route; 13+ items must not overlap or compete with the expanded banner. | COMPLETE — 13/14-item geometry, focus and actual 200% zoom browser checks; owner visual review open. |
| PD-FIX-508 | Urgent source tasks: overdue bet and partial lay retain pointer/keyboard source and untrack actions; tracking, Done, source resolution and notification state remain separate. | COMPLETE — pointer/keyboard source, untrack focus and source-resolution regressions pass; owner visual review open. |
| PD-PR-117-TRACK | Personal tracking and legitimate work progress survive sessions, with exact user/Profile/source identity and server authority. | DOCUMENTED — owner approved the authority direction but deferred API/schema implementation to a later adoption wave; no real persistence claim. |
| PD-FIX-509 | Real populated-state browser geometry, pointer, keyboard, responsive/zoom/theme evidence, recording, rollback and source-isolation checkpoint. | COMPLETE — 129/129 full lab, 15/15 affected, flag-OFF 1/1, build/typecheck/changed-file lint, private before/after recordings and normal-owner fingerprint verified; owner visual review remains open. |

## CP-117 V2 visual adoption — 2026-11-03

Owner request under [#118](https://github.com/wolney8/OpenForge/issues/118). Signed-off reference: connected Design Lab Position, Today, Reports, Accounts, ledger and specialist shell. Integrated V2 remains independently authenticated and default OFF. Design Acceptance and Integration Acceptance are separate.

| ID | Surface and requested outcome | Status |
| --- | --- | --- |
| PD-PR-117A-27 | Compare real V2 with Lab by route, theme and viewport; record presentation, interaction and integration separately | COMPLETE — route matrix and 1440/390 light/dark integrated captures; owner Design Acceptance open |
| PD-PR-117A-28 | Shared neutral Material 3 surfaces, typography, density and controls; remove glows, decorative gradients and financial motion in V2 | COMPLETE for shared V2 surfaces and visible financial motion; semantic financial/status colour retained. Some specialist internals remain PARTIAL in matrix |
| PD-PR-117A-29 | Position composition with real, scoped cash, P&L, exposure, fees, actions, warnings and drilldowns | COMPLETE candidate — governed values and source links; 4 matched Lab/V2 captures; owner Design Acceptance open |
| PD-PR-117A-30 | Today, notifications, Reports, Profit Tracker and Account/Balances presentation | PARTIAL — Today/Notifications/Profit Tracker retain legacy content density; Reports governed explorer and Account shared shell adopted |
| PD-PR-117A-31 | Six ledger headers, editors, Profile management, Settings and specialist shell parity | PARTIAL — shared ledger presentation adopted, native editors calmed, Profile/Settings/specialist interiors retain established dense layouts |
| PD-PR-117A-32 | Integrated Playwright visual comparisons, accessibility/containment, recording and flag-OFF rollback | NEEDS VERIFICATION — 62/62 visual browser paths, 8/8 loaded Today/Notifications recaptures, 3/3 final-source recordings, 21/21 V2 and 2/2 flag-OFF runner, 701/701 web tests, typecheck/build pass; owner visual and spoken screen-reader review pending |

Saved-view persistence and Today annotations remain deferred under their existing authority requests. No financial or authentication authority change is approved.

## CP-117 single-host adoption continuation — 2026-11-03

Owner request under [#118](https://github.com/wolney8/OpenForge/issues/118). The signed-off connected Design Lab remains the reference on the normal `localhost:3010` host. Normal web may move to the approved CP-117 source while the normal API/database/authentication remain in place. The independent runner stays an internal test tool.

| ID | Surface and requested outcome | Status |
| --- | --- | --- |
| PD-PR-117A-33 | Run the approved CP-117 web source and Design Lab together on localhost:3010 with normal sign-in, API/data custody, explicit V2 local flag and rollback | COMPLETE for local source consolidation — normal web serves CP-117 at d3185bd, owner confirmed fresh Google sign-in; normal API remained running, and both protected routes share 3010 |
| PD-PR-117A-34 | Replace V2 visual approximations with shared signed-off Lab presentation components, starting at Position and continuing through Today/Notifications, six ledgers, Reports, Accounts, Settings and specialist shell | IN PROGRESS — Lab Position metrics/surfaces/actions and Today task row now render in both Lab and V2; remaining route and workflow presentation remains visible |
| PD-PR-117A-35 | Keep normal-owner mutation testing prohibited, synthetic runner internal, final-source Playwright, recordings, branch checkpoints and #118 evidence current | IN PROGRESS — independent synthetic runner passed V2/legacy checks and focused visual comparisons; wider presentation and recording coverage remains |

Saved-view/reorder and Today persistence authority gates remain open; this request does not approve their schema/API changes.

## CP-124 direct Lab component adoption — 2026-11-03

Owner continuation under [#118](https://github.com/wolney8/OpenForge/issues/118). The connected Design Lab is the signed-off presentation reference; real task, notification, reporting and ledger authorities stay in their current adapters.

| ID | Surface and requested outcome | Status |
| --- | --- | --- |
| PD-PR-117A-36 | Complete Today List/Board composition, grouping, details, tracking affordances and navigation through shared Lab presentation without inventing durable work-state authority | PARTIAL — shared List/Board, source-priority groups, row/detail geometry and mobile dialog; Lab work-state tracking requires separate approved authority |
| PD-PR-117A-37 | Adopt shared Lab Notifications dropdown/page, Reports/Profit Tracker, six ledger and management presentation with exact theme/responsive comparisons | IN PROGRESS — Notifications page and dropdown share Lab panel, sections and rows; real read/clear persistence checked, while retained-history differences remain. Reports Explorer uses the Lab chart for complete bounded realised P&L series. All six ledger searches share the Lab component with paired 1440/390 light/dark checks. Profit Tracker and broader ledger/management compositions remain partial |
| PD-PR-117A-38 | Keep normal 3010 current, synthetic authenticated Playwright evidence/recordings and flag-OFF rollback, while preserving auth/API/owner data and source custody | COMPLETE for CP-124 delivery — synthetic Today/Notifications 12/12, web 701/701, typecheck/build, integrated navigation 1/1 and flag-OFF 2/2 passed; normal web serves feature branch on 3010, API unchanged, issue receipt posted |

Today tracking persistence and saved ledger views remain gated. The Lab's synthetic work-state transitions are not real task commands.

## CP-125 complete screen adoption — 2026-11-03

Owner continuation under [#118](https://github.com/wolney8/OpenForge/issues/118). The connected Design Lab is the signed-off screen reference. Preserve real financial, authentication, Profile, reporting and specialist authorities; acceptance is measured on complete rendered routes rather than isolated controls.

| ID | Surface and requested outcome | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-39 | Complete all six ledger screen compositions, grids, controls, selection/floating editors and supported native Add/Edit presentation without changing authority or hiding fields | Connected Design Lab's six ledger pages, grid and workbench | IN PROGRESS — all six real routes now use the Lab screen/head/toolbar/table-scroll presentation components; desktop/mobile pairs and native editor captures pass. Grid density, mobile labelled detail and specialist modal composition remain open Design Acceptance items; existing authorities remain |
| PD-PR-117A-40 | Complete supported Today/Notifications, Reports/Profit Tracker, Profiles/Accounts management, Settings/onboarding design adoption while retaining real functions | Corresponding connected Design Lab pages and shared shell; specialist tools where no Lab equivalent exists | NOT STARTED for CP-125 route completion; earlier partial adoption retained |
| PD-PR-117A-41 | Deliver one integrated single-host candidate with paired complete-screen visual evidence, real native editor journey videos, V2/legacy regression, source custody and issue receipt | Existing CP-117 synthetic runner and normal 3010 | IN PROGRESS — synthetic complete-screen and editor videos captured; integration, rollback, source checkpoint and normal 3010 restoration still being verified |

Today tracking and saved-view persistence remain separate authority decisions. Their absence does not block independent presentation work.

## CP-126 six-ledger design parity — 2026-11-03

Owner continuation under [#118](https://github.com/wolney8/OpenForge/issues/118). Preserve CP-125's shared Lab components and real financial authorities; assess full rendered screens in equivalent states. Existing approval covers presentation and interaction changes only.

| ID | Surface and requested outcome | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-42 | Match Lab ledger grid row/cell/header/sticky/selection geometry across all six real ledgers without removing essential fields | Connected Lab ledger grid and shared table-scroll styles | NEEDS VERIFICATION — all six rendered cell padding, type size and line height now match Lab; sticky Actions and navigation tested. Column widths and complete row composition remain open. |
| PD-PR-117A-43 | Adopt Lab narrow labelled-detail mode while retaining full spreadsheet, every essential field, row actions, pointer/keyboard/zoom access | Connected Lab `Show Labelled Details` grid mode | COMPLETE implementation candidate — shared Lab toggle/detail components render in all six real ledgers with all table display fields and full-record handoff; 390 px both themes, real 200% zoom and six editor handoffs pass. Spoken screen reader and owner Design Acceptance remain open. |
| PD-PR-117A-44 | Translate Sportsbook, Free Bet, Casino and other supported native Add/Edit interiors to Lab modal, stepper and field composition without altering financial workflow authority | Connected Lab entry and workbench presentation; native editor contracts | IN PROGRESS — native Sportsbook, Free Bet and Casino tab rails now use the Lab stepper presentation while retaining governed stages. Full modal, field and review composition still differs materially. |
| PD-PR-117A-45 | Matched fixture/theme/viewport visual acceptance, synthetic integrated/rollback tests and complete-screen/editor recordings; then continue Today/Notifications/Reports/Profit Tracker/Profile/Settings route groups | CP-125 paired visual and independent synthetic runner | IN PROGRESS — paired six-ledger desktop/mobile light/dark captures, editor recordings, grid geometry and actual zoom paths added; 21/21 V2, 2/2 flag-OFF and 701/701 web tests passed. Later route groups and owner Design Acceptance remain open. |
| PD-FIX-510 | Resolve inherited Free Bet render-ref lint error if a narrow state-derived equivalent preserves existing SNR draft restriction and financial behavior | Existing Free Bet form state and React render-state contract | COMPLETE — render uses mirrored state while the existing async ref guard remains; focused lint and synthetic new-draft SNR versus existing-row mode Playwright pass. |

Saved-view and Today annotation persistence remain under their prior authority gates. No owner financial data or normal authentication material enters synthetic tests.

## CP-127 final screen adoption — 2026-11-04

Owner continuation under [#118](https://github.com/wolney8/OpenForge/issues/118). Connected Design Lab presentation is canonical; the real app retains all financial, Profile, authentication and reporting authorities. Design, Interaction and Integration Acceptance remain separate.

| ID | Surface and requested outcome | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-46 | Complete six-ledger specialist Add/Edit modal composition and operational toolbar/grid geometry while preserving all required fields, financial commands and correction gates | Connected Lab entry modal, workbench, grid and toolbar; existing native editor contract | IN PROGRESS — CP-126 stepper, grid rhythm and mobile detail retained; full modal composition and operational layout open |
| PD-PR-117A-47 | Complete supported Today and Notifications whole-screen presentation and interactions without inventing tracking persistence or source resolution | Connected Lab Today, task detail and notification surfaces | IN PROGRESS — Today and Notifications now share the Lab toolbar/filter or full-page type/action/footer presentation; real task and notification commands remain; full-route Design Acceptance and unsupported recurring/tracking authority remain open |
| PD-PR-117A-48 | Complete Reports and Profit Tracker hierarchy, filters, charts and details with unchanged reporting definitions | Connected Lab reports compositions and existing governed report source views | NOT STARTED for CP-127; prior governed explorer retained |
| PD-PR-117A-49 | Adopt approved Profiles, Accounts management, Settings and onboarding layouts/forms/dialogs without changing authority | Connected Lab management screens and existing native management workflows | NOT STARTED for CP-127 |
| PD-PR-117A-50 | Keep Calculators and Oddsmatcher reachable and visually integrated through the shared shell without changing specialist engines | Connected Lab shell; established calculator and Oddsmatcher routes | NOT STARTED for CP-127 verification |
| PD-PR-117A-51 | Consolidated paired Lab/V2 complete-route screenshots, integrated journeys, theme/zoom/a11y, synthetic regressions, rollback, source custody and issue evidence | CP-117 independent fixture runner and local 3010 source pin | IN PROGRESS — paired route captures, Today/Notifications recordings, actual 200% zoom and 22 V2 plus 6 flag-OFF synthetic checks; final whole-application Design Acceptance remains open |

Saved-view and Today annotation persistence stay behind their existing API/schema authority gates; this request does not approve them. No main merge, hosted deployment or normal-owner automated financial writes.

## CP-128 whole-screen continuation — 2026-11-04

Owner continuation under [#118](https://github.com/wolney8/OpenForge/issues/118) retains IDs `PD-PR-117A-46–51`. Reports (`PD-PR-117A-48`) is IN PROGRESS: the connected Lab report chart and report surface are the signed-off equivalents for the real governed chart and ledger breakdown. Specialist editors (`46`), Today/Notifications (`47`), Profiles/Accounts/Settings (`49`), specialist navigation (`50`) and consolidated evidence (`51`) remain IN PROGRESS or NEEDS VERIFICATION until their complete routes pass the separate Design, Interaction and Integration gates. No request is treated as complete because one control or screen fragment changed.

## CP-129 consolidated continuation — 2026-11-04

The owner continues [#118](https://github.com/wolney8/OpenForge/issues/118) under existing IDs `PD-PR-117A-46–51`: native Sportsbook/Free Bet/Casino editor composition (`46`), Profit Tracker and Reports (`48`), Profile/onboarding/management (`49`), and final-source evidence/rollback (`51`) are IN PROGRESS. The signed-off references are the connected Lab financial workflow cards, report surfaces and management/onboarding components; the native modal contract and governed financial authorities remain binding. The previous Profit Tracker heading assertion is NEEDS VERIFICATION through meaningful route readiness and interaction checks plus the full visual suite. Today/Notifications (`47`) and specialist navigation (`50`) remain preservation checks. No item is complete until its whole route and workflow pass the separate Design, Interaction and Integration gates.

`PD-PR-117A-49` now includes the Lab's actual standalone onboarding page, top bar, progress, field and footer components in the real V2 flow. A disposable synthetic Profile passed validation and creation through the existing API; full fresh Account and restore journeys remain to verify. `PD-PR-117A-51` includes a specific flag-OFF onboarding rollback path. These remain open for final route-level acceptance.

## CP-136 specialist editor continuation — 2026-11-04

`PD-PR-117A-46` remains IN PROGRESS. The native Sportsbook, Free Bet and Casino modal sections already render the actual shared Lab financial card, but a broad legacy CSS selector suppressed that card's Lab surface, border and padding. The scoped correction exempts the shared card, preserving the existing native modal, fields and governed commands. Whole-editor Design Acceptance and complete Add/Edit journey evidence remain open; the connected Lab workbench and the native modal parity contract are the references. `PD-PR-117A-51` remains NEEDS VERIFICATION until disposable visual/integration and rollback checks pass on the final source. No financial authority changes are included.

## CP-137 navigation, page heads and tracked banner — 2026-11-05

| ID | Requested outcome and affected surface | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-53 | Universal authorised Profile scope, combined Accounts and six-ledger browsing, subordinate filter, preserved native owner commands and route history | Design Lab header selector and ledger Profile filter | COMPLETE |
| PD-PR-117A-54 | Position and Today page-head, breadcrumb and control parity while preserving real reporting and task semantics | Design Lab page head, range and Today toolbar | NEEDS VERIFICATION |
| PD-PR-117A-55 | In-page expanded/compact/hidden Tracked Tasks banner using existing annotations and source state | Design Lab active task tray | COMPLETE |

CP-136's `PD-PR-117A-46` specialist editor interior remains in progress and is on hold during this scoped navigation group. GitHub #118 covers all three CP-137 items; new financial, API and schema authority is outside this batch.

CP-137 verification: synthetic V2 36 passed with five rollback-phase skips, paired visual 140/140, flag-OFF 9/9, unit 706/706, typecheck and lint pass. The combined ledger is a read/navigation adapter: not every native calculated column is reproduced. `PD-PR-117A-54` awaits owner visual Design Acceptance, including the justified absence of the Lab's synthetic Today range control. Owner new-session tracking persistence remains unverified; the existing annotation authority is unchanged.

## CP-138 combined-ledger parity correction — 2026-11-05

| ID | Requested outcome and affected surface | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-56 | All Profiles retains each native ledger's required columns, financial meanings, formatting, review indicators and spreadsheet controls | The six Profile-owned V2 ledgers and their shared Lab grid primitives | IN PROGRESS — native columns, widths, source values, mobile detail and keyboard selection shared; inline floating edits, advanced filters and row shortcuts still differ |
| PD-PR-117A-57 | Combined Add, populated Edit, Save, Cancel and Back retain owner identity and combined filter/search/sort/page context | Existing native Add/Edit/correction commands and guarded navigation | COMPLETE — all six native Add dialogs, Account Save/reload/return, Cancel and retained combined query context pass synthetic browser journeys |
| PD-PR-117A-58 | Matched native/combined synthetic capability, financial-display, isolation, responsive, zoom and rollback evidence | CP-137 independent runner and V2/legacy acceptance paths | COMPLETE for tested capabilities — six column/Add comparisons, source-value parity, authorised handoff/isolation/partial-read, 900/390px themes, 200% zoom and flag-OFF pass; unresolved capability gaps remain under PD-PR-117A-56 |

This is one correction batch under open [#118](https://github.com/wolney8/OpenForge/issues/118). CP-137 shell and tracking remain accepted; CP-136 whole-editor design work remains queued. No new financial calculation, API, schema or normal-owner mutation authority is included.

## CP-140A screenshot-grounded whole-page correction batch — 2026-11-10 / #118

The owner supplied six PD-left/Lab-right Split View screenshots during this tranche. They are private review input and are not committed. Synthetic matched captures verify geometry and interactions; owner visual sign-off remains separate.

| ID | Area and requested behaviour | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-63 | Shared Profile selector, breadcrumb, page head, gutters and vertical rhythm at desktop/Split View/mobile | Approved Lab shell and page-head composition | NEEDS VERIFICATION — shared gutters and page head corrected; 390px clipping fixed at the responsive boundary; owner visual acceptance remains open. |
| PD-PR-117A-64 | Populated tracked banner/header preview and Today Track action placement, source-safe actions and history | Lab tracked task cards and real annotation/source commands | NEEDS VERIFICATION — shared task card, in-row Track, governed Open Source/View Task and saved-history link implemented; owner populated-state comparison remains open. |
| PD-PR-117A-65 | Honest Today heading date control without hiding unresolved active work | Lab Selected Range presentation; real task-date authority | COMPLETE — Task date view uses recorded task-date states and keeps Needs Action across all dates by default. |
| PD-PR-117A-66 | Position Continue Work destinations match Lab operational direction using real authorised routes | Lab Position shortcut group | COMPLETE — Sportsbook, Reports and Free Bets shortcuts retain scope and open authorised work. |
| PD-PR-117A-67 | Distinct Opportunities route for authorised individual/All Profiles browsing | Lab Opportunities composition; existing Profile opportunity reads/actions | NEEDS VERIFICATION — independent authenticated route and Profile-owned handoff work; synthetic visual fixture has no recorded opportunities, so populated parity remains open. |
| PD-PR-117A-68 | Distinct Tracker ledger-selection overview and separate group label/chevron actions | Lab Tracker overview and sidebar group | NEEDS VERIFICATION — scoped five-ledger overview and independent chevron pass; the Lab overview's Selected Range control is not duplicated where the overview has no range-governed data. |
| PD-PR-117A-69 | Full combined Sportsbook control hierarchy and density without reduced columns or commands | Lab ledger page; CP-138 native column contract | NEEDS VERIFICATION — primary toolbar is grouped using the shared disclosure and native financial columns remain; dense production table and native editor handoff are still visible exceptions. |
| PD-PR-117A-70 | Reports whole-page Split View containment, hierarchy, governed KPIs/charts/drilldowns | Lab Reports page and established real report authority | NEEDS VERIFICATION — duplicate heading and clipped controls corrected; incomplete source issues retain a compact disclosure before KPIs. Advanced Profile selection, formal reports and unavailable chart series remain governed exceptions. |

The items awaiting owner visual comparison and the explicit production-only exceptions remain open on [#118](https://github.com/wolney8/OpenForge/issues/118). Automated whole-page comparison does not constitute owner Design Acceptance.

## CP-139 combined interaction and specialist-editor batch — 2026-11-05

| ID | Requested outcome and affected surface | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-PR-117A-59 | Combined selection opens supported Profile-owned floating field editing with native validation, Save/retry, focus and scope preservation; protected fields retain governed handoff | CP-121 native ledger floating editors and Profile-owned commands | BLOCKED for in-place Save — bounded CP-140 review confirms the native handlers own full loaded drafts, linked state, normalization, validation, retry and correction gates. A safe shared command requires extraction across six ledger shells and their tests, not a small combined adapter. Combined selection retains exact Profile-owned native handoff and return context; in-place editing remains OPEN for owner decision. |
| PD-PR-117A-60 | Combined toolbar exposes supported native status, issue and module filters, clear/restore, accurate counts and return context | Native six-ledger toolbars and Lab shared controls | NEEDS VERIFICATION — shared source-field and native-issue rules now drive six combined filter panels; URL return, clear and column restore work. Date/range semantics and some specialist native filters remain open. |
| PD-PR-117A-61 | Combined KPI/read states and row actions reuse compatible authorities; unknown and partial reads remain explicit | Native ledger KPI strips, operational badges and commands | IN PROGRESS — explicit partial-read and unavailable states remain; cross-Profile money KPI aggregation has no established common authority, so no combined total was fabricated. Specialist actions continue through the Profile-owned editor. |
| PD-PR-117A-62 | Complete Sportsbook, Free Bet and Casino native editor presentation through supported Lab composition without altering financial authorities | Approved Lab stepper, field, review and modal primitives | NEEDS VERIFICATION — CP-140 additionally shares the Lab 1180px width, stage treatment and outcome card, and restores the clipped guide instruction. Native forms, Save, settlement/correction and audit remain. Synthetic Add → Save → reopen → Edit → Save, populated Matching/Settlement and four Casino conditional stage sets pass. Production modal/page difference, footer position, dense specialist fields, owner Design Acceptance and spoken screen-reader review remain open in the current matrix. |

This batch remains on open [#118](https://github.com/wolney8/OpenForge/issues/118). CP-138 shared columns and Add/return handoffs remain preserved. Authority or specialist-only exceptions stay visible rather than being marked complete.

`PD-FIX-511` — Today tracked source-history visibility after an owner-reported refresh disappearance — is COMPLETE under [#118](https://github.com/wolney8/OpenForge/issues/118). The owner subsequently found one saved item under Tracked Tasks; the missing in-page banner is a separate presentation difference. The changed-source history correction keeps the saved-item count visible and opens history when no current task matches, using the existing Today collection and Lab history pattern. Synthetic changed-source persistence, complete 129-path visual, 25-path V2 integration and 9-path rollback checks pass. Owner new-session persistence and whole-page Design Acceptance remain open.

## CP-130 login recovery and Lab presentation — 2026-11-04

Owner continuation under [#118](https://github.com/wolney8/OpenForge/issues/118). Authentication recovery takes priority over further V2 migration.

| ID | Surface and requested outcome | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-FIX-511 | Restore the normal Google sign-in callback at localhost:3010; identify the actual `invalid_oauth_state` cause without copying credentials, weakening state checks or changing normal API configuration without approval | Existing OAuth callback and normal session authority | IN PROGRESS — owner error code confirmed; safe browser and HTTP probes validate a fresh state cookie, but the owner's failing browser journey remains unverified |
| PD-PR-117A-52 | Use the actual Lab auth card/brand/action presentation for the one real login screen, retaining Google, registration, safe return path and public error states | `DesignLabAuth` presentation | NEEDS VERIFICATION — shared auth card is in the feature worktree; focused public-page checks pass, full authenticated sign-in and flag-OFF regression remain open |

## CP-131 rejected shell and Position Design Acceptance — 2026-11-04

Owner corrective batch under [#118](https://github.com/wolney8/OpenForge/issues/118). The approved connected Design Lab is the reference; current V2 whole-screen shell and Position Design Acceptance is rejected.

| ID | Surface and requested outcome | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-FIX-512 | Match the Lab global shell: brand, sidebar, collapse, header, Profile selector, search/actions, breadcrumbs and responsive surfaces without changing real commands | Connected Lab sidebar/header/workspace | COMPLETE — shared Lab classes and final-source six-pair geometry/collapse/navigation paths pass; owner Design Acceptance remains separate. |
| PD-FIX-513 | Place Position heading and contextual controls before three authoritative KPIs, Next actions, Continue work, Profile table and progressive details | Lab `DesignPageHead` and `DesignPosition*` components | COMPLETE — complete-screen order/containment passes at 1024/1440/390 in both themes; owner Design Acceptance remains separate. |
| PD-FIX-514 | Move Account/Sportsbook financial completeness warnings into discoverable metric/action detail while retaining source links, severity and records | Lab metric support and Next actions; native `AccountMoneyStatus` and `FinancialIssueStatus` | NEEDS VERIFICATION — source keeps issue counts, actions and all native linked issue records in a disclosure; the clean synthetic fixture does not reproduce the owner's populated warning state. |
| PD-FIX-515 | Add whole-screen Lab/V2 geometry and hierarchy assertions at 1024/1440/390 in both themes, with navigation, financial and flag-OFF safeguards | CP-117 synthetic runner and paired visual suite | COMPLETE — final-source six-pair checks pass, broader visual run 111/111, synthetic V2 22/22 and flag-OFF 8/8. |

No financial calculation, schema, API, authentication, owner data or source-default flag change is authorised by this visual batch.

## CP-132 header, sidebar and launcher correction — 2026-11-04 / #118

| ID | Requested outcome | Signed-off equivalent | Status |
| --- | --- | --- | --- |
| PD-FIX-516 | Five real V2 header controls in Lab order and geometry; actual notification badge, Tasks link and useful Help panel | Connected Lab header icons and anchored overlay | COMPLETE — focused 9/9 path covers geometry, real Tasks/Help/notification commands and source unread badge. |
| PD-FIX-517 | Move independent Back/Lay colour preference beneath Dark mode in the V2 account menu; retain legacy header | Lab account-menu grouping and existing theme authority | COMPLETE — native radio choice persists through the existing theme provider, independent of Dark mode; final rollback runner pending. |
| PD-FIX-518 | Match Tracker nested guide/spacing and See More leading chevron without changing destinations | Connected Lab tracker children and more button | COMPLETE — paired eight-state captures and guide/chevron assertions pass; Profile-dependent routes retain their guard. |
| PD-FIX-519 | Use Lab Apps and tools grouped menu with real destinations, descriptions and protected navigation | Connected Lab menu body, rows and anchored overlay | COMPLETE — six real links, matched menu width/row height, Escape focus and calculator navigation pass at 1440/1024/800/390 in both themes. |
| PD-FIX-520 | Matched viewport/theme captures, geometry and real-action tests, integration/flag-OFF safeguards and local 3010 update | CP-131 paired shell tests and independent runner | NEEDS VERIFICATION — visual 120/120, V2 22/22 and fresh flag-OFF 9/9 pass; the first flag-OFF attempt had one Casino readiness timeout. Local 3010 and owner visual approval pending. |

## CP-133 Today operational queue — 2026-11-04 / #118

| ID | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|
| PD-FIX-521 | Space Today task rows and replace V2-only prominent pagination with a compact accessible control | Connected Lab Today task collection and existing ledger pagination semantics | COMPLETE — populated desktop/mobile light/dark cards and Showing 1–16/Next/size selection pass; Lab typography and row minimum remain. |
| PD-FIX-522 | Rank source-backed financial risk, reward urgency and historical work with deterministic reasons; retain unknowns and source work | Existing notification feed, authorised ledger reads and Today detail | NEEDS VERIFICATION — verified partial/unlaid lay, calculated liability, resolved same-Profile reward, expiry, calculation-review strategy and historical ordering pass synthetic tests. Confirmed unhedged exposure and bonus lock-in remain source-limited; owner review pending. |
| PD-FIX-523 | Show five prioritised notifications, bounded expansion, accurate counts and separate actionable-task and history links | Connected Lab notification surface and existing notification persistence | COMPLETE — 5/10/20 bound, separate counts, read-state independence, footer containment and both destinations pass integrated browser checks. |
| PD-FIX-524 | Explain Profile-dependent navigation and allow explicit authorised Profile choice before opening the requested route | Existing shell Profile selector and Lab sidebar links | COMPLETE — chooser lists only authorised active Profiles, Escape returns focus, mobile/200% contain, and Opportunities opens the existing Accounts anchor. |

## CP-134 personal task tracking — 2026-11-04 / #118

| ID | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|
| PD-FIX-525 | V2 Today defaults to eight tasks, retains 8/16/32 and compact pagination; legacy default unchanged | Existing V2 Today pagination | COMPLETE — populated 27-task pagination and independent flag-OFF suite pass. |
| PD-PR-526 | Persist Track/Untrack, scoped bulk actions, Tracked Tasks collection and five-item header preview separately from source and notification state | Connected Lab Today tracking and header preview | BLOCKED for normal app — synthetic V2 integration passes; normal API activation requires separately approved migration/endpoint contract. |
| PD-PR-527 | Persist To Do, In Progress, Blocked reason and Do Later review date with viewer/Profile/source identity, conflicts and source history | Lab work-state chip and proposed task_annotations authority | BLOCKED for normal app — isolated synthetic schema/API and tests pass; normal-owner database and API 8010 excluded. |
| PD-FIX-528 | Verify tracking isolation, retry/conflict, pagination, refresh, responsive/themes/zoom and rollback without owner data | Independent CP-117 runner and existing Today/notification regressions | COMPLETE for isolated candidate — API 3/3, CP-133/134 visual 8/8, web 706/706, V2 regression 23 passed with one test-only mobile assertion corrected and CP-134 focused 2/2; flag-OFF 9/9. Normal activation remains blocked. |

## CP-135 normal Today tracking activation preparation — 2026-11-04 / #118

| ID | Requested outcome | Signed-off equivalent | Status |
|---|---|---|---|
| PD-PR-529 | Harden viewer/Profile/source annotation authority, atomic version writes, retries, batch rollback and source history | CP-134 task_annotations contract | COMPLETE for preparation — conditional SQL, canonical viewer, Fund Manager gate and synthetic conflict/rollback/source-history tests pass. Normal activation remains gated. |
| PD-PR-530 | Prepare default-disabled normal API route and explicit protected SQLite migration, verification and rollback | CP-134 normal activation contract and existing full backup authority | COMPLETE for preparation — separate normal flag defaults OFF; explicit checked migration, 0600 snapshot and recovery tested with synthetic schema. Normal API 8010 and owner database remain untouched. |
| PD-FIX-531 | Prove synthetic migration/recovery, permission/concurrency behaviour, final-source V2/rollback suites and local runtime custody | CP-117 independent synthetic runner and CP-134 tests | COMPLETE for scoped verification — annotation/migration/runner API 18/18, web 706/706, typecheck, V2 24 passed/5 phase skips, visual 128/128, flag-OFF 9/9. Full API suite has 125 broader fixture failures (1,219 passed, 20 skipped), separately unresolved. |

## CP-117 rejected Sportsbook workbench and spreadsheet correction — 2026-11-17 / #118

| ID | Rejected surface and requested result | Approved source and actual difference | Status |
|---|---|---|---|
| PD-FIX-601 | Sportsbook workbench uses the Lab page-flow composition, five visual stages, fields, summary and footer while retaining native commands | `design-lab-connected.tsx` `renderBetEntry` and `.entry*`/`.stepper`/`.calcSummary`; prior real surface was height-capped with scrolling body and docked footer | COMPLETE in implementation; owner acceptance pending |
| PD-FIX-602 | Selectable grid cells use cell cursor and drag-to-pan over text without accidental selection or activation, in Lab and real | Lab `design-lab-ledger-grid.tsx` and real `ledger-table-scroll.tsx` share thresholded grid pan | COMPLETE in implementation |
| PD-FIX-603 | Remove duplicate horizontal arrows and show one synchronized pagination component above and below each of six Lab/V2 ledgers | Shared `DesignLedgerPagination` above and below Lab, owned and combined grids | COMPLETE in implementation |
| PD-FIX-604 | Escape cancels an unchanged or unsaved Sportsbook cell edit silently without reverting unrelated workbench draft | `sportsbook-workflow-first-shell.tsx` floating editor restores only its field and focus | COMPLETE in implementation |
| PD-FIX-605 | Matched rendered Lab/V2 comparison, lifecycle, financial, responsive, theme, zoom, accessibility and flag-OFF evidence | Synthetic runner, frozen Lab reference and private review captures; owner acceptance distinct | COMPLETE as synthetic evidence; owner acceptance pending |

Historical source mapping at the rejected candidate: Lab `entryTop`/`entryGrid`/`entryFields`/`calcSummary`/`entryFooter` were shared by real adapters, but the real CSS removed their card borders, made the body scroll internally and docked the footer. The five-button rail used native state glyphs. The newer correction below supersedes those presentation claims without erasing the earlier evidence. All real edits retain native Profile-owned drafts, validation, financial review, Save, correction and audit authority.
## CP-117 Sportsbook Lab parity rejection — 2026-11-18 / #118

Approved source is `ad51ef2` (`design-lab-connected.tsx` blob `2ad22d5c`, CSS blob `af232602`). The 2026-11-17 PD-FIX-601/605 evidence remains historical and is **reopened for visual verification** by the owner rejection. This register separates presentation repairs from production states needing a Lab amendment. The paired synthetic browser images and computed assertions are in the private `data/private/evidence/cp117-visual-adoption/playwright/` and `data/private/evidence/cp117-sportsbook-parity/` indexes. No owner acceptance is inferred.

| ID | Approved Lab element / source | Current PD element / cause | Classification and correction | Acceptance check |
| --- | --- | --- | --- | --- |
| PD-FIX-606 | `.lab` semantic surface tokens, shared sidebar/header in `design-lab-connected.module.css` | V2 dark `--surface-strong:#1b1e22` and shell/global inheritance change page and card surfaces | Parity repair: align semantic token scope and shell geometry at shared boundary | Matched light/dark computed colours, sidebar/brand/nav/header rectangles at 2048/1440/900/390 |
| PD-FIX-607 | Lab page head, `renderBetEntry` `.entry` and `.entryTop` | Native 1180px cap, separate title/context, unconditional circular close, extra return link and breadcrumb composition | Parity repair: use Lab heading/context/page width and single approved return hierarchy; preserve Cancel/guard | Paired full-page Add/Edit and combined entry captures, heading/crumb/control/edge assertions |
| PD-FIX-608 | `DesignBetWorkbenchStageRail` and `.stepper` numbered five-stage rail | PD state glyphs and visible Complete/Required/Needs attention text change size and hierarchy | Parity repair: numbered visible rail; retain source-backed status in accessible description, validation in form | Exact labels/numbers, active styling, stage geometry at each viewport |
| PD-FIX-609 | Lab Offer/Requirements/Matching/Placement/Finish fieldsets, `.entryFields`/`.fieldPair` | Native sections, nested fieldsets, guided banner, different field order/labels/help and textarea geometry | Parity repair for equivalent fields; keep required financial fields in approved composition. Unsupported extra controls require proposal | Paired five-stage field order, computed spacing/input sizes and functional validation |
| PD-FIX-610 | Lab `Outcome Comparison` `.calcSummary` | PD `Financial Position` metadata and separate legacy calculator matrix | Parity repair: adapt authoritative native outcomes into approved comparison card; never copy synthetic values | Known/incomplete outcome cases, source-value assertions, card geometry |
| PD-FIX-611 | Lab `.entryFooter` action hierarchy | Native footer/extra close, edit chips and additional navigation/content | Parity repair for equivalent actions; map protected commands only when meaning matches | Exact visible action set/order/placement for Add/Edit, no duplicate controls |
| PD-FIX-612 | Lab page-flow workbench and shared shell | Real ancestor width, margin, CSS specificity and conditional markup differ despite shared classes | Parity repair: compare full DOM/geometry and remove conflicting V2 legacy presentation | Complete image diffs and computed margin/padding/gap/font/border/radius/width/edge assertions |
| PD-FIX-613 | No approved Lab equivalent for settled protection, linked Free Bet commands and exceptional correction states | Real governed actions are required but currently presented ad hoc | DESIGN GAP: prepare separate rendered minimal Lab amendments; do not change financial authority or claim parity before approval | Concrete wording/position/appearance/interaction proposal and owner decision |

Implementation evidence at the current correction: PD-FIX-606, 607, 608 and the common shell portion of 612 are corrected in code. Matched desktop and Split View Add captures measure the same sidebar, header, breadcrumb, heading/context, rail, field/aside columns and page container edges; the mobile shell correction additionally removes legacy icon circles and aligns the 8px header/12px breadcrumb insets. The visible rail is numbered 1–5, the workbench uses document scroll, its Outcome Comparison has the approved surface, and the redundant combined-return link and circular close are absent. PD-FIX-609, 610, 611 and 613 remain **NEEDS VERIFICATION / DESIGN GAP** across required production content: the native Offer extras interrupt the Lab field order, Requirements/Matching/Placement/Finish contain governed source controls absent from the Lab, and settled protection and footer actions have no approved equivalent. The explicit amendment proposal in the parity contract and separate private rendered proposal captures must be decided before Design COMPLETE. No functional permission or calculation authority was changed.

Final-source correction evidence: the synthetic 1440px dark Add comparison measured identical Lab/PD heading, context and rail top edges (170px, 264.89px, 334.27px), identical field/aside top edges (415.27px/396.27px), and matching 1129px workbench width; computed shared surface, padding, gap, font and border assertions pass. Paired full-page captures now cover all five stages at 2048px dark, 1440px light, 900px light and 390px light/dark. The full visual suite passed 281/281 after correcting an asynchronous two-sample footer assertion; full V2 integration passed 140 with 5 phase skips; flag-OFF rollback passed 9/9; web units passed 748/748, typecheck and build passed, lint had 0 errors and 12 pre-existing warnings. These checks establish the repaired shared geometry and preserved commands, **not** whole-editor Design Acceptance. PD-FIX-606–608 and the shared portion of 612 are COMPLETE as implementation; PD-FIX-609–611 remain IN PROGRESS for the visible native stage interiors, outcome detail and protected/footer actions; PD-FIX-613 remains BLOCKED on the grouped Lab amendment decision. Owner Design and Interaction Acceptance remain REJECTED until those gaps are resolved and reviewed.

## CP-117 Sportsbook approved-reference follow-up — 2026-11-19 / #118

| ID | Owner-requested result | Approved source / current defect | Status |
| --- | --- | --- | --- |
| PD-FIX-614 | Offer Name beside Bookmaker, bound to `offer_name`; Offer Type before Bet Type; identify any distinct campaign authority | Lab `renderBetEntry` Offer field pairs; real V2 relabelled `offer_name` as Campaign tag and separated it from Bookmaker | COMPLETE — paired geometry, native persisted edit/reload; no distinct Campaign field identified |
| PD-FIX-615 | Sportsbook breadcrumb returns to the right ledger with combined filters and unsaved draft guard from owned, combined, Reports and Tasks entries | Lab breadcrumb route hierarchy; real breadcrumb chose origin over the current owning ledger and could lose query context | COMPLETE — actual four-entry clicks and owned/combined unsaved guard pass; route loading no longer locks a cancelled guarded link |
| PD-FIX-616 | Protected-state proposal has one Cancel with clear pre-correction and correction-editing footer semantics | Lab entry footer and pending protected-state amendment | COMPLETE as a rendered two-state proposal; PD adoption awaits explicit owner choice |
| PD-FIX-617 | Placed/pending standard outcome uses authoritative values in Lab Outcome Comparison; locate partial/multi-lay-only detail | Lab `Outcome Comparison`; real native source preview and calculator paths | COMPLETE for standard Placed/pending: one source-backed comparison, no duplicate standard matrix; exceptional detail awaits owner proposal choice |
| PD-FIX-618 | Assert recorded vertical geometry and inspect full-width dark existing Edit through fields, outcome and footer | Frozen Lab and paired private captures | COMPLETE as evidence: asserted heading/context/rail/field/aside vertical positions, inspected 2048px dark Placed Edit; native settlement fields, linked action and footer remain visible proposal gaps |
| PD-FIX-619 | One five-amendment visual decision sheet with exact wording/interactions and collapsed/expanded Matching and Placement proposals | Frozen approved Lab plus separate synthetic proposal captures | COMPLETE as a private five-choice sheet; no proposal adopted without owner approval |

Whole-editor Design and Interaction Acceptance remain REJECTED. These follow-up repairs do not approve any proposed Lab amendment.

## CP-117 Sportsbook outcome, return and amendment preview — 2026-11-19 / #118

| ID | Owner-requested result | Approved source / current defect | Status |
| --- | --- | --- | --- |
| PD-FIX-620 | Show every available source-backed signed outcome under its own scenario label, including No Lay, Cashback, Double Delight and multi-lay; keep pending standard without a duplicate matrix | Lab Outcome Comparison; real V2 previously hard-coded Bookmaker/Exchange wins and omitted exceptional branches | COMPLETE — source-value presentation adapter, signed scenario unit cases and persisted browser checks; full visual 298/298 and V2 integration 140 passed/5 skipped |
| PD-FIX-621 | Clean report/task `?record=` Sportsbook breadcrumb closes the editor, navigates to the ledger, responds immediately and stays there after refresh; retain filtered combined return and dirty-draft guard | Lab breadcrumb hierarchy; real same-path close left the deep-link query in the URL | COMPLETE — guarded same-path replace, direct report/task and actual Today source-link journeys; full visual 298/298 and V2 integration 140 passed/5 skipped |
| PD-PR-622 | One separate interactive synthetic Lab preview for five individually approvable amendments; frozen approved Lab unchanged | Approved Lab Sportsbook workbench and shared presentation components; proposals are not production adoption | COMPLETE as a separate synthetic preview — five interactive states, collapsed/expanded Matching and Placement, and inspected 2048 dark/1440 light/390 mobile captures; visual 298/298 and rollback 9/9. Individual owner choices and production adoption remain pending. |

At that checkpoint, the five proposals were unapproved. The owner subsequently approved only the protected-record presentation below. Whole-editor Design and Interaction Acceptance remain **REJECTED**; the preview is a separate local Lab route with simulated commands and no financial writes. The approved Lab reference is pinned at `ad51ef215e49f8774e2ad3d291613e678896f462` and has not been altered for this batch.

### Owner decisions and preview corrections — 2026-11-19

| ID | Surface and requested result | Reference | Status |
| --- | --- | --- | --- |
| PD-FIX-623 | Protected Sportsbook V2 record: approved read-only wording, Cancel / Review Correction and Cancel Correction / Save Audited Correction footer states; retain native reason and audited Save | Approved synthetic protected preview, #118 | COMPLETE in V2; focused protected states checked at 1440px/390px dark; whole-editor acceptance remains rejected |
| PD-PR-624 | Offer: approved field pairs and Additional offer details with retained values and validation focus | Frozen Lab Offer and separate proposal, #118 | COMPLETE in implementation — synthetic validation/focus, retained Market value, desktop/mobile comparison and final-source regression pass; owner whole-editor acceptance remains rejected |
| PD-PR-625 | Requirements/outcomes: Recorded requirements, Unknown, signed scenario rows and Detailed outcomes | Frozen Lab outcome card and separate proposal, #118 | COMPLETE in implementation — source-backed scenario labels/amounts, ordinary and exceptional/unavailable states and final-source regression pass; owner whole-editor acceptance remains rejected |
| PD-PR-626 | Matching/Placement: everyday and advanced calculator controls separated from actual stakes, Back/Lay confirmations and partial fills | Frozen Lab stages and separate proposal, #118 | COMPLETE in implementation — source-backed partial and missing-stake states, separate external confirmations, 2048px/390px comparison and final-source regression pass; owner whole-editor acceptance remains rejected |
| PD-PR-627 | Finish: Linked Free Bets in form, More actions in footer, state-correct Save wording and no new-record Delete/reward inheritance | Frozen Lab footer and separate proposal, #118 | COMPLETE in implementation — saved linked-reward read/retry, new-record isolation, footer journeys and final-source regression pass; owner whole-editor acceptance remains rejected |
| PD-FIX-628 | Protected reward-only draft must not enable Save Audited Correction or claim a Sportsbook correction; genuine correction requires reason and audit | Approved protected review footer and native correction authority, #118 | COMPLETE — persisted synthetic reward-only and genuine audited correction, required reason, cancellation back to protected review and audit-history assertions pass |
| PD-FIX-629 | Historical partial-lay Matching must not duplicate the editable actual lay stake and confirmation copy; retain that native field in Placement | Approved Matching advanced options and Placement actual-stake disclosure, #118 | COMPLETE — existing `lay_actual` handler is presented in Placement; focused 2048px/390px browser cases and final-source regression pass |

The frozen approved Lab remains unchanged. The preview at `/design-lab/sportsbook-proposals` is synthetic and has no Save authority. Current-source full visual passed 313/313; V2 integration passed 140 with 5 expected skips; flag-OFF rollback passed 9/9; web units passed 751/751; typecheck and changed-source lint passed (0 errors, 7 pre-existing Sportsbook warnings). The initial complete integration run exposed six stale specialist-test locators for the newly approved Offer disclosure and footer; those were corrected, focused 6/6 passed, and a fresh full integration/rollback run produced the counts above. Paired synthetic captures are indexed privately under `data/private/evidence/cp117-sportsbook-parity/` and `data/private/evidence/cp117-sportsbook-proposals/`. The owner has not accepted the complete editor Design or Interaction dimensions.

Final-source automated evidence for this batch: full visual 298/298; V2 integration 140 passed/5 skipped; flag-OFF rollback 9/9; web units 751/751; typecheck and production web build passed; changed web source lint 0 errors/7 existing Sportsbook warnings. The first visual attempt was interrupted and the second had three stale fixture/expectation failures; those were corrected with focused passing reruns before the clean replacement full run. These checks establish implementation evidence, not owner design approval or a live owner financial mutation.

Focused synthetic follow-up: 16/16 Lab/native geometry, breadcrumb, unsaved-guard, Offer Name persistence and standard Placed outcome tests passed; added Reports/Tasks guard and 2048px Placed geometry cases passed 3/3. A prior run failed only because a hard-coded seed row was no longer on the first page after disposable records accumulated; the comparison now opens that existing seed by its stable deep link. The approved Lab source remains pinned at `ad51ef215e49f8774e2ad3d291613e678896f462`; the five proposal images are private and clearly marked unapproved.

Affected regression at this checkpoint: shared shell 9/9; Sportsbook V2 integration 19/20 in the first complete run because the old test locator selected an unrelated hidden input after the approved Offer/Bet Type label change, followed by corrected persisted Add/Save/reopen/Edit 1/1; flag-OFF 9/9; web units 748/748; web typecheck/build passed; changed-source lint 0 errors, 7 existing warnings. A 290-case full visual run was started but intentionally stopped after 3 cases due to excessive elapsed time, so it has **no full-suite pass claim**. The final local runtime and GitHub issue receipt are checked separately. This evidence does not change the REJECTED whole-editor Design/Interaction status or approve the five proposed Lab amendments.

### CP-117 integrated Sportsbook follow-up — 2026-11-20 / #118

| ID | Surface and requested result | Approved equivalent / authority | Status |
| --- | --- | --- | --- |
| PD-FIX-630 | Matching distinguishes an unrecorded lay request from the calculator's recommendation | Approved Matching field pair; existing recorded lay plan | COMPLETE — focused browser check |
| PD-FIX-631 | Placement displays actual Back/Lay stakes and truthfully distinguishes separate confirmation orders after reopen | Approved Placement card; current Sportsbook status/lay fields | COMPLETE — the approved independent evidence extension is implemented and synthetic Back-only, Lay-only and both orders reopen correctly; owner acceptance remains separate |
| PD-FIX-632 | Settled multi-lay one-fill correction requires its reason, audited Save and reopen/history proof; reward-only Save stays disabled | Approved protected footer; existing multi-lay actual correction command | COMPLETE — persisted synthetic correction and audit check |
| PD-FIX-633 | Requirements Save with missing Event name returns to Offer, opens details and focuses field; zero linked rewards retains creation path | Approved Offer/Finish stages; native validation and reward bridge | COMPLETE — focused browser check |
| PD-FIX-634 | Match Fixture Type casing and footer order; inspect 2048 dark, 1440 light and 390 mobile complete editors | Frozen Lab plus individually approved amendment preview | COMPLETE — paired screenshots inspected; owner Design/Interaction Acceptance outstanding |
| PD-FIX-635 | Finish / Review production controls need an approved complete composition for Status, settlement assist, manual override, Notes and History | Owner-approved Finish amendment preview beside integrated synthetic Edit capture | COMPLETE — approved composition implemented with source-backed outcomes; owner whole-editor acceptance remains rejected |

Historical placement-evidence proposal (PD-FIX-630–631): the owner approved the independent nullable Back confirmation and requested Lay stake on 21 November 2026. PD-FIX-636–637 record the additive migration, audit, Lay-first path and persisted synthetic verification. Existing records without trusted evidence remain Not recorded.

Focused regression additionally reproduced a saved settled Multi-Lay record appearing dirty on clean reopen: the calculator's initial callback reset recorded exchange/odds placement evidence in the draft. The callback now preserves loaded placement state and stable outcome identity. The persisted one-fill correction, audit reason, clean breadcrumb return and reload passed together after the repair.

### CP-117 approved placement and Finish amendments — 2026-11-21 / #118

| ID | Owner-requested result | Reference and authority | Status |
| --- | --- | --- | --- |
| PD-FIX-636 | Independently persisted nullable Back confirmation and requested Lay stake; historical missing evidence stays Not recorded | Approved placement amendment; `docs/contracts/sportsbook-placement-evidence-contract.md` | COMPLETE — exact two-column offline migration, protected backup and 76-table preservation check; API source 24c3b06, web source e0c5e39 |
| PD-FIX-637 | Before single-lay confirmation, show and require an explicit matched amount; prove £10 plan/£8 request/£5 match and all confirmation orders after reload | Approved placement amendment; existing partial-fill Save authority | COMPLETE — synthetic browser Back-first/Lay-first Save, reopen and history assertions; API Back-only/Lay-only/both-order tests 6/6 |
| PD-FIX-638 | Preview then adopt Status/Settles/Result, football assist, Additional review details and History in Finish / Review | Approved Finish amendment; frozen Lab reference remains unchanged | COMPLETE — matched desktop/mobile captures and computed component checks; separate Lab-only simulation controls and fixture values remain labelled |
| PD-FIX-639 | Paired 2048 dark, 1440 light, 390 mobile integrated review plus final-revision API/web/visual/rollback checks and local delivery | Approved Lab and synthetic integration runner | COMPLETE — private paired captures inspected; final source V2 integration 140 passed/5 skipped, full visual 321 passed, flag-OFF rollback 9 passed, focused patched API 19 passed; local web delivery recorded in the private receipt. Owner Design/Interaction Acceptance remains separate. |
| PD-FIX-640 | Place one secondary card inside expanded Actual stakes and partial-fill details, ordered recorded legs → follow-up reminder → Review Lay reversal, while core stakes and confirmations remain visible | Owner approval 21 November 2026; approved Lab amendment preview and existing governed commands | COMPLETE — one shared presentation used by Lab amendment and PD; paired collapsed/expanded 2048 dark, 1440 light and 390 dark captures inspected. Disabled action style and reminder/leg labels corrected; governed reversal confirmation retained. Final visual 326/326, V2 integration 140 passed/5 skipped and flag-OFF 9/9. Owner whole-editor acceptance remains separate. |
| PD-FIX-641 | Save £10 planned, £8 requested, £5 matched, then record a distinct £3 second fill and verify £8 matched total after reopening in standard editor and core planner | Owner request 21 November 2026; independent placement-evidence contract | COMPLETE — disposable back-first and lay-first UI journeys each saved/reopened two distinct £5/£3 legs, £8 matched total, £8 request and £10 calculator reference; standard Placement and core Matching labels checked. Same final visual/integration/rollback results as PD-FIX-640. |
| PD-FIX-642 | Correct only requested stake, then only Back confirmation, on settled disposable records with reason, unchanged status/result and separate audit entries; reward-only Save remains disabled | Owner request 21 November 2026; audited Sportsbook correction command | COMPLETE — separate synthetic UI corrections preserved Settled/Back Won and produced distinct audited reasons and after-snapshots. Protected actuals stay disabled until Review Correction; reward-only Save test passes. Same final visual/integration/rollback results as PD-FIX-640. |
| PD-FIX-643 | Assess dedicated Multi-Lay actual-fill Back start guard against approved independent-confirmation contract and identify true command restriction | Owner-supplied source reference; placement-evidence contract | BLOCKED — browser guard requires independent Back before starting actual fills. API rejects Placed Multi-Lay v2 without per-leg execution (422), while actual calculation uses Back stake/odds without independent Back evidence. Lay-first dedicated Multi-Lay needs a separately reviewed provisional-actual cash contract; ordinary single-lay order is verified independently. |
| PD-FIX-644 | Match the approved Placement secondary-card heading treatment for Recorded legs and Follow-up reminder in real PD | Approved synthetic Lab amendment and paired 2048px dark Placement captures | COMPLETE — V2 now uses the approved normal bold heading instead of uppercase `.eyebrow`; exact computed tag, colour, font and line-height checks passed at 2048px dark, 1440px light and 390px dark. Existing production leg controls remain a separate visible Lab amendment gap. |
| PD-FIX-645 | Compare the running V2 shell, Sportsbook workbench and nearby accepted routes against the frozen Lab at matched viewport, theme, state and zoom | Owner request 23 November 2026; existing CP-117 acceptance matrix and private paired captures | COMPLETE for this bounded comparison — loaded full-page synthetic pairs cover Position, Today, Opportunities, Tracker, Reports, Profiles and Notifications at 2048px dark, 1440px light and 390px dark; shell geometry/no-overflow checks passed 3/3. Private `cp117-parity-20261123/comparison-index.md` distinguishes exact matches, non-equivalent body fixtures, partial-fill Lab amendment gap and unavailable owner-session evidence. Whole-editor/owner acceptance remains open. |
| PD-FIX-646 | Keep Position Selected Range compact in the desktop page head instead of stretching its control bar across the heading row | Frozen Lab Position 1440px dark; real Position paired screenshot and computed width | COMPLETE — settled Lab/PD range widths differ by less than 1px at 1024px and 1440px in both themes (6/6 parity tests). The test now waits for Lab network/font layout before measuring; initial render width was transient. Mobile remains responsive. |
| PD-FIX-647 | Match the approved Follow-up reminder status text and secondary action in the real Placement card | Approved Sportsbook amendment preview; paired expanded 2048px dark, 1440px light and 390px dark captures | COMPLETE — real V2 now renders muted plain “Not set” with the preview's content gap and a secondary button matching its geometry, colours and font weight. Existing reminder command and flag-OFF treatment are unchanged; matched computed-style checks passed 3/3. |
| PD-FIX-648 | Preview compact partial-fill rows, per-leg review controls, request-driven remaining/status and separate Lay/Back reversals before any PD adoption | Owner request and revision 23 November 2026; separate Sportsbook Lab amendment preview and synthetic £10 plan/£8 request/£5+£1+£2 fills | COMPLETE for revised preview — the earlier two-fill completion defect was reproduced first. The proposal reuses the existing partial-lay summary over all recorded legs: £6/£2 remains partial with the next fill available; £8/£0 is fully matched; an overlarge next fill is disabled; a missing request remains Not recorded. Owner approved this layout and guidance placement for adoption; see PD-FIX-649. |
| PD-FIX-649 | Adopt approved compact partial-fill leg presentation and next-lay/exposure guidance in real V2 without changing native financial commands | Owner approval 23 November 2026; PD-FIX-648 Lab amendment; existing partial-lay execution summary | COMPLETE — shared Lab/V2 card now orders recorded legs, matched/remaining request, Recommended Next Lay Stake · plan and exposure guidance, follow-up reminder, then Lay/Back reversal. Real per-leg edit/remove/undo, copy, reminder and audited controls remain connected. Synthetic Save/reopen checked £10 plan/£8 request with £5+£1+£2 in both Back/Lay confirmation orders, plus missing-request truthfulness; paired card comparisons passed at 2048 dark, 1440 light and 390 dark. Owner whole-editor acceptance remains open. |
| PD-FIX-650 | Hide the complete Tracked Tasks banner, including loading/error states, for every open Sportsbook V2 Workbench entry and restore it on exit | Owner request 24 November 2026; shared `DesignPageHead` banner and Sportsbook `workflowVisible` state | COMPLETE — the Workbench suppresses the banner at the shared heading boundary; synthetic Add, five stages, direct/Tasks/Reports and combined entry verify absence, while ledger error state returns on exit. Flag-OFF regression remains separate. |
| PD-FIX-651 | Provide persistent, isolated, clearly labelled fictional Sportsbook review records in a demo Profile accessible through normal local sign-in | Owner request 24 November 2026; existing Profile and Sportsbook Save/audit authorities | COMPLETE — created one labelled demo Profile and four fictional records through normal authenticated UI: one partial, one fully matched with £10 planned/£8 requested and £5+£1+£2 recorded legs, one request missing, and one settled/protected. Read-only normal DB verification confirms records and distinct evidence. Independent synthetic API/Playwright financial checks passed; this is not an owner workbook parity sign-off. |
| PD-FIX-652 | Keep V2 Sportsbook Back-placement badge truthful when a legacy/Placed record has no independent Back confirmation evidence | Owner request 24 November 2026 to keep missing evidence explicit; signed-in demo record showed `Back Placed` while `back_placement_confirmed` was null | COMPLETE — V2 owned and combined rows now show `Not recorded` until explicit Back confirmation, while flag-OFF retains historical status styling; focused unit and mounted UI tests cover null and confirmed evidence. |
| PD-FIX-653 | Balance responsive ledger outer gutters and heading/toolbar alignment | Owner request 24 November 2026; approved Lab ledger page geometry | COMPLETE in focused browser checks — shared V2 ledger shell caps at 1560px. At 2048px, equal outer gutters increased from 54.5px to 94.5px. Heading aligns with the outer ledger surface, toolbar content retains its 22px internal inset, and 1440px/390px have no page overflow. Full-suite result is recorded separately. |
| PD-FIX-654 | Use compact ledger dates with full accessible date on hover, focus and touch | Owner request 24 November 2026; existing typed date presentation and Lab table geometry | COMPLETE in focused browser and unit checks — the shared typed presenter is used in six owned and combined ledgers and mobile details. Offset timestamps use Europe/London; local wall times and date-only values remain distinct. Focus/touch tooltip geometry passed at 2048/1440/390. Full-suite result is recorded separately. |
| PD-FIX-655 | Reserve a warning icon/count beside the date, with an all-warning detail/action surface | Owner request 24 November 2026; current overlapping issue chips and Lab ledger treatment | BLOCKED on owner design approval — interactive synthetic Lab amendment shows reserved date-adjacent count and all three warnings with affected fields and specific actions. Date editing remains independent; no PD warning presentation was changed. |
| PD-FIX-656 | Let Actions scroll horizontally with other columns in owned and combined ledgers | Owner request 24 November 2026; shared ledger table scroll/pinned-cell rules | COMPLETE in focused browser checks — V2 and Lab Actions cells are no longer horizontally pinned; browser measured over 50px cell movement on a 120px pan at 2048/1440/390. Header remains vertically sticky; flag-OFF remains unchanged. Six-ledger regression passed. |
| PD-FIX-657 | Match the shared Lab unsaved-changes dialog while preserving Keep editing, Save and close, Discard and failure retention | Owner request 24 November 2026; app-chrome dialog and Lab confirmation presentation | COMPLETE in focused browser checks — actual synthetic Sportsbook dialog uses shared Lab modal/header/action styles. The close control stays beside its heading at 900px instead of inheriting a legacy stacked header. Keep editing, Escape, rejected Save and close, and Discard preserve their intended draft/navigation behaviour; initial focus and geometry passed. Full-suite result is recorded separately. |
| PD-FIX-658 | Extend eligible inline editing by field and lifecycle through native validation, with focused Workbench handoff for coupled actions | Owner request 24 November 2026; existing typed-cell capability map and native command contracts | IN PROGRESS — existing Prospecting text, bookmaker and Settles controls remain available through native Save, alongside the previously tested typed controls in other ledgers. Sportsbook `match_strategy` and `offer_details` are coupled financial drafts, while `lay_status`, `back_bet_status` and `status` use placement/settlement authorities; these are not independently writable scalar columns. The proposed contextual quick-action presentation awaits approval, and the field-by-field action menu/focused stage handoff is not implemented. Calculated and immutable fields remain gated. Do not claim inline parity. |
| PD-FIX-659 | Present a prominent partial-lay next action and cumulative matched-amount update with duplicate/stale protection | Owner request 24 November 2026; existing partial-fill command and approved Placement card | BLOCKED on owner design approval for the quick-action control — interactive synthetic Lab amendment shows Requested/Matched/Remaining, cumulative input, invalid downward rejection and a repeat-amount no-op. It retains the shared Recorded legs, recommended plan, Follow-up reminder and independent reversal presentation. V2 visible status wording now says “Partial lay” while its source enum remains `Part Laid` and flag-OFF wording is unchanged. The quick action is simulated only; no PD financial command or record was changed. |
| PD-FIX-660 | Compare supported Sportsbook demo scenarios with independently established workbook expectations | Owner request 24 November 2026; cash-first fixtures and protected workbook source | COMPLETE for four supported specification examples — independently re-evaluated the protected cash-first formula spec with Decimal HALF_UP against PD for Standard, Underlay, No Lay and Partial Lay. Tested lay stake, liability, signed scenario values, conservative current value and partial status matched to £0.00 difference. Independent multi-lay workbook expectations and workbook-binary execution remain outstanding; no formula change. |

24 November workbook comparison detail (synthetic, source `_input/TRACKER_CALCULATION_SPEC_CASH_FIRST_MAY2026.md` §§3.3/3.5–3.7/3.9; PD `calculate_sportsbook_current_value`): Standard — lay stake £9.62/£9.62, liability £10.58/£10.58, Back wins £(0.58)/£(0.58), Lay wins £(0.57)/£(0.57), current £(0.58)/£(0.58). Underlay — lay stake £6.67/£6.67, liability £20.01/£20.01, Back wins £(0.01)/£(0.01), Lay wins £(3.46)/£(3.46), current £(3.46)/£(3.46). No Lay — Back wins £20.00/£20.00, Back loses £(10.00)/£(10.00), current £(10.00)/£(10.00). Partial Lay with £8 actual Lay value and £5 matched — liability £9.60/£9.60, Back wins £0.40/£0.40, Lay wins £(2.16)/£(2.16), current £(2.16)/£(2.16), status Part Laid/Part Laid. Each pair is independent expected / PD; every listed money difference is £0.00. The workbook spec uses the supplied actual Lay value for scenario value and the matched amount for status. This is a specification-based independent calculation, not execution of the workbook binary or acceptance of untested multi-lay tuples.

The paired partial-fill mobile capture exposed a duplicate Requested Lay Stake in Matching. The recorded partial layout now has one editable field after Strategy, with the calculator recommendation labelled separately. Focused 2048px/390px comparisons and the historical missing-evidence case passed after that correction. The earlier interrupted integration attempts are not full-suite passes.

Consolidated replacement run on the candidate source: V2 integration **140 passed, 5 expected flag-OFF skips**; full visual **320/320 passed**; legacy flag-OFF **9/9 passed**. The final Settles/Result field-grid alignment was applied while the visual run was in progress; its added matched 2048px dark, 1440px light and 390px dark assertions then passed **3/3** against the final source. Web units passed **751/751**, typecheck passed, changed web-source lint had **0 errors and 7 existing warnings**, and `git diff --check` passed. The final production build and served revision are recorded at delivery. These checks do not establish owner Design or Interaction Acceptance or independent Lay-first persistence.

24 November PD-FIX-653–660 verification on `0a8ea4f`: the independent V2 integration run passed **140/140** with **5 flag-OFF skips**. The full final-source visual run recorded **339 passed, 1 failed**: a 30-second full-page screenshot timeout for the Lab Tracker at 900px light; that exact case passed **1/1** on an isolated rerun in 3.3 seconds. The new ledger/date/proposal/dialog cases passed **5/5** in the full run, including matched 2048px dark, 1440px light and 390px dark. Legacy flag-OFF passed **9/9**. Web units passed **756/756**; typecheck and production build passed; changed web-source lint had **0 errors and 7 existing Sportsbook warnings**. An earlier nondefault-port attempt failed in tests with hardcoded synthetic 3127/8127 endpoints and was stopped; the clean default-port integration result above replaces it. The first visual attempt on the evolving test source had 10 failures from outdated fixed-Actions/width assertions and a fixture-order assumption; these were corrected and rerun. Neither interrupted/failed visual run is represented as clean. PD-FIX-655 and PD-FIX-659 remain proposal-only pending owner design approval, and PD-FIX-658 remains an implementation gap. Owner financial data and API 8010 were not changed in this batch.
### CP-117 operations preview and input editing — 2026-11-24 / #118

### CP-117 ledger presentation corrections — 2026-11-25 / #118

| ID | Surface and requested result | Reference / authority | Status |
| --- | --- | --- | --- |
| PD-FIX-671 | Remove decorative shadow/glow from active V2 buttons, popouts, option lists and portals in all interaction states; retain semantic borders/focus/warning outlines | Approved Lab shapes and semantic tokens; separate operations amendment | COMPLETE — shared V2 tokens and one scoped active-presentation rule flatten variable and hard-coded shadows, including portal and pseudo states. Computed review popover dark/light shadow changed from 22px/18px drop shadow to `none`; hovered/pressed action, option list, preview popover and keyboard outline were checked. Frozen Lab reference unchanged. |
| PD-FIX-672 | Do not mount or load the Tracked Tasks banner on any owned/combined ledger, Sportsbook Workbench or Lab-only view; keep permitted task consumers unchanged | Existing DesignPageHead/TrackedTasksBanner authority and prior Workbench exclusion | COMPLETE — route eligibility now runs before banner mount/effects. All 12 ledger routes and a direct workbench route showed no banner or loading placeholder with delayed annotation reads; permitted Position banner refresh/hide/show and scoped counts passed. |
| PD-FIX-673 | Widen all owned/combined ledger surfaces to small balanced main-content gutters without changing columns or workbench width | Existing 1640px V2 shell and Lab ledger padding | COMPLETE — shared ledger-only page-shell rule removes the 1560px cap; Sportsbook card gutters within main at 2048px changed 127/127→24/24px, at 1440px 32/32→17/17px, and mobile stays 16/16px. Expanded/collapsed navigation and page overflow checked; separate 1500px workbench cap retained. Operations preview uses the same ledger spacing. |
| PD-FIX-674 | Resolve grouped Offer-details editor sizing across owned/combined Sportsbook without losing Apply/validation | Existing coupled floating editor and approved Offer fields | COMPLETE — grouped Offer Type, Bet Type and Fixture Type now use one shared Lab/PD presentation and one existing Apply authority. Both scopes measure 220px cell / 220px editor / 198px closed selectors at 2048px dark, 1440px light and 390px dark; table width stays fixed. Synthetic owned and combined Apply/save/reload, invalid-draft retention and Escape passed. Partial-lay sizing remains separate. |

Evidence for PD-FIX-671–674 is private under `data/private/evidence/cp117-ledger-presentation/`; visual comparison used 2048px dark, 1440px light and 390px dark. The focused presentation suite, nearby cell-feedback suite and banner/Profile suite passed against disposable authentication. Financial calculations and normal API were untouched. Whole-editor Design and Interaction Acceptance remain with the owner; warning/lifecycle amendment approval remains separate.

### CP-117 shared ledger cell interactions — 2026-11-25 / #118

Current follow-on batch, 2026-11-25: PD-FIX-675 (shared authenticated V2 page width), PD-FIX-676 (cell-relative ordinary and Runner/Race editors across owned/combined ledgers), and PD-FIX-677 (separate four-row Operations warning preview) are implemented and synthetically verified. The accepted grouped Offer sizing remains PD-FIX-670/674. Whole-editor acceptance and Back/Status lifecycle-action approval remain separate.

| ID | Surface and requested result | Reference / authority | Status |
| --- | --- | --- | --- |
| PD-FIX-675 | Promote balanced ledger gutters to authenticated V2 page families; align breadcrumb, heading and primary content; review the separate Sportsbook workbench content width | Accepted ledger frame in `application-ux-v2.css`; frozen Lab remains unchanged | COMPLETE — shared authenticated frame fills the main width with equal 16–24px padding. At 2048px the Position, Today, Reports, Profiles and Settings outer shell widened 1640→1749px and removed 54.5px outer offsets; all 12 owned/combined ledger frames and nine non-ledger families passed 2048px dark, 1440px light and 390px dark geometry/overflow checks. Breadcrumb/content edges align. Sportsbook keeps its deliberate 1500px inner form width inside the common frame; standalone onboarding/auth and flag-OFF retain their own layouts. |
| PD-FIX-676 | Match ordinary compact and Runner/Race editors to actual cell width, including resized cells above 400px, while retaining grouped Apply and separate partial-lay sizing | `LedgerFloatingCellEditor`, native owned/combined Save and eligibility | COMPLETE — shared grouped Runner/Race presentation keeps both fields and one native Apply in owned/combined Extra Place. Both editors fit their selected cells at three requested sizes; a 400px+ resized Sportsbook cell retains matching editor and unchanged table width. Persisted synthetic Runner/Race Apply/reload passed in both scopes with unrelated money/status unchanged. Existing six-ledger keyboard, pan, Save/failure, focus and protected handoff checks passed. Combined columns remain fixed-width; native resize is available in the owned grid. Partial-lay sizing remains separately scoped. |
| PD-FIX-677 | Demonstrate four synthetic warning rows with isolated identity, one animated detail panel, stable drafts and corrective return in the Operations amendment | Separate Lab Sportsbook Operations proposal; real ledger warning definitions remain authoritative | COMPLETE for the separate proposal — prior 3/1/2/0-row preview evidence is retained. The two source-reviewed regressions below were reproduced before repair and now pass in the isolated browser. Back/Status lifecycle quick actions and real-ledger adoption still await separate approval. |
| PD-FIX-677-A | Corrective entries must explicitly target their stable Profile/record key, retain independent drafts, restore the originating warning panel and obey selected Profile scope | Operations warning preview, shared corrective-entry handler | COMPLETE for the separate proposal — failing-before test opened DEMO-002 from DEMO-001. Corrective entry now requires an explicit Profile/record key for requested stake, Back, settlement and cumulative Lay; generic Open selects a visible row in scope. Secondary → primary → secondary verifies identity, independent drafts, focused field and originating warning-panel return. |
| PD-FIX-677-B | Recorded-date sort and displayed Settles must read the same committed row date; an unapplied date draft cannot reorder records | Operations preview date editor and comparator | COMPLETE for the separate proposal — failing-before test showed DEMO-001 display changing without reorder. Display, date editor and comparator now use one row-keyed committed-date accessor; moving the date after and before other rows verifies order, paging and identity, while unapplied drafts leave sorting unchanged. |
| PD-FIX-677-C | Corrective actions replace the synthetic ledger with the full-page Workbench, focus the owning field, show local warning context and restore scope/filter/sort/page/scroll/selected warning on guarded return | Existing approved Lab Workbench composition and real V2 route/unsaved-change conventions | COMPLETE for the separate proposal — failing-before browser check found the ledger still mounted under the editor. Corrective entry now targets an explicit row and mounts the five-stage Workbench in place of the ledger; warning context sits beside the field. Cancel and breadcrumb use the unsaved draft guard. Synthetic Save refreshes warning evidence; return restores ledger state, page, table scroll and focus. The 17-test affected preview/shared-width suite passed, including desktop dark, desktop light, mobile dark and reduced motion. Real-ledger warning adoption remains separate. |
| PD-FIX-677-D | Use canonical Requested Lay Stake and distinct actual/placement/matching vocabulary; correct one-item grammar and make approved domain wording durable | Ledger/modal parity contract and established field labels | COMPLETE — replaced user-facing “Lay request”/“Request Not recorded” in affected preview and shared Sportsbook presentation, distinguished requested from actual stake and matching, corrected “1 item needs review”, updated test expectations and the consistency-enforcer vocabulary rule. |
| PD-FIX-678 | Owner terminology amendment: replace user-facing “Requested Lay Stake” with “Lay Stake” throughout live Sportsbook, calculators where applicable, Lab and proposals, including warnings, actions and accessible names; keep recorded, planned, recommended and matched values distinct | Explicit owner decision on 2026-11-26; existing ledger/modal parity contract and consistency-enforcer rule | COMPLETE — current web source has no user-facing old label or “Lay request” shorthand. Native Workbench, core planner, connected Lab, separate proposal, shared warning/validation copy and test expectations use `Lay Stake`. The core planner input has the exact accessible name and retains its recommended-plan hint as its description. Isolated browser: Operations warning/Workbench 7/7, Placement/proposal/three-fill journeys 6/6, native Matching desktop/mobile 2/2 after the label fix. Web units 760/760; typecheck/build and changed-source lint passed. Internal `requested_lay_stake`, persistence and financial logic remain unchanged. Previous PD-FIX-677-D wording remains historical evidence, with this owner amendment governing current copy. |
| PD-FIX-679 | Adopt the approved multi-row warning details and corrective Workbench interaction for Accounts, Sportsbook, Free Bets, Casino, Extra Place and Cash Adjustments in owned and combined scope | Owner approved real-ledger adoption on 2026-11-26; PD-FIX-677 synthetic Operations preview; existing per-ledger issue predicates and native guarded editor commands | COMPLETE for implementation and synthetic verification — shared source-derived counts/details and explicit Profile/ledger/record/field handoff run in 12 V2 contexts. One animated panel, reduced motion, unavailable classification, guarded focus, return context and refreshed warnings were checked. A persisted collapsed-editor flag found during correction testing now clears on fresh V2 route entry. Final-source warning browser suite 4/4; clean-fixture six-ledger/combined integration 22 passed, 4 V2-inapplicable skips; shared visual suite 21/21; fresh route-entry 1/1 and flag-OFF rollback 9/9; web units 761/761, typecheck and build passed; changed-source lint 0 errors, 10 existing warnings. A prior reused-fixture integration attempt failed when its target moved off page one; the clean-fixture replacement passed. Owner whole-editor acceptance and Back/Status lifecycle quick-action design remain separate. |
| PD-FIX-679-A | Consume warning stage/focus as one navigation request; preserve later native stage navigation and invalidate delayed focus on record change/close | Approved real-ledger warning handoff; Sportsbook, Free Bet, Casino and Cash warning effects | COMPLETE — a synthetic Sportsbook browser test failed before repair when Offer reverted to the warning stage. The four editors now consume each Profile/record warning entry once; a keyed, editor-scoped focus timer is cancelled on close/change. Focused Sportsbook, Free Bet, Casino and Cash stage tests pass. |
| PD-FIX-679-B | Correct warning targets for Free Bet, Extra Place and Accounts, and share time-based Extra Place due classification across owned/combined views | Native editor field/stage controls and existing Extra Place race-ready predicate | COMPLETE for the specified mapping/parity repair — two unit regressions failed before correction. Free Bet expiry and Settles focus Settlement; Extra Place Result Needed focuses Settlement Result; Account lifecycle/restriction/pending-withdrawal targets use actual controls. Owned and combined Extra Place share the existing clock-sensitive Result Needed predicate. Synthetic browser focus checks passed for Account lifecycle/restrictions and Free Bet expiry/Settles. Casino No Settle Date remains a native-command limitation: its main form has no separate Settles input; the warning now names that fact and points to the existing Review settlement action without inventing a date. |
| PD-FIX-679-C | Restore owned warning focus from stable Profile/ledger/record/warning identity after editor return | Approved warning row and native guarded return; Sportsbook detached-trigger case | COMPLETE — captured DOM buttons were detached when the ledger unmounted. The four owned editor paths now retain stable Profile/record/warning identity and page/table scroll, then focus the matching trigger after return or a ledger control if the row left the results. Synthetic Sportsbook non-zero vertical/horizontal scroll and Free Bet/Casino/Cash return checks passed; combined return tests remain passing. |

PD-FIX-679 follow-up verification, 2026-11-27: final-source synthetic warning browser suite **9/9**; six-ledger/navigation integration **13 passed, 4 flag-OFF-only skips**; separate flag-OFF rollback **9/9**; web units **762/762**, web typecheck and build passed; changed web source lint **0 errors, 10 existing warnings**. Repository-wide typecheck still has the unrelated existing API mypy tuple-assignment error at `task_annotations.py:370`. No normal-owner financial write or API change was made. The normal Casino settlement-date control limitation remains explicit in PD-FIX-679-B; whole-editor acceptance and Back/Status quick-action design remain separate.

PD-FIX-677-C/D follow-up, 2026-11-26: the full-page Operations Workbench and warning vocabulary are verified in isolated synthetic browser states at 2048px dark, 1440px **light** (explicit stored theme assertion) and 390px dark. The frozen Lab remains unchanged. Screenshots and videos are private under `data/private/evidence/cp117-visual-adoption/playwright/`. The affected preview/shared-width suite passed **17/17**, including secondary → primary → secondary target identity, guarded Save/Discard/Keep editing, restored page/table scroll and warning focus, five-stage navigation, reduced motion and mobile containment. The separate three-fill partial-lay preview passed **1/1**. Web units **760/760**, typecheck and build passed; lint had zero errors and 12 existing unrelated warnings. Only the synthetic proposal and wording were changed; real-ledger warning adoption and Back/Status lifecycle-action approval remain open. Owner whole-editor acceptance remains separate.

PD-FIX-675–677 evidence is private under `data/private/evidence/cp117-shared-width-warnings/`; the separate synthetic browser suite passed **10/10** after the two new failing-before regressions including the full-width outer Sportsbook workbench and deliberate 1500px inner form, selected-row/shared-width suite **10/10**, affected Accounts/Today V2 rerun **3/3**, and flag-OFF rollback **9/9**. The initial broad V2 integration run passed 137, skipped five and failed three: two absolute-x assertions still expected the former narrow Today frame; one Accounts protected-editor path lost focus because its transient popover was removed before modal close. The final assertions now use the approved shared gutter, and the Accounts modal returns focus to the source cell. Web units **760/760**, typecheck and production build passed; changed-source lint had zero errors and 12 existing unrelated warnings. No API, financial command or owner data was changed. The warning proposal and whole-editor Design Acceptance remain unapproved by the owner. Current focused rerun: Operations preview **10/10**; nearby Sportsbook proposals **9/9** and partial-fill sequence **1/1** passed. Three older partial-fill geometry comparisons failed at 2048/1440/390px with the same 42/19/4px width differences on both this source and the unchanged `db131461` source; they are an existing separate parity gap, not fixed by this synthetic warning repair. Web units **760/760**, web typecheck and build passed. Full root typecheck still reports the existing API mypy error in `task_annotations.py:370`; this batch changed no API source.

| ID | Surface and requested result | Reference / authority | Status |
| --- | --- | --- | --- |
| PD-FIX-669 | Show blocked edits as an amber selected cell with a viewport-contained anchored reason and Open record for review action across six owned and combined ledgers | Separate Lab operations amendment; shared LedgerTableScroll; Profile-owned editor handoff | COMPLETE — activated a protected financial cell in all 12 owned/combined contexts, verified Escape/focus and outside dismissal, checked Lab/PD themed popover styles and viewport geometry at 2048/1440/390px. The shared popover replaces below-grid notices; persistent row warnings remain. |
| PD-FIX-670 | Size compact selector editors to the active cell while allowing full labels in an extending option list, without changing grid geometry or grouped Offer details | Approved Lab floating-cell treatment; shared native editor and selection controls | COMPLETE — the forced-wide Offer exception was removed in owned and combined Sportsbook. Before: 220px cell, 260px editor, 238px native selectors; after: 220px cell, 220px editor, three 198px closed Lab selectors in all six viewport/scope combinations. Long opened choices extend to 190px, wrap fully and stay within the viewport. The separate operations preview uses the same grouped presentation. Private captures and measurements: `data/private/evidence/cp117-offer-cell-sizing/`. Focused synthetic sizing, grouped Apply/save/reload, dependent options, invalid-draft retention, nested Escape and adjacent cell-feedback checks passed; no financial command or owner record changed. |

Verification on final source: `cp117-ledger-cell-feedback.spec.ts` **7 passed**; six-ledger V2 **13 passed, 4 flag-OFF skips**; typed cell editing **9 passed**; isolated flag-OFF **9 passed**. Web units **760 passed**, web typecheck and build passed. Changed-source lint: **0 errors, 10 pre-existing warnings**. Private before/after and matched Lab/PD captures are in `data/private/evidence/cp117-ledger-cell-feedback/`; neither owner data nor API 8010 was changed. Warning/lifecycle presentation remains a separate unapproved proposal, and whole-editor Design Acceptance remains with the owner.

| ID | Surface and requested result | Reference / authority | Status |
| --- | --- | --- | --- |
| PD-FIX-661 | Reviewable synthetic operations ledger row, three warnings beside editable Settles, corrective stage links, cumulative partial-lay and Back/Status action demonstrations | Separate Lab amendment preview; native Sportsbook workflows | COMPLETE for proposal only — the populated Arsenal v Chelsea row has independent Settles editing and a reserved three-warning slot. Warning links open and focus the populated Placement/Finish stage and retain the proposed request/matched draft on return. The cumulative £5 → £5.10 → £6 → repeated £6 → £8 simulation, strict validation and Back/Status prerequisites passed in the isolated browser. Warning and lifecycle-action layouts are still **not adopted in PD**; owner design approval remains required. |
| PD-FIX-662 | Expand eligible Sportsbook user-input cell editing through native validation and Save; give field-specific protected/prerequisite guidance | Native Sportsbook draft and compact field editor | IN PROGRESS — eligible unexecuted Prospecting/Not Placed records open compact native Offer Type/Bet Type/Fixture Type and Strategy selectors; combined Offer details/Strategy and routine cumulative Lay now use the owning Profile command (PD-FIX-664/666). Existing Event Name, Campaign Tag, Bookmaker and Settles editing remains. Coupled promotion and Multi-Lay choices, executed/protected records, calculated fields and Back/Status quick actions remain open; the latter are proposal-only pending owner design approval. |
| PD-FIX-663 | Sort mixed local and offset timestamps in the same London display order, including the 20 July 2026 summer case | Existing workbook timestamp contract and compact date presenter | COMPLETE — owned Sportsbook/Free Bet/Casino/Cash date sorting and the shared combined sort key use the same displayed London wall-clock ordering, without rewriting stored values or changing date filters/editing. Unit and persisted synthetic combined-Sportsbook tests place local 19:30 before 18:54Z shown as 19:54 on 20 July 2026. |

24 November focused replacement evidence for PD-FIX-661–663: isolated browser **8/8** in `cp117-ledger-review-corrections.spec.ts`, plus affected parity/typed/six-ledger browser checks **42/42** on the candidate; focused final focus rerun **2/2**; V2 Sportsbook integration **20/20** and flag-OFF rollback **9/9**. Web units **758/758**, final changed-unit subset **35/35**, typecheck and disposable production build passed; changed-source lint had **0 errors** with ten pre-existing warnings in ledger shells and no new proposal warning. An initial proposal focus assertion exposed double-click focus returning to the cell; the final preview restores focus to the cumulative input after the second click. A first rollback-run invocation used a grep absent from the V2 integration config and found no tests; the replacement Sportsbook run passed. This evidence does not approve the proposal or establish owner workbook-binary comparison. The independent supported workbook-spec comparisons in PD-FIX-660 remain unchanged; multi-lay independent workbook parity remains unverified.

### CP-117 ledger-cell continuation — 2026-11-24 / #118

| ID | Surface and requested result | Signed-off equivalent / authority | Status |
| --- | --- | --- | --- |
| PD-FIX-664 | Routine partial-lay cumulative edit beside an eligible Lay Bet cell; retain explicit Placement handoff for ambiguous or missing evidence | Approved compact floating-cell presentation; existing partial-lay leg and native Save authority; separate operations Lab amendment | COMPLETE for the eligible same-exchange/same-odds pending case — shared anchored editor renders in proposal, owned and combined grids; Profile-owned command appends only the incremental fill after a fresh source read, validates the request and preserves failed input. Persisted £5 → £5.10 → £6 → repeat £6 → £8 and explicit missing-evidence handoff passed. Missing, ambiguous, fully matched and protected states retain Placement/correction review. The existing financial PUT has no atomic version precondition, so a simultaneous change between fresh GET and PUT remains a native command limitation; no new API authority was added. Warning/lifecycle presentations remain unapproved. |
| PD-FIX-665 | Preserve Finish Status and Result draft across return/reopen, with eligibility and prerequisites based on that draft | Approved Finish/Review card; existing settlement validation | COMPLETE in the separate proposal — returning to its ledger keeps both selections; Status action reads the retained Result and explains missing settlement evidence. This remains simulated, and no unapproved real quick-action control was introduced. |
| PD-FIX-666 | Reuse owned Offer details and Strategy selectors, eligibility and native Save in All Profiles Sportsbook | Owned native compact editor and Profile-owned financial command | COMPLETE for eligible Prospecting/Not Placed records — combined cells share owned options/eligibility, native draft preparation and the owning Profile Save path. Synthetic invalid draft retention, Save/reopen, unchanged financial/source fields, combined scope and owning Profile handoff passed. Coupled/placed/protected states remain governed. |
| PD-FIX-667 | Prevent a stale cumulative partial-lay draft from overwriting newer recorded fills, including writes in the same second | Profile-owned Sportsbook transaction and existing compact Lay editor | COMPLETE for in-app owned, combined, Workbench and flag-OFF writers — exact expected row revision is checked under the existing write lock before financial or audit effects; actual writes receive monotonic microsecond revisions. Disposable £8 winner / stale £6 loser returned 200/409, retained £8 and both legs, and added no rejected audit or financial history. Same-total lost-response retry added no fill. The existing HTTP PUT retains an optional revision header for older external clients; versioned in-app writers are protected. Warning/lifecycle presentation approval remains separate. |
| PD-FIX-668 | Compact the three warning-detail rows and inline corrective actions in the separate operations Lab preview | Existing Lab warning panel, link action and approved proposal-only warning meaning | COMPLETE for proposal-only styling — measured list gap fell from 12px to 5px; desktop label, message and action remain on one row; mobile wraps naturally with 40px action targets. The heading sits 5px above the list. Two focused browser cases passed across 1440px/390px and both themes, including all corrective actions, keyboard focus and no page overflow. Private captures: `data/private/evidence/cp117-warning-details/`. PD warning/lifecycle adoption and whole-editor acceptance remain pending owner approval. |

24 November focused continuation evidence: failing-before browser checks reproduced four missing behaviours; isolated browser **14/14** plus touch entry **1/1** passed, followed by final-source continuation **6/6** after the final leg-identity guard. Sportsbook V2 integration **20/20** and flag-OFF rollback **9/9** passed. Web units **760/760**, typecheck, disposable production build and changed-source lint **0 errors / 7 pre-existing Sportsbook warnings** passed. The 2048px dark, 1440px light and 390px dark proposal/PD captures are in ignored `data/private/evidence/cp117-ledger-cell-continuation/`; their shared compact editor geometry and warning/date target separation were inspected. The first broad integration attempt was intentionally stopped after 14 passes in favour of the affected Sportsbook selection; it is not reported as a full-suite pass. Normal owner financial data, API 8010 and the frozen Lab were not changed. Owner whole-editor acceptance and the warning/lifecycle proposal decisions remain open.

25 November PD-FIX-667 evidence: failing-before synthetic API test showed the stale £6 PUT succeeding after a newer £8 PUT in the same second. The corrected API test and placement suite passed **7/7** in the actual normal API source checkout; the isolated browser continuation passed **7/7** before the added combined/Workbench conflict case passed **1/1**. Focused web units **16/16**, web typecheck and changed-web lint **0 errors / 7 existing warnings** passed. The disposable V2 integration selection passed **20/20** with five expected flag-OFF skips, then flag-OFF passed **9/9**. The broader atomic-safety file still has ten fixture-dependent failures on both the patched feature source and the unchanged normal API baseline; those are not claimed as passing. No normal-owner financial mutation was used.
