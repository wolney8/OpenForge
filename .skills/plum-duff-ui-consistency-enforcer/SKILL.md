---
name: plum-duff-ui-consistency-enforcer
description: Mandatory fail-closed consistency audit for every Plum Duff UI change. Use for pages, routes, dialogs, modals, drawers, tables, rows, forms, controls, stat cards, text, icons, loading states, responsive layouts, Material 3 styling, WCAG behaviour, and any visual or interaction fix before implementation and handoff.
---

# Plum Duff UI Consistency Enforcer

## Authority

This skill is mandatory for every Plum Duff UI change. It supplements, and does not replace:

- `AGENTS.md`
- `docs/agent-contracts/plum-duff-ui-accessibility-contract.md`
- `docs/agent-contracts/plum-duff-ui-implementation-checklist.md`
- `docs/agent-contracts/plum-duff-known-ui-pitfalls.md`
- `.skills/plum-duff-ui-review/SKILL.md`

Do not call UI work ready for smoke testing until this skill's evidence gate is complete.

## 1. Inventory before editing

List the exact affected UI surfaces and their nearest established Plum Duff equivalents. Check all
applicable categories:

- page and route shell;
- modal, dialog, drawer, menu or popover;
- header, body, footer and scroll ownership;
- table, row, column, cell and pagination;
- toolbar, search, filter and action group;
- input, select, checkbox, switch and validation state;
- primary, secondary, icon and destructive actions;
- loading, empty, disabled, success, warning and error states;
- stat card, value display, helper text and headings;
- icon family, icon size, target size, alignment and colour;
- light theme, dark theme, desktop and reduced viewport.

Search shared components and CSS first. Identify one canonical existing implementation for each
pattern. Never use the current broken element as its own reference.

Before editing, assign or preserve an ID for every user-reported item and record the affected area,
request, supplied selector/reference, canonical equivalent and status. No item may disappear when
the batch is reconciled.

## 2. Build a consistency matrix

Before changing markup or CSS, compare the affected control with its canonical equivalent:

| Area | Required comparison |
|---|---|
| Geometry | width, max-width, height, padding, gap, radius and alignment |
| Stacked controls/help | Desktop flex-basis must not become vertical whitespace after row-to-column reflow; opened help must remain inside the viewport |
| Layout | flex/grid behaviour, `min-width: 0`, overflow owner and responsive reflow; reset explicit grid slots when columns collapse and compare the first field row when actions wrap |
| Typography | family, size, weight, line height, case and truncation |
| Colour | semantic token, light/dark contrast, hover, focus, selected and disabled states |
| Actions | variant, target size, icon size, ordering, spacing and destructive treatment |
| Accessibility | semantic role, visible label, accessible name, focus order and keyboard action |
| Process state | enabled, disabled, loading, success, error and cancellation behaviour |
| Financial cards | Read readiness matches the displayed Profile scope; unrelated Archived reads preserve confirmed Active nodes/cycles, and Active failures cannot become partial totals. Pending/failed row or range reads are not zero; assess completeness per metric (known realised P&L does not imply known reference loss; missing required Cash output cannot remove a genuine cost, while unavailable funding must not mask known retained results), invalidate obsolete reads/cache writes when saving a newer period, and verify failed warm refreshes; same-value refresh retains its node/replay cycle; card and table-cell minimums accommodate enlarged accounting values and whole outer badges during motion |

If an intentional difference exists, record the workflow reason before implementation. Otherwise,
use the canonical primitive and computed styling.

## 3. Non-negotiable implementation rules

