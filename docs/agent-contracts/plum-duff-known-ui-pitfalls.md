# Plum Duff Known UI Pitfalls

## Synthetic Operations confirmation and Save — 2026-12-04 / #118

A disabled Back confirmation button does not make a separate Workbench Save truthful. Validate actual Back stake and accepted odds again at synthetic Save, retain partial/invalid input, and keep failed Save-and-close in the same editor. Clear a proposed Back confirmation when its supporting evidence changes, and derive both the row warning and the open Workbench warning from that confirmation rather than a fixture count or a stale entry-focus request. Lay Stake and matched Lay evidence do not establish Back placement. Regression: `cp117-operations-evidence-guard.spec.ts`.

## Position sticky names and ledger row meaning — 2026-12-03 / #118

Position's read-only sticky Profile cell inherited `white-space: nowrap`; a long name crossed into the next P&L column despite a bounded outer table. Constrain the first track and explicitly allow the name to wrap, then check the text and adjacent financial cell after horizontal scroll. In V2 ledgers, a sticky first cell can paint a different opaque background from its row, and a warning stripe can obscure the selected edge. Check computed first/second cell colour in normal, hover, warning and selected states. Source warning counts do not determine severity: use each native issue tone, with red before yellow before orange. Keep Value as aligned money text and lifecycle in Status, with an explicit active-only filter. Recursive `Children.toArray` calls inside toolbar fragments can reuse `.0` keys when controls are regrouped; carry a stable parent path through flattening. Regression: `pd-fix-690-693.spec.ts` and `combined-ledger-filters.test.ts`.

## Saved-view reads and combined Workbench return — 2026-12-02 / #118

A Load Saved View request can start while the ledger is clean and resolve after a user opens or edits a cell. Checking only at click time discards that draft when the saved filter excludes its row. Recheck current dirty/pending editor state and the working snapshot at response time; Keep editing must retain input, error, focus and layout. A combined ledger unmounts on native Workbench entry, so unsaved order/width/visibility require a viewer/ledger-bound one-use return handoff. The `returnTo` URL must admit that token and take precedence over a stale generic previous-view link. Never turn this handoff into durable preference storage. Regression: `cp117-saved-ledger-views.spec.ts`.

## Account aside drafts and mixed-precision audit — 2026-12-02 / #118 and #106

A compact aside editor may hold text before Apply. Register changed local text with the owning Workbench dirty guard, reset both inline editors on Revert, and let input and action-button Escape cancel only the active field. Merely opening an editor is not dirty. Use the accepted flat secondary button class; bare `button-link` adds a pill radius and hover lift. Account audit readers must share parsed-instant ordering because lexically `10:00:00Z` sorts ahead of the newer `10:00:00.123456Z`. Regression: `cp117-fix683-685.spec.ts` and `test_account_capability_history.py`.

## Connected Lab headers and V2 Workbench scroll — 2026-12-01 / #118

A shared financial header may still serve connected Lab workbenches that own a close control and dirty-exit guard. Native V2 page-flow context needs its own adapter; replacing the shared Lab header silently removes its heading and close action. An Account aside should inherit the canonical Sportsbook summary sticky top and responsive breakpoint, including the 700–850px interval; local offsets and earlier static breakpoints create scrolled-stage drift. Scope V2-only hidden Overview anchors to V2 so the flag-OFF Account form retains its real scroll target. Regressions: `cp117-fix683-685.spec.ts` and `cp117-six-ledger.spec.ts`.

## CP-117 shared Review variant and page-flow table state — 2026-11-30 / #118

A shared button that accepts a replacement `className` must not rely on an implicit base class for its presentation. Sportsbook's Review Account rule required both its V2 class and `button-link`, so replacing the base class collapsed the action to an unstyled browser button. Style the V2 variant on its exported class and check actual Account/Sportsbook normal, hover, focus and disabled states; leave the flag-OFF base class intact. Extra Place keeps resized column widths in the ledger owner because its table unmounts for the V2 Workbench. A lower-row entry must reveal its focused field once, while warning-specific focus and later stage movement remain independent. Regression: `cp117-fix683-685.spec.ts` and `cp117-warning-adoption.spec.ts`.

## CP-117 V2 editor focus and warning return — 2026-11-29 / #118

An ordinary V2 Add/Edit entry needs focus on an enabled field after the editor mounts; parent focus effects must not steal it. A warning return cannot rely on a captured DOM element because the ledger may unmount. Store Profile, record and warning identity, then find the matching trigger after remount; if the corrected row has left a filter, do not focus another row. Selected-row paint must cover sticky identity cells without changing their positioning. Keep V2 editor classes out of the flag-OFF path and compare the actual legacy dialog geometry. Regression: `cp117-fix683-685.spec.ts`, `cp117-six-ledger.spec.ts` and rollback checks.

## CP-117 V2 ledger editor hosts and sticky identity selection — 2026-11-28 / #118

A V2 ledger can render a Lab toolbar yet still launch its old full-record modal. Verify the actual editor host, page scroll ownership, stage/section hierarchy and return context in both owned and combined routes. Native fields and commands remain their financial authority. Sticky Account ID cells paint opaque backgrounds above an ordinary table outline; test a selected identity cell's visible overlay after horizontal scroll, not only its `data-ledger-selected` attribute. Protected-cell review is portalled outside `.lab`, so its flat action and theme tokens must be checked there. Regression: `cp117-fix683-685.spec.ts` plus the established six-ledger and flag-OFF paths.

## 2026-11-27: Exact evidence time was altered by note-only correction

An Account capability correction prefilled `datetime-local` by slicing the stored ISO string, losing its offset, seconds and fractional precision. Saving then interpreted the sliced value in the browser's timezone. Display exact evidence in Europe/London, retain the original raw value until the user changes that field, and convert an edited local value explicitly. Summary evidence IDs need readable links that focus the exact timeline entry; replacing AccountHistory must retain its audit explanation and date presentation. Regression: `cp117-account-capability.spec.ts` BST/GMT, citation and Account audit cases.

## 2026-11-25: A fresh read did not make a financial Save atomic

The cumulative Lay editor read current evidence before PUT, but another writer could save between those requests. Seconds-resolution `updated_at` could not distinguish both writes in the same second. For existing Sportsbook records, send the acknowledged row revision from owned, combined and Workbench saves; compare it under the Profile write lock before plan, financial or audit changes. Use a monotonic microsecond revision for actual changes. A lost response needs a fresh read: if its requested cumulative total is already recorded, return that row without appending a second leg. Keep rejected input visible. Regression: `test_sportsbook_record_revision.py` and `cp117-ledger-cell-continuation.spec.ts`.

## CP-117 Sportsbook workbench host and short-viewport scroll — 2026-11-16 / #118

Embedding the Lab header and rail inside the old primary modal still presents the old editor. Check the actual V2 mount for one application-level workbench and zero legacy primary dialogs, while testing flag-OFF separately. At actual 200% browser zoom, a fixed `100dvh - 12rem` editor leaves almost no scrollable form area; verify the focused input and footer geometry within the real workbench. An eligible Bookmaker or Settles cell also needs its typed control and acknowledged owning-Profile Save, not merely a capability label. Regression: `cp117-rejected-parity.spec.ts` and `cp139-specialist-workbench.spec.ts`.

## CP-117 Today selection after focus transfer — 2026-11-15 / #118

An `aria-expanded` row can keep the correct state while a more specific list rule replaces its selected tint; a focus outline then makes selection appear to vanish on click-away. Assert the computed selected colour after moving focus, and clear explicit selection on filter changes so a hidden record cannot reappear selected. An inset shadow on a scrolling inspector can sit behind its opaque sticky header; measure the outer border pixels at top, middle and bottom before and after internal scrolling. Regression: `cp117-selected-width.spec.ts` and `cp117-opportunity-actionability.spec.ts`.

## CP-117 shared task selection and visible page gutters — 2026-11-15 / #118

The shared Today row has two valid selection semantics: Lab uses `aria-pressed`, while real inspector rows use `aria-expanded`. A selected-state rule covering only one can appear correct in the Lab and fail in the real page. Test both at the actual mount, including the matching inspector accent, chevron, independent keyboard focus and urgent source cue. For desktop width, measure the page shell and its internal padding against the available main area after the sidebar; changing `max-width` alone does not prove the visible side gutters were reduced. Regression: `cp117-selected-width.spec.ts`.


## CP-117 typed cells and recorded event dates — 2026-11-12 / #118

The column's display type does not grant editability: check the current row's lifecycle, Profile authority, native account options and coupled fields before opening a compact control. A bookmaker choice in Extra Place also changes its associated bookmaker account; recheck both against current authorised Accounts before the native full-record Save. Failed or stale field writes must retain the draft. A recorded event date is not a settlement deadline: do not show settlement urgency unless the source supplies an actual deadline with that meaning. Regression: `cp117-typed-cell-editing.spec.ts`, `ledger-cell-capabilities.test.ts`, `ledger-workbench-entry.test.ts`, and `ledger-editor-tabs.test.ts`.

## CP-117 compact pinned row actions — 2026-11-12 / #118

An imported row-action component can still inherit `.table-action-row`'s legacy 157px minimum width outside its module scope. At 390px, a 112px sticky Actions cell then clips the vertical menu trigger even though Playwright reports the button as visible. Use the shared V2 action-group boundary with sufficient selector specificity, and assert both button rectangles end within the actual cell after horizontal scroll. Preserve the legacy width under flag OFF. Regression: `cp117-table-workbench-contract.spec.ts` and the six-ledger whole-page comparison.

## CP-117 source-date groups, compact cells and isolated visual state — 2026-11-11 / #118

A recorded task date has a source-specific meaning. Present event, reward expiry and expected check through typed source fields, and let verified priority choose which applicable group leads; a generic `due_at` timestamp or title-based wording is misleading. The Lab's compact scalar input cannot treat an asynchronous Profile-owned Save as complete before acknowledgement; Enter, Tab and click-away must retain rejected drafts and identity. Sticky Actions cells need an opaque base under any semantic tint: a `color-mix()` warning tint can retain alpha and let wide financial columns bleed through while scrolling. Full visual suites share disposable storage across cases: a test that tracks source-backed advisory opportunities must untrack them before later Position/banner geometry and count checks, and a range-dependent ledger test must set its own selected range. Regressions: `cp117-rejected-parity.spec.ts`, `cp117-visual-adoption.spec.ts`, `cp131-position-parity.spec.ts`, `cp134-tracked-tasks.spec.ts` and `cp137-profile-scope-banner.spec.ts`.

## CP-140B tracked overlays and annotation autosave — 2026-11-10 / #118

Tracked-task colour tokens scoped to the Lab page or banner do not reach the real header overlay. Put the themed tokens on the shared card boundary and compare computed urgent backgrounds in the actual overlay, in both themes. Reusing a CSS class alone does not align status, action or X slots; Lab and real must render the same card component with separate source adapters. Work-state PATCH responses can arrive out of order after rapid selections; serialize per task, keep a revisioned intent, and report Saved only for the latest acknowledged intent. A completed queue must not keep its version and tracked flag after a separate Track/Untrack write: retire it, or rebase an idle queue from the latest acknowledged annotation, preserving version and membership together. Discard a read started before a later acknowledged write. A Do Later draft without a valid date must remain visibly unsaved. Regression: `cp140b-corrections.spec.ts`, `cp134-tracked-tasks.spec.ts`, the visual suite and flag-OFF integration.

## CP-140 financial editor stage and guide containment — 2026-11-05 / #118

The native editor's scroll body is a grid. Setting the guided-entry banner's V2 `min-height` to zero lets a populated stage compress its instruction to a clipped eyebrow even when the page has no horizontal overflow. Keep the banner's content-sized minimum, compare its actual rectangle on a populated Settlement stage, and retain the modal's internal scroll owner and sticky footer. Regression: `cp139-specialist-workbench.spec.ts` populated stage paths plus 390px and 200% visual checks.

## CP-133 populated operational queue — 2026-11-04 / #118

Sorting the combined Today queue by overdue date first can bury current partial lays and verified expiring rewards beneath old settlement reminders. Keep source-backed action identities distinct, rank verified current risk before historical reconciliation, and display a reason without turning unknown liability into zero. A dropdown that passes DOM row-count checks can still clip its summary, footer or expansion control at 390 px; assert each control's measured bounds and exercise internal scrolling. Regression: `cp133-operational-queue.spec.ts`, `notifications.test.ts`, full Lab/V2 visual suite and flag-OFF runner.

## CP-132 connected header menu parity — 2026-11-04 / #118

Using a Lab menu row class on a real link does not by itself reproduce the Lab row height: inherited line height and a wrapping description change the whole launcher geometry, especially at 390 px. Reuse the Lab anchored overlay, menu body and row classes, wait for fonts before measuring, and compare the populated menu at 1440/1024/800/390 in both themes. Keep real controls functional: notification count, Tasks, Help, launcher destinations, account identity and independent Back/Lay preference. Regression: `cp132-shell-parity.spec.ts` plus synthetic V2/flag-OFF runner.

## CP-131 whole-screen Lab parity — 2026-11-04 / #118

Shared KPI or navigation classes can pass isolated component tests while the enclosing real header, fixed sidebar and Position controls still produce a different screen. Reuse the Lab frame/header/sidebar/page-head composition and remove conflicting legacy offsets for V2. At 1024 px, inherited minimum widths in the reporting control bar can extend the document beyond the viewport; at 390 px, an inherited column flex direction plus row flex-basis can create hundreds of pixels of empty space before KPIs. Compare full rendered Lab/V2 geometry and section order at 1024/1440/390 in light/dark. Regression: `cp131-position-parity.spec.ts`; the flag-OFF shell remains a separate check.

## CP-117 real spreadsheet handoff — 2026-11-03 12:08 GMT

A cell-selection handler must stop the old row-open click while preserving nested controls, native text selection, pan-release suppression and explicit editor activation. Share it through `LedgerTableScroll`, keep a roving Tab stop and restore the connected cell after the existing modal closes. Keyboard reveal must account for sticky Actions. If preserved fixed columns exceed the remaining narrow space, maximise the visible fragment and assert real pointer hit-testing rather than shrinking signed-off columns or covering Actions. Regression: `cp117-spreadsheet.spec.ts`, both themes and actual Chromium 200% zoom. Existing calculation-preview POSTs are read-only; no-write assertions must still reject genuine ledger persistence requests.

## CP-117 populated Tracked Tasks overlay — 2026-11-03

A task popover that renders the entire tracked collection can overflow, overlap its own action buttons and compete with an expanded page banner. Keep the anchored popover to a bounded, priority-ordered preview with one scroll owner and a route to the full tracked surface; compact the banner when opening the popover. Test 13+ items with real pointer and keyboard actions, viewport geometry, urgent rows and focus after removing a row. Regression: `design-lab-cp117-today.spec.ts`. This is lab presentation only; synthetic tracking is not session persistence.

## CP-119E lab selection and bell ownership — 2026-11-02

