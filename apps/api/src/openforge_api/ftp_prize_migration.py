"""Explicit, additive FTP prize schema for disposable candidate rehearsal.

Ordinary API startup never calls this migration. Normal-owner activation requires
its own reviewed backup and migration procedure.
"""

from __future__ import annotations

import sqlite3
from pathlib import Path

BASE_SCHEMA = """
CREATE TABLE ftp_prizes (
  prize_id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(profile_id) ON DELETE CASCADE,
  bookmaker TEXT NOT NULL,
  game_round TEXT NOT NULL,
  score TEXT NOT NULL DEFAULT '',
  prize_type TEXT NOT NULL CHECK(prize_type IN
    ('withdrawable_cash','free_bet_token','restricted_bonus','unknown')),
  amount TEXT,
  award_date TEXT NOT NULL,
  credit_status TEXT NOT NULL CHECK(credit_status IN
    ('pending','unverified','credited','retracted')),
  credit_date TEXT,
  account_id TEXT REFERENCES accounts(account_id),
  credit_evidence_type TEXT,
  credit_reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_ftp_prizes_profile_credit
  ON ftp_prizes(profile_id, credit_status, credit_date);
CREATE TABLE ftp_prize_audit (
  audit_id TEXT PRIMARY KEY,
  prize_id TEXT NOT NULL REFERENCES ftp_prizes(prize_id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(profile_id) ON DELETE CASCADE,
  operation_id TEXT NOT NULL UNIQUE,
  payload_hash TEXT NOT NULL,
  operation TEXT NOT NULL CHECK(operation IN ('record','confirm_credit','correct','retract')),
  reason TEXT NOT NULL DEFAULT '',
  before_json TEXT,
  after_json TEXT NOT NULL,
  actor TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  UNIQUE(prize_id, operation_id)
);
CREATE INDEX idx_ftp_prize_audit_timeline
  ON ftp_prize_audit(profile_id, prize_id, recorded_at, audit_id);
"""

REVERSAL_SCHEMA = """
CREATE TABLE ftp_prize_reversals (
  reversal_id TEXT PRIMARY KEY,
  prize_id TEXT NOT NULL UNIQUE REFERENCES ftp_prizes(prize_id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(profile_id) ON DELETE CASCADE,
  operation_id TEXT NOT NULL UNIQUE,
  payload_hash TEXT NOT NULL,
  amount TEXT NOT NULL,
  reversal_date TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(account_id),
  evidence_type TEXT NOT NULL CHECK(evidence_type IN ('external_transaction','statement')),
  evidence_reference TEXT NOT NULL,
  reason TEXT NOT NULL,
  actor TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_ftp_prize_reversals_profile_date
  ON ftp_prize_reversals(profile_id, reversal_date, reversal_id);
"""

SCHEMA = BASE_SCHEMA + REVERSAL_SCHEMA


def inspect(connection: sqlite3.Connection) -> dict[str, int | bool]:
    tables = {
        row[0]
        for row in connection.execute(
            "SELECT name FROM sqlite_master WHERE type='table' "
            "AND name IN ('ftp_prizes','ftp_prize_audit','ftp_prize_reversals')"
        )
    }
    if not tables:
        return {"installed": False, "prizes": 0, "audit": 0, "reversals": 0}
    if tables != {"ftp_prizes", "ftp_prize_audit", "ftp_prize_reversals"}:
        raise RuntimeError("Partial FTP prize schema")
    return {
        "installed": True,
        "prizes": connection.execute("SELECT COUNT(*) FROM ftp_prizes").fetchone()[0],
        "audit": connection.execute("SELECT COUNT(*) FROM ftp_prize_audit").fetchone()[0],
        "reversals": connection.execute("SELECT COUNT(*) FROM ftp_prize_reversals").fetchone()[0],
    }


def apply_to_disposable_database(path: Path) -> dict[str, int | bool]:
    with sqlite3.connect(path) as connection:
        connection.execute("PRAGMA foreign_keys=ON")
        if inspect(connection)["installed"]:
            raise RuntimeError("FTP prize schema is already installed")
        connection.execute("BEGIN IMMEDIATE")
        try:
            for statement in SCHEMA.split(";"):
                if statement.strip():
                    connection.execute(statement)
            if connection.execute("PRAGMA foreign_key_check").fetchone():
                raise RuntimeError("FTP prize foreign-key verification failed")
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        if connection.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise RuntimeError("FTP prize database integrity check failed")
        return inspect(connection)


def apply_reversal_to_disposable_database(path: Path) -> dict[str, int | bool]:
    """Explicit offline upgrade for a disposable v3 FTP prize store."""
    with sqlite3.connect(path) as connection:
        connection.execute("PRAGMA foreign_keys=ON")
        tables = {row[0] for row in connection.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND "
            "name IN ('ftp_prizes','ftp_prize_audit','ftp_prize_reversals')"
        )}
        if tables != {"ftp_prizes", "ftp_prize_audit"}:
            raise RuntimeError("Expected the intact two-table FTP prize schema")
        before = tuple(connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
                       for table in ("ftp_prizes", "ftp_prize_audit"))
        connection.execute("BEGIN IMMEDIATE")
        try:
            for statement in REVERSAL_SCHEMA.split(";"):
                if statement.strip():
                    connection.execute(statement)
            if connection.execute("PRAGMA foreign_key_check").fetchone():
                raise RuntimeError("FTP prize foreign-key verification failed")
            if before != tuple(connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
                               for table in ("ftp_prizes", "ftp_prize_audit")):
                raise RuntimeError("Existing FTP prize row counts changed")
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        if connection.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise RuntimeError("FTP prize database integrity check failed")
        return inspect(connection)