- Use existing Plum Duff components, classes, tokens and Material Symbols before adding local CSS.
- Reuse approved domain vocabulary from the active ledger/workflow contract. Search equivalent labels, warnings, help, accessible names and tests before changing a financial field name; do not invent shorthand. In Sportsbook, `Lay Stake` is the approved user-facing name of the recorded `requested_lay_stake` field; never display the former `Requested Lay Stake` label. Qualify recommended/planned stake, matched Lay stake, remaining amount, actual placement and confirmation separately. Use grammatical singular/plural counts.
- For connected Lab adoption, compare the entire real route against the equivalent Lab route, including sidebar/header/breadcrumb/page head/primary content order at desktop, side-by-side and mobile widths. An imported child component or matching token is insufficient when legacy wrappers still determine the overall geometry. Assert selector placement, no pre-KPI control or warning panel, and no page overflow; verify flag-OFF shell separately.
- For V2 ledger full-record entry, inspect the actual host as well as its cards: the page-flow Workbench replaces the ledger and owns document scrolling. A legacy modal portal, backdrop, body scroll lock or docked footer cannot pass by importing Lab field classes. Accounts uses its own native sections in the shared presentation; no synthetic betting stages. Verify owned and combined handoffs, deliberate focus on ordinary Add/Edit entry, warning-specific focus, dirty return and flag-OFF geometry separately. Warning return must use Profile/record/warning identity after the ledger remounts, not a detached element; do not focus another row when the corrected row leaves the results. For a selected non-first cell, inspect the complete owning row, including the sticky first cell, after panning and resizing without changing sticky positioning. Protected-cell popovers must use flat Lab actions outside the Lab root.
- For PD-FIX-683 whole-Workbench parity, compare each native editor with the accepted Sportsbook page composition: heading/subtitle outside a centred frame; context, numbered rail, field card, aside and full-frame footer inside it. Assert actual edges, widths, rail-to-card gaps, surfaces, control order and document scroll at matched theme and viewport. A full-width native guidance banner between rail and card, an inherited page `stack` gap or a footer inside the form column is a presentation defect. Native fields and stages stay intact; flag-OFF retains its modal geometry.
- When sharing a Workbench header, keep connected Lab heading/close and dirty-exit behaviour distinct from native V2 page-flow context. Compare scrolled aside position/top at the canonical responsive boundary, including 700–850px, and keep V2-only hidden anchors scoped away from flag-OFF scroll navigation.
- For a V2 page-width change, measure the authenticated main width, page-shell width, both outer gutters, breadcrumb/content alignment and document overflow across representative page families and all owned/combined ledgers. Keep a deliberate form-content cap inside the shared page frame. For compact ledger editors, compare editor width with the actual selected cell after column resize; the editor must not change table geometry. Keep partial-lay sizing separately scoped.
- Chart pointer inspection and keyboard inspection must select the same readable date/value and
  records. Verify intermediate points and drilldown use the headline's governed financial scope;
  a matching final total alone cannot validate the chart. Reuse existing detail/FinancialValue UI.
- Cached headers and open drawers must receive the owning read's failure; identity/cache refreshes cannot restore financial readiness. Preserve independently confirmed measures. Measure canonical glyph bounds as well as the outer financial span during enlarged-text animation, and exercise each named replay group after first display settles.
- Verify intrinsic header/action sizing with root text enlargement separately from320px reflow.
  Labelled targets must wrap/bound their minimum width without shrinking text, hiding controls or
  letting an identity label overflow its shrinking flex target. Record combined stress separately.
- Portal viewport-level dialogs to `document.body` when an ancestor can constrain fixed positioning.
- For horizontally scrolled ledgers, inspect the pinned Actions cell over a tinted issue row. Its final painted surface must be opaque even when the semantic tint token contains alpha; test the real grid after scrolling with adjacent financial text underneath.
- For compact pinned Actions, compare each icon's bounding rectangle with the actual sticky cell. A button can be reported visible while a wider legacy action-group minimum clips it outside the cell. Verify the same boundary in V2 and preserve flag-OFF sizing.
- Filter clear/badge controls retain their existing positioned trigger wrapper. Exercise keyboard entry, trapping, Escape and trigger restoration; keep focus lifecycle in the persistent owner.
- Dialog header and footer remain visible; only the intended body or table viewport scrolls.
- Check every footer action against the actual clipping ancestor, and ensure focused fields remain reachable above actions. A sticky footer may be constrained by its form start; use the established modal scroll ownership and native form association. Distinguish textarea caret visibility from full-field reachability after scrolling. Failed saves release busy state, preserve drafts and show errors inside any active confirmation.
- No dialog child may enlarge the browser viewport or cause page-level horizontal scrolling.
- Icon-only controls use the canonical centred icon-button primitive, an established Material
  Symbol, a context-specific accessible name and the same target dimensions as sibling actions.
  Icon substitution must never alter target geometry.
