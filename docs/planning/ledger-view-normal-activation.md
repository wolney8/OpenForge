# Ledger saved views: isolated candidate and normal activation gate

Status: **implemented and tested with disposable storage; normal activation requires a separate owner decision**. Tracks PD-PR-117A-26 / PD-PR-115D-07 and [#118](https://github.com/wolney8/OpenForge/issues/118). The normal API baseline is `f01e3836b7e84f927615382bb40a6f526dcf8327` on the separate API checkout. The normal owner database and API 8010 are unchanged by this candidate.

## Reviewed source and storage boundary

The narrow API delta consists of `apps/api/src/openforge_api/config.py`, `apps/api/src/openforge_api/main.py`, `apps/api/src/openforge_api/ledger_views.py`, and `apps/api/src/openforge_api/ledger_view_migration.py`. The private patch at `data/private/evidence/ledger-view-normal-api-candidate.patch` has SHA-256 `61b0f8a5b4ff7671ce24ec9b7cd8bf3232f3dd4e8bacd1cdeb712a99636d9919`. `git apply --check` passed against a clean checkout of the exact normal baseline, and the four-file rehearsal commit is `db6be5c8665145b24f1eb401ecb2a3b1eff59061`. Do not transplant the feature branch API. Both the isolated and normal API flags default OFF. The migration is explicit, additive, and never runs at startup.

The migration adds only `ledger_view_preferences` and its scope index. Its primary key is authenticated viewer email, owned/combined scope, Profile identity where owned, and ledger key. The record stores revision, versioned presentation snapshot and server update time. It holds no row values, financial data, editor drafts or warning state. The API validates the ledger, ordered column keys, hideability, widths, supported filter/sort values and Profile scope; saves use `BEGIN IMMEDIATE` and expected revision. An inaccessible saved combined Profile filter is returned as unavailable and cannot silently load as All Profiles.

The web flag `NEXT_PUBLIC_OPENFORGE_LEDGER_SAVED_VIEWS_ENABLED` defaults OFF. Save captures the current working order, widths, visibility, filters, search and sort. The initial read does not apply a snapshot. Load is explicit. Restore Default Columns resets only the working column arrangement and retains current filters, sort and saved snapshot. The earlier proposed reset-persistence wording is superseded by this approved interaction.

## Disposable verification and exact patch

The patch was generated from normal API baseline `f01e3836b7e84f927615382bb40a6f526dcf8327` and the exact four files above; compare its bytes with this record before any normal activation. The exact patched checkout passed 11/11 focused API tests against independent SQLite and synthetic authentication. These cover migration and repeated-apply rejection, schema/foreign-key integrity, all six ledger contracts, viewer/Profile isolation, atomic revision conflicts, invalid values and revoked Profile access. Browser and web-gate results are recorded in the current UI change register once final-source verification completes. No owner data entered the rehearsal.

## Proposed protected normal-local activation (not approved by this record)

1. Reverify clean source custody, the API 8010 `/healthz` source/database identity, the exact four-file patch checksum and `git apply --check` against the separate normal API checkout. Check that the preference table is absent and existing Account, financial and annotation schemas match the recorded baseline. Stop for any mismatch.
2. Run the focused isolated API and browser suites against that exact patched source. Keep both normal saved-view flags OFF. Stop API writes, create a protected consistent SQLite backup using the established normal-owner backup process, and record its private path and SHA-256. Open the backup read-only; verify integrity, foreign keys, schema manifest and baseline counts. Never commit backup paths, dumps or owner data.
3. Apply the one-table/one-index migration offline inside its transaction. Verify the exact columns/index, `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, original table counts and source fingerprints, plus an initially empty preference table. A repeated migration must fail closed.
4. Checkpoint only the reviewed four-file source patch in the separate non-main API checkout. Restart API 8010 from that exact revision and verify `/healthz` source/database identity and authorised read. Enable the normal API flag only after migration verification. Enable the web flag through the established private launcher, rebuild/restart web 3010 and verify its served revision. Owner live Save/reload in a new signed-in session is a separate confirmation; automated mutations remain synthetic.

## Recovery

If activation fails, disable web and API preference flags and return to the prior compatible API/web source while retaining the additive table and any legitimate saved preferences. If offline migration fails, its transaction rolls back and the protected backup remains available. Full owner database restoration is a separate decision and must protect activity recorded after backup; do not restore an older financial database merely to undo a source or flag change. Main merge and hosted deployment remain separate gates.