A selected ledger cell can keep a blue selection ring after a user moves to a toolbar or blank page area. Clear selection from one document pointer listener only when no floating editor owns the interaction; the portal editor must validate changed drafts first and retain invalid drafts. Regression: `design-lab-cp119e.spec.ts` selects/transfers/clears cells and tests valid/invalid outside commits. A notification source event is not the Today task or a personal tracked-task state: CP-049 settlement/Account sources remain in full history even if a proposed priority bell suppresses them. Do not infer settlement urgency from an event date or create an event from tracking a task. Regression: `design-lab-notification-policy.test.ts` and the CP-119E browser source/history cases. Both corrections are Design Lab only.

## CP-112 lab focus and selection — 2026-11-01

Composed money inputs can show competing rings when a generic `input:focus-visible` rule and a wrapper `:focus-within` rule both apply. Give the composed field one focus perimeter and test the actual focused render. Native select menus cannot provide reliable anchored visual treatment; a replacement single-select must open only on activation, stay viewport-contained, close on outside/Tab/Escape and restore focus on Escape. Regression: `design-lab-journey.spec.ts` includes focus geometry, opened menus at 1440/390 and real Chromium 200% browser zoom. This remains a lab-only presentation experiment.

## Import-review reflow — CP-050

A shrinking outer grid needs a `minmax(0, 1fr)` track as well as `min-width: 0`; an action row must wrap when enlarged labels no longer fit, regardless of the pixel breakpoint. Reuse the existing shared toolbar action primitive. Regression: `import-gate-consistency.spec.ts` checks real import review at desktop,390px and760px/200% text, both themes/reduced motion; do not count intentionally scrollable table/stepper contents as page overflow.


## CP-049 deferred source actions — 2026-09-25 16:55 BST

The shell observes internal links in capture phase. An async access check must release that pending route lock until navigation is actually approved, then use the shared transition primitive. Version the open response against refresh too; a resolved/revoked task must not return from a slower reply. Regression: held task-open response, actual source settlement, newer refresh, then old response release; no forced clicks or stale navigation.

## CP-048 reference-form reinforcement — 2026-09-25 15:26 BST

- A confirmed write must not depend on a second list read to count as success; use the confirmed response and keep rejected writes recoverable. Guard pending close synchronously as well as disabling buttons.
- Apply existing dialog focus/body-lock hooks to catalogue editors too. Test edit-mode fields at200% against their own footer, not only Add or page overflow; keep footer actions associated through native `form` ownership.
- Regression: `catalogue-combo-form-readiness.spec.ts`; CP-046 equivalents and CP-047 parent-draft workflows retained.

## CP-046 form ownership and focus — 2026-09-25 11:38 BST

- Verify the mounted route before editing a historical component target; AccountAuthoritySettings was retired in favour of the Profile Accounts workflow.
- A sticky footer constrained by a long form can remain below its own scroll viewport while its first button is visible. Measure every action and focused control against clipping ancestors. Keep simple Account title/close headers free of unused ledger stepper tracks; use the existing header/body/footer ownership and native `form` attribute when actions sit outside the form.
- Treat native textarea caret focus separately from whole-field scroll reachability; do not shrink an accepted field to satisfy an artificial focus assertion.
- Network rejection must release Saving and retain the draft. Confirmation errors belong inside the open dialog. Native selected text capacity already excludes its arrow padding; do not subtract it twice.
- Regression: `tracker-list-settings.spec.ts`, `profile-account-form-alignment.spec.ts`, `profile-settings-reflow.spec.ts`.

## CP-045 reinforcement — 2026-09-25 09:51 BST

- #105 / PD-FIX-294–296: unknown required fee/liability outputs are not zero; completeness follows original Profile membership without all-Profile fan-out. Guard retained drawer previews and cached headers when the owning read fails, while preserving independently confirmed measures.
- #92 / PD-FIX-295–296: measure canonical monetary glyphs inside compact headers at200% text; an outer span can fit while its digits clip. Native dialog unmount must close the dialog and restore its connected opener, following ModalBoundary semantics.
- Regressions: `fee-profile-financial-coverage`, `profile-header-financial-display` and `fee-drawer-financial-coverage` browser specs; required-money/component unit tests. Check first-display completion before comparing replay cycles, and each named group rather than only a peer.


## CP-043 reinforcement — 2026-09-24 16:00 BST

- #105 / PD-FIX-290: readiness belongs to each metric as well as its source/range. Known imported realised P&L does not make missing reference qualifying loss known. Empty successful scope is zero; an incomplete subtotal is unavailable. Preserve original membership and formulas.
- #105 / PD-FIX-291: a late read can overwrite a newer saved period, including its cache. Cancel/invalidate the obsolete consolidated request at the mutation boundary. A failed warm refresh must not leave cached money looking authoritative. Test held response ordering and completed failures.
- Regression: `extra-place-dashboard-financial.spec.ts` covers these boundaries plus real correction/Void, rapid Profile selection, every populated Dashboard card, static chart exceptions and enlarged intermediate glyph geometry.

## CP-042 additions — 2026-09-24 15:00 BST

- #92 / PD-FIX-288: absolute filter clear controls require the existing positioned filter-button wrapper. Keep modal focus lifecycle in the persistent parent so development effect replay cannot capture a soon-detached close button; exercise Escape and trigger restoration. Reuse the existing sticky footer for enlarged text.
- #105 / PD-FIX-289: financial read readiness follows the displayed Profile scope. Archived-page loading/failure must not remount confirmed Active totals; a failed Active source must not appear as a complete partial total. Test completed failures and untouched peer replay cycles, not only immediate loading frames.

## 2026-09-24 13:52 BST: Account/Profile control reflow and financial cell containment

- #92 / PD-FIX-284,287: explicit desktop grid-column slots can create implicit tracks after a compact reflow. Reset the slots as well as the columns, and size the breakpoint against the available container and text. Wrapped filter actions must not pull Search down to their final row; the existing Settings grid aligns peer field groups at the start.
- #105 / PD-FIX-285,286: a selected-range total requires both row data and saved range settings. Preserve the same confirmed value on an unchanged refresh; suppress missing/failed results.
- A financial value can fit while its outer Account badge clips. Test the whole badge against its cell, including the existing minimum width and cell padding at 200% text. Shared display widths must use canonical formatted strings, preserve the preferred pixel width as a minimum and treat missing strings exactly as the rendered value does.
- Regression: `account-profile-cash-display.spec.ts` measures selected-option text, peer bounds, full financial cells and intermediate motion; it exercises filter scope, known zero/unknown/error, copy, reduced/off motion and Notes Save/Discard/reopen.

## 2026-09-24 11:56 BST: Ledger toolbar axes and financial-card readiness

- #92 / PD-FIX-281: ledger search inherited `30rem` as height after its toolbar stacked. Test
  control height against its font/line role, not merely page overflow or its equally stretched parent.
- #105 / PD-FIX-282: an initial empty array is not authoritative zero. Ledger-specific reads own
  loading/error/ready state; unrelated setup errors must not imply zero. Preserve an already-known
  same-Profile value through an unchanged refresh so Notes Save does not remount/replay it.
- Shared stat-card grid minimums must scale with text; the million-pound fixture at 200% text
  exceeded a pixel-sized card despite no page overflow. Test value bounds during digit motion too.
- #117 / PD-FIX-283: do not gate a Notes entry surface on Notes already containing text. Use the
  existing ledger capability contract; keep explicit Save/Discard and settled-edit locking.

## 2026-09-24 10:54 BST: Responsive flex-basis and help containment