- A modal close control must be a true square/circle after all shared button rules apply: assert
  computed width equals height, zero internal padding, centred Material Symbol glyph, and no
  inherited minimum size that turns it into an oval.
- Composite monetary inputs must have exactly one visible field surface. Prefix/suffix adornments
  belong inside that surface; generic input borders, radius, padding and backgrounds must be
  explicitly reset so they cannot create a second overlapping control. Size routine money fields
  to their semantic numeric content rather than stretching them like long-form text; verify every
  adornment is fully visible, vertically centred and clear of entered text at supported text scales.
  Complete leading-decimal money shorthand is normalised only on commit; malformed or ambiguous
  text remains visible for validation rather than being partially parsed.
  Unknown/invalid Account money must not become zero or disappear into a complete cash total:
  preserve editable raw text, associate inline validation and propagate included-source
  incompleteness across Account/Profile/authorised combined summaries. Label known subtotals,
  respect excluded Account scope and leave unrelated ledger P&L independently valid.
  Invalid included ledger money likewise propagates an unavailable affected P&L/exposure rather
  than a complete zero subtotal. Inline errors must not alter the field's accessible name;
  retain its explicit visible-name association and attach validation with described-by semantics.
- In a grid, chip-heavy fields must not stretch neighbouring fields vertically. Use `align-items:
  start` and compare every field's input height and top alignment with its adjacent field.
- Quick-select chips must be visibly actionable, preserve semantic financial colour states, and
  use the existing account-brand foreground/background pair when they represent a bookmaker.
- Destructive actions use the shared danger treatment in every state; local selector specificity
  must not override their red border, surface or icon colour.
- Equivalent actions occupy stable slots so rows align when an optional action is absent.
- Table action controls use `table-action-row` and `table-action-button`; do not let the generic
  `icon-button` padding enlarge an icon-only row action. Adjacent row actions keep the shared
  action-group gap and contextual tooltip/accessibility text.
- Stacked table-cell primary and supporting text uses the shared `table-cell-stack` gap and line
  height. Do not simulate that hierarchy with arbitrary child margins or remove the table's
  required cell padding to make content fit.
- Status chips retain the shared minimum height and internal padding and may not shrink inside a
  flex/grid/table column. Widen or locally scroll the table rather than compressing chip geometry.
- Modal body/footer spacing comes from the canonical modal shell and spacing tokens. Page and
  panel edges use the shared content shells; one-off margins are prohibited where those layout
  primitives already express the relationship.
- Loading states show only controls that intentionally remain available. Do not leave duplicate or
  misleading close/actions visible.
- Every asynchronous data surface must distinguish `loading`, `empty`, `error` and `populated`
  states. Pending data must never render as an authoritative zero value or empty dataset. Follow
  the canonical loading hierarchy: meaningful application route/data transitions use the thin
  shell progress line directly beneath the authenticated header; structured content uses
  `LedgerLoadingIndicator` or a layout-preserving skeleton inside its stable shell; a small
  isolated action uses the canonical button spinner; empty and error states remain semantically
  distinct. Never add an artificial delay. Verify light/dark and reduced-motion behaviour.
- A successful zero-row filter is a settled `empty` state and must never wait for unrelated
  financial/reporting requests. Directory identity and lifecycle rows render once their own
  request settles; secondary summaries use local loading placeholders. Deletion must invalidate
  the entity and collection caches, cancel or ignore stale entity reads, and settle navigation on
  a deterministic filter state. A deleted-entity `404` is terminal and must not enter a retry loop.
- Route/page critical loading must retain `aria-busy` until every query required to make the page
  usable has settled. Its canonical overlay intercepts pointer input and the underlying controls
  are `inert`; stale controls must never remain clickable through a translucent loader. Secondary
  sections use local layout-preserving loading, while background refresh keeps usable content and
  uses only subtle progress. `Unavailable`, `Empty`, `Loading` and `Error` are distinct states.
- Text, stat cards and helper copy must earn their space. Remove duplicated or non-actionable noise.
  High-frequency calculator fields use the shared label hierarchy and put optional routine guidance
  in the contextual accessible help primitive; validation and essential safety meaning stay inline.
