"""Explicit additive ledger-view preference schema; never applied on API startup."""

from __future__ import annotations

import sqlite3
from pathlib import Path

SCHEMA = """
CREATE TABLE ledger_view_preferences (
  viewer_email TEXT NOT NULL,
  scope_kind TEXT NOT NULL CHECK(scope_kind IN ('owned','combined')),
  profile_id TEXT NOT NULL DEFAULT '',
  ledger_key TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision > 0),
  snapshot_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(viewer_email, scope_kind, profile_id, ledger_key),
  CHECK((scope_kind='combined' AND profile_id='') OR
        (scope_kind='owned' AND profile_id<>''))
);
CREATE INDEX idx_ledger_view_scope ON ledger_view_preferences(viewer_email, scope_kind, ledger_key);
"""


def inspect(connection: sqlite3.Connection) -> dict[str, object]:
    if (
        connection.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='ledger_view_preferences'"
        ).fetchone()
        is None
    ):
        return {"installed": False, "rows": 0}
    columns = {
        str(row[1]) for row in connection.execute("PRAGMA table_info(ledger_view_preferences)")
    }
    required = {
        "viewer_email",
        "scope_kind",
        "profile_id",
        "ledger_key",
        "revision",
        "snapshot_json",
        "updated_at",
    }
    if not required <= columns:
        raise RuntimeError("Ledger view schema does not match the reviewed version")
    count = connection.execute("SELECT COUNT(*) FROM ledger_view_preferences").fetchone()[0]
    return {"installed": True, "rows": count}


def apply_to_connection(connection: sqlite3.Connection) -> None:
    if inspect(connection)["installed"]:
        raise RuntimeError("Ledger view schema is already installed")
    if (
        connection.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='profiles'"
        ).fetchone()
        is None
    ):
        raise RuntimeError("Existing Profile schema is required")
    connection.commit()
    try:
        connection.execute("BEGIN IMMEDIATE")
        for statement in SCHEMA.split(";"):
            if statement.strip():
                connection.execute(statement)
        if (
            not inspect(connection)["installed"]
            or connection.execute("PRAGMA foreign_key_check").fetchone()
        ):
            raise RuntimeError("Ledger view migration verification failed")
        connection.commit()
    except Exception:
        connection.rollback()
        raise


def apply_to_disposable_database(path: Path) -> dict[str, object]:
    with sqlite3.connect(path) as connection:
        connection.execute("PRAGMA foreign_keys=ON")
        apply_to_connection(connection)
        return inspect(connection)
