from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest
from apps.api.tests.synthetic_setup import seed_synthetic_betting_context
from fastapi import FastAPI
from fastapi.testclient import TestClient

from openforge_api import ledger_views
from openforge_api.auth import SESSION_COOKIE_NAME, create_session_token
from openforge_api.config import settings
from openforge_api.db import connect
from openforge_api.ledger_view_migration import (
    apply_to_connection,
    apply_to_disposable_database,
    inspect,
)


def fixture(monkeypatch) -> TestClient:
    seed_synthetic_betting_context()
    monkeypatch.setattr(settings, "ledger_views_isolated_enabled", True)
    with connect() as connection:
        apply_to_connection(connection)
    settings.auth_owner_emails = "viewer@example.invalid,other@example.invalid"
    settings.auth_session_secret = "synthetic-ledger-view-secret-of-sufficient-length"
    app = FastAPI()
    app.include_router(ledger_views.router)
    client = TestClient(app)
    login(client, "viewer@example.invalid")
    return client


def login(client: TestClient, email: str) -> None:
    token = create_session_token(subject=email, email=email, name="Synthetic Viewer")
    client.cookies.set(SESSION_COOKIE_NAME, token)


def snapshot(module: str, *, profile_filter: str = "") -> dict:
    return {
        "version": 1,
        "columns": {
            "order": list(ledger_views.COLUMNS[module]),
            "widths": {ledger_views.COLUMNS[module][0]: 230},
            "hidden": [],
        },
        "filters": {},
        "sort": {"key": "", "direction": "asc"},
        "search": "demo",
        "profile_filter": profile_filter,
    }


@pytest.mark.parametrize("module", list(ledger_views.COLUMNS))
def test_owned_and_combined_views_are_durable_and_isolated(monkeypatch, module: str):
    client = fixture(monkeypatch)
    owned = f"/fund-manager/ledger-views/{module}?profile_id=profile-demo-001"
    combined = f"/fund-manager/ledger-views/{module}"
    saved = client.put(owned, json={"expected_revision": 0, "snapshot": snapshot(module)})
    assert saved.status_code == 200, saved.text
    assert saved.json()["revision"] == 1
    assert client.get(owned).json()["snapshot"] == snapshot(module)
    assert client.get(combined).json()["snapshot"] is None
    assert (
        client.get(owned.replace("profile-demo-001", "profile-demo-002")).json()["snapshot"] is None
    )
    login(client, "other@example.invalid")
    assert client.get(owned).json()["snapshot"] is None


def test_stale_save_rejected_without_overwriting_working_snapshot(monkeypatch):
    client = fixture(monkeypatch)
    url = "/fund-manager/ledger-views/accounts"
    first = snapshot("accounts")
    first["profile_filter"] = "all"
    assert client.put(url, json={"expected_revision": 0, "snapshot": first}).status_code == 200
    newer = {**first, "search": "newer"}
    assert client.put(url, json={"expected_revision": 1, "snapshot": newer}).json()["revision"] == 2
    stale = client.put(url, json={"expected_revision": 1, "snapshot": {**first, "search": "stale"}})
    assert stale.status_code == 409
    assert client.get(url).json()["snapshot"]["search"] == "newer"


def test_revoked_profile_filter_is_explicit_and_cannot_be_saved(monkeypatch):
    client = fixture(monkeypatch)
    url = "/fund-manager/ledger-views/sportsbook-bets"
    saved = snapshot("sportsbook-bets", profile_filter="profile-demo-002")
    assert client.put(url, json={"expected_revision": 0, "snapshot": saved}).status_code == 200
    monkeypatch.setattr(
        ledger_views,
        "notification_profile_scope",
        lambda _viewer, active_only: {"profile-demo-001"},
    )
    response = client.get(url)
    assert response.status_code == 200 and response.json()["unavailable_profile_filter"] is True
    assert response.json()["snapshot"]["profile_filter"] == "profile-demo-002"
    assert client.put(url, json={"expected_revision": 1, "snapshot": saved}).status_code == 403
    assert client.get(url + "?profile_id=profile-demo-002").status_code == 404


def test_server_rejects_unsupported_layout_keys_and_hidden_mandatory_columns(monkeypatch):
    client = fixture(monkeypatch)
    url = "/fund-manager/ledger-views/accounts"
    valid = snapshot("accounts", profile_filter="all")
    for edited in (
        {**valid, "columns": {**valid["columns"], "order": ["bogus", *valid["columns"]["order"]]}},
        {**valid, "columns": {**valid["columns"], "hidden": ["current_balance"]}},
        {**valid, "columns": {**valid["columns"], "widths": {"account": 2}}},
        {**valid, "filters": {"unsupported": "x"}},
        {**valid, "filters": {"__mode": "unsupported"}},
        {**valid, "filters": {"type": "Unsupported"}},
        {**valid, "sort": {"key": "actions", "direction": "asc"}},
    ):
        response = client.put(url, json={"expected_revision": 0, "snapshot": edited})
        assert response.status_code == 422, response.text
    assert client.get(url).json()["revision"] == 0


def test_migration_is_explicit_and_rollback_preserves_existing_tables(tmp_path: Path):
    path = tmp_path / "rehearsal.sqlite3"
    with sqlite3.connect(path) as connection:
        connection.execute("CREATE TABLE profiles(profile_id TEXT PRIMARY KEY)")
        connection.execute("INSERT INTO profiles VALUES('profile-demo-001')")
    result = apply_to_disposable_database(path)
    assert result == {"installed": True, "rows": 0}
    with sqlite3.connect(path) as connection:
        assert inspect(connection)["installed"] is True
        assert connection.execute("SELECT COUNT(*) FROM profiles").fetchone()[0] == 1
        assert connection.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert connection.execute("PRAGMA foreign_key_check").fetchall() == []
        with pytest.raises(RuntimeError):
            apply_to_connection(connection)
        connection.execute("DROP TABLE ledger_view_preferences")
        connection.execute("DROP INDEX IF EXISTS idx_ledger_view_scope")
        assert connection.execute("SELECT COUNT(*) FROM profiles").fetchone()[0] == 1


def test_server_column_allowlist_matches_current_frontend_contract():
    import re

    from openforge_api.config import SOURCE_ROOT

    source = (SOURCE_ROOT / "apps/web/lib/ledger-column-contracts.ts").read_text()
    declaration = source.split("export const ledgerColumnContracts", 1)[1].split("/** Match", 1)[0]
    for module, expected in ledger_views.COLUMNS.items():
        segment = (
            declaration.split(f'"{module}": [', 1)[1]
            if module != "accounts"
            else declaration.split("accounts: [", 1)[1]
        )
        segment = segment.split("],", 1)[0]
        assert tuple(re.findall(r'key: "([^"]+)"', segment)) == expected