- Calculator reference choices use plain compact summary cards, never the Outcomes chevron/table
  treatment. Advanced Standard order is Underlay, Standard, Overlay, then full-width Custom with its
  input/Copy/slider, then Outcomes. Cards have aligned label/value columns, contextual help, no
  `Total`, no permanent preamble and no unnecessary Apply action. Outcomes alone owns chevrons and
  Bookmaker/Exchange/reward/Total columns. Apply the rule to standalone, pop-out and ledger consumers.
- Equivalent top-level Settings tabs use `content-panel stack`. Use `content-subpanel stack` only
  for a genuinely nested card, inset section or secondary surface; do not use it to create a
  visually smaller peer tab.
- Settings authority data follows the signed-off inline table pattern: contextual search occupies
  the left half, filters/actions occupy the right, and shared pagination appears above and below
  the table. Reserve modal surfaces for add/edit/confirmation rather than duplicating the full
  authority table in a dialog.
- In Fund Manager and Profile Settings only, equivalent positive create/manage controls use
  `modal-primary-button`. Authority-page primary actions sit in the right filter/action group below
  stat cards, aligned with Search and filters, before pagination. Secondary utilities remain
  visually secondary.
- Standard Search controls use the canonical `table-search-field` surface and signed-off toolbar
  input height. Use a practical 13.75rem minimum and a responsive width up to 30rem where layout
  permits; do not create route-specific search heights or undersized search pills.
- Workbook migration is Profile-scoped and reuses the Profile Import/Export surface. Upload uses
  the canonical file/field controls and primary analysis action; review reuses ledger table,
  filters, loadouts, pagination, financial/provider chips and confirmation patterns. A missing run
  is an actionable empty state, never a local-filesystem error. Do not add a permanent global
  Import Review navigation item or expose raw uploaded files through UI URLs.
- Long loadout or review-chip sets must remain inside a bounded horizontal rail with the established
  scroll/arrow treatment. Every action must remain keyboard reachable; never clip chips at the
  viewport edge or allow the rail to create page-level horizontal overflow.
- Quick-select rails show at most three choices per page. Hide paging controls for zero to three
  choices; for four or more, expose working previous/next boundaries while the authoritative select
  retains every choice. Verify long-label truncation and focus in both themes and narrow layouts.
- A new standalone calculator family must identify and reuse or extract the nearest same-family
  ledger calculator/workflow presentation before creating UI. Generic component reuse alone does
  not establish calculator parity.
- Side-by-side calculator segments align their canonical eyebrows, corresponding labels, controls
  and validation/help slots through explicit shared rows; independently correct components do not
  establish composed parity. Shared rows remain content-driven: shorter segments do not inherit
  empty trailing tracks merely to equalise panel bottoms. Existing presentation schemes use the
  stable shared header action slot and restore their established browser-local UI preference.
- Alignment is relational, not merely local. Labels, values, actions and supporting information
  that form one conceptual group share an intentional visual axis. Secondary actions occupy a
  balanced or independent slot and must not distort the primary content's perceived alignment.
- When an established platform component already solves the same information hierarchy, reuse or
  minimally generalise it instead of creating a feature-local approximation.
- Calculator section titles and contextual help use the shared heading primitive. The help action
  stays immediately beside its title in one non-wrapping heading row at desktop, half-width and
  ordinary narrow widths; never place it in an accidental second row. Same-level calculator
  sections share one outer content grid and matching left/right edges even when their internal
  field/table columns differ. Bookmaker/back and exchange/lay accents come only from the paired
  semantic tokens; a page-local border colour on one side is prohibited.
- Repeated calculator selection surfaces round every exposed outer corner. Calculator-family paging
  uses a clipped reduced-motion-aware slide, visible disabled boundary arrows and an anchored
  ellipsis menu rather than numeric overflow chrome. The viewport reserves the shared focus/selected
  halo, and arrow actions select the adjacent ordered family rather than moving an unselected page.
- All calculator scenario results use the shared Outcomes presentation primitive. Family-specific
  generic result tables are not permitted where contracted scenario outcomes exist.
- Use a Switch only for genuine binary on/off state. Mutually exclusive named modes use the
  canonical segmented control.
- Time-critical rank-only selectors use one direct, single-action control per authoritative value;
  decorative variants must not multiply choices, enter domain state or increase interaction depth.
- Shared selectable-card motion chooses one restrained tilt direction when hover/focus begins and
  holds it until exit; selection may flip once without delaying or duplicating the domain callback.
  Reduced motion removes lift, tilt and flip while preserving selection and focus treatment.