- Area: formal Report headings/controls and shared contextual help (#92, PD-FIX-279).
- A desktop row's width-oriented flex-basis became vertical empty space after the shared heading
  changed to a column. Reset that basis at the existing compact breakpoint; do not add local offsets.
- Right-anchored help can extend left of a narrow viewport. Keep the shared anchor where it fits,
  translating only the measured overflow when pointer/keyboard/touch opens help.
- Regression: assert heading/control height as well as page overflow, and the opened tooltip's
  viewport bounds. Reports and calculator help reuse the same primitive; inspect rendered output.

## 2026-09-24 09:57 BST: Chart inspection and headline scope diverged

- Area: #111 Dashboard betting-P&L chart and its record drilldown (PD-FIX-276–277).
- Root cause: points handled focus/click but not hover; chart/drilldown also admitted cash funding
  that the headline excludes, then a terminal reconciliation adjustment concealed the scope error.
- Prevention: pointer and keyboard inspect the same selected-point detail. Headline, buckets and
  underlying records use the same governed financial scope; funding is not betting profit. A final
  total matching does not prove that intermediate points or their records are truthful.
- Regression: `dashboard-analytics.test.ts` covers cash-only and mixed cash/betting datasets;
  `hosted-preview-cp031.spec.ts` checks hover, keyboard, records, return navigation, themes and
  unchanged persisted rows. Reuse existing chart/FinancialValue geometry; no new visual variant.

## 2026-09-19: Calculator help and same-level sections lost shared geometry

- Area: shared calculator headings and the standalone Multi-Lay content flow.
- Root cause: the table shell wrapped its title/help in an unstyled block while reference cards used
  a separate flex header; Multi-Lay then put Back Bet and Lay Outcomes inside different nested bands.
  The result was a second-line help icon and unequal outer section edges despite valid internals.
- Prevention: route calculator section headings through `CalculatorSectionHeading`; same-level
  sections use `calculator-content-grid`; use the paired back/lay semantic tokens rather than a
  one-off border. Internal table/field columns may remain different.
- Regression: calculator parity browser evidence compares heading/help rows, Back/Lay outer bounds,
  semantic border pairing and page overflow at desktop, half-width, narrow and 200% text.

## Public authentication failures must return to the auth shell

- A browser-facing OAuth initiation/callback endpoint must not expose FastAPI/JSON error bodies.
- Map safe failure categories to the existing branded `/login?error=…` presentation and retain a
  visible keyboard-accessible retry action; detailed provider/persistence diagnostics stay in logs.
- Test missing configuration as well as invalid state, provider denial and callback persistence.

## 2026-09-18: Repeated display labels were used as React collection identity

- Area: Account cash-health disclosure and tracker summary rows.
- Root cause: records were grouped by canonical Account ID, then the renderer discarded that ID and
  keyed rows by the repeatable `Profile · provider` display text. Distinct synthetic Accounts with
  the same visible label therefore produced a duplicate-key warning.
- Prevention: carry canonical identity through every view model and key by Account ID (or the
  smallest scoped composite when one ID is not sufficient). Never use a label, random value or array
  index when stable record identity exists.
- Regression: `ledger-table-controls-parity.spec.ts` renders two same-label Accounts, targets each
  canonical ID independently and rejects duplicate-key console output.

## 2026-09-17: Restored award lineage used a non-portable parent identifier

- Area: Sportsbook editor linked Free Bet list after portable Profile restore.
- Root cause: storage correctly remapped `origin_qual_bet_native_id`, but the editor filtered linked
  rewards using the retained external/legacy `origin_qual_bet_id`; restored children therefore
  appeared unlinked even though the API relationship was correct.
- Prevention: consumer UI resolves a proven native parent first. The legacy direct-ID fallback is
  permitted only for `not_applicable` native rows; missing, ambiguous and legacy-unresolved states
  are never guessed from matching text or external IDs.
- Regression: `free-bet-lineage.test.ts` covers restored remapping, native fallback and unresolved
  rejection; `audit_cp017_financial_journeys_114.mjs` verifies two restored children in the actual
  Sportsbook editor.

## 2026-09-15: Calculator reference cards drifted into miniature Outcomes tables

Standard and Multi-Lay had family-local reference markup with repeated guidance, stretched chevrons,
moving copy columns and unnecessary `Total` labels. The attempted shortened-chevron variant was also
rejected: a reference summary is not an Outcomes table. `CalculatorReferenceSection` is a plain
label/value summary with contextual help. Advanced Standard order is Underlay/Standard/Overlay,
full-width Custom/input/Copy/slider, then Outcomes. Only Outcomes owns chevrons and rich columns.
Retain an action in Multi-Lay only when it genuinely recalculates all legs. Regression:
`calculator-ui-parity-pass.spec.ts` and `verify_core_planner_geometry_113.mjs` cover order, equal
geometry, help, copy, themes, narrow widths and 200% text.

## 2026-09-14: Shared reference matrices and sliders exceeded their embedded container

C07: a legacy42rem Outcomes minimum, implicit auto grid tracks and fixed slider side tracks
overflowed narrow editors and half-width +200% text. Bound shared matrix tracks, stack complete
labelled rows by container width, and reflow slider bounds without hiding values or shrinking text.
Use available-width/rem-aware auxiliary tracks. Regress standalone and embedded references,
editor body overflow, paired headings/inputs, real pointer Save, focus/dirty Escape and keyboard slider.
`verify_core_planner_geometry_113.mjs` and `verify_core_shared_consumers_113.mjs` retain the probes.

## 2026-09-14: Save acknowledgements overwrote later edits; oversized footers cropped fields

PD-QA-019: acknowledge only the submitted form snapshot. Merge later field edits, retain invalid
draft text, serialise queued dropdown autosaves using the latest snapshot, and invalidate pre-save
reads. Do not rehydrate the entire active editor from a delayed save or refresh response.
Regression: latest-edit.test.ts and verify_free_bet_latest_edit_113.mjs gate a real committed
response while entering odds/actual stake and changing Exchange again; assert persisted values.

PD-QA-004/005: a sticky footer inside the form/body grid must fit that grid's width. Negative
inline margins plus expanded width create a horizontal scroll extent; native focus then scrolls
the body sideways and crops labels/actions. Assert scrollWidth/clientWidth, scrollLeft and all
action rectangles after keyboard focus, not only before interaction. Reuse the shared footer.
Regression: verify_shared_footer_geometry_113.mjs covers Sportsbook/Free Bet/Casino in both themes
at desktop/half-width/narrow. It retained independent Escape failures; geometry success was not full
modal acceptance. CP-004 now closes the pristine Casino Escape/focus-return case; dirty/pending
variants still require their own evidence.

## PD-QA-004 — modal boundary ownership

Ordinary portals/z-index do not guarantee navigation cannot intercept modal Save. Reuse the native
dialog top layer and shared mounted-panel focus lifecycle; async openers need an explicit return-focus
ref. Pending Escape must not discard a running save; dirty Escape retains confirmation semantics.
Regression: verify_modal_boundary_repair.mjs and verify_free_bet_atomic_repair.mjs use real pointer
hit-testing, nested confirmation, Tab containment and connected-trigger restoration. Desktop 200%
background reflow belongs to PD-QA-005; PD-QA-003 is missing-Profile handling.

CP-004 correction: a focus lifecycle may initially focus the inner element with `role="dialog"`,
not the native boundary itself. Shared Shift-Tab containment must treat that focused container as the
start of the cycle. Cash, Extra Place and Casino now pass the scoped pristine Escape/focus-return
check; dirty and pending Casino variants remain separate evidence rather than being inferred.

## PD-QA-005 — typography-aware intrinsic actions

The shared identity trigger must retain intrinsic avatar/role/arrow width; its parent action group
wraps rather than compressing children outside the target. Ledger Add Row uses a bounded minimum,
auto height and wrapping, not an absolute rem minimum that widens a narrow shell at enlarged text.
Regression: Free Bet and modal probes distinguish1440px200% root text,320px unscaled, and320px200%
combined stress. Poll visible associated validation state, not timing sleeps or forced clicks.

Use this as a prevention register, not a changelog. Add every repeated issue with date, area, root
cause, prevention rule and regression test.

## 2026-09-12: Malformed Account money became unknown individual values but complete cash totals

Related PD-QA-014: Free Bet write/response preparation must finish inside the transaction.
Legacy invalid finances retain identity/raw correction data, and included P&L/liability is explicitly
unavailable, not zero. An error nested in a label must not change the field's accessible name:
use the established explicit name plus associated error description. Regressions:
free_bet_atomic_safety, free-bet-input and isolated populated native editor/legacy report probes.
Half-width pointer Save remains BLOCKED under PD-QA-004; these probes are not whole-modal acceptance.

- Area: Account editor, Account cash cards, Profile and authorised combined summaries.
- Root cause: permissive Number conversion/blank-to-zero input formatting and finite-only sum
  reductions accepted or omitted unreadable included balances.
- Prevention: complete-string exact-cent validation at write/UI boundaries, raw invalid edit text
  with associated errors, unavailable individual values, explicit included-source incompleteness
  and separately labelled known subtotal. Keep excluded cash scope and ledger P&L independent.
- Regression: account_money_safety API tests, account-money-safety web tests and actual isolated
  Account editor browser path at desktop/light and half-width/dark; legacy source preserved.
## 2026-09-12: Dense responsive cells retained intrinsic auto-track width

- Area: shared dense calculator tables, observed in embedded Normal v2 planning at 390px.
- Root cause: a grid cell had `min-width: 0` but its implicit auto column grew to the commission
  heading's intrinsic width, exceeding the cell by 56px and carrying its input along with it.
- Prevention: dense responsive cells use an explicit `minmax(0, 1fr)` inner track and wrap long
  semantic headings; preserve control geometry instead of hiding overflow.
- Regression: isolated Multi-Lay native save/reopen Playwright focuses each numeric field and
  compares field/cell bounds at 1440/760/390px in both themes, with page overflow checks.

## 2026-09-10: Dynamic calculator panels and fixed-width stats jolted or wasted space

- Area: high-frequency Blackjack recommendation and running-financial surfaces.
- Root cause: changing content relied on a minimum-height transition while intrinsic content still
  changed the parent immediately, and summary cards retained fixed widths inside a wrapping row.
- Prevention: measure one persistent operational panel wrapper and animate its controlled height
  with the shared motion tokens; repeated summaries fill equal flexible tracks before deliberate
  container-responsive 2/1-column reflow. Reduced motion settles immediately.
- Regression test: focused Blackjack Playwright samples an intermediate panel frame, compares stable
  result-state geometry and verifies equal 4/2/1-column summary tracks without page overflow.

## 2026-09-09: Generic money rows stretched routine fields and clipped currency adornments

- Area: high-frequency standalone calculator fields and Blackjack Player composition.
- Root cause: routine currency inputs used an older prefixed wrapper inside equal-width form-grid
  columns, while permanent helper rows separated the recommendation/action controls from the cards.
- Prevention: use the shared single-surface financial input with a bounded semantic width and
  anchored contextual help; keep shared field labels and the current recommendation/action path in
  the owning calculator region.
- Regression test: focused Blackjack Playwright checks prefix/input containment and centring,
  compact widths, contextual help, shared label geometry and Player-owned action progression.

## 2026-09-09: Delivery provenance competed with high-frequency session inputs

- Area: Blackjack convertible-session controls and later calculator-to-ledger provenance.
- Root cause: optional Digital/RNG versus Live Dealer delivery metadata was promoted beside Session
  Mode, while the independent activity/funding source required by conversion was absent.
- Prevention: keep non-calculating table type in the shared Session details disclosure; capture an
  explicit optional activity source without inferring it from mode or delivery. Complete leading-
  decimal money shorthand normalises only on commit and ambiguous text remains visible for errors.
- Regression test: focused Blackjack Playwright and shared decimal/session unit tests.

## 2026-09-08: Icon substitution exposed inherited asymmetric button geometry

- Area: shared copyable financial values across standalone and embedded calculators.
- Root cause: the copy target combined the generic icon-button and later compact-action rules;
  inherited padding/minimum height overrode its intended square box and left the Material glyph
  aligned by text metrics rather than the target centre.
- Prevention: icon-only actions use the canonical centred icon-button primitive with a stable
  square target and explicit glyph box/line-height. Replacing Copy with Check cannot alter either
  box.
- Regression test: focused calculator Playwright compares target and glyph centres before/after
  success across representative standalone and embedded consumers.

## 2026-09-08: Standalone calculator matched generic geometry but not its ledger family

- Area: Fund Manager Each Way / Extra Place calculator.
- Root cause: the standalone route reused calculator-wide fields and result cards but flattened the
  Extra Places workflow's family-specific Back Bet, Place Terms, paired lay and Outcomes structure.
- Prevention: standalone families reuse or extract their nearest same-family ledger presentation;
  generic Sportsbook geometry is not evidence for another calculator family.
- Regression test: focused Playwright compares the standalone Each Way / Extra Place presentation
  with the Extra Places editor using equivalent synthetic values and family-specific selectors.

## 2026-09-07: Financial motion changed accounting shape and stretched its Settings control

- Area: shared `FinancialValue` animation and Fund Manager Site Settings.
- Root cause: a whole-value `£ 0.00` overlay temporarily replaced destination punctuation and digit
  count, while the persisted switch occupied the value track of the generic account-details grid
  and stretched across it.
- Prevention: roll digit windows from zero without replacing static currency, grouping or
  accounting-sign characters; neutral `£ -` stays static. Motion preferences use the canonical
  Settings subpanel, heading row and labelled field grid with bounded server-validated choices.
- Regression tests: the focused Extra Places browser path inspects positive/negative zero-digit
  starts, stable geometry, static neutral values and cooldown; Fund Manager Settings coverage
  checks persistence, peer-field alignment, containment, focus, theme switching and narrow reflow.

## 2026-09-04: Protected shell mounted before authoritative session hydration

- Area: authenticated application entry and session inactivity handling.
- Root cause: route middleware accepted a cryptographically valid cookie while the database-backed
  session could already be inactive. The client mounted the protected shell and launched data
  requests concurrently with `/api/auth/session`, so an expired session briefly looked usable and
  several protected reads failed together.
- Prevention: authenticated routes first render the blocking `Checking session…` gate. Only a 200
  Fund Manager session mounts navigation, Profile reads, polling, or inactivity listeners; a 401
  redirects directly to login. The validated bootstrap session seeds the inactivity guard, and
  polling/background requests never count as meaningful activity.
- Test added: `tests/e2e/pre-auth-security.spec.ts` delays valid and expired session responses and
  proves the protected shell remains unmounted until authority settles.

## 2026-09-04: Serverless background approval outlived the request window

- Area: Profile workbook dry-run approval.
- Root cause: FastAPI `BackgroundTasks` still runs before the serverless response is fully complete.
  Approval replayed the entire write plan inside a forced-rollback transaction, exceeded Vercel's
  300-second function limit, and left the persisted claim at `APPROVING` while the UI polled it
  indefinitely.
- Prevention: approval performs a bounded synchronous checksum, schema, Account, and ledger-domain
  validation without attempting Profile writes. Attempt-scoped import remains checkpointed and
  fully reconciled. An approval heartbeat older than the server window is authoritatively exposed
  as `INTERRUPTED`, polling stops, and the duplicate-safe approval endpoint permits one retry.
- Tests added: focused API lifecycle/domain-boundary tests and Import Review Playwright coverage.

## 2026-09-04: Import approval borrowed the rerun spinner and left stale workspace state

- Area: Profile workbook review, dry-run approval and return-later navigation.
- Root cause: every review mutation shared one browser `saving` flag, while approval patched only
  the local status string after the server also persisted preflight data. The header rerun action
  therefore displayed another action's progress and the page could not render the complete
  approved write-plan state until a reload.
- Prevention: ImportRun workflow state is persisted server-side. Each mutation owns a named
  in-flight lock and only its initiating control renders that progress. Approval/rerun are
  duplicate-safe server transitions, the response reloads the authoritative workspace, and the
  semantic workflow stepper is derived from the same persisted state.
- Regression tests: focused API state-transition coverage and
  `tests/e2e/founder-import-review.spec.ts` prove Approve owns `Approving...`, Rerun remains idle,
  READY_APPROVED restores after leave/return, and no import request is sent.

## 2026-09-04: Profile recovery actions depended on healthy Account hydration

- Area: `PD-FIX-RECOVERY-002` through `PD-FIX-RECOVERY-005`, emergency Profile lifecycle.
- Root cause: Profile Management loaded identity, all Profile Accounts and session state in one
  blocking request group. A malformed imported Account lifecycle value made the Accounts request
  return 500, preventing even identity-only Archive and Delete controls from mounting.
- Prevention: the dedicated Fund Manager import-recovery route owns an emergency Active → Archived
  → permanent-delete path. Its server operations read only Profile identity/lifecycle metadata and
  reuse the database-owned Profile cascade; they must never hydrate Account or reporting response
  models. Permanent deletion retains Archived-state and exact-name confirmation requirements.
- Regression tests: `apps/api/tests/test_profiles.py` persists a deliberately invalid synthetic
  Account lifecycle and proves recovery archive/delete still work while Account hydration returns
  500; `tests/e2e/import-recovery-route.spec.ts` proves no Profile Management, Account or reporting
  requests occur and verifies confirmation, pending, theme and reduced-viewport behaviour.

## 2026-09-03: Recovery evidence was nested inside a broken tracker route

- Area: `PD-FIX-RECOVERY-001`, Import/Export recovery diagnostics.
- Root cause: the read-only recovery component was reachable only through the Profile Settings
  tracker module, so a recovery workflow had no direct route independent of the failed tracker
  surfaces it was intended to diagnose.
- Prevention: rollback-safety evidence has a dedicated Fund Manager route under
  `/fund-manager/import-recovery/:profileId`. It may request only the recovery-metadata endpoint;
  it must not hydrate Accounts or call tracker-summary, Sportsbook, Dashboard, or Reports.
- Regression test: `tests/e2e/import-recovery-route.spec.ts` loads the direct route while mocked
  Account and tracker-summary failures remain unavailable, and asserts neither is requested.

## 2026-09-03: Re-analysis inherited a terminal import execution

- Area: Profile Import/Export history, Import Review and Delete review confirmation.
- Root cause: checksum-compatible analysis intentionally reused its ImportRun, but the workspace
  exposed the prior rolled-back execution as current state. Review deletion also removed the run
  before non-cascading execution/checkpoint/audit children, and its generic response parser labelled
  the resulting constraint error as an analysis failure.
- Prevention: persisted ImportRun status is authoritative; terminal executions attached to a newly
  ready/approved run are attempt history only. Confirmed deletion removes all non-active run metadata
  in one server transaction, uses action-specific errors, and import-start requests use navigation-safe
  delivery before resumable server execution takes over.
- Regression tests: API coverage verifies current/previous execution separation and dependent audit
  deletion; Playwright verifies restored `READY_APPROVED` actions and dedicated delete failure state.

## 2026-09-02: Secondary Profile reporting blocked an empty directory

- Area: Fund Manager Profiles directory and post-delete navigation.
- Root cause: the directory shared one blocking loading flag with full cross-Profile reporting;
  failed reads for a deleted Profile were retried every ten seconds and repeatedly restored the
  combined-reporting loader instead of settling an empty Archived filter.
- Prevention: Profile identity/status is the directory's only critical dataset. Financial
  summaries load locally, collection/entity caches are invalidated before deterministic
  post-delete navigation, and deleted-entity `404` failures are never retried.
- Regression test: `tests/e2e/profile-lifecycle-routing.spec.ts` verifies zero Archived results,
  immediate directory interaction, local reporting placeholders and no deleted-Profile retries.

## 2026-09-02: Route progress left the previous page interactive

- Area: authenticated application shell and all internal route transitions.
- Root cause: the shared progress line observed navigation but did not own an interaction lock, so
  old-page controls could issue repeated pushes while the destination was resolving.
- Prevention: route transition progress synchronously marks the previous shell `inert` and
  `aria-busy`, suppresses repeated navigation, and releases on destination resolution or failure.
  Critical destination data continues to use the established in-page loader.
- Regression test: `tests/e2e/profile-lifecycle-routing.spec.ts` verifies the shared route lock,
  progress state and release behavior.

## 2026-09-02: Browser focus was treated as authenticated activity

- Area: Fund Manager inactivity/session guard.
- Root cause: `focus` shared the meaningful-activity handler with keyboard/pointer input, allowing a
  resumed browser to attempt an activity extension instead of first reading server authority.
- Prevention: focus, pageshow and visibility resume validate the persisted session without touching
  it. Only visible keyboard, pointer and touch interaction call the throttled activity endpoint;
  polling never updates inactivity.
- Regression tests: API coverage holds a configured session inactive for twelve hours; Playwright
  confirms focus validates without posting activity and keyboard interaction does post activity.

## 2026-09-02: Profile lifecycle action was hidden behind implicit row behavior

- Area: Fund Manager Profiles directory.
- Root cause: the canonical archive action existed in the details drawer, but opening that drawer
  depended on clicking an otherwise action-dense table row with no explicit management label.
- Prevention: Profile rows expose one visible Manage action that opens the canonical details/lifecycle
  drawer. Archive remains a single confirmed action inside that drawer rather than being duplicated.
- Regression test: `tests/e2e/profile-lifecycle-routing.spec.ts` enters the lifecycle through the
  labelled Manage action and confirms archive behavior.

## 2026-09-01: Ledger provider chips bypassed the Profile Account relationship

- Area: Sportsbook, Free Bets, Casino, Extra Places and Profile reporting tables.
- Root cause: the shared ledger identity hook loaded the legacy bookmaker list and resolved only by
  visible text, while Accounts and Import Review used the master Account Catalogue relationship.
- Prevention: normal provider cells load master catalogue metadata and resolve the Profile
  Account's stable `catalogue_id` first; normalized names are legacy fallback only. Always render
  the full canonical brand name through `AccountProviderIdentity`, never the short display name.
- Regression tests: `apps/web/lib/bookmaker-catalogue.test.ts` locks stable-ID precedence and
  normalized fallback; `tests/e2e/profile-opportunity-queue.spec.ts` verifies full-name chip
  rendering and contained table geometry at desktop and reduced widths.

## 2026-08-28: Settings tabs followed content after gaining sticky positioning

- Area: Profile Settings and Fund Manager Settings tab rails.
- Root cause: the shared `profile-settings-tab-list` acquired `position: sticky` and a top-bar
  offset, changing a normal-flow navigation rail into a content-following control.
- Prevention: canonical page tabs remain static in document flow unless a separately approved
  workflow requires sticky navigation. Do not add route-specific position offsets to compensate.
- Test added: `tests/e2e/profile-settings-sections.spec.ts` checks computed static positioning and
  confirms the rail moves with its owning page content during document scroll.

## 2026-08-28: Profile Accounts copied or missed global provider presentation

- Area: Profile Accounts table and Add/Edit Account editor.
- Root cause: Profile-owned rows were rendered from stale account names and bookmaker-only display
  helpers instead of resolving their canonical `catalogue_id` through the Fund Manager Account
  Catalogue. Exchanges and banks therefore lost global brand colours and provider metadata.
- Prevention: Profile rows own operational state only. Resolve canonical name, type, brand colours,
  operator, group and platform from the master catalogue by stable ID, with normalized-name fallback
  only for legacy relationships. Use the shared provider identity component for all provider types.
- Test added: `apps/web/lib/bookmaker-catalogue.test.ts` verifies stable-ID precedence and legacy-name
  fallback; `tests/e2e/ledger-table-controls-parity.spec.ts` verifies catalogue-only selection and
  inherited provider colours after save.

## 2026-08-28: Profile Settings accumulated overlapping ownership tabs

- Area: Profile Settings navigation and profile/future identity controls.
- Root cause: commission, offer lists, Quick Actions and future access concepts were added as peer
  tabs without a durable ownership map.
- Prevention: Profile Settings uses General, Defaults, Preferences, Import/Export, Security and
  Subscriber. Security and Subscriber remain explicit read-only boundaries until authoritative
  authentication/subscriber data exists; do not fabricate state or duplicate Fund Manager authority.
- Test added: `tests/e2e/profile-settings-sections.spec.ts` verifies keyboard navigation, deep links,
  legacy hash mapping and future-boundary stubs.

## 2026-08-28: Settings primary actions drifted into secondary pills and page headers

- Area: Fund Manager Account Catalogue, Tracker Lists, Database, Quick Actions and equivalent
  Profile Settings actions.
- Root cause: semantically equivalent create/manage actions independently used `button-link`,
  `settings-card-action` or `modal-primary-button`, and some rendered in page headers rather than
  the signed-off authority toolbar action slot.
- Prevention: Settings create/manage actions use `modal-primary-button`. Authority-page primary
  actions render below stat cards in the right filter/action group, aligned with Search and filters,
  before pagination. Secondary export/preflight utilities remain secondary.
- Test: `tests/e2e/settings-modal-consistency.spec.ts` compares primary action class, parent slot,
  dimensions, radius and theme styling across all Fund Manager authority tabs; Profile Settings
  coverage checks equivalent Manage/Add controls.

## 2026-08-28: Peer Settings tabs used different panel and table structures

- Area: Fund Manager Account Catalogue, Tracker Lists, Database, Site Settings and Quick Actions.
- Root cause: peer tabs independently selected `content-panel` or `content-subpanel`, used
  route-specific toolbar grids, and placed one authority table inside a management dialog.
- Prevention: peer top-level Settings tabs use `content-panel stack`; authority tables render
  inline with the shared left-search/right-filter toolbar and top/bottom pagination. Modals are for
  add/edit/confirmation only. Nested cards may continue to use `content-subpanel stack`.
- Test: `tests/e2e/settings-modal-consistency.spec.ts` checks panel parity, toolbar geometry,
  inline Quick Actions pagination and bounded editor geometry in desktop and reduced dark views.

## 2026-08-28: Settings dialogs inherited fixed ledger-editor height

- Area: Profile Lists, Profile Quick Actions, Fund Manager Quick Actions and Database dialogs.
- Root cause: compact settings dialogs reused the fixed-height `workflow-editor-modal` shell without
  an adaptive settings-specific height rule; some nested dialogs also omitted the body portal.
- Prevention: viewport settings dialogs portal to `document.body`, use `settings-adaptive-modal`,
  and confine overflow to their body or table viewport. Do not alter signed-off ledger editor size.
- Test: Profile Settings and Fund Manager settings Playwright assert viewport containment, local
  scrolling and that compact dialog height follows its content rather than ledger editor height.

## 2026-08-25: Extra Place payout fraction was treated as a place-count boundary

- Area: Extra Place calculation and settlement editor.
- Root cause: the `1 / x` each-way payout fraction was incorrectly reused to decide paid places,
  making Extra Place settlement classifications implicit and wrong for offers such as "paying 6
  instead of 4".
- Prevention: keep payout fraction, bookmaker-paid places and exchange-paid places as distinct
  fields. Settlement classifications must use the explicit place-count gap only.
- Test: `apps/api/tests/test_each_way_extra_place_calculation.py` verifies fifth/sixth Extra Place
  and seventh Unplaced for a 6-vs-4 offer.

## 2026-07-16: Wide table enlarged modal

- Area: profile spreadsheet import review
- Root cause: the table had a deliberate wide minimum width but its wrapper did not use the
  platform `table-scroll` containment class; the modal also inherited stronger generic minimum
  width rules.
- Prevention: tables in dialogs use a dedicated scroll viewport, every flex/grid ancestor permits
  shrinking with `min-width: 0`, and the dialog has an explicit viewport maximum.
- Test: `tests/e2e/profile-spreadsheet-transfer.spec.ts` asserts dialog geometry and table overflow.

## 2026-07-16: Modal footer actions were hard to reach

- Area: profile spreadsheet import review
- Root cause: scrolling applied to the overall modal rather than a bounded data region.
- Prevention: header/footer remain outside data scroll; action footer is sticky where content can
  exceed the viewport.
- Test: import-review Playwright asserts the primary action remains visible.

## 2026-07-16: Search and Ledger controls diverged

- Area: profile spreadsheet import toolbar
- Root cause: Search used `field-control` while Ledger used a local label/select structure.
- Prevention: equivalent fields in one toolbar use the same field-control primitives and explicit
  shared dimensions.
- Test: Playwright compares computed height, radius, border and background.

## 2026-07-16: Accessible name regressed after shared styling

- Area: profile spreadsheet import search
- Root cause: adopting the shared visible `Search` label reduced the accessible name to a generic
  term.
- Prevention: shared visual primitives must accept a context-specific accessible name, such as
  `Search import review rows`.
- Test: Playwright locates the control by its context-specific accessible name.

## 2026-07-16: Import action appeared available without valid selection

- Area: spreadsheet import confirmation
- Root cause: process preconditions and visual disabled treatment were not enforced together.
- Prevention: derive enabled state from compatible selected-row count, acknowledgement and loading
  state; show a reason when selection is empty.
- Test: Playwright deselects all rows and asserts the action is disabled and explanatory text visible.

## 2026-07-16: Local fix missed equivalent control

- Area: import review toolbar and broader agent workflow
- Root cause: a local Search fix was not followed by an equivalent-control search.
- Prevention: every UI task must search the current component, related routes and shared primitives;
  update siblings or document intentional differences.
- Test: computed-style parity locks Search and Ledger fields together.

## 2026-07-16: UI tests waited for global network silence

- Area: flexible navigation and platform interaction Playwright flows
- Root cause: tests used `networkidle` even though profile routes perform multiple independent
  application fetches and development connections may remain active.
- Prevention: wait for the exact user-visible readiness condition, such as the target row, control,
  dialog or loading state, rather than incidental global network silence.
- Test added: existing navigation/interaction tests now wait for their operative elements.

## 2026-07-16: Profile operations were duplicated across analytics views

- Area: Fund Manager `/profiles` directory and combined analytics tabs
- Root cause: the directory rendered outside the tab panels while Overview and Exposure repeated
  profile-level action and tracker links.
- Prevention: profile management, issue resolution, dashboard/report navigation and the details
  drawer live only in the dedicated `Profiles` tab. Analytics tabs remain read-only and expose only
  data required for their stated reporting purpose.
- Test added: `tests/e2e/cross-profile-reporting.spec.ts` verifies exclusive directory placement,
  action-free Exposure, row/drawer keyboard behaviour and contained reduced-width layout.

## 2026-07-17: Adjacent form controls clipped focus indicators

- Area: Fund Manager Account Catalogue editor.
- Root cause: two-column form controls relied on the generic grid gap and retained intrinsic input
  widths, leaving insufficient room for the platform focus outline at reduced modal widths.
- Prevention: modal form grids must give focus indicators an explicit gutter; grid children and
  controls use `min-width: 0`, `max-width: 100%` and border-box sizing. Semantically paired fields
  must retain stable grid positions when another control is removed.
- Test added: `tests/e2e/fund-manager-account-catalogue.spec.ts` focuses a paired field and asserts
  the complete focus outline remains clear of its neighbouring control.

## 2026-07-19: Opportunity table expanded the browser viewport

- Area: Fund Manager multi-profile opportunity placement dialog.
- Root cause: the placement table's deliberate wide minimum width was not fully constrained by
  every dialog/content ancestor, allowing its min-content width to influence the page.
- Prevention: wide workflow tables use the shared `table-scroll` viewport; the dialog and every
  content ancestor set explicit viewport bounds and permit shrinking with `min-width: 0`.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` asserts dialog bounds, absence of
  page-level horizontal scroll and deliberate table-local horizontal overflow.

## 2026-07-20: Viewport dialog was constrained by page layout

- Area: Fund Manager opportunity-first setup and placement dialog.
- Root cause: the viewport-level dialog rendered inside an animated page subtree instead of the
  established `document.body` portal, so fixed positioning and viewport bounds were unreliable.
- Prevention: compare new dialogs with established platform modal implementations; portal
  viewport-level dialogs and assert all four dialog edges plus header/footer visibility.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` verifies loading and populated dialog
  geometry, local table overflow and page-level containment.

## 2026-07-20: Local action selector overrode destructive styling

- Area: opportunity placement table action column.
- Root cause: a more-specific local icon selector replaced the shared danger colour and surface.
- Prevention: destructive variant styling must be asserted after all local action-grid selectors;
  stable action slots may size controls but must not replace semantic variants.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` compares the trash icon's computed
  colour with the semantic danger token and checks action alignment.

## 2026-07-20: End-to-end account fixtures leaked into daily-use authorities

- Area: Fund Manager opportunity-first bookmaker and exchange selectors.
- Root cause: Playwright created synthetic active accounts in the reused local development database
  without archiving them after the scenario, so test names became valid daily workflow options.
- Prevention: temporary account authorities must be unique, tracked and archived in Playwright
  cleanup. Production selectors use the master catalogue plus explicit profile-owned status;
  unavailable accounts remain visibly disabled and fixture labels must never become authority.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` now cleans temporary accounts and
  opportunity rows after each scenario. The opportunity UI regression uses the active-account
  authority path and verifies calculation/copy-down state independently.

## 2026-07-20: Material Symbol name rendered as text

- Area: Fund Manager opportunity target actions.
- Root cause: markup used a Material Symbol name that was not included in the shared font request's
  `icon_names` allowlist, so the ligature text appeared instead of an icon.
- Prevention: use the shared unfiltered Material Symbols font request in `apps/web/app/layout.tsx`;
  do not reintroduce a brittle icon-name allowlist. Prefer an established platform icon and assert
  that its ligature renders at icon geometry rather than as visible fallback wording.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` asserts the Add Target action renders
  the loaded `group_add` symbol.

## 2026-07-20: Table assist tooltip escaped its cell

- Area: opportunity placement lay-stake suggestion.
- Root cause: an absolutely positioned tooltip rendered above a control inside a horizontally
  scrolling table, so the help surface escaped the table viewport and obscured neighbouring UI.
- Prevention: compact table assistance must expand within its owning input or cell; do not use
  floating help surfaces where the table viewport cannot guarantee containment.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` verifies the expanded suggested-lay
  action remains inside the lay-input shell and that no detached tooltip is rendered.

## 2026-07-20: Adjacent heading actions used different geometry

- Area: opportunity placement Add Target and New Opportunity actions.
- Root cause: the icon action gained local flex styling while its text-only sibling retained generic
  compact geometry, producing visibly different padding and vertical alignment.
- Prevention: adjacent equivalent actions must share one explicit geometry class covering height,
  padding, radius, line-height and alignment, regardless of whether one contains an icon.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` compares computed height, padding,
  radius and vertical centres for both actions.

## 2026-07-20: Secondary status text escaped a table control cell

- Area: opportunity placement bookmaker selector.
- Root cause: a warning string was rendered as a second inline child after a full-width select,
  causing the warning to spill beyond the fixed bookmaker column.
- Prevention: compact table controls must contain all visible state in the control or a bounded
  indicator. Supplementary warning text may remain as an accessible description but must not enter
  the visual row flow when the controlled option already communicates the status.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` uses a warning-state bookmaker and
  verifies its description is visually hidden and its cell has no horizontal overflow.

## 2026-07-20: Applied inline action disappeared and left unusable field geometry

- Area: opportunity placement suggested lay control.
- Root cause: applying the suggestion removed its action while the input retained action-reserved
  padding, truncating the saved lay stake and removing the quick copy path.
- Prevention: stateful inline field actions retain a stable slot and change semantic icon/action
  after application; field padding must reserve only the collapsed action width.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` verifies calculate-to-copy state,
  two-decimal input visibility, clipboard confirmation and reset after strategy change.

## 2026-07-20: Ledger toolbar actions diverged across routes

- Area: sportsbook, free-bet, casino-offer and cash-adjustment ledger toolbars.
- Root cause: each ledger owned separate add/filter markup, allowing action wording, ordering and
  geometry to drift; a later regression used a weak mixed success surface and did not explicitly
  centre the filter icon within its circular control.
- Prevention: every current and future ledger uses `LedgerAddRowButton`, keeps search first, the
  add action second and the filter as the rightmost control. The add action is a green `Add Row`
  pill with a context-specific accessible name; the filter is a smaller proportional icon control
  with its Material filter icon centred by explicit flex geometry.
- Test added: `tests/e2e/ledger-table-controls-parity.spec.ts` verifies icon rendering, add/filter
  order, visible `Add Row` wording, positive action colour, centred filter icon geometry and
  proportional target geometry across all current ledgers.

## 2026-07-26: Shared select padding clipped arrows and focus affordances

- Area: ledger editor and modal form fields.
- Root cause: shared select controls used the same right padding as text inputs, leaving native
  dropdown arrows crowded against text and focus rings on dense modal fields.
- Prevention: platform `field-control select` reserves extra inline-end padding; dense grids must
  opt into smaller tracks without overriding control internals.
- Test added: existing ledger and toolbar parity tests cover the shared field-control path; add a
  focused computed-style test if a future select-specific primitive is introduced.

## 2026-07-27: Dirty route guard and ledger delete used browser confirmation

- Area: ledger add/edit flows, top-bar profile switching and ledger row deletion.
- Root cause: dirty-state navigation relied on `window.confirm`, which escaped Plum Duff styling,
  could not meet the app's dialog/focus contract, and made route guards and destructive actions
  visually inconsistent with other Material-aligned confirmations.
- Prevention: dirty in-app navigation and destructive row deletion use the shared confirmation
  controller rendered by `AppChrome`; browser confirmation is allowed only for the unavoidable
  `beforeunload` path or as a fallback before the app-level controller mounts.
- Test added: `tests/e2e/platform-interaction-readiness.spec.ts` verifies unchanged navigation is
  silent, dirty navigation opens the bounded in-app prompt, Escape keeps editing, discard continues
  to the requested route, and row deletion opens an in-app destructive confirmation without a native
  browser dialog.

## 2026-08-06: Ledger editor tab and footer controls drifted

- Area: sportsbook tabbed add/edit modal.
- Root cause: the footer navigation used a different content gutter from the sticky header
  navigation, and helper-pill field rows did not reserve a consistent under-control row.
- Prevention: tabbed ledger editor headers, sticky tabs and footer navigation share explicit slots;
  controls with helper pills reserve helper-row space; collapsed advisory panels use compact
  indicators instead of leaking full chip rows.
- Test added: `tests/e2e/sportsbook-editor-modal.spec.ts` asserts top/bottom tab navigation
  alignment and sticky tab visibility after editor scroll.

## 2026-08-08: Ledger editor footer actions became dual-purpose

- Area: sportsbook, free-bet and casino-offer add/edit modals.
- Root cause: settled-row footer buttons changed meaning between Edit, Save, Save Edits and Close,
  which made row locking unclear and caused edit actions to behave like close/save actions.
- Prevention: ledger modal footer buttons must stay single-purpose. Settled read-only rows show
  Close in the footer and expose Edit through a local section/header lock action. Editable rows
  show Save, Delete where applicable and Revert. Apply this pattern to every current and future
  bet-ledger modal when changing shared editor behaviour.
- Test added: `tests/e2e/sportsbook-editor-modal.spec.ts` verifies the sportsbook settled footer
  uses Edit -> Save Edits without the legacy header action, and
  `tests/e2e/ledger-editor-modal-parity.spec.ts` verifies the casino settled editor unlocks from
  the section Edit action without closing the modal.

## 2026-08-15: MVP modal shell excluded from shared parity checks

- Area: sportsbook, free-bet, casino-offer and cash-adjustment add/edit modals.
- Root cause: regression checks covered migrated ledger editors more tightly than Sportsbook, even
  though Sportsbook is the modal/stepper reference implementation. This could allow the baseline
  shell to drift while the migrated ledgers still passed parity checks.
- Prevention: shared modal/stepper tests must include the MVP reference ledger and every migrated
  ledger in the same scenario table. Do not branch tests around Sportsbook unless the difference is
  explicitly intentional and documented.
- Test added: `tests/e2e/ledger-editor-modal-parity.spec.ts` now asserts tab rail and top/bottom
  navigation regions across all current ledgers, including Sportsbook.

## 2026-08-15: Shared chip action targets drifted below minimum size

- Area: ledger editor footer buttons and other shared `review-chip` action pills.
- Root cause: the shared chip primitive used a `2.6rem` minimum height, which rendered below the
  44px touch-target floor in the current browser/font environment.
- Prevention: reusable pill/action primitives must meet the minimum target size themselves. Do not
  patch individual ledger footers when the shared primitive is the source of the geometry.
- Test added: `tests/e2e/ledger-editor-modal-parity.spec.ts` asserts footer action buttons are at
  least 44px high and remain vertically centre-aligned across all current ledger editors.

## 2026-07-20: Fund Manager settings modals diverged

- Area: Common Bet Combos and Tracker Lists in Fund Manager Settings.
- Root cause: each feature reused the oversized generic workflow editor and kept editor actions
  inside a nested body panel instead of sharing one constrained settings-dialog shell.
- Prevention: Fund Manager catalogue/list editors use `fund-manager-settings-modal`, with a fixed
  header/footer, a locally scrolling body, aligned platform fields and no nested editor surface.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` asserts Tracker Lists viewport
  containment, local table structure, fixed footer actions and computed List/Search field parity.

## Entry template

## 2026-08-16: Partial lay was modelled as both strategy and placement state

- Area: sportsbook and free-bet matching calculators.
- Root cause: workbook-compatible `Partial Lay` persisted as a strategy was also presented as a
  user-facing lay mode, while the new calculator UI already needed partial-match controls inside
  Standard, Advanced, Custom and Multi Lay modes.
- Prevention: visible lay modes describe calculator shape only. Partial matching is a placement
  state/control available inside every lay-capable mode. Legacy `Partial Lay` rows load safely as a
  standard single-lay calculator with partial matched stake inferred or enabled.
- Test added: `tests/e2e/sportsbook-editor-modal.spec.ts` asserts the current calculator mode
  branches, and `tests/e2e/ledger-editor-modal-parity.spec.ts` keeps the cross-ledger modal
  structure stable. Legacy partial-lay rows must continue loading through the standard calculator
  path with partial placement represented inside execution controls, not as a top-level lay mode.

## 2026-08-16: Calculator table styling drifted by lay mode

- Area: sportsbook Matching step calculator tables.
- Root cause: the Multi Lay calculator introduced local table header and wrapper styling that
  diverged from the Outplayed-style single-lay calculator surface.
- Prevention: all lay modes use the same calculator table/card surfaces. Mode-specific behaviour
  may change fields, columns and result cards, but not the base table surface, white borders,
  action geometry, financial formatting or header/body background rules.
- Test added: `tests/e2e/sportsbook-multilay-workflow.spec.ts` covers multi-lay table wrapper
  border removal and dark table surface parity; extend this whenever a new lay mode is added.

## 2026-07-21: Nested reminder dialog and duplicate sportsbook saves

- Area: sportsbook editor placement and partial-lay follow-up.
- Root cause: reminder controls opened a second dialog over the existing editor, while row saves had
  no in-flight request guard and legacy primary matched stakes were not hydrated into the visible
  execution-leg list.
- Prevention: editor-owned supporting controls stay inline in their owning section; one row save may
  be in flight at a time; legacy matched-stake columns must render as the first execution leg without
  changing the contract-backed target or financial outputs.
- Test added: `tests/e2e/sportsbook-partial-lay-reminder.spec.ts` asserts one visible dialog, inline
  reminder persistence, one PUT per Save action, legacy first-leg visibility and independent
  partial/full placement action states.

## 2026-07-21: Partial-lay controls overflowed and used a bespoke delete icon

- Area: sportsbook editor partial-lay execution legs.
- Root cause: the global field minimum width was allowed to override the leg grid tracks, while the
  remove action used a locally sized SVG instead of the shared Material destructive icon action.
- Prevention: compact grid descendants explicitly opt into `min-width: 0` and full track width;
  destructive row actions use the shared `table-action-button` geometry and Material `delete`
  symbol.
- Test added: `tests/e2e/sportsbook-partial-lay-reminder.spec.ts` asserts adjacent field geometry,
  canonical destructive target dimensions and the rendered Material symbol.

## 2026-07-20: Settings card actions stretched to panel width

- Area: Fund Manager Tracker Lists and Common Bet Combos settings cards.
- Root cause: generic buttons were direct children of a stacked layout and inherited the stack's
  cross-axis stretch instead of retaining content-width action geometry.
- Prevention: card-level actions use the shared `settings-card-action` class with content width and
  an explicit start alignment; full-width actions require a deliberate workflow reason.
- Test added: `tests/e2e/sportsbook-opportunity-first.spec.ts` compares each manage action width with
  its parent settings section.

## 2026-07-20: Cross-ledger controls and route state diverged

- Area: ledger headers, deep-linked filters, top-bar utilities and opportunity setup.
- Root cause: equivalent controls were changed locally without asserting shared visual order,
  route-state synchronisation, compact icon geometry or loading/date-field parity.
- Prevention: ledgers use `title -> loading -> stat cards -> search/add/filter toolbar`; add-row
  actions use the shared `LedgerAddRowButton`, the filter remains the rightmost toolbar control, URL issue
  filters must synchronise into the controlled filter modal; top-bar utility actions use the
  compact icon primitive; opportunity loading and date/time entry use shared platform components.
- Test added: cross-ledger toolbar geometry, issue-filter modal state, top-bar icon checks,
  route-preserving profile switching and opportunity loading/date/copy behaviour.

## 2026-07-21: Ledger editor focus rings clipped by expanded sections

- Area: sportsbook, free-bet, casino-offer and cash-adjustment editor sections.
- Root cause: the collapsible section animation wrapper retained `overflow: hidden` after
  expansion, clipping the shared three-pixel focus outline at section boundaries.
- Prevention: animation wrappers clip only while collapsed; the shared expanded state restores
  visible overflow and is verified across every ledger editor.
- Test added: `tests/e2e/ledger-editor-modal-parity.spec.ts` asserts visible overflow on expanded
  section content for all current ledger editors.

## 2026-07-27: Editor validation banners and dismiss controls diverged

- Area: ledger editor modal sections and validation banners.
- Root cause: validation banners used local spacing and a generic pill-shaped `icon-button` for the
  dismiss action, producing sharp-looking nested edges, crowded headings and a non-circular
  misaligned close control.
- Prevention: editor validation states use the shared rounded banner treatment and destructive
  icon-button semantics; dismiss actions explicitly own square/circle geometry, zero padding,
  centred Material Symbols and enough spacing from neighbouring borders. Section headings retain
  a minimum hit area and content starts below the header with a consistent gutter. Sticky editor
  headers must start flush with the modal's top edge, use named slots for compact summary, title,
  navigation actions and tabs, and never let an independently sticky tab rail overlap the title,
  summary or Previous/Next controls.
- Test added: `tests/e2e/sportsbook-editor-modal.spec.ts` asserts sportsbook header/footer
  alignment and sticky tab behaviour; `tests/e2e/ledger-editor-modal-parity.spec.ts` asserts
  cross-ledger modal header/footer geometry, local scroll ownership and expanded-section overflow.

## 2026-08-11: Ledger edits left top-bar summary values stale

- Area: profile top-bar summary, ledger save/delete paths and bridge-created rows.
- Root cause: row mutations invalidated local ledger caches, but equivalent ledgers did not all
  dispatch the shared tracker-data update event. App Chrome could therefore keep showing a previous
  selected-range value until focus, interval refresh or full browser reload.
- Prevention: every profile-scoped ledger mutation must call `dispatchTrackerDataUpdated` after a
  successful write/delete. The shared dispatcher invalidates the changed profile ledger cache before
  emitting `TRACKER_DATA_UPDATED_EVENT`, so App Chrome and dashboard consumers reload from fresh row
  data.
- Test added: `apps/web/lib/tracker-data-events.test.ts` asserts ledger-specific and profile-wide
  cache invalidation before the update event is dispatched.

## 2026-08-12: Dashboard period selector stretched into an oversized capsule

- Area: profile and fund-manager dashboard visual cards.
- Root cause: the dashboard shortcut selector had insufficient local geometry constraints, so the
  active pill could stretch vertically and crowd the Portfolio P&L card instead of behaving like a
  bounded Material segmented control.
- Prevention: dashboard segmented controls must define explicit inline/block limits, hide their own
  overflow, centre active pills inside the rail and avoid inheriting stretch from parent chart cards.
  Any dashboard control embedded in a visual card needs a reduced-viewport geometry assertion before
  handoff.
- Test added: `tests/e2e/platform-route-readiness.spec.ts` asserts the dashboard period control
  stays bounded, hides vertical overflow, keeps the active pill centred and preserves page overflow
  safety.

## 2026-08-14: Repeated section action inspection IDs in tabbed editors

- Area: casino-offer tabbed editor settled-row unlock actions.
- Root cause: one reusable section-lock renderer emitted the same `data-pd-id` in every tab, so
  automated inspection and accessibility-focused tests could not target the active section
  deterministically.
- Prevention: repeated actions rendered in multiple editor sections must include the section/tab
  identifier in their stable inspection ID, even when the visible label and behavior are identical.
- Test added: `tests/e2e/ledger-editor-modal-parity.spec.ts` asserts the settlement-specific casino
  unlock action and confirms the locked footer does not expose a conflicting Edit action.

## 2026-08-17: Sticky ledger modal footer clipped action controls

- Area: Sportsbook, Free Bets, Casino Offers and Cash Adjustments add/edit modal footers.
- Root cause: the shared `.workflow-editor-footer` used a negative sticky offset and negative
  bottom margin to fill the modal gutter, which could pull action pills below the visible dialog
  shell when the modal body scrolled.
- Prevention: sticky modal footers must use `bottom: 0`, reserve safe-area/internal padding inside
  the footer, and remain inside the dialog bounds. Do not use negative sticky offsets to hide modal
  gutter seams. Footer controls must sit the same visual distance from the divider above as from
  the modal bottom below.
- Test added: `tests/e2e/ledger-editor-modal-parity.spec.ts` asserts footer/header alignment and
  that the footer bottom remains inside the dialog across current ledger modals, with balanced
  vertical spacing around the footer actions.

## 2026-08-17: Ledger save, revert and close race

- Area: Free Bets add/edit modal, with the same prevention applied to Casino Offers and Cash
  Adjustments.
- Root cause: save requests could remain in flight while Revert, Delete or Close stayed active,
  allowing stale form state to overwrite a just-saved server response and causing conflicting
  status/toast messages.
- Prevention: every ledger editor must use an explicit persistence lock separate from render
  transitions. While persistence is active, Save shows the shared spinner plus `Saving`,
  destructive/navigation actions are disabled, close/backdrop dismissal is blocked, and the saved
  server payload becomes the pristine form state before the modal closes. Equivalent modal write
  actions outside ledgers must use the same visible spinner feedback when a pending state already
  exists.
- Test added: `tests/e2e/ledger-editor-modal-parity.spec.ts` verifies current ledger modal
  structure and settled-row edit behaviour. Manual smoke should verify Free Bets cannot Revert,
  Delete or Close while Save is active and no duplicate modal-open save messages appear.

## 2026-08-23: Quick Add controls inherited conflicting generic field geometry

- Area: Casino Free Spins Quick Add modal.
- Root cause: shared icon-button minimum height made the modal close action oval, generic
  field-control styling reintroduced an inner bordered input inside the currency wrapper, and
  grid stretch made the Offer Name field taller than its adjacent Game field.
- Prevention: modal close controls explicitly reset width, height, minimum size and padding;
  composite financial inputs reset nested generic input geometry after field-control rules; grids
  with chip rows use `align-items: start`; branded bookmaker quick-select chips take the existing
  catalogue foreground/background pair.
- Test added: `tests/e2e/casino-free-spins-quick-add.spec.ts` covers decimal shorthand,
  positive value styling, branded quick selectors and preset selection. Geometry parity remains a
  mandatory computed-style check in the consistency-enforcer skill.

## 2026-08-24: New ledger diverged from signed-off tracker patterns

- Area: Extra Place ledger table, filter workflow and tabbed editor modal.
- Root cause: the new ledger initially introduced a separate table and modal shell instead of
  extending the signed-off ledger primitives, producing clipped footer controls, missing filter
  controls and inconsistent action/value presentation.
- Prevention: a first-class ledger must inherit the canonical modal backdrop, sticky footer,
  tracker-range card, filter-dialog and row-action patterns before feature-specific styling is
  added. Page-local themes may alter semantic back/lay surfaces only; they cannot change action,
  value or modal geometry conventions.
- Test added: `tests/e2e/extra-place-ledger-parity.spec.ts` covers modal viewport/footer bounds,
  tracker range, detail-column control, grouped headers and Extra Place filter dialog behaviour.

## 2026-08-26: Branded controls and floating scroll actions drifted from ledger parity

- Area: Extra Place calculator quick selectors and shared horizontally-scrollable ledger tables.
- Root cause: the calculator fetched a second account catalogue independently of the table, while
  translucent scroll actions exposed underlying cell text.
- Prevention: modal bookmaker controls receive the same profile-owned catalogue instance as the
  table badge; never add a second catalogue fetch for the same ledger. Scroll actions must use a
  near-opaque surface, surrounding surface halo and backdrop blur sufficient to obscure table data.
  Rating display always uses `getMatchRatingPillTone`: `100%+` uses the gold high-rating state and
  `70–99.99%` uses green.
- Test added: `tests/e2e/extra-place-ledger-parity.spec.ts` and
  `apps/web/lib/ledger-calculator.test.ts`.

## 2026-08-27: Ledger scroll arrows followed the table midpoint instead of the visible viewport

- Area: shared `LedgerTableScroll` used by every horizontally-scrollable bet ledger.
- Root cause: absolute arrow controls were positioned at `50%` of the full table wrapper, so a
  long table required vertical scrolling before the controls could be reached.
- Prevention: portal horizontal controls to `document.body` and anchor their vertical centre to
  the visible intersection of the table and browser viewport. Keep disabled edge controls visible
  at reduced opacity whenever horizontal overflow exists. Issue overlays use backdrop blur rather
  than drop shadows so dense data is obscured without changing row geometry.
- Test added: `tests/e2e/extra-place-ledger-parity.spec.ts` checks viewport anchoring and the
  standard pagination footer.

## 2026-08-27: Ledger rows repainted after the page theme changed

- Area: shared bet-ledger rows, particularly dark-mode result-due rows.
- Root cause: table-row transitions continued after the root theme token changed, while the
  dark purple result-due surface was too close to its hover colour.
- Prevention: `ThemeProvider` adds `theme-switching` for the token swap and removes it after two
  animation frames; this disables transitions only during the atomic change. Result-due rows own
  their purple base/hover surface even if incomplete-field chips are also present; the chips and
  left markers preserve data-issue severity. Dark-mode base and hover selectors must have the
  same specificity, otherwise a later dark base rule silently defeats hover. Dark result-due
  tokens must retain a measurable darker-base-to-lighter-hover luminance difference.
- Test added: `tests/e2e/extra-place-ledger-parity.spec.ts` verifies the purple cue, fast row
  feedback, dark hover contrast and zero transition duration during a theme swap.

## 2026-08-28: Page loading overlays escaped into Settings dialogs

- Area: Profile list and Quick Action dialogs; Fund Manager Quick Actions and Database dialogs.
- Root cause: the shared ledger loading indicator is an absolutely positioned page overlay. When
  reused inside a content-sized Settings dialog it anchored outside the intended body, making the
  dialog appear empty or viewport-height. Empty list tables also lacked an explicit compact state.
- Prevention: adaptive Settings dialogs must localise ledger loading indicators as static content,
  keep only their body/table viewport scrollable, and render an explicit compact empty row. Dialog
  geometry tests must cover populated, empty and loading states rather than only checking that a
  dialog is smaller than the browser viewport.
- Test added: `tests/e2e/profile-settings-sections.spec.ts` and
  `tests/e2e/settings-modal-consistency.spec.ts` cover empty-list sizing, CRUD, centred dialogs,
  summary cards and reduced dark-mode geometry.

### YYYY-MM-DD: Short issue name

- Area:
- Root cause:
- Prevention:
- Test added:

## 2026-08-29: Pending founder data appeared as empty or blank content

- Area: Fund Manager Dashboard, Profile Accounts, Founder onboarding and Profile Settings.
- Root cause: client-owned data started from empty arrays, identifiers or blank page shells without
  an explicit initial request state, so hosted latency exposed transient zero values and layout
  pop-in.
- Prevention: asynchronous data surfaces must distinguish loading, empty, error and populated
  states, reuse `LedgerLoadingIndicator` in a stable relative shell and expose `aria-busy`. Do not
  add artificial delays or show zero/empty copy before the request resolves.
- Test added: `tests/e2e/ledger-loading-parity.spec.ts` delays Dashboard and Profile Account data and
  verifies the shared loading state remains visible until resolution.

## 2026-08-29: Default-zero money fields and commission units increased entry errors

- Area: Profile onboarding money and Exchange commission fields.
- Root cause: money parsing and first-focus behaviour were duplicated, while Exchange commission
  exposed the persisted decimal fraction directly and required users to calculate percentages.
- Prevention: use the shared decimal parser and `FinancialTextInput`; select an untouched zero only
  on first focus, retain shorthand decimal entry and format money to two decimals on blur. Display
  commission as a percentage but convert it to the established decimal-fraction API value; blank
  remains absent and explicit zero remains valid.
- Test added: `apps/web/lib/decimal-input.test.ts` and
  `tests/e2e/founder-profile-onboarding.spec.ts` cover shorthand money, zero selection and
  percentage-to-decimal commission conversion.

## 2026-08-29: Shell drawers and native unload prompts competed with platform confirmations

- Area: Profile onboarding and authenticated shell navigation.
- Root cause: the document-level unsaved-change capture handler intercepted drawer links before
  their close handlers ran, then a confirmed full-page navigation reached the still-active native
  `beforeunload` guard.
- Prevention: opening any platform confirmation dispatches the shared shell-close event. A
  confirmed document navigation receives a one-use unload bypass while the platform guard remains
  authoritative; direct browser close/reload continues to use `beforeunload`.
- Test added: `tests/e2e/founder-profile-onboarding.spec.ts` verifies the drawer closes, one platform
  dialog appears and no native dialog follows Discard Changes.

## 2026-08-28: Shell search or navigation bypassed request/runtime constraints

- Area: authenticated application shell, global search and Fund Manager drawer.
- Root cause: server-rendered data calls, Next route protection and FastAPI authorization can run
  in different runtimes; treating one of them as the only gate creates either leaked data or
  authenticated pages that cannot load.
- Prevention: Next validates the signed owner session before protected pages, FastAPI independently
  validates every protected API read/mutation, and server fetches forward only the session cookie.
  Global search remains a server-authorized endpoint and the drawer lists stable global routes
  rather than loading an unbounded Profile submenu. Components using `useSearchParams` in the app
  shell must remain inside a Suspense boundary for production prerendering.
- Test added: `apps/web/proxy.test.ts`, `apps/api/tests/test_auth.py`,
  `tests/e2e/global-search.spec.ts` and `tests/e2e/app-navigation-drawer.spec.ts`.

## 2026-08-28: Public auth pages exposed authenticated shell controls

- Area: login/registration shell and Fund Manager identity access.
- Root cause: the application chrome only hid global search on `/login`, leaving navigation,
  notifications and tracker theme controls visible before authentication; it also had no
  canonical representation of the authenticated principal.
- Prevention: public auth routes render branding plus the global theme toggle only. Authenticated
  routes use one compact identity trigger composed from the canonical menu and semantic-chip
  patterns, with protected account details and logout inside it.
- Test added: `tests/e2e/login-profiles-shell.spec.ts`,
  `tests/e2e/fund-manager-identity-shell.spec.ts` and `apps/web/proxy.test.ts`.

## 2026-09-01: Partial cache hydration exposed stale controls and unavailable reporting

- Area: global Dashboard, Profiles directory and Profile reporting.
- Root cause: one cached Profile could end the critical loading state before all selected Profiles
  and tracker settings resolved. The shared overlay ignored pointer input, and the normal loading
  path retried every ten seconds, duplicating already-running Neon requests.
- Prevention: critical page loading requires complete critical data, keeps controls inert behind a
  pointer-intercepting canonical overlay and ends shell progress only when the critical request set
  settles. Retry polling starts only after a real failure; loading is never rendered as
  `Unavailable`.
- Test added: `tests/e2e/hosted-reliability.spec.ts` covers blocked controls, delayed Profile
  reporting and the restored Profile archive lifecycle.

## 2026-09-02: Persisted toggles and Profile administration gave delayed or conflicting feedback

- Area: My Account security preference, Profile directory actions and Profile summary drawer.
- Root cause: the persisted switch waited for the server response before moving, while Profile
  editing and destructive lifecycle controls accumulated inside a quick-summary drawer with no
  authoritative management destination.
- Prevention: use `PersistedToggle` for immediate optimistic position, busy state, duplicate-click
  prevention and failure rollback. Keep the Profile drawer read-only; route icon-only Manage
  actions to `/profiles/{profileId}/manage`, where Profile forms and Archive/Restore are owned.
  Personal account destinations remain in the authenticated identity menu rather than being
  duplicated as global operational navigation.
- Test added: `tests/e2e/session-security-preference.spec.ts`,
  `tests/e2e/fund-manager-identity-shell.spec.ts`, `tests/e2e/app-navigation-drawer.spec.ts` and
  `tests/e2e/profile-lifecycle-routing.spec.ts` cover the shared toggle, navigation ownership,
  summary drawer and management lifecycle.

## 2026-09-02: Utility layout classes overrode tabs and ineffective gaps joined actions

- Area: Fund Manager Profile Management and Fund Manager Settings.
- Root cause: Profile Management tab panels combined native `hidden` with the grid-based `stack`
  utility, whose authored `display` rule overrode browser hidden styling. The fee action container
  declared `gap` without flex/grid layout, while settings tabs with different document heights
  changed scrollbar geometry and shifted the centred shell.
- Prevention: the canonical tab-panel selector enforces `display: none` for hidden panels; shared
  settings actions establish wrapping flex layout with the action-group spacing token; canonical
  page shells reserve stable scrollbar space and use containing-block width.
- Test added: `tests/e2e/profile-lifecycle-routing.spec.ts` verifies single-panel tab behaviour,
  keyboard navigation and action separation; `tests/e2e/settings-modal-consistency.spec.ts`
  verifies sibling Settings tabs retain the same horizontal shell geometry.
## 2026-09-04: Import tables compressed actions, chips, and stacked cell text

- Area: Profile Import/Export history and Import Review workspace.
- Root cause: import-specific rows used the generic padded `icon-button` directly, reduced table
  cell padding locally, and approximated stacked text spacing with per-child margins. Fixed-width
  columns could then compress status chips below their canonical geometry.
- Prevention: table icon actions use `table-action-row` plus `table-action-button`; primary and
  supporting cell copy uses `table-cell-stack`; `table-chip` is non-shrinking; wide import tables
  retain canonical padding inside their existing local scroll container. Modal and panel spacing
  continue to come from shared shells rather than route-specific margins.
- Test added: `tests/e2e/founder-import-review.spec.ts` checks action geometry, stacked-cell gaps,
  chip minimum height, table containment, modal spacing, and reduced-viewport overflow.

## 2026-09-04: A requested reporting range labelled a stale financial value

- Area: Profile Dashboard Selected Range Performance.
- Root cause: the displayed range and calculated value both remained bound to the last committed
  tracker settings until the save request completed, so a noticeable persistence delay looked like
  an ignored interaction. There was also no synchronous guard against programmatic duplicate
  submissions.
- Prevention: range controls reflect the requested preset immediately, while the committed value
  stays out of both visual and accessibility presentation behind a section-local
  `LedgerLoadingIndicator`. Keep the prior committed settings for rollback, set `aria-busy` only on
  the affected card, disable competing controls, and guard the mutation synchronously before the
  request begins. Never invent percentage progress for an unquantified settings save.
- Test added: `apps/web/lib/tracker-settings-client.test.ts` verifies the single-request persistence
  contract, and `tests/e2e/selected-range-async.spec.ts` covers keyboard submission, local pending
  state, stale-value suppression, duplicate-request rejection, failure rollback, light/dark themes,
  stable geometry, and narrow viewport containment.

## 2026-09-06: Notification clears were replaced by stale state snapshots

- Area: Fund Manager notification centre and history.
- Root cause: notification state PUTs replaced the entire persisted snapshot, local SQLite did not
  persist it, and clients treated failed writes as success. A late mounted consumer or state fetch
  could therefore erase or visually overwrite a clear tombstone.
- Prevention: read/clear state is a durable, user-scoped monotonic merge; only a confirmed server
  response updates the UI; mutation versions prevent older reads from replacing newer state; one
  state mutation runs at a time.
- Test added: focused notification API/client tests, stale/failure Playwright coverage, and the
  isolated `notification-persistence` browser/API acceptance path.

## 2026-09-06: Numeric input filtering hid malformed Sportsbook odds

- Area: Sportsbook editor and calculation preview.
- Root cause: an edit-time character filter refused malformed text while the request model accepted
  unconstrained strings, so a pasted invalid value could leave an older valid value and preview in
  place without an actionable field error.
- Prevention: preserve the complete odds string, validate it at both active UI and request-model
  boundaries, clear/abort stale preview presentation, and keep stricter request rules separate from
  historical response hydration. Money and rate fields require their own later contracts.
- Regression tests: shared `sportsbook-odds-input-v1` fixtures, focused request-boundary tests, and
  the Sportsbook editor malformed-paste Playwright path.

## 2026-09-07: A native select exceeded its filter-grid allocation

- Area: Notification History filters and shared settings filter fields.
- Root cause: the Type select retained its longest option's intrinsic width while its grid field
  shrank, so the select and focus outline extended beneath Status.
- Prevention: table search/select children fill and may shrink within their allocated field, and
  Notification History reuses the signed-off settings toolbar/filter group for canonical gaps and
  breakpoint reflow.
- Regression test: `tests/e2e/notification-history-layout.spec.ts` checks child containment,
  pairwise sibling separation, focus clearance, theme switching, text scaling, breakpoint-adjacent
  widths, narrow layout, and a representative Account Catalogue consumer.
## 2026-09-07: Odometer digit slots compressed financial typography and polluted copied text

- Area: shared `FinancialValue` and bounded quick-select rails.
- Root cause: fixed narrow digit widths and collapsed isolated whitespace changed the original
  accounting-value geometry. Selectable visual 0–9 strips entered clipboard text, timer-only replay
  could leave interrupted motion stale, and a scrollable chip row bounded overflow without limiting
  visible choices.
- Prevention: canonical formatted text owns layout and selection while an absolute, non-selectable
  visual layer owns motion; compare against plain-text geometry in pills, rows, KPIs and sentences.
  Replays cancel prior frames/timers and have a bounded settlement guard. Quick-select rails page at
  most three choices and suppress paging controls when all choices fit.
- Test: `tests/e2e/extra-place-ledger-parity.spec.ts` covers geometry, real selection/clipboard,
  neutral-zero and grouped cascade/replay, rapid restarts, persisted motion-off UI, reduced motion,
  ranking, three/many-choice boundaries, keyboard paging, themes and narrow containment.
## 2026-09-09: Reused control carried Extra Places semantics into Blackjack

- Area: shared calculator segmented controls and Blackjack rule/table composition.
- Root cause: a generic segmented component rendered `extra-place-*` classes, while Blackjack rule
  controls and card selectors retained oversized/box-like composition instead of their own semantics.
- Prevention: shared controls use product-neutral names; true rules use compact M3 Switches, and
  time-critical card entry is verified as a one-click portrait-card selector with distinct dealer and
  player regions. Picker and displayed cards share one responsive size/aspect token, and card-face
  surfaces use theme-specific semantic colours rather than carrying bright paper into dark mode.
  Conditional session/hand money fields stay in an explicit grid above the Dealer/Player table so
  they cannot change card alignment. Card hover/focus chooses one stable tilt until exit; selection
  performs one bounded flip while its callback remains single-fire, with a static reduced-motion path.
- Regression test: `tests/e2e/blackjack-calculator.spec.ts` checks switch geometry, help, card aspect,
  direct rank selection, repeated Hit continuation, recommendation/action prominence and themes.

## 2026-09-09: Calculator help drifted from its trigger and pop-out retained full application chrome

- Area: contextual rule help and standalone calculator pop-out.
- Root cause: a generic tooltip inherited an above-trigger offset without composed-layout evidence,
  while the pop-out reused the ordinary Fund Manager URL and shell.
- Prevention: anchor the shared help surface to its icon in the same positioned wrapper; render
  calculator pop-outs through the authenticated minimal shell rather than CSS-hiding app controls.
- Regression tests: `blackjack-calculator.spec.ts` checks icon/help proximity and
  `calculator-popout.spec.ts` checks auth, state, theme and absence of application chrome.

## 2026-09-09: Collapsed recap reserved a ghost table column and expanded history escaped its owner

- Area: Blackjack Last Hand, Session History and player-card correction.
- Root cause: the collapsed recap was a direct grid child instead of a full-width disclosure, while
  history details retained intrinsic minimum widths and card correction depended only on global Undo.
- Prevention: secondary recaps use the shared full-width disclosure without their own grid track;
  automatic and manual state changes use its height/opacity motion rather than native snapping;
  expanded details wrap in bounded cards; local overlaid card-clear controls dispatch through the
  existing undo/reducer path and invalidate dependent cards/actions without shifting labels.
- Regression test: `tests/e2e/blackjack-calculator.spec.ts` checks disclosure geometry, automatic and
  manual disclosure state, label-anchored dealer/player clearing, visible money-mode financial
  columns, contained history expansion and dependent player-card clearing.

## 2026-09-10: Disclosure state and next-hand actions drifted from their semantic owners

- Area: shared controlled disclosures and Blackjack money-mode next-hand actions.
- Root cause: a controlled disclosure passed React's boolean `inert` attribute as an empty string,
  while next-hand actions lived inside the recap and retained a redundant setup-only Rebet branch.
- Prevention: controlled boolean DOM attributes receive booleans; next-hand actions live in the
  owning Player header, and only actions with distinct user outcomes remain. Expanded financial
  values centre beneath their headings at every supported container width.
- Regression test: focused Blackjack Playwright captures console warnings, verifies Player-header
  action ownership, rejects standalone Rebet, and checks financial heading/value centres plus
  desktop, dual-pane and narrow overflow.

## 2026-09-10: Compact table typography and visible labels corrupted entity/value composition

- Area: calculator conversion review and shared ledger value cells.
- Root cause: the conversion review keyed/select-selected Accounts by their repeatable provider name
  and nested Profile identity outside the established selectable-row hierarchy. Separately, a broad
  table descendant `span` rule overrode odometer digit typography while fixed badge minimums exceeded
  the Casino VALUE cell's usable width.
- Prevention: Account choices retain stable `account_id` identity through selection, Profile name/code
  reuse the stacked selectable-row hierarchy, and compact ledger values use canonical text-owned,
  natural-width geometry with explicit financial-layer typography inheritance.
- Regression tests: calculator conversion Playwright renders and selects two same-brand Accounts
  without a React warning; the shared Casino ledger test covers `£ (3.00)` and `£ 3.00`, selection,
  motion, theme, desktop/half-width containment and typography.

## 2026-09-10: Calculator primitives matched individually but drifted when composed

- Area: paired calculator segments, family presentation controls, repeated selection surfaces and
  family paging.
- Root cause: independent field grids aligned controls only by coincidence; accepted eyebrow/theme
  primitives were bypassed or ledger-local; table backgrounds exposed square outer corners; family
  pages were replaced synchronously and numeric overflow chrome was treated as an action. The first
  shared-row pass reserved fixed-height/trailing tracks, carousel arrows moved pages without changing
  the active calculator, and the clipped viewport did not reserve the global focus halo.
- Prevention: compose paired segments on content-driven shared rows, span each panel only through its
  real content, persist accepted presentation preferences through the established local UI-state
  boundary, round every exposed surface corner, and use a padded sliding viewport whose fixed arrows
  select adjacent ordered families without wrapping. Keep the anchored application ellipsis menu.
- Regression test: `tests/e2e/calculator-ui-parity-pass.spec.ts` checks composed geometry, state
  retention across refresh, panel fit, corner radii, selected/focus containment, adjacent selection,
  disabled boundaries, transition/reduced-motion state, menu anchoring and viewport containment.

## 2026-09-14: Selected modal actions and pending focus differ from empty Add

- Empty Add geometry does not cover Delete/Revert plus navigation in a selected record. At390px
  those groups overlapped. Use shared explicit footer tracks and container-based stacking; assert
  pairwise action rectangles on both empty and selected records, not only viewport containment.
- Disabling the focused Save can lose active-dialog focus. Keep the shared focus lifecycle active
  for focusability changes; nested confirmations own their actual controls and keyboard cycle.
- Matching save errors must be inside the active editor, not on its inert background or another tab.
  Verify held Save, pending Escape, HTTP503 and transport failure, preserved draft and real retry.
- A held reference response must not discard dropdown autosave. Queue the latest draft until
  planning readiness, then retain confirmed actual commission and settlement precedence.
- Focus return captures the original connected opener before dialog cleanup.
- Regression: verify_core_planner_geometry_113.mjs, verify_shared_footer_geometry_113.mjs and
  verify_core_lay_planner_ui_113.mjs; both themes, half-width/narrow and text scaling separately.

## 2026-09-11: Native field intrinsic widths escaped narrow calculator grids

- Area: canonical `.field-control` inputs, selects and textareas at narrow/text-scaled widths.
- Root cause: grid tracks allowed shrinking but native controls retained an intrinsic minimum width;
  the narrow one-column rule also failed to override the more-specific first/last peer placement.
  Field surfaces could therefore escape their segment while paired panels stayed squeezed side by side.
- Prevention: canonical field controls own border-box sizing with `min-width: 0`, `max-width: 100%`
  and `width: 100%`, and narrow placement must explicitly reset both peer selectors; do not patch
  individual calculator fields or hide the overflow.
- Regression test: `calculator-ui-parity-pass.spec.ts` checks every Standard control against its
  workspace at desktop, half-width and 390px with scaled text, both themes and reduced motion.

## 2026-09-17: Archived Profiles leaked into ordinary owner totals

- Area: Fund Manager directory headline and combined Profile reporting picker.
- Root cause: archive state was respected by recent navigation but the reporting selection and
  owner headline still defaulted to every Profile, including retained synthetic financial history.
- Prevention: active navigation and current owner totals use the active Profile set by default;
  archived Profiles remain labelled and deliberately selectable for historical reporting. Archive
  never reverses or deletes settled financial meaning.
- Regression test: `tests/e2e/profile-lifecycle-routing.spec.ts` gives an archived synthetic Profile
  a distinct financial amount, proves it is absent from the active default, then proves explicit
  archived inclusion and `Select active` recovery.

## 2026-09-18: Hidden archived work amplified owner loads and warning volume

- Area: Fund Manager Profiles, Dashboard and Reports.
- Root cause: the browser requested a full reporting bundle for every retained Profile and the API
  repeatedly initialised SQLite plus opened an additional connection for each linked Free Bet.
  The Profiles page also rendered every missing cash observation as a critical inline error.
- Prevention: default owner routes request only active/explicitly visible Profiles; archived data is
  loaded only when deliberately selected. Read paths must not initialise schema per query. Unknown,
  invalid and stale Account money are separate states, and repeated issues use one grouped,
  keyboard-accessible disclosure rather than an unbounded paragraph.
- Regression evidence: `scripts/audit_cp022_owner_stability_116.mjs` measures real authenticated
  owner routes and asserts bounded summary requests, usable rendering, grouped warning semantics,
  responsive containment, keyboard access, both themes and reduced motion. The deterministic
  `cross-profile-load-scope` fixture models few active plus many archived Profiles.

## 2026-09-23: Harmless existing-row edits inherited unrelated workflow validation

- Area: shared ledger editor Save actions.
- Root cause: full-row payloads made unchanged historical Account/calculator state look newly supplied,
  while Cash description clearing defaulted to the financial-correction history operation.
- Prevention: authorise the record/Profile on every request, then validate changed fields and affected
  invariants; retain unchanged historical references and classify note-only history as `edited`.
- Regression evidence: `ledger-notes-editing.spec.ts`, `ledger-notes-editing-cross-ledger.spec.ts`
  and the focused five-ledger API matrix cover browser persistence, keyboard Save, atomic rejection,
  stale refresh, stable identity and unchanged financial projections.

## 2026-09-24: Non-financial drafts invalidated settled previews

- Area: Sportsbook and Free Bet settled editors plus shared expandable editor sections.
- Root cause: the full editable form, including Notes, was used as the calculation-preview identity;
  each keystroke therefore invalidated the confirmed result and queued another preview. The old
  native Advanced Controls disclosure also had no relationship with the editor's scroll owner.
- Prevention: calculation identity contains calculation inputs only. Non-financial drafts keep the
  saved result mounted. Deliberate disclosure expansion uses actual post-transition geometry to
  reveal its beginning in `.workflow-editor-body`, accounting for the sticky footer and reduced
  motion, exactly once per user action.
- Regression evidence: `ledger-notes-editing.spec.ts` checks every keystroke, the former debounce
  interval, no preview/write, stable value/focus/scroll, pointer/keyboard, compact, enlarged text,
  themes and reduced motion. The cross-ledger matrix preserves Save/Discard and unchanged money.


### Required report outputs must not use optional-input zero defaults — 2026-09-24 19:46 BST

CP-044 / PD-FIX-293 / #105: a null Cash deduction was rendered as a complete retained total;
Casino and Extra Places shared the same optional-input parser. Read required authoritative outputs
as unavailable and propagate only to dependent measures. Preserve exact type/date/status membership,
known independent costs/funding and explicit source zero. Keep selected-range values waiting while
settings save, including breakdown/watchlist cells; all-period formal history stays independently
ready. Regressions: `tracker-summary.test.ts` and `reports-financial-display.spec.ts`.

## CP-047: enlarged editor body versus footer

Horizontal containment does not prove a field is usable. At 200% text the workflow header and sticky footer could leave about60px for the body. Preserve the existing outer-modal overflow fallback and enough body height for a whole field. `multi-lay-actual-workflow.spec.ts` now focuses an actual input and asserts its complete rectangle clears the footer in desktop, compact and enlarged layouts.

## CP-047: portal forms retain React event ancestry

A panel rendered through a portal can still bubble submit/click events to its source ledger form or row. An Account confirmation must stop its submit at the Account form; the review backdrop stops row clicks and the shared ModalBoundary contains native Cancel. The Account browser regression asserts zero bet writes, retained Notes draft, topmost Escape and trigger focus return.

CP-047 also fixes the shared workflow body’s implicit grid column: use `minmax(0, 1fr)` so a nested history table cannot enlarge the whole Account panel. Inspect internal scroll bounds as well as page overflow.

## CP-055: Per-ledger review table collapsed vertically

A viewport-bounded flex modal allowed its table viewport to shrink to zero while enlarged header/footer content overlapped. Keep direct review sections non-shrinking and the parent vertically scrollable; use the existing typography-aware static chrome fallback at compact/enlarged container widths. Prove real row selection and backup acknowledgement are reachable, not merely page overflow. Accounts portability browser checks cover both themes and200% text; the shared per-ledger suite protects other consumers.

- CP-056: a copyable value's absolutely positioned live feedback must be anchored
  to that value (`position: relative`). Otherwise feedback for offscreen table
  columns can enlarge the document despite the visible table being scroll-contained.
  Reproduced on the new subscriber statement table; verify populated columns, not
  only the empty state. Existing shared ledger scroll controls remain the reference.

## Local web and API restarts must share the canonical auth environment

Starting the API through the role-bound launcher while starting Next directly from a worktree can
leave the frontend without the session signing secret and owner allowlist. Google callback then
creates a valid API session, but the frontend route guard rejects the cookie before `/auth/session`
is reached. Start both canonical services through role-bound launchers, load the same primary owner
environment, and fail closed before serving 3010 when required auth settings are incomplete. A
present but invalid session must produce the existing owner-facing session-ended message.

Switch controls retain their platform-standard geometry regardless of the width of the containing
settings row. Alignment must be assessed relationally across the complete conceptual group, not
just by centring an individual control's bounding box.

## Selected Range and point-chart state must not fork

Selected Range is a persisted Fund Manager preference. Profile settings and browser storage must
not become competing authorities. Identity-only header refreshes remain loading until the matching
range calculation arrives; an older range response cannot replace a newer loading scope. Point
hover may update a fixed overlay, while record inspection uses a bounded anchored popover so the
chart and card never resize or replay on pointer movement.

## Responsive headers need explicit compositions, not shrinking controls

The full global-search field, Profile summary and action cluster cannot share one row once their
canonical minimum widths no longer fit. Use a wide single-row composition, then move the Profile
selector to its own row and collapse search to one 44px action before wrapping begins. The compact
action expands a full-width field, focuses it, and Escape returns focus. Do not render the compact
search trigger while the full field is visible. Verify every requested width after layout settles.

## Financial charts must not own empty/error geometry

Selected Range Performance renders an SVG only for a known non-empty series. No-activity and
unavailable states use compact card content with no plotting canvas. Point inspection belongs in a
fixed portal popover; it must not become a child of the chart flow. Keep invisible hit targets
separate from the single visible active marker and preserve the governed, unsmoothed data points.

## Odds quote hierarchy collapses before the seven-column table becomes unreadable

Desktop Oddsmatcher rows use Date, Event, Bet, Back Odds, Lay Odds, Rating and Actions. Provider
identity and external-link action form the quote header; odds and liquidity/eligibility evidence
form its value surface. Do not add a separate liquidity column or repeat Back/Lay inside every
desktop cell. Transform to stacked opportunities before the table's intentional 62rem minimum
would require page-level or primary horizontal navigation.

Keep routine eligibility prose outside the fixed quote-body geometry. Quote blocks reserve their
second level for odds and, for lay quotes, liquidity; only an actual ineligibility/restriction may
add compact adjacent evidence. Percentage-labelled commission fields must reuse `CommissionInput`
so the UI displays percent while persisted/calculator state remains the canonical 0–1 ratio.

## Anchored surfaces must fit their measured viewport placement

Do not give an anchored menu a CSS width that overrides the placement layer's clamped inline width.
That mismatch can move the close control beyond the viewport even when the anchor calculation is
correct. Cap the surface with `min(…, calc(100vw - 2rem))`, use the computed layer width, and verify
both the surface and every dismiss action at the narrowest supported desktop anchor position.

## Filter option walls fork desktop and narrow interaction

Do not render provider or taxonomy options as permanent chip walls inside filter panels. Reuse the
searchable token-combobox over the canonical filter state on desktop and narrow surfaces. A
single-value choice may share the autocomplete but must retain its domain cardinality. After a
single-value selection, keep focus inside the filter surface so Escape can close the parent and
restore the toolbar trigger. Test duplicate prevention, Backspace removal, dependent-option
pruning, per-family Reset and saved-preset token restoration.

## Focus is not permission to open a selector

Opening a parent surface or focusing its first field must not cascade into a nested listbox. Model
searchable selectors with explicit closed, search-results and show-all states. Non-empty typing or
the arrow opens a list; selection, query deletion, token removal and clear-all close it. Escape is
nested-first and restores the corresponding trigger. Native bounded selects remain valid ordinary
single-selects and should not be replaced merely for visual uniformity.

## Manual refresh must not become silent or destructive

An icon-only refresh that keeps the ordinary glyph while work is pending gives no process feedback
and permits duplicate provider calls. Use the shared contained spinner inside the stable action
target, expose `aria-busy`, disable/coalesce repeat activation and retain last-good content. A
background refresh error may mark that content stale; it must not replace valid rows with an
unrelated empty/loading surface.

## Recalculation readiness is not realised-value authority

Historical imported rows can retain a reviewed authoritative final P&L while missing commission or
other raw inputs prevents independent scenario reconstruction. Do not convert the known realised
value to `Unavailable`, and do not promote historical reconstruction metadata to a page-level error.
Operational warnings are for committed/current action. Diagnostic collections must use a counted,
bounded disclosure; never join an unbounded array into prose.

## Native modal overlays can escape their visual top layer

Portalling a tooltip to `document.body` from inside a native `<dialog>` can leave it behind the
dialog or clipped, while locking only `body { overflow: hidden }` can jump to the page top and lose
the owner's position. Portal nested help into the nearest dialog, and use the shared reference-counted
scroll lock to preserve document styles and coordinates. The CP-088 browser receipt verifies an
unclipped liquidity explanation, exact scroll restoration, focus return and a second shared modal
consumer.

## Child controls can overflow an otherwise bounded panel

Do not hide a filter panel's horizontal scrollbar without first constraining its grid, fields and
composite controls. Use border-box sizing, `minmax(0, 1fr)`, shrinking children and inputs bounded
to their cells. Keep genuine option-list vertical scrolling. For desktop dialogs, compact and
reflow content or expand inside the safe viewport before enabling internal body scrolling; short
viewports retain the contained scroll fallback.

## 2026-10-26: Trigger-start popovers and intrinsic status widths drifted from their visual anchors

- Area: Oddsmatcher quote status rows and anchored filter/saved-filter surfaces.
- Root cause: the status slot did not own the quote block's governed width, while every overlay used
  trigger-start positioning even for right-edge actions.
- Prevention: quote status content centres inside the same governed quote width; anchored overlays
  support start/end alignment and clamp to a 16px viewport inset on open, scroll and resize.
- Regression test: `tests/e2e/oddsmatcher-cp091.spec.ts` covers known/unavailable status centring,
  1440–430px overlay containment, page overflow, Escape and focus restoration.

## 2026-10-27: Local calculator controls obscured shared semantics

- Area: Oddsmatcher Bet Summary settings, quote-update defaults and Advanced lay range.
- Root cause: a nested settings modal, static Bet Type surface and outcome-target endpoints were
  composed locally instead of reusing the settings, anchored-surface, select and directional-range
  authorities.
- Prevention: persistent defaults live in Fund Manager Settings; nested settings use the shared
  anchored overlay; field labels omit the selected format; the Normal/Qualifying calculation
  authority applies the Oddsmatcher specification's 2% Underlay/Overlay bias around rounded
  Standard and guarantees `Underlay < Standard < Overlay` before presentation. Workbook-backed
  Free Bet factors are a separate authority.
- Regression test: `tests/e2e/oddsmatcher-cp094.spec.ts` covers settings persistence, replay safety,
  nested Escape, Advanced hierarchy, directional references and 1440/430px containment.

## High-frequency calculator edits must refresh in the background

Once a calculator has a usable authoritative preview, slider movement, named strategy changes and
ordinary field edits keep that preview visible while a short debounced replacement request runs.
Abort obsolete requests and accept only the latest response. Do not reuse route/ledger blocking
overlays for this high-frequency path, move focus, dim the modal or repeatedly announce progress.
Calculation-dependent mutations may remain unavailable until the latest authoritative response;
unrelated controls remain interactive. Initial load may use the established blocking state when no
usable preview exists.

## Relational alignment and local approximations

- Do not call an individual value centred when an adjacent action shifts the conceptual group away
  from its label or supporting value. Measure the shared axis and place secondary actions in an
  independent or balanced slot.
- Do not reproduce an established platform information hierarchy with feature-local tables or
  cards. Reuse or minimally generalise the signed-off shared component and cover its existing users
  with focused regression evidence.

## Cached financial sources can masquerade as a completed current read

Do not initialise a range/Profile financial summary as ready from a module-level response cache.
A missing historical value can poison an ordinary numeric reduction, while a cached pre-mutation
summary can briefly replay that failure after login. Keep loading active until the current
no-store request resolves, key readiness to the exact request identity, and abort or ignore
superseded responses. Operational partial aggregates preserve known values and count unknown
rows; formal reports retain their stricter completeness contract.

## Long editors must have one scroll owner and retain provider identity

Do not place an independently scrolling form inside an already scrolling modal body. Lock the page,
make the modal body the sole vertical scroll owner, and use the established sticky section
navigation for long editors. Provider colours and type identity come from the master catalogue and
must remain visible in the editor header as well as the table; never recreate provider colours in a
feature-local component.

## New-betting selectors must combine Account and provider authority

Do not infer new-activity eligibility from a Profile Account row alone. New betting selectors and
writes must also require provider-catalogue status `Active`, lifecycle `ACTIVE`, and explicit
new-activity eligibility. Retired and unlisted providers remain available only for historical
display/editing; successor metadata never rewrites or auto-selects a replacement provider.

## Daily-use state and hierarchy rules

- A control's visibility depends only on information genuinely required to use that control, not
  unrelated form completion. Validate missing lifecycle requirements at the governed transition.
- Status belongs in the dedicated status presentation rather than being duplicated under entity
  identity.
- Large diagnostic collections are aggregated and progressively disclosed, never repeated inline.
- Empty data surfaces collapse to useful empty states rather than retaining large chart or table
  geometry.
- Save actions produce success, explicit validation or an actionable failure; they never appear to
  do nothing, and failed saves preserve the owner's edits.

## Shared management tabs must own their actual V2 geometry

The older V2 `.profile-settings-tab-list` rule forced a single scrolling line and square-ended tabs over the shared management presentation. Exclude the canonical `data-pd-management-tabs` component from that legacy rule. Check computed wrapping, pill radius and horizontal containment in its real Settings/Profile contexts at 900px, 390px and actual Chromium 200% zoom. The focused regression is `tests/e2e/cp117-management-adoption.spec.ts`.

## Pinned table cells must retain their positioning rule

A later generic `td[tabindex]{position:relative}` rule can override a sticky Actions cell while its
header stays pinned. Keep relative positioning on editable data cells only; compare the pinned
header/body right edges and action target bounds after horizontal scroll. The shared Design Lab
regression is `tests/e2e/design-lab-sticky-actions.spec.ts`.

## Flagged presentation must scope portalled surfaces and retain text selection

V2 tokens belong to the server-owned root flag, so native-modal portals receive the same neutral surfaces without changing the OFF shell. A shared horizontal pan region must exclude controls, headers/resizers and actual text hit rectangles before capturing a left-button drag; middle-button panning may use ordinary cell text. Require a drag threshold and suppress the release click after a pan. `cp117-continuous-adoption.spec.ts` covers six populated real editors/tables, shared panning, sidebar-width release, mobile containment and source ownership; `cp117-flag-rollback.spec.ts` retains the OFF checks.

## CP-117 native cell-edit adapters — 2026-11-03 / #118

`PD-PR-117A-21–24`: a field-looking-editable allowlist cannot override the owning row's settled/resolved/correction gates. Reuse native read-only and explicit Edit state; hand off settled rows and any legacy draft whose native Save preparation changes unrelated financial/date fields. Do not infer edit authority from successful low-level API validation alone. Failed async Save must release disabled controls and restore focus into the retained draft; disabling the focused Save button otherwise leaves Escape on the document body. The regression path is `cp117-six-ledger.spec.ts` (six native saves/rejections, pending exclusion, correction gates, narrow themes and rollback).

## CP-126 Lab grid and mobile detail parity — #118

Shared scroll wrappers and table surfaces alone do not make a real operational grid match the connected Lab. Legacy `.data-table` cell padding/type rules can win against module styles, and the Lab's first header uses narrower trailing padding. Compare computed cell and header padding, text size and line height for all six ledgers, then test sticky Actions and complete narrow details separately. The labelled view must retain every table display field and an explicit full-table switch; the real editor remains the source for Open Full Record. Focused geometry, mobile-theme and actual 200% zoom checks live in `cp117-visual-adoption.spec.ts`.

## CP-122 V2 presentation — report source detail must stay in flow

The legacy `.dashboard-chart-drilldown` can be fixed-position for its older context. When formal Period P&L reports appear inside the V2 Reports page, keep the record inspector in normal document flow and within the report surface. Check desktop/mobile and both themes with the disclosure open; `cp117-visual-adoption.spec.ts` asserts the integrated source inspector position. Scope the correction to V2 so flag-OFF rollback retains its established layout.

## CP-123 direct Lab adoption needs a shared presentational boundary

Matching a Lab screenshot with new V2-only CSS leaves two sources of truth. Extract the signed-off presentational component and its module styles, then supply synthetic Lab values or governed real values through props. Keep Lab simulation callbacks out of normal commands. `DesignPositionMetrics` and `DesignTodayTaskRow` are shared examples; `cp117-visual-adoption.spec.ts` compares their computed class, padding and responsive geometry across Lab and real V2.

## CP-124 Board detail drawers need their Lab positioning context

The shared Today `boardDrawer` is absolute within the Lab's `boardWithDetail` container. Applying the drawer class without that container positions the detail against the page and lets the sticky app header intercept its Close control. Reuse both classes together and assert a real pointer click on Close at desktop width. At mobile width use the existing `ModalBoundary`, then verify Escape and focus return. `cp117-visual-adoption.spec.ts` covers these paths.

## CP-125 wide real ledgers need a usable narrow cell target

The Lab grid and a real ledger share a table surface, but the real ledger has many more columns and action buttons. At 390px, pinning both edge columns covered a middle editable cell after horizontal scroll. In the real V2 narrow table, allow the first column to scroll, retain the pinned Actions column, and give editable cells enough trailing scroll margin. Verify an actual pointer click, floating editor, Escape/focus return and no page overflow across all six ledgers; viewport containment alone misses the blocked target. `cp117-six-ledger.spec.ts` is the focused regression.

## CP-117 ledger cell feedback must stay at the attempted cell

A review-only double-click formerly left a plain notice below the whole grid, while compact list and grouped Offer details editors could be wider than their selected cells. Use the shared anchored review popover and temporary amber cell treatment in owned and combined grids. Keep the reason, review handoff, Escape/outside focus, horizontal-scroll position and persistent row warnings separate. Scalar/list and grouped Offer details editors match the cell width; the cumulative partial-lay control keeps its separate bounded width. An opened option list may extend to the viewport but must not widen the table or trigger an outside-click Save. `cp117-ledger-cell-feedback.spec.ts` and `cp117-offer-cell-sizing.spec.ts` compare the Lab amendment and actual real-page portal in both themes and at mobile width.

## CP-117 Sportsbook whole-workbench parity requires an ancestor and content comparison

A shared `entry` class did not prevent a native 1180px cap, different root tokens, an extra close button, state glyphs in the five-step rail, a nested form scrollbar or a docked footer. Compare the actual Lab and V2 shell ancestors, inherited tokens, complete field order and financial summary at matching state and viewport. Scope fixes to the Sportsbook page-flow workbench so Free Bet and Casino modal geometry is preserved. The source-backed Outcome Comparison may display different values, but its labels and measures must remain truthful. Production fields or protected actions absent from the approved Lab require a separate amendment decision; visual tests of common wrappers do not close Design Acceptance. `cp117-sportsbook-parity-repair.spec.ts` checks the common geometry, while the private five-stage pairs and PD-FIX-609–613 retain the open content differences.
## Shared Lab controls outside the Lab root — 2026-11-21

Reusing a Lab CSS module class in PD does not carry rules scoped to the `.lab` ancestor. In the Sportsbook Placement disclosure, disabled confirmation buttons looked enabled in PD because the approved preview used `.lab button:disabled`. Keep shared disabled treatment on the exported button classes and compare computed opacity and accessible disabled state in the real workbench and amendment preview. Regression: `cp117-sportsbook-proposals.spec.ts` at 2048px dark, 1440px light and 390px dark.
## CP-117 ledger frame and task banner eligibility — 2026-11-25 / #118

A shared page head can mount `TrackedTasksBanner` before the banner decides to return `null`; its effects still fetch annotations and can show a loading gap on excluded ledger routes. Decide route eligibility before mounting the client banner, including direct workbench and Lab routes. A ledger-specific max width can also compound the page shell's horizontal padding and leave large desktop gutters. Measure the card edges relative to the main area with both sidebar states; leave the workbench width rule separate. `cp117-ledger-presentation.spec.ts` covers the twelve ledger routes, delayed reads and frame geometry.

Shared Lab CSS modules contain hard-coded menu/editor shadows, and portalled option lists inherit root tokens rather than a Lab ancestor. Check actual normal, hover, pressed and pseudo computed styles in the portal mount; keep focus, selected and warning outlines independent. The operations amendment may use a scoped flat variant without changing the frozen Lab reference.

## CP-117 shared page frame, resized editors and selected rows — 2026-11-25 / #118

A ledger-only width rule leaves Position, Today and management pages at the old 1640px cap while ledger cards use the full main area. Measure the shared page shell and breadcrumb content edge on all route families, then set one V2 gutter token on the direct shell. Keep the Sportsbook workbench's deliberate inner content cap separate from that outer frame. A floating editor must use the measured cell width after a column resize; a 400px cap silently breaks the spreadsheet pattern. The legacy resize hit target's negative right offset can sit under the next sticky header and miss pointer drags, so keep its V2 target inside its own header. `cp117-shared-width-warnings.spec.ts` checks the owned/combined frame, Runner/Race group and a scalar resized beyond 400px.

Do not use an `!important` zero border on a shared task row: it suppresses the persistent selected accent after a shadow-removal change. The selected row needs its own semantic border, independent of focus and urgency. `cp117-selected-width.spec.ts` checks Lab and Today selection after focus moves. In a horizontally scrolling preview table, an expanded detail row needs a scrollport-width sticky inner panel; a full-table-width details section clips its actions on mobile. Keep its animation wrapper at zero height when closed and use reduced-motion rules.
## CP-117 Operations warning preview (2026-11-26)

Corrective warning actions in a ledger must carry an explicit Profile/record identity and open the owning full-page Workbench state. Hiding the ledger with CSS while leaving it mounted below the editor leaves duplicate interactive controls. Preserve the originating filters, page, scroll and warning focus on guarded return. The owner subsequently renamed the user-facing recorded-request field **Lay Stake**; distinguish it from recommended/planned stake, matched stake, placement confirmation and matching evidence. Check singular warning counts in visible and accessible copy.

## CP-117 Account aside, footer and record-row paint (2026-12-02)

A Workbench footer wrapper can align while a `details` element's top margin and `summary` intrinsic sizing displace More actions from Cancel and Save. Measure the control rectangles when the disclosure is closed and expanded at desktop and mobile widths. In Account context editing, Enter must apply only the focused money input to the shared draft; Enter on Cancel edit must retain its own action. Escape restores just that field and focus, and ordinary footer Save remains the persistence boundary. A selected-row rule restricted to `td[data-ledger-column]` omits Actions and other non-editable cells; paint direct cells of actual record rows without adding editing metadata to Actions or warning-details rows. `cp117-fix683-685.spec.ts` covers these interactions in owned and combined ledgers.