- Session and hand financial controls that would disturb a primary table/card composition belong in
  an explicit semantic grid above that content. Conditional rows must not change the alignment or
  dimensions of the primary content beneath them.
- Secondary provenance that does not alter a calculator result belongs in the shared disclosure
  pattern. Keep independent business provenance explicit; never infer funding/activity source from
  a delivery-mode field.
- High-frequency dual-pane tools respond to their containing surface, not only the browser viewport;
  cards, actions and controls reflow without page overflow at half-window widths and text scaling.
- Operational disclosures use the shared semantic details/summary pattern. When open state is
  session-local, normal refresh may retain it but authoritative logout/reset must clear it.
- Status, waiting, completion and action content that belongs on separate rows uses structural
  blocks; incidental inline wrapping is not an accepted responsive layout mechanism.
- React boolean DOM attributes use boolean values (or are omitted), never string/empty-string
  shims. Rendered UI checks must treat framework console warnings as a failed handoff gate.
- Compact undo controls use the shared centred icon-button target and a consistent inner glyph
  surface; context-specific placement must not resize the target, shift its label or overlap content.
  Hover/focus feedback changes surface, elevation or colour without translate/scale/position motion.
- Expandable data rows place the disclosure control inside the primary semantic cell rather than
  reserving a blank expander column. Flexible text columns receive remaining width without clipping;
  constrained layouts stack whole records or contain scrolling without causing page overflow.
- Panels that reveal different-height operational states retain one wrapper and animate controlled
  layout height plus content opacity/position; do not swap outer panels in a way that jolts siblings.
  Reduced motion settles immediately.
- Undoing or clearing an entry in a fixed minimum workflow must preserve the required empty slot
  skeleton; dependent values may clear, but the next required control must remain available.
- A shared visual primitive representing the same semantic object in picker and display contexts uses
  one aspect/size token at each responsive state; composed layouts must not quietly shrink one context.
- Theme-aware illustrative controls use semantic surfaces and foregrounds for each theme; a light-mode
  paper or panel surface must not become an unreviewed glare source in dark mode.
- Help affordances use the canonical icon and keep their tooltip/popover anchored beside the trigger
  through scrolling and responsive reflow; theme contrast and focus are verified on the composed UI.
- Calculator pop-outs use the authenticated minimal shell rather than hiding full application chrome
  with route CSS; retain only calculator-local controls and the theme control.
- Animated financial digits must inherit the static value's typography, line height and baseline;
  compare animated and plain geometry. Keep currency spaces and punctuation at their natural width.
  Compact table cells must not apply generic descendant typography to `FinancialValue` digit,
  punctuation or canonical-text layers; the value owns a natural, non-squashed inline width inside
  the table's bounded scroll viewport.
- Primary entity names and secondary identity codes use the shared stacked-cell/selectable-row
  hierarchy or an explicit separator. Never concatenate them through incidental inline layout;
  the owning control's accessible name includes both identities.
- React collection keys use stable entity identity such as runtime, Account or catalogue ID. Visible
  names and provider brands are not keys where duplicates are valid; do not deduplicate real entities
  to conceal a key collision.
- The canonical application shell uses three stable regions: brand/navigation trigger, global
  search, and account/theme/notification actions. At reduced widths these regions reflow without
  changing control semantics, hiding the search, or creating page-level horizontal overflow.
- The global drawer contains stable Fund Manager destinations and must never render an unbounded
  Profile roster. It may expose a bounded maximum of three browser-recent Profiles plus `View all`
  and `Add Profile`; full discovery and management remain in the searchable Profiles surface.
  Recent links always open the canonical Profile Dashboard and archived Profiles are excluded.
- Global search reuses `table-search-field`, provides grouped loading/empty/error states and
  keyboard navigation, and receives only server-authorized results. Never build an unprotected
  client-side index of Profile or account data.
- Public authentication routes render without the authenticated application top bar. They retain
  canonical centred branding and the locally stored theme, defaulting to dark when no preference
  exists. The authenticated shell represents the current principal with one
  compact identity trigger built from the existing menu, avatar and semantic-chip patterns; its
  account and logout actions must not become a separate auth-specific navigation system.
- Canonical page and Settings tab navigation remains in the established static document-flow
  location. It must not become content-following, newly sticky/fixed/floating, or independently
  scrolling unless the approved feature explicitly requires that behaviour. Reuse the shared tab
  rail and verify its computed position plus scroll geometry rather than patching route-specific
  offsets.
- Canonical loading follows one hierarchy. A route transition uses the shell progress bar and makes
  the previous page/navigation inert until the destination route resolves. A critical page load
  uses the blocking, layout-preserving page loader until required queries settle. A section load
  uses only its local skeleton/loader. A background refresh remains non-blocking and uses subtle
  status only. Do not show competing indicators for the same scope.
- Route transitions reject repeated navigation while active. The previous page uses `inert` and
  `aria-busy`; the initiating navigation control exposes a disabled state. Loading, empty,
  unavailable and error remain separate states and must never be inferred from absent pending data.
- Do not fix one instance without searching the current route, sibling routes and shared primitive.
- Every mutation control uses the canonical pending-action contract: disable the initiating and
  competing controls before issuing the request, show the existing button spinner with a concise
  action label, reject duplicate submissions in code as well as visually, preserve the editor or
  confirmation state until the response is known, and restore controls on failure. Confirmed
  deletes remove or refresh the affected row immediately; a second click must never produce a
  follow-up `not found` error.
- Persisted toggles use the canonical optimistic async-toggle contract. Move the switch to the
  requested position immediately, mark it `aria-busy`, disable repeat interaction and show the
  compact inline spinner until the server responds. Keep the requested state on success; on
  failure restore the previous state and use canonical error feedback. Never leave a persisted
  switch visually unchanged while an accepted user action is saving.
- Adjacent interactive controls use the shared action-group layout and spacing token. The group
  must establish flex/grid layout, preserve the canonical gap, and wrap cleanly at reduced widths;
  a `gap` declaration on a normal block container is not sufficient. Do not add per-button margins.
- Tab panels must honour their native `hidden` state even when composed with grid/flex utility
  classes. Only the selected panel renders in the content area; click, URL state and arrow/Home/End
  keyboard navigation remain synchronized with the canonical tab rail.
- Canonical centred page shells reserve stable scrollbar geometry and derive width from their
  containing block. Switching between short and long sibling tabs must not horizontally shift the
  page header, tab rail or rounded content panel.
- The Profile directory drawer is a read-only summary and quick-navigation surface. Profile
  identity, fees, access administration and destructive lifecycle actions belong to the canonical
  Profile Management route; do not duplicate editable management forms or Archive/Restore in the
  summary drawer.
- Operational destinations remain in the global navigation drawer. Personal destinations such as
  My Account, Settings, Notifications and Logout belong to the authenticated identity menu; do not
  render them as competing primary rows in both menus.
- Normal user-facing provider cells resolve the Account Catalogue relationship and render the full
  canonical brand name in the shared branded chip. Short display names are reserved for explicitly
  constrained or token-optimised contexts. Account and record identifiers use bounded,
  ellipsised cells with the full value available through an accessible title or detail action.

## 3a. Retrospective audit boundary

Inventory repeated UI patterns when drift is discovered. Give every mismatch an audit ID,
canonical reference and LOW/MEDIUM/HIGH blast-radius rating. Fix unambiguous LOW-risk drift only;
record MEDIUM/HIGH changes for review and do not use an audit as permission for a platform-wide
redesign. Update the known-pitfalls register and regression coverage for recurring defects.

## 4. Required automated evidence

Add or update focused tests for every changed pattern. Use role/name selectors for behaviour and
`data-pd-id` for geometry/style inspection.

For dialogs and drawers, assert:

- top, bottom, left and right remain inside the viewport;
- header, close control and footer are visible in applicable states;
- body/table scroll is local and page-level horizontal scroll is absent;
- Escape, focus containment and focus return follow the platform contract.

For tables and rows, assert:

- spreadsheet cell selection preserves nested controls/panning and never issues ledger persistence writes; explicit activation reuses the existing editor and restores cell focus. Reveal keyboard focus beside sticky Actions; at fixed-column narrow overflow, maximise and hit-test the visible fragment without shrinking columns/actions.

- header and body columns align;
- pinned columns remain pinned in both header and body after horizontal scroll; their action
  targets stay inside the cell/viewport with an opaque row-aware surface in both themes;
- dense calculator columns reflect semantic content need: provider/text columns must not force
  compact odds/rate columns to the same width, and controls plus focus rings remain contained;
- action slots have matching centres and dimensions;
- copyable calculated stakes use the shared financial-value plus adjacent copy/check affordance;
  do not add an Actions column when Copy is the row's only action;
- optional actions do not shift destructive actions;
- narrow viewports use the intended local scroll or reflow.
- stacked primary/supporting text retains a measurable gap, chips remain at least the canonical
  minimum height, and table cell padding does not collapse below the selected dense/standard
  primitive.

For controls and icons, assert:

- equivalent computed heights, radii, borders, surfaces, typography and focus treatment;
- every input/select stays within its allocated field container; adjacent visible sibling control
  rectangles do not intersect, retain the canonical gap when sharing a row, and reflow without
  covered or clipped focus indicators at breakpoint-adjacent widths;
- peer fields intended to share a row align their labels and control top edges; verify grouping and
  row independence rather than treating absence of overlap or overflow as sufficient alignment;
- destructive controls resolve to the semantic danger colour;
- Material Symbol text renders as an icon, not visible fallback wording;
- accessible names are contextual and unique.

Verify light and dark themes and at least one reduced viewport. Respect `prefers-reduced-motion`.
Screenshots are optional diagnostic evidence, not a substitute for assertions.

## 5. Fail-closed handoff gate

Before handoff, report:

1. affected surfaces reviewed;
2. canonical components/styles used;
3. equivalent instances searched;
4. M3 and WCAG checks completed;
5. geometry, overflow, theme, keyboard and icon checks run;
6. automated tests and results;
7. any manual check still required.

If any applicable item is unverified, state that the UI tranche is incomplete. Do not ask the user
to discover basic consistency, clipping, alignment, icon or overflow defects through smoke testing.

When a repeated defect is found, update `plum-duff-known-ui-pitfalls.md` and add a regression test.

Active editor invariant: delayed persistence acknowledges its submitted snapshot, never later
edits. Gate an actual response while editing and assert UI plus persistence; ordered entry after
awaiting autosave does not establish rapid-edit safety. A sticky footer inside the body grid must
not extend its horizontal scroll extent. Check body scrollLeft and every action rectangle after
focus in equivalent ledger consumers; do not infer keyboard/modal acceptance from geometry alone.

Shared modal invariant: use the canonical native top-layer boundary rather than z-index escalation.
Wait for the mounted active panel before initial focus; contain Tab, preserve nested confirmation
ownership, and restore the connected opener. Async preparation must retain an explicit opener ref.
Verify real pointer hit-testing at half-width, pending Escape, dirty confirmation and return focus;
do not use forced clicks or treat a viewport-contained dialog as proof the page reflows.

Shared calculator composition invariant: Outcomes/reference matrices must bound their grid tracks
to the consumer container, not inherit a wide table minimum. At constrained widths stack complete
labelled scenario values; never hide the overflow or clip a numeric column. Slider bounds and
direction labels must use the slider container's available width, including enlarged rem units.
Assert editor body scrollWidth, paired label/control alignment, complete reference outer edges,
real pointer Save and keyboard slider behaviour on standalone and embedded consumers.

Selected-record modal gate: assert Delete/Revert and navigation action rectangles do not overlap,
not just empty Add geometry. Test focus after Save becomes disabled, nested confirmation Tab/Shift-Tab
on actual controls, associated errors inside the active Matching panel, preserved draft and real retry.
Hold a reference response while editing settlement; assert queued intent and actual commission persist.

- CP-047 reinforcement: enlarged text checks must assert a focused field is fully visible above the sticky footer; horizontal overflow alone can miss an unusably short editor body. Reuse the existing modal overflow fallback.
- CP-047 reinforcement: nested portal workflows need a zero-parent-write assertion. Contain child submit/click/Cancel events while preserving topmost Tab/Escape and return focus.

- CP-048 (2026-09-25 15:26 BST): reference editors must prove rejected-fetch retry and no pending dismissal, plus Edit-mode Tab containment/trigger return and enlarged focused-field/footer geometry. Use confirmed mutation responses independently of list refresh. Shared browser writes must use intercepted fixtures; test actual persistence separately in disposable storage.

- In viewport-bounded import dialogs, assert the internal row viewport has useful height and actually select a row and reach its acknowledgement at compact/enlarged text. Page-level overflow alone cannot detect flex collapse or sticky chrome covering rows.

### Native field-edit adapter gate

For a connected Lab header menu, compare the complete anchored surface and actual row height after fonts load, including long real descriptions at 390 px. Verify five desktop controls, responsive hiding of Help, actual unread badge, real navigation, independent Dark mode and Back/Lay preferences, Escape focus return and flag-OFF header preservation. `cp132-shell-parity.spec.ts` is the focused regression.

For a narrow real ledger using the shared Lab table surface, test an actual pointer click on a middle editable cell after horizontal scroll. Pinned edge columns can cover the cell while the table and page still report no overflow. Retain the Actions column while keeping the first column scrollable if required for the wider real schema; verify focus return in every ledger.

For connected Lab ledger adoption, compare computed header and body cell padding, type size and line height across each real ledger. A shared wrapper can still inherit denser legacy `.data-table` rules. At narrow width and actual 200% browser zoom, prove labelled details and the full horizontally scrollable table can both be reached; include every displayed field and the native full-record action.

For management navigation, verify the actual computed tab wrapping and pill radius in the real Profile detail, Profile Settings and Fund Manager Settings contexts. A later V2 legacy selector can defeat a shared component's CSS module even when its class is present. Check all sections remain reachable at 900px, 390px and actual Chromium 200% zoom, and retain the legacy flag-OFF presentation.

For any floating/inline adapter over an existing full editor, compare its row lock, explicit Edit enablement, specialist correction state and native Save preparation with the full editor before exposing the control. An allowlisted descriptive field is insufficient if the row is read-only or native full-form normalization changes unrelated fields. Verify populated fallback and unchanged financial/source identity. After a rejected async Save, re-enable controls and restore draft focus so Escape/retry still work; never let a disabled focused Save strand keyboard handling on the page body.

For a blocked ledger-cell edit, assert the warning token and restriction appear at the activated cell in the actual owned and combined grid, including portal mount, horizontal scroll and viewport edge. Escape/outside dismissal must clear the temporary tint while persistent row warnings remain. For compact list edits, assert closed editor width against the cell and opened option-list containment, readable labels, nested Escape and no accidental Save. Keep coupled field editors wide enough for their controls. `cp117-ledger-cell-feedback.spec.ts` is the focused regression.

For Lab presentation reused in a real V2 page or portal, mount both contexts with the same control state and compare computed enabled/disabled styling. A `.lab button:disabled` ancestor rule does not apply to the real page even when both use the same CSS module class. Put shared process-state styling on the exported component class and assert its computed opacity, cursor, geometry and accessible disabled state in light/dark and mobile captures. CP-117 Placement uses `cp117-sportsbook-proposals.spec.ts` for this check.
When a reusable button accepts a replacement class, check every consumer's normal, hover, focus and disabled styles. The exported V2 class must not silently depend on a base class that the caller can replace; keep flag-OFF class behaviour separately verified.
For V2 ledger presentation changes, verify banner eligibility before mounting task-loading effects on every owned and combined ledger route and direct workbench entry. Measure the card's left/right gutters inside the main content area at full desktop, split view and mobile, with expanded and collapsed navigation. Inspect actual portalled menu/editor/review shadows in light and dark normal, hover and pressed states, while asserting keyboard focus and amber warning outlines remain visible. Use `cp117-ledger-presentation.spec.ts` as the focused regression.

For sticky first-column ledger rows, compare the first and adjacent cells' computed opaque background on normal, hover, warning and selected rows after horizontal scrolling. The selected row's outer focus edge must remain the same thickness at column one while a separate source warning stripe and active-cell outline stay legible. Source warning labels belong in the expanded shared details row; the collapsed row keeps only its count/icon. Derive each label and highest-severity icon from native predicates, with danger before warning before orange. Value remains aligned money text in V2; Status and its explicit filter carry lifecycle. Flatten shared toolbar fragments with stable nested keys before regrouping controls, and assert a clean console across owned and combined routes. `pd-fix-690-693.spec.ts` covers this regression family.
