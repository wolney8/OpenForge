from __future__ import annotations

import hashlib
import json
import re
import sqlite3
import threading
from contextlib import contextmanager, nullcontext
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from functools import lru_cache
from pathlib import Path
from typing import Any, Callable, Iterator, cast
from uuid import uuid4
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from openforge_api.config import settings
from openforge_api.financial_history import (
    FinancialHistoryEvent,
    append_history_event,
    ensure_baseline_event,
    list_history_events,
)
from openforge_api.postgres_runtime import connect_postgres, connect_postgres_read_only
from openforge_api.source_identity import logical_source_namespace, validate_source_namespace

database_operation_lock = threading.RLock()
_mutation_connection: ContextVar[Any | None] = ContextVar("explicit_mutation_connection", default=None)


@contextmanager
def reuse_mutation_connection(connection: Any) -> Iterator[None]:
    """Explicit composite mutation: nested existing primitives cannot commit independently."""
    token = _mutation_connection.set(connection)
    try:
        yield
    finally:
        _mutation_connection.reset(token)
SUPPORTED_SQLITE_RUNTIME_MODES = {"local", "recovery-local"}
SUPPORTED_POSTGRES_RUNTIME_MODES = {"neon", "postgres", "postgresql"}
ODDSMATCHER_PREFERENCES_V1_DEFAULT_JSON = json.dumps(
    {
        "version": 1,
        "default_back_stake": "10.00",
        "exchange_commission_overrides": {},
        "excluded_bookmaker_identities": [],
        "excluded_exchange_identities": [],
        "show_arbs_default": False,
        "default_advanced": False,
        "saved_filters": [],
    },
    separators=(",", ":"),
)


class DuplicateProfileAccountError(ValueError):
    """Raised when a Profile already references the same canonical provider."""


class CompletedSourceConflictError(ValueError):
    """A real completed activity is already claimed; do not disclose its target."""


@dataclass(frozen=True)
class ProfileDeletionResult:
    profile_id: str
    display_name: str
    deletion_audit_id: str
    deleted_record_counts: dict[str, int]


def utc_now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def _sportsbook_revision_clock() -> datetime:
    return datetime.now(UTC)


def _next_sportsbook_record_revision(current: str) -> str:
    """Monotonic revision in the existing timestamp column, including same-second writes."""
    candidate = _sportsbook_revision_clock()
    try:
        previous = datetime.fromisoformat(current.replace("Z", "+00:00"))
        if previous.tzinfo is not None and candidate <= previous:
            candidate = previous + timedelta(microseconds=1)
    except ValueError:
        # A legacy malformed timestamp can still be replaced after an exact
        # transaction-level comparison with the value the editor read.
        pass
    return candidate.isoformat(timespec="microseconds").replace("+00:00", "Z")


def _history_operation_id(payload: dict[str, Any], *, ledger: str, activity_id: str) -> str:
    supplied = str(payload.get("_history_operation_id") or "").strip()
    return supplied or f"{ledger}:{activity_id}:{uuid4().hex}"


def _history_reason(payload: dict[str, Any]) -> str:
    return str(
        payload.get("_history_reason")
        or payload.get("manual_override_reason")
        or payload.get("user_notes")
        or payload.get("description")
        or ""
    ).strip()


def _cash_adjustment_history_retry(
    connection: Any,
    *,
    profile_id: str,
    operation_id: str,
    payload: dict[str, Any],
) -> CashAdjustmentRecord | None:
    """Return the prior result for an identical retried HTTP mutation.

    Financial history owns the stable operation identity.  Comparing only the
    governed business fields keeps server timestamps out of retry equivalence.
    """
    if not operation_id:
        return None
    event = connection.execute(
        "SELECT activity_id, after_snapshot_json FROM financial_activity_history "
        "WHERE profile_id = ? AND operation_id = ? AND ledger_type = 'cash_adjustment'",
        (profile_id, operation_id),
    ).fetchone()
    if event is None:
        return None
    after = json.loads(str(event["after_snapshot_json"]))
    expected = {
        "adjustment_date": payload["adjustment_date"],
        "direction": payload["direction"],
        "amount": payload["amount"],
        "adjustment_type": payload["adjustment_type"],
        "affects_investment": int(bool(payload["affects_investment"])),
        "affects_cash_snapshot": int(bool(payload["affects_cash_snapshot"])),
        "linked_account": payload["linked_account"],
        "description": payload["description"],
    }
    if any(after.get(field) != value for field, value in expected.items()):
        raise ValueError("This idempotency key was already used for different contents")
    stored = connection.execute(
        "SELECT * FROM cash_adjustments WHERE profile_id = ? AND cash_adjustment_id = ?",
        (profile_id, str(event["activity_id"])),
    ).fetchone()
    if stored is None:
        raise ValueError("The prior idempotent Cash Adjustment result is unavailable")
    return map_cash_adjustment_row(stored)


def _append_financial_history(
    connection: Any,
    *,
    profile_id: str,
    ledger_type: str,
    activity_id: str,
    operation: str,
    before: Any | None,
    after: Any | None,
    payload: dict[str, Any],
) -> FinancialHistoryEvent:
    before_map = None if before is None else dict(before)
    after_map = None if after is None else dict(after)
    if before_map is not None:
        baseline_recorded_at = datetime.now(UTC).isoformat(timespec="microseconds").replace(
            "+00:00", "Z"
        )
        ensure_baseline_event(
            connection,
            profile_id=profile_id,
            ledger_type=ledger_type,
            activity_id=activity_id,
            current=before_map,
            recorded_at=baseline_recorded_at,
        )
    history_timestamp = datetime.now(UTC).isoformat(timespec="microseconds").replace(
        "+00:00", "Z"
    )
    return append_history_event(
        connection,
        profile_id=profile_id,
        ledger_type=ledger_type,
        activity_id=activity_id,
        operation=operation,
        recorded_at=history_timestamp,
        before=before_map,
        after=after_map,
        operation_id=_history_operation_id(
            payload, ledger=ledger_type, activity_id=activity_id
        ),
        source_identity={
            "profile_id": profile_id,
            "ledger_type": ledger_type,
            "activity_id": activity_id,
        },
        provenance={
            "snapshot_schema": f"{ledger_type}-row-v1",
            "reporting_semantics": "current-ledger-state-only",
        },
        reason=_history_reason(payload),
        actor_type=str(payload.get("_history_actor_type") or "local_user"),
        actor_id=str(payload.get("_history_actor_id") or ""),
    )


def get_financial_history(
    profile_id: str, ledger_type: str, activity_id: str
) -> list[FinancialHistoryEvent]:
    with connect() as connection:
        return list_history_events(
            connection,
            profile_id=profile_id,
            ledger_type=ledger_type,
            activity_id=activity_id,
        )


def postgres_runtime_enabled() -> bool:
    return settings.database_mode.strip().lower() in SUPPORTED_POSTGRES_RUNTIME_MODES


def upsert_fund_manager_user(*, email: str, google_subject: str, display_name: str) -> None:
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO fund_manager_users (
              email, google_subject, display_name, role, oauth_provider,
              created_at, updated_at, last_login_at
            ) VALUES (?, ?, ?, 'fund_manager', 'google', ?, ?, ?)
            ON CONFLICT(email) DO UPDATE SET
              google_subject = excluded.google_subject,
              display_name = excluded.display_name,
              updated_at = excluded.updated_at,
              last_login_at = excluded.last_login_at
            """,
            (
                email.casefold(),
                google_subject,
                display_name,
                timestamp,
                timestamp,
                timestamp,
            ),
        )


def link_fund_manager_profile(*, email: str, profile_id: str) -> None:
    if not postgres_runtime_enabled():
        return
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO fund_manager_profile_links (
              email, profile_id, is_primary, created_at
            ) VALUES (
              ?, ?,
              CASE WHEN EXISTS (
                SELECT 1 FROM fund_manager_profile_links WHERE email = ?
              ) THEN 0 ELSE 1 END,
              ?
            )
            ON CONFLICT(email, profile_id) DO NOTHING
            """,
            (email.casefold(), profile_id, email.casefold(), timestamp),
        )


def list_fund_manager_profile_links(email: str) -> list[str]:
    if not postgres_runtime_enabled():
        return []
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT profile_id
            FROM fund_manager_profile_links
            WHERE email = ?
            ORDER BY is_primary DESC, created_at, profile_id
            """,
            (email.casefold(),),
        ).fetchall()
    return [str(row["profile_id"]) for row in rows]


def get_fund_manager_security_preference(email: str) -> dict[str, Any]:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT auto_logout_enabled, timeout_minutes, updated_at
            FROM fund_manager_security_preferences
            WHERE email = ?
            """,
            (email.casefold(),),
        ).fetchone()
    if row is None:
        return {
            "auto_logout_enabled": False,
            "timeout_minutes": 30,
            "updated_at": "",
            "configured": False,
        }
    return {
        "auto_logout_enabled": bool(row["auto_logout_enabled"]),
        "timeout_minutes": int(row["timeout_minutes"]),
        "updated_at": str(row["updated_at"]),
        "configured": True,
    }


def upsert_fund_manager_security_preference(
    *, email: str, auto_logout_enabled: bool, timeout_minutes: int
) -> dict[str, Any]:
    if timeout_minutes not in {15, 30, 60, 120, 240}:
        raise ValueError("Unsupported inactivity timeout")
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO fund_manager_security_preferences (
              email, auto_logout_enabled, timeout_minutes, updated_at
            ) VALUES (?, ?, ?, ?)
            ON CONFLICT(email) DO UPDATE SET
              auto_logout_enabled = excluded.auto_logout_enabled,
              timeout_minutes = excluded.timeout_minutes,
              updated_at = excluded.updated_at
            """,
            (email.casefold(), int(auto_logout_enabled), timeout_minutes, timestamp),
        )
    return {
        "auto_logout_enabled": auto_logout_enabled,
        "timeout_minutes": timeout_minutes,
        "updated_at": timestamp,
        "configured": True,
    }


def create_fund_manager_session(
    *, session_id: str, email: str, last_activity_at: int, absolute_expires_at: int
) -> None:
    record = {
        "session_id": session_id,
        "email": email.casefold(),
        "last_activity_at": last_activity_at,
        "absolute_expires_at": absolute_expires_at,
        "revoked_at": None,
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO fund_manager_sessions (
              session_id, email, last_activity_at, absolute_expires_at,
              revoked_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, NULL, ?, ?)
            ON CONFLICT(session_id) DO UPDATE SET
              email = excluded.email,
              last_activity_at = excluded.last_activity_at,
              absolute_expires_at = excluded.absolute_expires_at,
              revoked_at = NULL,
              updated_at = excluded.updated_at
            """,
            (
                session_id,
                record["email"],
                last_activity_at,
                absolute_expires_at,
                record["created_at"],
                record["updated_at"],
            ),
        )


def validate_fund_manager_session(*, session_id: str, email: str, now: int) -> bool:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT email, last_activity_at, absolute_expires_at, revoked_at
            FROM fund_manager_sessions
            WHERE session_id = ?
            """,
            (session_id,),
        ).fetchone()
    if row is None or str(row["email"]).casefold() != email.casefold():
        return False
    if row["revoked_at"] is not None or int(row["absolute_expires_at"]) <= now:
        return False
    preference = get_fund_manager_security_preference(email)
    if preference["auto_logout_enabled"]:
        inactivity_seconds = int(preference["timeout_minutes"]) * 60
        if int(row["last_activity_at"]) + inactivity_seconds <= now:
            revoke_fund_manager_session(session_id=session_id, now=now)
            return False
    return True


def get_fund_manager_session_status(
    *, session_id: str, email: str, now: int
) -> dict[str, Any] | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT email, last_activity_at, absolute_expires_at, revoked_at, updated_at
            FROM fund_manager_sessions WHERE session_id = ?
            """,
            (session_id,),
        ).fetchone()
    if row is None or str(row["email"]).casefold() != email.casefold():
        return None
    preference = get_fund_manager_security_preference(email)
    inactivity_expires_at = None
    if preference["auto_logout_enabled"]:
        inactivity_expires_at = (
            int(row["last_activity_at"]) + int(preference["timeout_minutes"]) * 60
        )
    effective_expires_at = min(
        int(row["absolute_expires_at"]),
        inactivity_expires_at
        if inactivity_expires_at is not None
        else int(row["absolute_expires_at"]),
    )
    return {
        "server_persisted": True,
        "auto_logout_enabled": bool(preference["auto_logout_enabled"]),
        "timeout_minutes": int(preference["timeout_minutes"]),
        "preference_configured": bool(preference["configured"]),
        "last_activity_at": int(row["last_activity_at"]),
        "inactivity_expires_at": inactivity_expires_at,
        "absolute_expires_at": int(row["absolute_expires_at"]),
        "effective_expires_at": effective_expires_at,
        "revoked": row["revoked_at"] is not None,
        "valid_now": row["revoked_at"] is None and effective_expires_at > now,
    }


def touch_fund_manager_session(*, session_id: str, email: str, now: int) -> bool:
    if not validate_fund_manager_session(session_id=session_id, email=email, now=now):
        return False
    with connect() as connection:
        connection.execute(
            """
            UPDATE fund_manager_sessions
            SET last_activity_at = ?, updated_at = ?
            WHERE session_id = ? AND email = ? AND revoked_at IS NULL
            """,
            (now, utc_now(), session_id, email.casefold()),
        )
    return True


def revoke_fund_manager_session(*, session_id: str, now: int) -> None:
    with connect() as connection:
        connection.execute(
            """
            UPDATE fund_manager_sessions
            SET revoked_at = ?, updated_at = ?
            WHERE session_id = ? AND revoked_at IS NULL
            """,
            (now, utc_now(), session_id),
        )


def get_notification_user_state(email: str) -> dict[str, list[str]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT notification_id
            FROM notification_user_state
            WHERE email = ?
            ORDER BY notification_id
            """,
            (email.casefold(),),
        ).fetchall()
    keys = [str(row["notification_id"]) for row in rows]
    return {
        "read_keys": [key.removeprefix("read:") for key in keys if key.startswith("read:")],
        "dismissed_ids": [key.removeprefix("clear:") for key in keys if key.startswith("clear:")],
    }


def record_notification_events(email: str, notifications: list[dict[str, Any]]) -> None:
    """Retain one immutable event for each source-owned notification identity."""

    viewer_email = email.strip().casefold()
    if not viewer_email or not notifications:
        return
    with connect() as connection:
        for notification in notifications:
            notification_id = str(notification.get("notification_id") or "").strip()
            if not notification_id:
                continue
            payload_json = json.dumps(
                notification, sort_keys=True, separators=(",", ":")
            )
            connection.execute(
                """
                INSERT INTO notification_events (
                  event_id, viewer_email, notification_id, profile_id,
                  notification_type, payload_json, recorded_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(event_id) DO NOTHING
                """,
                (
                    f"notification-event:{viewer_email}:{notification_id}",
                    viewer_email,
                    notification_id,
                    str(notification.get("profile_id") or ""),
                    str(notification.get("notification_type") or ""),
                    payload_json,
                    utc_now(),
                ),
            )


def list_notification_events(email: str) -> list[dict[str, Any]]:
    """Return retained notification events for one authenticated viewer."""

    with connect() as connection:
        rows = connection.execute(
            """
            SELECT payload_json
            FROM notification_events
            WHERE viewer_email = ?
            ORDER BY recorded_at DESC, event_id DESC
            """,
            (email.strip().casefold(),),
        ).fetchall()
    events: list[dict[str, Any]] = []
    for row in rows:
        try:
            payload = json.loads(str(row["payload_json"]))
        except (TypeError, ValueError):
            continue
        if isinstance(payload, dict):
            events.append(payload)
    return events


def replace_notification_user_state(
    *, email: str, read_keys: list[str], dismissed_ids: list[str]
) -> dict[str, list[str]]:
    """Merge durable read/clear tombstones for a notification viewer.

    The public name is retained for API compatibility. Notification state is
    intentionally monotonic: a stale browser snapshot must never erase a clear
    recorded by another mounted consumer or session.
    """
    normalized_read = sorted({value.strip() for value in read_keys if value.strip()})
    normalized_dismissed = sorted({value.strip() for value in dismissed_ids if value.strip()})
    timestamp = utc_now()
    with connect() as connection:
        if postgres_runtime_enabled():
            connection.execute(
                "SELECT pg_advisory_xact_lock(hashtext(?))",
                (f"notification-state:{email.casefold()}",),
            )
        for key in normalized_read:
            connection.execute(
                """
                INSERT INTO notification_user_state (
                  email, notification_id, read_at, cleared_at, updated_at
                ) VALUES (?, ?, ?, NULL, ?)
                ON CONFLICT(email, notification_id) DO UPDATE SET
                  read_at = excluded.read_at,
                  cleared_at = excluded.cleared_at,
                  updated_at = excluded.updated_at
                """,
                (email.casefold(), f"read:{key}", timestamp, timestamp),
            )
        for notification_id in normalized_dismissed:
            connection.execute(
                """
                INSERT INTO notification_user_state (
                  email, notification_id, read_at, cleared_at, updated_at
                ) VALUES (?, ?, NULL, ?, ?)
                ON CONFLICT(email, notification_id) DO UPDATE SET
                  read_at = excluded.read_at,
                  cleared_at = excluded.cleared_at,
                  updated_at = excluded.updated_at
                """,
                (email.casefold(), f"clear:{notification_id}", timestamp, timestamp),
            )
        rows = connection.execute(
            """
            SELECT notification_id
            FROM notification_user_state
            WHERE email = ?
            ORDER BY notification_id
            """,
            (email.casefold(),),
        ).fetchall()
    keys = [str(row["notification_id"]) for row in rows]
    return {
        "read_keys": [key.removeprefix("read:") for key in keys if key.startswith("read:")],
        "dismissed_ids": [
            key.removeprefix("clear:") for key in keys if key.startswith("clear:")
        ],
    }


def get_notification_preferences(email: str) -> dict[str, bool]:
    if not postgres_runtime_enabled():
        return {}
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT notification_type, enabled
            FROM notification_preferences
            WHERE email = ?
            ORDER BY notification_type
            """,
            (email.casefold(),),
        ).fetchall()
    return {str(row["notification_type"]): bool(row["enabled"]) for row in rows}


def replace_notification_preferences(
    *, email: str, preferences: dict[str, bool]
) -> dict[str, bool]:
    normalized = {key.strip(): bool(value) for key, value in preferences.items() if key.strip()}
    if not postgres_runtime_enabled():
        return normalized
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            "DELETE FROM notification_preferences WHERE email = ?",
            (email.casefold(),),
        )
        for notification_type, enabled in sorted(normalized.items()):
            connection.execute(
                """
                INSERT INTO notification_preferences (
                  email, notification_type, enabled, updated_at
                ) VALUES (?, ?, ?, ?)
                """,
                (email.casefold(), notification_type, int(enabled), timestamp),
            )
    return normalized


def load_tracker_seed() -> dict[str, Any] | None:
    root = Path(__file__).resolve().parents[4]
    explicit_source = settings.tracker_seed_source_path
    if explicit_source is not None:
        if not explicit_source.is_file():
            raise FileNotFoundError(f"Configured tracker seed does not exist: {explicit_source}")
        return json.loads(explicit_source.read_text())
    candidate_paths = [
        root / "data" / "private" / "local-seed" / "openforge-tracker-seed.json",
        root / "apps" / "web" / "data" / "private" / "local-seed" / "openforge-tracker-seed.json",
    ]

    for path in candidate_paths:
        if path.exists():
            return json.loads(path.read_text())

    return None


def resolve_source_workbook_path() -> Path | None:
    root = Path(__file__).resolve().parents[4]
    seed = load_tracker_seed()
    source_workbook = normalize_seed_text(seed.get("sourceWorkbook")) if seed else ""
    candidate_paths = []
    if source_workbook:
        candidate_paths.append(root / "_input" / source_workbook)
    candidate_paths.append(root / "_input" / "WO_MB_Tracker_May2026.xlsx")

    for path in candidate_paths:
        if path.exists():
            return path

    return None


def column_letters_to_index(column_letters: str) -> int:
    total = 0
    for character in column_letters.upper():
        total = (total * 26) + (ord(character) - ord("A") + 1)
    return total


def parse_cell_reference(cell_reference: str) -> tuple[int, int]:
    match = re.fullmatch(r"\$?([A-Z]+)\$?(\d+)", cell_reference)
    if match is None:
        raise ValueError(f"Unsupported cell reference: {cell_reference}")
    column_letters, row_text = match.groups()
    return column_letters_to_index(column_letters), int(row_text)


def parse_defined_name_reference(reference_text: str) -> tuple[str, int, int, int, int]:
    match = re.fullmatch(
        r"(?:'(?P<quoted>(?:[^']|'')+)'|(?P<plain>[^!]+))!(?P<start>\$?[A-Z]+\$?\d+)(?::(?P<end>\$?[A-Z]+\$?\d+))?",
        reference_text,
    )
    if match is None:
        raise ValueError(f"Unsupported defined-name reference: {reference_text}")

    sheet_name = match.group("quoted") or match.group("plain") or ""
    sheet_name = sheet_name.replace("''", "'")
    start_reference = match.group("start")
    end_reference = match.group("end") or start_reference
    start_col, start_row = parse_cell_reference(start_reference)
    end_col, end_row = parse_cell_reference(end_reference)

    return (
        sheet_name,
        min(start_col, end_col),
        min(start_row, end_row),
        max(start_col, end_col),
        max(start_row, end_row),
    )


def normalize_zip_path(path_text: str) -> str:
    if path_text.startswith("/"):
        return path_text.lstrip("/")
    if path_text.startswith("xl/"):
        return path_text
    return f"xl/{path_text}"


def extract_shared_strings(workbook_archive: ZipFile) -> list[str]:
    try:
        root = ET.fromstring(workbook_archive.read("xl/sharedStrings.xml"))
    except KeyError:
        return []

    namespace = {"main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    values: list[str] = []
    for string_item in root.findall("main:si", namespace):
        text_fragments = [
            text_node.text or "" for text_node in string_item.findall(".//main:t", namespace)
        ]
        values.append("".join(text_fragments))
    return values


def extract_sheet_paths(workbook_archive: ZipFile) -> dict[str, str]:
    workbook_root = ET.fromstring(workbook_archive.read("xl/workbook.xml"))
    rel_root = ET.fromstring(workbook_archive.read("xl/_rels/workbook.xml.rels"))
    workbook_namespace = {
        "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
        "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    }
    relationships_namespace = {
        "rels": "http://schemas.openxmlformats.org/package/2006/relationships"
    }

    relationship_targets = {
        relationship.attrib["Id"]: normalize_zip_path(relationship.attrib["Target"])
        for relationship in rel_root.findall("rels:Relationship", relationships_namespace)
    }

    sheet_paths: dict[str, str] = {}
    for sheet in workbook_root.findall("main:sheets/main:sheet", workbook_namespace):
        relationship_id = sheet.attrib.get(
            "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
        )
        sheet_name = sheet.attrib.get("name", "")
        if relationship_id and sheet_name and relationship_id in relationship_targets:
            sheet_paths[sheet_name] = relationship_targets[relationship_id]

    return sheet_paths


def read_defined_name_reference(workbook_archive: ZipFile, defined_name: str) -> str | None:
    workbook_root = ET.fromstring(workbook_archive.read("xl/workbook.xml"))
    namespace = {"main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    for defined_name_node in workbook_root.findall("main:definedNames/main:definedName", namespace):
        if defined_name_node.attrib.get("name") == defined_name:
            value = (defined_name_node.text or "").strip()
            if value:
                return value
    return None


def read_workbook_named_range_values(workbook_path: Path, defined_name: str) -> list[str]:
    workbook_archive = ZipFile(workbook_path)
    try:
        reference_text = read_defined_name_reference(workbook_archive, defined_name)
        if not reference_text:
            return []

        sheet_name, min_col, min_row, max_col, max_row = parse_defined_name_reference(
            reference_text
        )
        sheet_paths = extract_sheet_paths(workbook_archive)
        sheet_path = sheet_paths.get(sheet_name)
        if not sheet_path:
            return []

        shared_strings = extract_shared_strings(workbook_archive)
        worksheet_root = ET.fromstring(workbook_archive.read(sheet_path))
        namespace = {"main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}

        values: list[str] = []
        seen_values: set[str] = set()

        for cell in worksheet_root.findall(".//main:sheetData/main:row/main:c", namespace):
            cell_reference = cell.attrib.get("r", "")
            if not cell_reference:
                continue

            column_index, row_index = parse_cell_reference(cell_reference)
            if not (min_col <= column_index <= max_col and min_row <= row_index <= max_row):
                continue

            cell_type = cell.attrib.get("t")
            if cell_type == "s":
                value_node = cell.find("main:v", namespace)
                if value_node is None or value_node.text is None:
                    continue
                normalized_value = normalize_seed_text(shared_strings[int(value_node.text)])
            elif cell_type == "inlineStr":
                normalized_value = normalize_seed_text(
                    "".join(
                        text_node.text or "" for text_node in cell.findall(".//main:t", namespace)
                    )
                )
            else:
                value_node = cell.find("main:v", namespace)
                normalized_value = normalize_seed_text(
                    "" if value_node is None else value_node.text
                )

            if not normalized_value:
                continue

            lookup_key = normalized_value.casefold()
            if lookup_key in seen_values:
                continue
            seen_values.add(lookup_key)
            values.append(normalized_value)

        return values
    finally:
        workbook_archive.close()


@lru_cache(maxsize=1)
def load_workbook_offer_name_lookup_values() -> tuple[str, ...]:
    workbook_path = resolve_source_workbook_path()
    if workbook_path is None:
        return tuple()

    return tuple(read_workbook_named_range_values(workbook_path, "OfferNameList"))


def normalize_seed_text(value: Any, fallback: str = "") -> str:
    text = str(value or "").strip()
    return text or fallback


def parse_seed_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    normalized = str(value or "").strip().lower()
    return normalized in {"true", "1", "yes", "y"}


@contextmanager
def connect() -> Iterator[Any]:
    # Validate on every outer connection as well as at process startup. This keeps
    # scripts, workers and tests fail-closed even when they do not launch FastAPI.
    from openforge_api.runtime_safety import validate_runtime_contract

    validate_runtime_contract(settings)
    shared = _mutation_connection.get()
    if shared is not None:
        yield shared
        return
    database_mode = settings.database_mode.strip().lower() or "local"
    if database_mode in SUPPORTED_POSTGRES_RUNTIME_MODES:
        # Each PostgreSQL call owns its connection. Serializing independent hosted
        # reads behind the SQLite process lock creates avoidable request waterfalls.
        postgres_connection = connect_postgres(settings.neon_database_url)
        try:
            yield postgres_connection
            postgres_connection.commit()
        except Exception:
            postgres_connection.rollback()
            raise
        finally:
            postgres_connection.close()
        return

    with database_operation_lock:
        if database_mode not in SUPPORTED_SQLITE_RUNTIME_MODES:
            raise RuntimeError(
                "Database mode "
                f"{settings.database_mode!r} is not a supported runtime adapter. "
                "Use local, recovery-local, or neon to prevent split-brain data."
            )
        database_path = settings.database_path
        database_path.parent.mkdir(parents=True, exist_ok=True)
        sqlite_connection = sqlite3.connect(database_path)
        sqlite_connection.row_factory = sqlite3.Row
        sqlite_connection.execute("PRAGMA foreign_keys = ON")
        try:
            initialize_database(sqlite_connection)
            yield sqlite_connection
            sqlite_connection.commit()
        finally:
            sqlite_connection.close()


@contextmanager
def connect_read_only() -> Iterator[Any]:
    """Open a snapshot-capable query connection without initialization or commit side effects."""
    from openforge_api.runtime_safety import validate_runtime_contract

    validate_runtime_contract(settings)
    shared = _mutation_connection.get()
    if shared is not None:
        # Preserve read-your-writes semantics inside an explicit mutation while
        # keeping ordinary reads free from repeated schema initialisation.
        yield shared
        return
    database_mode = settings.database_mode.strip().lower() or "local"
    if database_mode in SUPPORTED_POSTGRES_RUNTIME_MODES:
        postgres_connection = connect_postgres_read_only(settings.neon_database_url)
        try:
            yield postgres_connection
        finally:
            postgres_connection.rollback()
            postgres_connection.close()
        return

    with database_operation_lock:
        if database_mode not in SUPPORTED_SQLITE_RUNTIME_MODES:
            raise RuntimeError(
                "Database mode "
                f"{settings.database_mode!r} is not a supported runtime adapter. "
                "Use local, recovery-local, or neon to prevent split-brain data."
            )
        database_path = settings.database_path.resolve()
        sqlite_connection = sqlite3.connect(
            f"file:{database_path.as_posix()}?mode=ro", uri=True
        )
        sqlite_connection.row_factory = sqlite3.Row
        sqlite_connection.execute("PRAGMA query_only = ON")
        sqlite_connection.execute("BEGIN")
        try:
            yield sqlite_connection
        finally:
            sqlite_connection.rollback()
            sqlite_connection.close()


def initialize_database(connection: sqlite3.Connection) -> None:
    from openforge_api.subscriber_schema import SCHEMA

    connection.executescript(SCHEMA)
    connection.create_function(
        "openforge_schema_capability", 0, lambda: "import-history-v1"
    )
    connection.executescript(
        """
        CREATE TABLE IF NOT EXISTS profiles (
          profile_id TEXT PRIMARY KEY,
          display_name TEXT NOT NULL,
          profile_code TEXT NOT NULL,
          status TEXT NOT NULL,
          tracking_start_date TEXT NOT NULL,
          management_fee_percent TEXT NOT NULL,
          investment_fee_percent TEXT NOT NULL,
          current_cash_snapshot TEXT NOT NULL,
          profile_relationship TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS profile_audit (
          audit_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          action TEXT NOT NULL,
          changed_at TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_deletion_audit (
          deletion_audit_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          display_name TEXT NOT NULL,
          profile_code TEXT NOT NULL,
          deleted_at TEXT NOT NULL,
          deleted_by TEXT NOT NULL,
          import_identity_json TEXT NOT NULL DEFAULT '[]'
        );

        CREATE TABLE IF NOT EXISTS bookmaker_catalogue (
          bookmaker_id TEXT PRIMARY KEY,
          brand_name TEXT NOT NULL COLLATE NOCASE UNIQUE,
          short_display_name TEXT NOT NULL,
          legal_operator TEXT NOT NULL,
          operator_group TEXT NOT NULL,
          platform TEXT NOT NULL,
          risk_team TEXT NOT NULL,
          licence_reference TEXT NOT NULL,
          licence_status TEXT NOT NULL,
          canonical_domain TEXT NOT NULL,
          status TEXT NOT NULL,
          foreground_colour TEXT NOT NULL,
          background_colour TEXT NOT NULL,
          logo_asset_path TEXT NOT NULL,
          source TEXT NOT NULL,
          confidence TEXT NOT NULL,
          last_verified_date TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS fund_manager_settings (
          fund_manager_id TEXT PRIMARY KEY,
          bookmaker_display_mode TEXT NOT NULL DEFAULT 'Name',
          selected_range_preset TEXT NOT NULL DEFAULT 'Week (Mon-Sun)',
          selected_range_custom_start TEXT,
          selected_range_custom_end TEXT,
          financial_motion_enabled INTEGER NOT NULL DEFAULT 1,
          financial_motion_replay_delay_ms INTEGER NOT NULL DEFAULT 1500,
          financial_motion_duration_ms INTEGER NOT NULL DEFAULT 520,
          financial_motion_stagger_ms INTEGER NOT NULL DEFAULT 80,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS fund_manager_security_preferences (
          email TEXT PRIMARY KEY,
          auto_logout_enabled INTEGER NOT NULL DEFAULT 0,
          timeout_minutes INTEGER NOT NULL DEFAULT 30,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS fund_manager_sessions (
          session_id TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          last_activity_at INTEGER NOT NULL,
          absolute_expires_at INTEGER NOT NULL,
          revoked_at INTEGER,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_fund_manager_sessions_email
          ON fund_manager_sessions(email);

        CREATE TABLE IF NOT EXISTS notification_user_state (
          email TEXT NOT NULL,
          notification_id TEXT NOT NULL,
          read_at TEXT,
          cleared_at TEXT,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (email, notification_id)
        );

        CREATE TABLE IF NOT EXISTS notification_events (
          event_id TEXT PRIMARY KEY,
          viewer_email TEXT NOT NULL,
          notification_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          notification_type TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          recorded_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_notification_events_viewer_recorded
          ON notification_events(viewer_email, recorded_at DESC);

        CREATE TABLE IF NOT EXISTS fund_manager_profile_links (
          email TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          is_primary INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          PRIMARY KEY (email, profile_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_bookmaker_display_settings (
          profile_id TEXT PRIMARY KEY,
          bookmaker_display_mode_override TEXT NOT NULL DEFAULT 'Inherit',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_exchange_commissions (
          profile_id TEXT NOT NULL,
          exchange_name TEXT NOT NULL,
          commission_rate TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (profile_id, exchange_name),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_exchange_commission_offers (
          offer_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          account_id TEXT NOT NULL,
          commission_rate TEXT NOT NULL,
          effective_start TEXT NOT NULL,
          effective_end TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'Active',
          source_label TEXT NOT NULL,
          owner_note TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_exchange_commission_offers_account_dates
          ON profile_exchange_commission_offers(
            profile_id, account_id, effective_start, effective_end
          );

        CREATE TABLE IF NOT EXISTS profile_exchange_commission_offer_audit (
          audit_id TEXT PRIMARY KEY,
          offer_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          account_id TEXT NOT NULL,
          action TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          changed_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_tracker_settings (
          profile_id TEXT PRIMARY KEY,
          active_date_preset TEXT NOT NULL,
          custom_start_date TEXT NOT NULL,
          custom_end_date TEXT NOT NULL,
          range_back_days INTEGER NOT NULL DEFAULT 0,
          range_forward_days INTEGER NOT NULL DEFAULT 0,
          mug_bet_frequency_days INTEGER NOT NULL DEFAULT 14,
                    free_bet_expiry_alert_window_days INTEGER NOT NULL DEFAULT 3,
                    use_global_date_range_toggle INTEGER NOT NULL DEFAULT 1,
                    this_month_mode TEXT NOT NULL DEFAULT 'Calendar',
                    default_free_bet_underlay_factor TEXT NOT NULL DEFAULT '0.928',
                    default_free_bet_overlay_factor TEXT NOT NULL DEFAULT '1.3',
                    default_bonus_retention_percent TEXT NOT NULL DEFAULT '0.7',
                    default_exchange_name TEXT NOT NULL DEFAULT '',
                    dashboard_view_mode TEXT NOT NULL DEFAULT 'High-Density',
                    weekly_profit_target TEXT NOT NULL DEFAULT '',
                    monthly_profit_target TEXT NOT NULL DEFAULT '',
                    annual_profit_target TEXT NOT NULL DEFAULT '',
                    weekly_extra_place_loss_budget TEXT NOT NULL DEFAULT '15',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_onboarding_settings (
          profile_id TEXT PRIMARY KEY,
          iteration_number INTEGER NOT NULL DEFAULT 1,
          starting_bankroll TEXT NOT NULL DEFAULT '0.00',
          main_bank_catalogue_id TEXT NOT NULL DEFAULT '',
          enabled_modules_json TEXT NOT NULL DEFAULT '[]',
          preferences_json TEXT NOT NULL DEFAULT '{}',
          onboarding_status TEXT NOT NULL DEFAULT 'created',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_lookup_values (
          lookup_value_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          lookup_type TEXT NOT NULL,
          option_value TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS fund_manager_lookup_values (
          lookup_value_id TEXT PRIMARY KEY,
          lookup_type TEXT NOT NULL,
          option_value TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'Active',
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (lookup_type, option_value)
        );

        CREATE TABLE IF NOT EXISTS fund_manager_combo_presets (
          preset_id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          ledger_type TEXT NOT NULL,
          bookmaker TEXT NOT NULL DEFAULT '',
          bookmakers_json TEXT NOT NULL DEFAULT '[]',
          offer_type TEXT NOT NULL DEFAULT '',
          bet_type TEXT NOT NULL DEFAULT '',
          offer_name TEXT NOT NULL DEFAULT '',
          fixture_type TEXT NOT NULL DEFAULT '',
          default_back_stake TEXT NOT NULL DEFAULT '',
          minimum_back_odds TEXT NOT NULL DEFAULT '',
          game TEXT NOT NULL DEFAULT '',
          cash_stake TEXT NOT NULL DEFAULT '',
          credit_amount TEXT NOT NULL DEFAULT '',
          bonus_amount TEXT NOT NULL DEFAULT '',
          wager_multiplier TEXT NOT NULL DEFAULT '',
          required_spins TEXT NOT NULL DEFAULT '',
          spin_stake TEXT NOT NULL DEFAULT '',
          free_spins_awarded TEXT NOT NULL DEFAULT '',
          free_spins_value TEXT NOT NULL DEFAULT '',
          default_strategy TEXT NOT NULL DEFAULT '',
          allowed_strategies_json TEXT NOT NULL DEFAULT '[]',
          quick_add_json TEXT NOT NULL DEFAULT '{}',
          status TEXT NOT NULL DEFAULT 'Active',
          version INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS profile_quick_add_loadout_overrides (
          profile_id TEXT NOT NULL,
          preset_id TEXT NOT NULL,
          enabled INTEGER NOT NULL DEFAULT 1,
          bookmaker_override TEXT NOT NULL DEFAULT '',
          defaults_json TEXT NOT NULL DEFAULT '{}',
          availability_reason TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (profile_id, preset_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (preset_id) REFERENCES fund_manager_combo_presets(preset_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_quick_add_loadout_favourites (
          profile_id TEXT NOT NULL,
          preset_id TEXT NOT NULL,
          ledger_type TEXT NOT NULL,
          favourite_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (profile_id, preset_id, ledger_type),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (preset_id) REFERENCES fund_manager_combo_presets(preset_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_quick_actions (
          action_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          ledger_type TEXT NOT NULL,
          label TEXT NOT NULL,
          enabled_fields_json TEXT NOT NULL DEFAULT '[]',
          defaults_json TEXT NOT NULL DEFAULT '{}',
          enabled INTEGER NOT NULL DEFAULT 1,
          is_favourite INTEGER NOT NULL DEFAULT 0,
          favourite_order INTEGER NOT NULL DEFAULT 0,
          sort_order INTEGER NOT NULL DEFAULT 0,
          archived INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS accounts (
          account_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          catalogue_id TEXT,
          bookmaker_id TEXT,
          account TEXT NOT NULL,
          type TEXT NOT NULL,
          counts_in_cash_total INTEGER NOT NULL DEFAULT 1,
          channel TEXT NOT NULL,
          access_channels_json TEXT NOT NULL DEFAULT '[]',
          status TEXT NOT NULL,
          lifecycle_status TEXT NOT NULL DEFAULT 'Active',
          signup_offer_status TEXT NOT NULL DEFAULT 'Unknown',
          restrictions_json TEXT NOT NULL DEFAULT '[]',
          stake_access TEXT NOT NULL DEFAULT 'Not Checked',
          promo_access TEXT NOT NULL DEFAULT 'Not Checked',
          restriction_details_json TEXT NOT NULL DEFAULT '{}',
          access_evidence_note TEXT NOT NULL DEFAULT '',
          access_source TEXT NOT NULL DEFAULT '',
          access_observed_at TEXT NOT NULL DEFAULT '',
          current_balance TEXT NOT NULL,
          pending_withdrawal_amount TEXT NOT NULL,
          last_balance_update TEXT NOT NULL,
          group_name TEXT NOT NULL,
          platform TEXT NOT NULL,
          sign_up_date TEXT NOT NULL DEFAULT '',
          notes TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (bookmaker_id) REFERENCES bookmaker_catalogue(bookmaker_id)
        );

        CREATE TABLE IF NOT EXISTS balance_snapshots (
          balance_snapshot_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          snapshot_at TEXT NOT NULL,
          snapshot_type TEXT NOT NULL,
          account_id TEXT,
          balance_amount TEXT NOT NULL,
          notes TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS import_batches (
          import_batch_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          source_filename TEXT NOT NULL,
          source_type TEXT NOT NULL,
          mapping_version TEXT NOT NULL,
          status TEXT NOT NULL,
          row_count INTEGER NOT NULL,
          error_count INTEGER NOT NULL,
          warning_count INTEGER NOT NULL,
          summary_json TEXT NOT NULL,
          backup_snapshot_id TEXT NOT NULL DEFAULT '',
          started_at TEXT NOT NULL,
          completed_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS import_staged_rows (
          import_staged_row_id TEXT PRIMARY KEY,
          import_batch_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          source_sheet TEXT NOT NULL,
          source_record_id TEXT NOT NULL,
          source_row INTEGER,
          source_hash TEXT NOT NULL,
          staged_action TEXT NOT NULL,
          errors_json TEXT NOT NULL,
          warnings_json TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          mapped_payload_json TEXT NOT NULL DEFAULT '{}',
          FOREIGN KEY (import_batch_id) REFERENCES import_batches(import_batch_id)
            ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS import_source_records (
          source_namespace TEXT NOT NULL DEFAULT '',
          source_sheet TEXT NOT NULL,
          source_record_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          source_hash TEXT NOT NULL,
          import_batch_id TEXT NOT NULL,
          entity_type TEXT NOT NULL DEFAULT '',
          entity_id TEXT NOT NULL DEFAULT '',
          imported_at TEXT NOT NULL,
          PRIMARY KEY (profile_id, source_namespace, source_record_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (import_batch_id) REFERENCES import_batches(import_batch_id)
        );

        CREATE TABLE IF NOT EXISTS profile_import_runs (
          import_run_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          owner_email TEXT NOT NULL,
          source_filename TEXT NOT NULL,
          workbook_checksum TEXT NOT NULL,
          workbook_size_bytes INTEGER NOT NULL,
          effective_at TEXT NOT NULL,
          mapping_version TEXT NOT NULL,
          status TEXT NOT NULL,
          summary_json TEXT NOT NULL,
          reconciliation_json TEXT NOT NULL,
          raw_workbook_retained INTEGER NOT NULL DEFAULT 0,
          approved_at TEXT NOT NULL DEFAULT '',
          import_started_at TEXT NOT NULL DEFAULT '',
          completed_at TEXT NOT NULL DEFAULT '',
          checkpoint_id TEXT NOT NULL DEFAULT '',
          result_json TEXT NOT NULL DEFAULT '{}',
          rollback_status TEXT NOT NULL DEFAULT '',
          rolled_back_at TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          UNIQUE (profile_id, workbook_checksum, mapping_version)
        );

        CREATE TABLE IF NOT EXISTS profile_import_review_items (
          import_run_id TEXT NOT NULL,
          item_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          import_id TEXT NOT NULL,
          source_fingerprint TEXT NOT NULL,
          source_sheet TEXT NOT NULL,
          source_row INTEGER NOT NULL,
          source_record_id TEXT NOT NULL,
          category TEXT NOT NULL,
          item_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (import_run_id, item_id),
          FOREIGN KEY (import_run_id) REFERENCES profile_import_runs(import_run_id)
            ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_import_review_decisions (
          import_run_id TEXT NOT NULL,
          item_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          workbook_checksum TEXT NOT NULL,
          mapping_version TEXT NOT NULL,
          source_fingerprint TEXT NOT NULL,
          decision_json TEXT NOT NULL,
          actor_email TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (import_run_id, item_id),
          FOREIGN KEY (import_run_id, item_id)
            REFERENCES profile_import_review_items(import_run_id, item_id)
            ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_import_write_plans (
          import_run_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          plan_json TEXT NOT NULL,
          plan_checksum TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (import_run_id) REFERENCES profile_import_runs(import_run_id)
            ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_import_checkpoints (
          checkpoint_id TEXT PRIMARY KEY,
          import_run_id TEXT NOT NULL UNIQUE,
          profile_id TEXT NOT NULL,
          workbook_checksum TEXT NOT NULL,
          mapping_version TEXT NOT NULL,
          snapshot_json TEXT NOT NULL,
          snapshot_checksum TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL,
          restored_at TEXT NOT NULL DEFAULT '',
          FOREIGN KEY (import_run_id) REFERENCES profile_import_runs(import_run_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_import_write_audit (
          import_run_id TEXT NOT NULL,
          import_key TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          operation TEXT NOT NULL,
          before_json TEXT NOT NULL,
          after_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          rolled_back_at TEXT NOT NULL DEFAULT '',
          PRIMARY KEY (import_run_id, import_key),
          FOREIGN KEY (import_run_id) REFERENCES profile_import_runs(import_run_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_import_rollback_events (
          rollback_event_id TEXT PRIMARY KEY,
          import_run_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          actor_email TEXT NOT NULL,
          checkpoint_id TEXT NOT NULL,
          status TEXT NOT NULL,
          summary_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          completed_at TEXT NOT NULL,
          FOREIGN KEY (import_run_id) REFERENCES profile_import_runs(import_run_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_import_executions (
          execution_id TEXT PRIMARY KEY,
          import_run_id TEXT NOT NULL UNIQUE,
          profile_id TEXT NOT NULL,
          actor_email TEXT NOT NULL,
          status TEXT NOT NULL,
          stage TEXT NOT NULL,
          stage_cursor INTEGER NOT NULL DEFAULT 0,
          completed_units INTEGER NOT NULL DEFAULT 0,
          total_units INTEGER NOT NULL DEFAULT 0,
          progress_json TEXT NOT NULL DEFAULT '{}',
          error_json TEXT NOT NULL DEFAULT '{}',
          attempt_count INTEGER NOT NULL DEFAULT 1,
          started_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          completed_at TEXT NOT NULL DEFAULT '',
          FOREIGN KEY (import_run_id) REFERENCES profile_import_runs(import_run_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_profile_import_runs_profile_updated
          ON profile_import_runs(profile_id, updated_at);

        CREATE INDEX IF NOT EXISTS idx_profile_import_review_items_profile
          ON profile_import_review_items(profile_id, import_run_id);

        CREATE INDEX IF NOT EXISTS idx_profile_import_write_audit_profile
          ON profile_import_write_audit(profile_id, import_run_id);

        CREATE INDEX IF NOT EXISTS idx_profile_import_executions_status
          ON profile_import_executions(status, updated_at);

        CREATE TABLE IF NOT EXISTS profile_import_attempts (
          execution_id TEXT NOT NULL,
          import_run_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          actor_email TEXT NOT NULL,
          attempt_number INTEGER NOT NULL,
          status TEXT NOT NULL,
          stage TEXT NOT NULL,
          stage_cursor INTEGER NOT NULL DEFAULT 0,
          completed_units INTEGER NOT NULL DEFAULT 0,
          total_units INTEGER NOT NULL DEFAULT 0,
          progress_json TEXT NOT NULL DEFAULT '{}',
          error_json TEXT NOT NULL DEFAULT '{}',
          reconciliation_json TEXT NOT NULL DEFAULT '{}',
          post_import_checksum TEXT NOT NULL DEFAULT '',
          post_import_manifest_json TEXT NOT NULL DEFAULT '{}',
          rollback_status TEXT NOT NULL DEFAULT '',
          rolled_back_at TEXT NOT NULL DEFAULT '',
          legacy_ambiguous INTEGER NOT NULL DEFAULT 0,
          started_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          completed_at TEXT NOT NULL DEFAULT '',
          PRIMARY KEY (execution_id),
          UNIQUE (import_run_id, attempt_number),
          FOREIGN KEY (import_run_id) REFERENCES profile_import_runs(import_run_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_import_attempt_checkpoints (
          checkpoint_id TEXT PRIMARY KEY,
          execution_id TEXT NOT NULL UNIQUE,
          import_run_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          pre_import_checksum TEXT NOT NULL,
          snapshot_json TEXT NOT NULL,
          snapshot_checksum TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL,
          rolled_back_at TEXT NOT NULL DEFAULT '',
          FOREIGN KEY (execution_id) REFERENCES profile_import_attempts(execution_id),
          FOREIGN KEY (import_run_id) REFERENCES profile_import_runs(import_run_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_import_attempt_write_audit (
          execution_id TEXT NOT NULL,
          import_run_id TEXT NOT NULL,
          import_key TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          operation TEXT NOT NULL,
          before_json TEXT NOT NULL,
          after_json TEXT NOT NULL,
          before_fingerprint TEXT NOT NULL,
          after_fingerprint TEXT NOT NULL,
          created_at TEXT NOT NULL,
          rolled_back_at TEXT NOT NULL DEFAULT '',
          PRIMARY KEY (execution_id, import_key),
          FOREIGN KEY (execution_id) REFERENCES profile_import_attempts(execution_id),
          FOREIGN KEY (import_run_id) REFERENCES profile_import_runs(import_run_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_profile_import_attempts_run
          ON profile_import_attempts(import_run_id, attempt_number DESC);

        CREATE INDEX IF NOT EXISTS idx_profile_import_attempt_audit_profile
          ON profile_import_attempt_write_audit(profile_id, import_run_id, execution_id);

        CREATE TABLE IF NOT EXISTS profile_portable_restore_runs (
          restore_run_id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          source_filename TEXT NOT NULL,
          source_byte_checksum TEXT NOT NULL,
          source_logical_checksum TEXT NOT NULL,
          format_version TEXT NOT NULL,
          source_profile_id TEXT NOT NULL,
          source_profile_display_name TEXT NOT NULL,
          target_profile_id TEXT NOT NULL DEFAULT '',
          target_display_name TEXT NOT NULL,
          target_profile_code TEXT NOT NULL,
          status TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          review_summary_json TEXT NOT NULL DEFAULT '{}',
          result_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          completed_at TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS profile_portable_restore_reviews (
          restore_run_id TEXT NOT NULL,
          item_id TEXT NOT NULL,
          reference_domain TEXT NOT NULL,
          reference_id TEXT NOT NULL,
          source_version TEXT NOT NULL DEFAULT '',
          source_fingerprint TEXT NOT NULL DEFAULT '',
          current_version TEXT NOT NULL DEFAULT '',
          current_fingerprint TEXT NOT NULL DEFAULT '',
          reason TEXT NOT NULL,
          allowed_resolutions_json TEXT NOT NULL,
          resolution TEXT NOT NULL DEFAULT '',
          resolved_by TEXT NOT NULL DEFAULT '',
          resolved_at TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (restore_run_id, item_id),
          FOREIGN KEY (restore_run_id)
            REFERENCES profile_portable_restore_runs(restore_run_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_portable_restore_attempts (
          execution_id TEXT PRIMARY KEY,
          restore_run_id TEXT NOT NULL,
          attempt_number INTEGER NOT NULL,
          target_profile_id TEXT NOT NULL,
          actor_email TEXT NOT NULL,
          checkpoint_id TEXT NOT NULL,
          status TEXT NOT NULL,
          stage TEXT NOT NULL,
          error_json TEXT NOT NULL DEFAULT '{}',
          financial_reconciliation_json TEXT NOT NULL DEFAULT '{}',
          operational_reconciliation_json TEXT NOT NULL DEFAULT '{}',
          parity_json TEXT NOT NULL DEFAULT '{}',
          rollback_status TEXT NOT NULL DEFAULT '',
          rolled_back_at TEXT NOT NULL DEFAULT '',
          started_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          completed_at TEXT NOT NULL DEFAULT '',
          UNIQUE (restore_run_id, attempt_number),
          FOREIGN KEY (restore_run_id)
            REFERENCES profile_portable_restore_runs(restore_run_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_portable_restore_checkpoints (
          checkpoint_id TEXT PRIMARY KEY,
          execution_id TEXT NOT NULL UNIQUE,
          restore_run_id TEXT NOT NULL,
          target_profile_id TEXT NOT NULL,
          pre_restore_state TEXT NOT NULL,
          snapshot_json TEXT NOT NULL,
          snapshot_checksum TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL,
          restored_at TEXT NOT NULL DEFAULT '',
          FOREIGN KEY (execution_id)
            REFERENCES profile_portable_restore_attempts(execution_id) ON DELETE CASCADE,
          FOREIGN KEY (restore_run_id)
            REFERENCES profile_portable_restore_runs(restore_run_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_portable_restore_write_audit (
          execution_id TEXT NOT NULL,
          restore_run_id TEXT NOT NULL,
          write_key TEXT NOT NULL,
          target_profile_id TEXT NOT NULL,
          domain_name TEXT NOT NULL,
          row_id TEXT NOT NULL,
          operation TEXT NOT NULL,
          before_json TEXT NOT NULL,
          after_json TEXT NOT NULL,
          before_fingerprint TEXT NOT NULL,
          after_fingerprint TEXT NOT NULL,
          created_at TEXT NOT NULL,
          rolled_back_at TEXT NOT NULL DEFAULT '',
          PRIMARY KEY (execution_id, write_key),
          FOREIGN KEY (execution_id)
            REFERENCES profile_portable_restore_attempts(execution_id) ON DELETE CASCADE,
          FOREIGN KEY (restore_run_id)
            REFERENCES profile_portable_restore_runs(restore_run_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_portable_restore_identity_map (
          restore_run_id TEXT NOT NULL,
          target_profile_id TEXT NOT NULL,
          domain_name TEXT NOT NULL,
          portable_id TEXT NOT NULL,
          runtime_id TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (restore_run_id, domain_name, portable_id),
          UNIQUE (target_profile_id, domain_name, runtime_id),
          FOREIGN KEY (restore_run_id)
            REFERENCES profile_portable_restore_runs(restore_run_id) ON DELETE CASCADE,
          FOREIGN KEY (target_profile_id)
            REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS profile_portable_restored_provenance (
          target_profile_id TEXT NOT NULL,
          sheet_name TEXT NOT NULL,
          row_key TEXT NOT NULL,
          row_json TEXT NOT NULL,
          sort_order INTEGER NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (target_profile_id, sheet_name, row_key),
          FOREIGN KEY (target_profile_id)
            REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_profile_portable_restore_runs_owner
          ON profile_portable_restore_runs(owner_email, created_at DESC);

        CREATE INDEX IF NOT EXISTS idx_profile_portable_restore_attempts_run
          ON profile_portable_restore_attempts(restore_run_id, attempt_number DESC);

        CREATE INDEX IF NOT EXISTS idx_profile_portable_restore_audit_attempt
          ON profile_portable_restore_write_audit(execution_id, target_profile_id);

        CREATE TABLE IF NOT EXISTS backup_snapshots (
          backup_snapshot_id TEXT PRIMARY KEY,
          created_at TEXT NOT NULL,
          backup_scope TEXT NOT NULL,
          schema_version TEXT NOT NULL,
          storage_path TEXT NOT NULL,
          status TEXT NOT NULL,
          notes TEXT NOT NULL,
          checksum_sha256 TEXT NOT NULL,
          byte_size INTEGER NOT NULL,
          integrity_check TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS database_restore_events (
          restore_event_id TEXT PRIMARY KEY,
          restored_at TEXT NOT NULL,
          restored_by TEXT NOT NULL,
          source_filename TEXT NOT NULL,
          source_instance_id TEXT NOT NULL,
          source_created_at TEXT NOT NULL,
          pre_restore_backup_snapshot_id TEXT NOT NULL,
          imported_backup_snapshot_id TEXT NOT NULL,
          schema_version TEXT NOT NULL,
          validation_summary_json TEXT NOT NULL,
          reason TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS account_audit (
          audit_id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          action TEXT NOT NULL,
          changed_at TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS sportsbook_bets (
          sportsbook_bet_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          event_name TEXT NOT NULL,
          offer_text TEXT NOT NULL,
          bookmaker TEXT NOT NULL,
          offer_type TEXT NOT NULL,
          bet_type TEXT NOT NULL DEFAULT '',
          offer_name TEXT NOT NULL DEFAULT '',
          fixture_type TEXT NOT NULL DEFAULT '',
          market TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL,
          result TEXT NOT NULL,
          back_stake TEXT NOT NULL,
          back_odds TEXT NOT NULL,
          profit_boost_mode TEXT NOT NULL DEFAULT '',
          profit_boost_source_json TEXT,
          conditional_benefit_json TEXT,
          offer_group_id TEXT NOT NULL DEFAULT '',
          bet_role TEXT NOT NULL DEFAULT 'Standalone',
          wagering_contribution TEXT NOT NULL DEFAULT '',
          promotion_json TEXT,
          base_back_odds TEXT NOT NULL DEFAULT '',
          profit_boost_percent TEXT NOT NULL DEFAULT '',
          maximum_boost_winnings TEXT NOT NULL DEFAULT '',
          actual_accepted_back_odds TEXT NOT NULL DEFAULT '',
          source_combo_preset_id TEXT NOT NULL DEFAULT '',
          source_combo_preset_version INTEGER NOT NULL DEFAULT 0,
          bonus_trigger TEXT NOT NULL DEFAULT '',
          maximum_bonus TEXT NOT NULL DEFAULT '',
          bonus_retention_rate TEXT NOT NULL DEFAULT '70',
          match_strategy TEXT NOT NULL,
          lay_odds_1 TEXT NOT NULL,
          multi_lay_outcome_1_name TEXT NOT NULL DEFAULT '',
          multi_lay_outcomes_json TEXT NOT NULL DEFAULT '[]',
          lay_actual TEXT NOT NULL DEFAULT '',
          lay_matched_stake_1 TEXT NOT NULL DEFAULT '',
          back_placement_confirmed INTEGER CHECK (back_placement_confirmed = 1),
          requested_lay_stake TEXT,
          lay_commission_1 TEXT NOT NULL DEFAULT '',
          exchange_name TEXT NOT NULL,
          date_settled TEXT NOT NULL,
          partial_lay_reminder_state TEXT NOT NULL DEFAULT 'Not Set',
          partial_lay_reminder_due_at TEXT NOT NULL DEFAULT '',
          partial_lay_reminder_reason TEXT NOT NULL DEFAULT '',
          partial_lay_reminder_resolution_note TEXT NOT NULL DEFAULT '',
          partial_lay_reminder_resolved_at TEXT NOT NULL DEFAULT '',
          partial_lay_reminder_resolved_by TEXT NOT NULL DEFAULT '',
          user_notes TEXT NOT NULL,
          manual_override_value TEXT NOT NULL,
          manual_override_reason TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS sportsbook_bet_audit (
          audit_id TEXT PRIMARY KEY,
          sportsbook_bet_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          action TEXT NOT NULL,
          changed_at TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          FOREIGN KEY (sportsbook_bet_id)
            REFERENCES sportsbook_bets(sportsbook_bet_id)
            ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS multi_profile_entry_batches (
          batch_id TEXT PRIMARY KEY,
          source_profile_id TEXT NOT NULL,
          source_sportsbook_bet_id TEXT NOT NULL,
          actor_id TEXT NOT NULL,
          state TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (source_profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (source_sportsbook_bet_id)
            REFERENCES sportsbook_bets(sportsbook_bet_id)
            ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS multi_profile_entry_targets (
          target_id TEXT PRIMARY KEY,
          batch_id TEXT NOT NULL,
          target_profile_id TEXT NOT NULL,
          eligibility_state TEXT NOT NULL,
          eligibility_reasons_json TEXT NOT NULL,
          copied_fields_json TEXT NOT NULL,
          changed_fields_json TEXT NOT NULL,
          submit_state TEXT NOT NULL,
          created_sportsbook_bet_id TEXT,
          submitted_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (batch_id, target_profile_id),
          FOREIGN KEY (batch_id) REFERENCES multi_profile_entry_batches(batch_id) ON DELETE CASCADE,
          FOREIGN KEY (target_profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (created_sportsbook_bet_id)
            REFERENCES sportsbook_bets(sportsbook_bet_id)
            ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS multi_profile_opportunities (
          opportunity_id TEXT PRIMARY KEY,
          actor_id TEXT NOT NULL,
          offer_text TEXT NOT NULL,
          bookmaker TEXT NOT NULL,
          offer_type TEXT NOT NULL,
          bet_type TEXT NOT NULL,
          offer_name TEXT NOT NULL,
          fixture_type TEXT NOT NULL,
          minimum_back_odds TEXT NOT NULL,
          default_back_stake TEXT NOT NULL,
          expected_settlement TEXT NOT NULL,
          reward_timing TEXT NOT NULL,
          preset_id TEXT NOT NULL DEFAULT '',
          preset_version INTEGER NOT NULL DEFAULT 0,
          preferred_strategy TEXT NOT NULL DEFAULT '',
          state TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS multi_profile_opportunity_targets (
          target_id TEXT PRIMARY KEY,
          opportunity_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          bookmaker TEXT NOT NULL DEFAULT '',
          eligibility_state TEXT NOT NULL,
          eligibility_reasons_json TEXT NOT NULL,
          workflow_reasons_json TEXT NOT NULL DEFAULT '[]',
          workflow_state TEXT NOT NULL,
          sportsbook_bet_id TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (opportunity_id)
            REFERENCES multi_profile_opportunities(opportunity_id)
            ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (sportsbook_bet_id)
            REFERENCES sportsbook_bets(sportsbook_bet_id)
            ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS calculator_conversion_targets (
          attempt_id TEXT PRIMARY KEY,
          source_id TEXT NOT NULL,
          source_checksum TEXT NOT NULL,
          source_family TEXT NOT NULL,
          source_version TEXT NOT NULL,
          source_mode TEXT NOT NULL,
          source_envelope_json TEXT NOT NULL,
          destination_kind TEXT NOT NULL,
          target_profile_id TEXT NOT NULL,
          target_account TEXT NOT NULL,
          destination_record_id TEXT,
          state TEXT NOT NULL,
          failure_reason TEXT NOT NULL DEFAULT '',
          notification_title TEXT NOT NULL DEFAULT '',
          notification_body TEXT NOT NULL DEFAULT '',
          notification_link TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (source_id, destination_kind, target_profile_id, target_account),
          FOREIGN KEY (target_profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS free_bets (
          free_bet_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          event_name TEXT NOT NULL,
          offer_text TEXT NOT NULL,
          bookmaker TEXT NOT NULL,
          offer_type TEXT NOT NULL DEFAULT '',
          bet_type TEXT NOT NULL DEFAULT '',
          offer_name TEXT NOT NULL DEFAULT '',
          fixture_type TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL,
          result TEXT NOT NULL,
          retention_mode TEXT NOT NULL,
          free_bet_value TEXT NOT NULL,
          back_odds TEXT NOT NULL,
          match_strategy TEXT NOT NULL,
          lay_odds_1 TEXT NOT NULL,
          lay_actual TEXT NOT NULL DEFAULT '',
          lay_matched_stake_1 TEXT NOT NULL DEFAULT '',
          lay_commission_1 TEXT NOT NULL DEFAULT '',
          exchange_name TEXT NOT NULL,
          expiry_datetime TEXT NOT NULL,
          date_settled TEXT NOT NULL,
          origin_qual_bet_id TEXT NOT NULL DEFAULT '',
          origin_qual_bet_source_namespace TEXT NOT NULL DEFAULT '',
          origin_qual_bet_native_id TEXT NOT NULL DEFAULT '',
          origin_qual_bet_resolution_state TEXT NOT NULL DEFAULT 'not_applicable',
          origin_qual_bet_resolution_json TEXT NOT NULL DEFAULT '{}',
          origin_qual_bet_import_run_id TEXT NOT NULL DEFAULT '',
          offer_group_id TEXT NOT NULL DEFAULT '',
          source_award_group_id TEXT NOT NULL DEFAULT '',
          source_award_split_index INTEGER NOT NULL DEFAULT 0,
          source_award_split_total INTEGER NOT NULL DEFAULT 0,
          source_award_expected_value TEXT NOT NULL DEFAULT '',
          source_award_variance_reason TEXT NOT NULL DEFAULT '',
          follow_up_reminder_state TEXT NOT NULL DEFAULT 'Not Set',
          follow_up_reminder_due_at TEXT NOT NULL DEFAULT '',
          follow_up_reminder_reason TEXT NOT NULL DEFAULT '',
          follow_up_reminder_resolution_note TEXT NOT NULL DEFAULT '',
          follow_up_reminder_resolved_at TEXT NOT NULL DEFAULT '',
          follow_up_reminder_resolved_by TEXT NOT NULL DEFAULT '',
          user_notes TEXT NOT NULL,
          manual_override_value TEXT NOT NULL,
          manual_override_reason TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS free_bet_audit (
          audit_id TEXT PRIMARY KEY,
          free_bet_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          action TEXT NOT NULL,
          changed_at TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          FOREIGN KEY (free_bet_id) REFERENCES free_bets(free_bet_id) ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS cash_adjustments (
          cash_adjustment_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          adjustment_date TEXT NOT NULL,
          direction TEXT NOT NULL,
          amount TEXT NOT NULL,
          adjustment_type TEXT NOT NULL,
          affects_investment INTEGER NOT NULL DEFAULT 0,
          affects_cash_snapshot INTEGER NOT NULL DEFAULT 0,
          linked_account TEXT NOT NULL,
          description TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS cash_adjustment_audit (
          audit_id TEXT PRIMARY KEY,
          cash_adjustment_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          action TEXT NOT NULL,
          changed_at TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          FOREIGN KEY (cash_adjustment_id)
            REFERENCES cash_adjustments(cash_adjustment_id)
            ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS each_way_extra_places (
          each_way_extra_place_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          placed_at TEXT NOT NULL,
          runner TEXT NOT NULL DEFAULT '',
          race TEXT NOT NULL DEFAULT '',
          bookmaker TEXT NOT NULL DEFAULT '',
          bookmaker_account TEXT NOT NULL DEFAULT '',
          mode TEXT NOT NULL,
          each_way_stake TEXT NOT NULL,
          back_odds TEXT NOT NULL,
          place_term_numerator TEXT NOT NULL DEFAULT '1',
          place_term_denominator TEXT NOT NULL DEFAULT '5',
          bookmaker_places TEXT NOT NULL DEFAULT '',
          exchange_places TEXT NOT NULL DEFAULT '',
          win_exchange TEXT NOT NULL DEFAULT '',
          win_lay_odds TEXT NOT NULL DEFAULT '',
          win_commission TEXT NOT NULL DEFAULT '0',
          actual_win_lay_stake TEXT NOT NULL DEFAULT '',
          place_exchange TEXT NOT NULL DEFAULT '',
          place_lay_odds TEXT NOT NULL DEFAULT '',
          place_commission TEXT NOT NULL DEFAULT '0',
          actual_place_lay_stake TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'Prospecting',
          result TEXT NOT NULL DEFAULT 'Pending',
          finishing_position TEXT NOT NULL DEFAULT '',
          imported_historical_pnl TEXT NOT NULL DEFAULT '',
          calculation_provenance TEXT NOT NULL DEFAULT 'native',
          import_run_id TEXT NOT NULL DEFAULT '',
          source_import_id TEXT NOT NULL DEFAULT '',
          user_notes TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS each_way_extra_place_audit (
          audit_id TEXT PRIMARY KEY,
          each_way_extra_place_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          action TEXT NOT NULL,
          changed_at TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          FOREIGN KEY (each_way_extra_place_id)
            REFERENCES each_way_extra_places(each_way_extra_place_id)
            ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS fee_periods (
          fee_period_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          period_start TEXT NOT NULL,
          period_end TEXT NOT NULL,
          state TEXT NOT NULL,
          current_revision_number INTEGER NOT NULL,
          crystallised_at TEXT,
          crystallised_by TEXT,
          reopened_at TEXT,
          reopened_by TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (profile_id, period_start, period_end),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS fee_period_revisions (
          fee_revision_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          fee_period_id TEXT NOT NULL,
          revision_number INTEGER NOT NULL,
          reporting_basis TEXT NOT NULL,
          fee_base_source_version TEXT NOT NULL DEFAULT 'monthly-settled-final-v1',
          fee_base_breakdown_json TEXT NOT NULL DEFAULT '{}',
          eligible_period_profit TEXT NOT NULL,
          opening_loss_carryforward TEXT NOT NULL,
          closing_loss_carryforward TEXT NOT NULL,
          fee_base TEXT NOT NULL,
          management_fee_percent TEXT NOT NULL,
          investment_fee_percent TEXT NOT NULL,
          management_fee_amount TEXT NOT NULL,
          investment_fee_amount TEXT NOT NULL,
          total_fee_due TEXT NOT NULL,
          fee_package_id TEXT NOT NULL DEFAULT '',
          fee_package_version INTEGER,
          change_reason TEXT NOT NULL DEFAULT '',
          created_by TEXT NOT NULL,
          created_at TEXT NOT NULL,
          UNIQUE (fee_period_id, revision_number),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (fee_period_id) REFERENCES fee_periods(fee_period_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS fee_corrections (
          fee_correction_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          source_fee_period_id TEXT NOT NULL,
          target_fee_period_id TEXT,
          adjustment_type TEXT NOT NULL,
          amount TEXT NOT NULL,
          reason TEXT NOT NULL,
          state TEXT NOT NULL,
          created_by TEXT NOT NULL,
          created_at TEXT NOT NULL,
          applied_at TEXT,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (source_fee_period_id) REFERENCES fee_periods(fee_period_id),
          FOREIGN KEY (target_fee_period_id) REFERENCES fee_periods(fee_period_id)
        );

        CREATE TABLE IF NOT EXISTS fee_withdrawal_links (
          fee_withdrawal_link_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          fee_period_id TEXT NOT NULL,
          fee_revision_id TEXT NOT NULL,
          cash_adjustment_id TEXT NOT NULL UNIQUE,
          component TEXT NOT NULL,
          amount TEXT NOT NULL,
          created_by TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (fee_period_id) REFERENCES fee_periods(fee_period_id),
          FOREIGN KEY (fee_revision_id) REFERENCES fee_period_revisions(fee_revision_id),
          FOREIGN KEY (cash_adjustment_id) REFERENCES cash_adjustments(cash_adjustment_id)
        );

        CREATE TABLE IF NOT EXISTS casino_offers (
          casino_offer_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          offer_group_id TEXT NOT NULL,
          date_started TEXT NOT NULL,
          date_settling TEXT NOT NULL,
          expiry_datetime TEXT NOT NULL,
          bookmaker TEXT NOT NULL,
          offer_type TEXT NOT NULL,
          offer_name TEXT NOT NULL,
          game TEXT NOT NULL,
          cash_stake TEXT NOT NULL,
          credit_amount TEXT NOT NULL,
          bonus_amount TEXT NOT NULL,
          wager_multiplier TEXT NOT NULL,
          wager_target TEXT NOT NULL,
          required_spins TEXT NOT NULL,
          spin_stake TEXT NOT NULL,
          free_spins_awarded TEXT NOT NULL,
          free_spins_value TEXT NOT NULL,
          wagering_base TEXT NOT NULL DEFAULT '',
          custom_wager_base TEXT NOT NULL DEFAULT '',
          wagering_completed TEXT NOT NULL DEFAULT '',
          rtp_percent TEXT NOT NULL DEFAULT '',
          reward_type TEXT NOT NULL DEFAULT '',
          reward_wager_multiplier TEXT NOT NULL DEFAULT '',
          reward_wager_target TEXT NOT NULL DEFAULT '',
          reward_required_spins TEXT NOT NULL DEFAULT '',
          reward_wagering_completed TEXT NOT NULL DEFAULT '',
          reward_rtp_percent TEXT NOT NULL DEFAULT '',
          expected_reward_cash_value TEXT NOT NULL DEFAULT '',
          qualifying_expected_loss TEXT NOT NULL DEFAULT '',
          reward_expected_loss TEXT NOT NULL DEFAULT '',
          other_expected_costs TEXT NOT NULL DEFAULT '',
          campaign_ev TEXT NOT NULL DEFAULT '',
          own_cash_committed TEXT NOT NULL DEFAULT '',
          cash_returned TEXT NOT NULL DEFAULT '',
          settlement_other_costs TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL,
          result TEXT NOT NULL,
          calc_net_pnl TEXT NOT NULL,
          final_net_pnl TEXT NOT NULL,
          user_notes TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS casino_offer_audit (
          audit_id TEXT PRIMARY KEY,
          casino_offer_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          action TEXT NOT NULL,
          changed_at TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          FOREIGN KEY (casino_offer_id)
            REFERENCES casino_offers(casino_offer_id)
            ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS financial_activity_history (
          history_id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL,
          ledger_type TEXT NOT NULL,
          activity_id TEXT NOT NULL,
          operation TEXT NOT NULL,
          recorded_at TEXT NOT NULL,
          schema_version INTEGER NOT NULL,
          before_snapshot_json TEXT NOT NULL,
          after_snapshot_json TEXT NOT NULL,
          source_identity_json TEXT NOT NULL,
          provenance_json TEXT NOT NULL,
          reason TEXT NOT NULL DEFAULT '',
          actor_type TEXT NOT NULL,
          actor_id TEXT NOT NULL DEFAULT '',
          operation_id TEXT NOT NULL,
          mutation_hash TEXT NOT NULL,
          UNIQUE (profile_id, operation_id),
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_financial_history_activity
          ON financial_activity_history(profile_id, ledger_type, activity_id, recorded_at);
        CREATE INDEX IF NOT EXISTS idx_financial_history_profile_time
          ON financial_activity_history(profile_id, recorded_at);

        CREATE TRIGGER IF NOT EXISTS financial_activity_history_no_update
        BEFORE UPDATE ON financial_activity_history
        BEGIN
          SELECT RAISE(ABORT, 'financial history is append-only');
        END;

        CREATE TRIGGER IF NOT EXISTS financial_activity_history_no_delete
        BEFORE DELETE ON financial_activity_history
        WHEN NOT EXISTS (
          SELECT 1 FROM profile_portable_restore_attempts
          WHERE target_profile_id = OLD.profile_id
            AND status IN ('RUNNING', 'RECONCILING')
        )
        BEGIN
          SELECT RAISE(ABORT, 'financial history is append-only');
        END;

        CREATE TRIGGER IF NOT EXISTS sportsbook_schema_capability_guard
        BEFORE INSERT ON sportsbook_bets
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        CREATE TRIGGER IF NOT EXISTS sportsbook_update_schema_capability_guard
        BEFORE UPDATE ON sportsbook_bets
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        CREATE TRIGGER IF NOT EXISTS sportsbook_delete_schema_capability_guard
        BEFORE DELETE ON sportsbook_bets
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;

        CREATE TRIGGER IF NOT EXISTS free_bet_schema_capability_guard
        BEFORE INSERT ON free_bets
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        CREATE TRIGGER IF NOT EXISTS free_bet_update_schema_capability_guard
        BEFORE UPDATE ON free_bets
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        CREATE TRIGGER IF NOT EXISTS free_bet_delete_schema_capability_guard
        BEFORE DELETE ON free_bets
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;

        CREATE TRIGGER IF NOT EXISTS cash_adjustment_schema_capability_guard
        BEFORE INSERT ON cash_adjustments
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        CREATE TRIGGER IF NOT EXISTS cash_adjustment_update_schema_capability_guard
        BEFORE UPDATE ON cash_adjustments
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        CREATE TRIGGER IF NOT EXISTS cash_adjustment_delete_schema_capability_guard
        BEFORE DELETE ON cash_adjustments
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;

        CREATE TRIGGER IF NOT EXISTS extra_place_schema_capability_guard
        BEFORE INSERT ON each_way_extra_places
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        CREATE TRIGGER IF NOT EXISTS extra_place_update_schema_capability_guard
        BEFORE UPDATE ON each_way_extra_places
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        CREATE TRIGGER IF NOT EXISTS extra_place_delete_schema_capability_guard
        BEFORE DELETE ON each_way_extra_places
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;

        CREATE TRIGGER IF NOT EXISTS casino_schema_capability_guard
        BEFORE INSERT ON casino_offers
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        CREATE TRIGGER IF NOT EXISTS casino_update_schema_capability_guard
        BEFORE UPDATE ON casino_offers
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        CREATE TRIGGER IF NOT EXISTS casino_delete_schema_capability_guard
        BEFORE DELETE ON casino_offers
        WHEN openforge_schema_capability() != 'import-history-v1'
        BEGIN SELECT RAISE(ABORT, 'application schema upgrade required'); END;
        """
    )
    # Additive relationship v1: legacy rows remain explicitly unclassified.
    ensure_column(connection, "profiles", "profile_relationship", "TEXT NOT NULL DEFAULT ''")
    ensure_column(
        connection,
        "fund_manager_settings",
        "selected_range_preset",
        "TEXT NOT NULL DEFAULT 'Week (Mon-Sun)'",
    )
    ensure_column(connection, "fund_manager_settings", "selected_range_custom_start", "TEXT")
    ensure_column(connection, "fund_manager_settings", "selected_range_custom_end", "TEXT")
    ensure_column(
        connection,
        "fund_manager_settings",
        "oddsmatcher_preferences_json",
        f"TEXT NOT NULL DEFAULT '{ODDSMATCHER_PREFERENCES_V1_DEFAULT_JSON}'",
    )
    ensure_column(
        connection,
        "fund_manager_settings",
        "financial_motion_enabled",
        "INTEGER NOT NULL DEFAULT 1",
    )
    ensure_column(
        connection,
        "fund_manager_settings",
        "financial_motion_replay_delay_ms",
        "INTEGER NOT NULL DEFAULT 1500",
    )
    ensure_column(
        connection,
        "fund_manager_settings",
        "financial_motion_duration_ms",
        "INTEGER NOT NULL DEFAULT 520",
    )
    ensure_column(
        connection,
        "fund_manager_settings",
        "financial_motion_stagger_ms",
        "INTEGER NOT NULL DEFAULT 80",
    )
    ensure_column(connection, "sportsbook_bets", "lay_commission_1", "TEXT NOT NULL DEFAULT ''")
    ensure_column(
        connection,
        "import_staged_rows",
        "mapped_payload_json",
        "TEXT NOT NULL DEFAULT '{}'",
    )
    ensure_column(
        connection,
        "import_batches",
        "backup_snapshot_id",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "import_source_records",
        "entity_type",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "import_source_records",
        "entity_id",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(connection, "accounts", "bookmaker_id", "TEXT")
    ensure_column(connection, "accounts", "catalogue_id", "TEXT")
    account_columns = {
        row["name"] for row in connection.execute("PRAGMA table_info(accounts)").fetchall()
    }
    if "access_channels_json" not in account_columns:
        from openforge_api.account_channels import access_channels_from_legacy, access_channels_json

        legacy_values = {
            str(row["channel"])
            for row in connection.execute("SELECT DISTINCT channel FROM accounts").fetchall()
        }
        mapped_values = {
            value: access_channels_json(access_channels_from_legacy(value))
            for value in legacy_values
        }
        ensure_column(
            connection,
            "accounts",
            "access_channels_json",
            "TEXT NOT NULL DEFAULT '[]'",
        )
        for legacy_value, canonical_json in mapped_values.items():
            connection.execute(
                "UPDATE accounts SET access_channels_json = ? WHERE channel = ?",
                (canonical_json, legacy_value),
            )
    ensure_column(
        connection,
        "fund_manager_combo_presets",
        "bookmakers_json",
        "TEXT NOT NULL DEFAULT '[]'",
    )
    ensure_column(
        connection,
        "fund_manager_combo_presets",
        "default_strategy",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "fund_manager_combo_presets",
        "quick_add_json",
        "TEXT NOT NULL DEFAULT '{}'",
    )
    for column_name in (
        "game",
        "cash_stake",
        "credit_amount",
        "bonus_amount",
        "wager_multiplier",
        "required_spins",
        "spin_stake",
        "free_spins_awarded",
        "free_spins_value",
    ):
        ensure_column(
            connection,
            "fund_manager_combo_presets",
            column_name,
            "TEXT NOT NULL DEFAULT ''",
        )
    ensure_column(connection, "accounts", "sign_up_date", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "accounts", "notes", "TEXT NOT NULL DEFAULT ''")
    ensure_column(
        connection,
        "accounts",
        "signup_offer_status",
        "TEXT NOT NULL DEFAULT 'Unknown'",
    )
    ensure_column(connection, "accounts", "stake_access", "TEXT NOT NULL DEFAULT 'Not Checked'")
    ensure_column(connection, "accounts", "promo_access", "TEXT NOT NULL DEFAULT 'Not Checked'")
    ensure_column(connection, "accounts", "restriction_details_json", "TEXT NOT NULL DEFAULT '{}'")
    ensure_column(connection, "accounts", "access_evidence_note", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "accounts", "access_source", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "accounts", "access_observed_at", "TEXT NOT NULL DEFAULT ''")
    ensure_column(
        connection,
        "multi_profile_opportunities",
        "preset_id",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "multi_profile_opportunities",
        "preset_version",
        "INTEGER NOT NULL DEFAULT 0",
    )
    ensure_column(
        connection,
        "multi_profile_opportunities",
        "preferred_strategy",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(connection, "sportsbook_bets", "bet_type", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "offer_name", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "fixture_type", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "market", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "lay_actual", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "profit_boost_mode", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "profit_boost_source_json", "TEXT")
    ensure_column(connection, "sportsbook_bets", "conditional_benefit_json", "TEXT")
    ensure_column(connection, "sportsbook_bets", "offer_group_id", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "bet_role", "TEXT NOT NULL DEFAULT 'Standalone'")
    ensure_column(connection, "sportsbook_bets", "wagering_contribution", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "promotion_json", "TEXT")
    ensure_column(connection, "sportsbook_bets", "base_back_odds", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "profit_boost_percent", "TEXT NOT NULL DEFAULT ''")
    ensure_column(
        connection,
        "sportsbook_bets",
        "maximum_boost_winnings",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "sportsbook_bets",
        "actual_accepted_back_odds",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "sportsbook_bets",
        "source_combo_preset_id",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "sportsbook_bets",
        "source_combo_preset_version",
        "INTEGER NOT NULL DEFAULT 0",
    )
    ensure_column(connection, "sportsbook_bets", "bonus_trigger", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "maximum_bonus", "TEXT NOT NULL DEFAULT ''")
    ensure_column(
        connection, "sportsbook_bets", "bonus_retention_rate", "TEXT NOT NULL DEFAULT '70'"
    )
    ensure_column(
        connection, "sportsbook_bets", "multi_lay_outcome_1_name", "TEXT NOT NULL DEFAULT ''"
    )
    ensure_column(
        connection, "sportsbook_bets", "multi_lay_outcomes_json", "TEXT NOT NULL DEFAULT '[]'"
    )
    ensure_column(connection, "sportsbook_bets", "lay_matched_stake_1", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "sportsbook_bets", "lay_plan_json", "TEXT")
    ensure_column(connection, "free_bets", "lay_plan_json", "TEXT")
    ensure_column(
        connection,
        "sportsbook_bets",
        "partial_lay_reminder_state",
        "TEXT NOT NULL DEFAULT 'Not Set'",
    )
    ensure_column(
        connection,
        "sportsbook_bets",
        "partial_lay_reminder_due_at",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "sportsbook_bets",
        "partial_lay_reminder_reason",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "sportsbook_bets",
        "partial_lay_reminder_resolution_note",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "sportsbook_bets",
        "partial_lay_reminder_resolved_at",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "sportsbook_bets",
        "partial_lay_reminder_resolved_by",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(connection, "free_bets", "lay_actual", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "free_bets", "lay_matched_stake_1", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "free_bets", "offer_type", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "free_bets", "bet_type", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "free_bets", "offer_name", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "free_bets", "fixture_type", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "free_bets", "origin_qual_bet_id", "TEXT NOT NULL DEFAULT ''")
    ensure_column(
        connection,
        "free_bets",
        "origin_qual_bet_source_namespace",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection, "free_bets", "origin_qual_bet_native_id", "TEXT NOT NULL DEFAULT ''"
    )
    ensure_column(
        connection,
        "free_bets",
        "origin_qual_bet_resolution_state",
        "TEXT NOT NULL DEFAULT 'legacy_unresolved'",
    )
    ensure_column(
        connection,
        "free_bets",
        "origin_qual_bet_resolution_json",
        "TEXT NOT NULL DEFAULT '{}'",
    )
    ensure_column(
        connection,
        "free_bets",
        "origin_qual_bet_import_run_id",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(connection, "free_bets", "offer_group_id", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "free_bets", "source_award_group_id", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "free_bets", "source_award_split_index", "INTEGER NOT NULL DEFAULT 0")
    ensure_column(connection, "free_bets", "source_award_split_total", "INTEGER NOT NULL DEFAULT 0")
    ensure_column(
        connection, "free_bets", "source_award_expected_value", "TEXT NOT NULL DEFAULT ''"
    )
    ensure_column(
        connection, "free_bets", "source_award_variance_reason", "TEXT NOT NULL DEFAULT ''"
    )
    ensure_column(
        connection,
        "free_bets",
        "follow_up_reminder_state",
        "TEXT NOT NULL DEFAULT 'Not Set'",
    )
    ensure_column(
        connection,
        "free_bets",
        "follow_up_reminder_due_at",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "free_bets",
        "follow_up_reminder_reason",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "free_bets",
        "follow_up_reminder_resolution_note",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "free_bets",
        "follow_up_reminder_resolved_at",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "free_bets",
        "follow_up_reminder_resolved_by",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "mug_bet_frequency_days",
        "INTEGER NOT NULL DEFAULT 14",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "free_bet_expiry_alert_window_days",
        "INTEGER NOT NULL DEFAULT 3",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "use_global_date_range_toggle",
        "INTEGER NOT NULL DEFAULT 1",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "default_exchange_name",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "dashboard_view_mode",
        "TEXT NOT NULL DEFAULT 'High-Density'",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "weekly_profit_target",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "monthly_profit_target",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "annual_profit_target",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "weekly_extra_place_loss_budget",
        "TEXT NOT NULL DEFAULT '15'",
    )
    ensure_column(
        connection,
        "multi_profile_opportunity_targets",
        "workflow_reasons_json",
        "TEXT NOT NULL DEFAULT '[]'",
    )
    ensure_column(
        connection,
        "multi_profile_opportunity_targets",
        "bookmaker",
        "TEXT NOT NULL DEFAULT ''",
    )
    ensure_column(
        connection,
        "accounts",
        "lifecycle_status",
        "TEXT NOT NULL DEFAULT 'Active'",
    )
    ensure_column(
        connection,
        "accounts",
        "restrictions_json",
        "TEXT NOT NULL DEFAULT '[]'",
    )
    migrate_multi_profile_opportunity_targets(connection)
    ensure_column(
        connection,
        "profile_tracker_settings",
        "this_month_mode",
        "TEXT NOT NULL DEFAULT 'Calendar'",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "default_free_bet_underlay_factor",
        "TEXT NOT NULL DEFAULT '0.928'",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "default_free_bet_overlay_factor",
        "TEXT NOT NULL DEFAULT '1.3'",
    )
    ensure_column(
        connection,
        "fee_period_revisions",
        "fee_base_source_version",
        "TEXT NOT NULL DEFAULT 'monthly-settled-final-v1'",
    )
    ensure_column(
        connection,
        "fee_period_revisions",
        "fee_base_breakdown_json",
        "TEXT NOT NULL DEFAULT '{}'",
    )
    ensure_column(
        connection,
        "profile_tracker_settings",
        "default_bonus_retention_percent",
        "TEXT NOT NULL DEFAULT '0.7'",
    )
    for column_name, definition in (
        ("approved_at", "TEXT NOT NULL DEFAULT ''"),
        ("import_started_at", "TEXT NOT NULL DEFAULT ''"),
        ("completed_at", "TEXT NOT NULL DEFAULT ''"),
        ("checkpoint_id", "TEXT NOT NULL DEFAULT ''"),
        ("result_json", "TEXT NOT NULL DEFAULT '{}'"),
        ("rollback_status", "TEXT NOT NULL DEFAULT ''"),
        ("rolled_back_at", "TEXT NOT NULL DEFAULT ''"),
    ):
        ensure_column(connection, "profile_import_runs", column_name, definition)
    for column_name, definition in (
        ("imported_historical_pnl", "TEXT NOT NULL DEFAULT ''"),
        ("calculation_provenance", "TEXT NOT NULL DEFAULT 'native'"),
        ("import_run_id", "TEXT NOT NULL DEFAULT ''"),
        ("source_import_id", "TEXT NOT NULL DEFAULT ''"),
    ):
        ensure_column(connection, "each_way_extra_places", column_name, definition)
    for column_name in (
        "wagering_base",
        "custom_wager_base",
        "wagering_completed",
        "rtp_percent",
        "reward_type",
        "reward_wager_multiplier",
        "reward_wager_target",
        "reward_required_spins",
        "reward_wagering_completed",
        "reward_rtp_percent",
        "expected_reward_cash_value",
        "qualifying_expected_loss",
        "reward_expected_loss",
        "other_expected_costs",
        "campaign_ev",
        "own_cash_committed",
        "cash_returned",
        "settlement_other_costs",
    ):
        ensure_column(connection, "casino_offers", column_name, "TEXT NOT NULL DEFAULT ''")
    migrate_import_source_identity(connection)
    migrate_legacy_import_attempt_history(connection)
    seed_database(connection)
    seed_bookmaker_catalogue_from_existing(connection)


def migrate_legacy_import_attempt_history(connection: Any) -> None:
    """Copy the former mutable run-level recovery rows into one explicit legacy attempt."""
    executions = connection.execute(
        "SELECT * FROM profile_import_executions ORDER BY import_run_id"
    ).fetchall()
    for execution in executions:
        import_run_id = str(execution["import_run_id"])
        if (
            connection.execute(
                "SELECT 1 FROM profile_import_attempts WHERE import_run_id = ? LIMIT 1",
                (import_run_id,),
            ).fetchone()
            is not None
        ):
            continue
        run = connection.execute(
            "SELECT result_json, rollback_status, rolled_back_at "
            "FROM profile_import_runs WHERE import_run_id = ?",
            (import_run_id,),
        ).fetchone()
        result = json.loads(str(run["result_json"] or "{}")) if run is not None else {}
        execution_id = str(execution["execution_id"])
        connection.execute(
            """
            INSERT INTO profile_import_attempts (
              execution_id, import_run_id, profile_id, actor_email, attempt_number,
              status, stage, stage_cursor, completed_units, total_units, progress_json,
              error_json, reconciliation_json, post_import_checksum,
              post_import_manifest_json, rollback_status, rolled_back_at,
              legacy_ambiguous, started_at, updated_at, completed_at
            ) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, 1, ?, ?, ?)
            """,
            (
                execution_id,
                import_run_id,
                execution["profile_id"],
                execution["actor_email"],
                execution["status"],
                execution["stage"],
                execution["stage_cursor"],
                execution["completed_units"],
                execution["total_units"],
                execution["progress_json"],
                execution["error_json"],
                json.dumps(result.get("post_import_reconciliation") or {}, sort_keys=True),
                str(result.get("post_import_state_checksum") or ""),
                str(run["rollback_status"] or "") if run is not None else "",
                str(run["rolled_back_at"] or "") if run is not None else "",
                execution["started_at"],
                execution["updated_at"],
                execution["completed_at"],
            ),
        )
        checkpoint = connection.execute(
            "SELECT * FROM profile_import_checkpoints WHERE import_run_id = ?",
            (import_run_id,),
        ).fetchone()
        if checkpoint is not None:
            connection.execute(
                """
                INSERT INTO profile_import_attempt_checkpoints (
                  checkpoint_id, execution_id, import_run_id, profile_id,
                  pre_import_checksum, snapshot_json, snapshot_checksum, status,
                  created_at, rolled_back_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(checkpoint_id) DO NOTHING
                """,
                (
                    checkpoint["checkpoint_id"],
                    execution_id,
                    import_run_id,
                    checkpoint["profile_id"],
                    checkpoint["snapshot_checksum"],
                    checkpoint["snapshot_json"],
                    checkpoint["snapshot_checksum"],
                    checkpoint["status"],
                    checkpoint["created_at"],
                    checkpoint["restored_at"],
                ),
            )
        audits = connection.execute(
            "SELECT * FROM profile_import_write_audit WHERE import_run_id = ?",
            (import_run_id,),
        ).fetchall()
        for audit in audits:
            before_json = str(audit["before_json"] or "{}")
            after_json = str(audit["after_json"] or "{}")
            connection.execute(
                """
                INSERT INTO profile_import_attempt_write_audit (
                  execution_id, import_run_id, import_key, profile_id, entity_type,
                  entity_id, operation, before_json, after_json, before_fingerprint,
                  after_fingerprint, created_at, rolled_back_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(execution_id, import_key) DO NOTHING
                """,
                (
                    execution_id,
                    import_run_id,
                    audit["import_key"],
                    audit["profile_id"],
                    audit["entity_type"],
                    audit["entity_id"],
                    audit["operation"],
                    before_json,
                    after_json,
                    hashlib.sha256(before_json.encode()).hexdigest(),
                    hashlib.sha256(after_json.encode()).hexdigest(),
                    audit["created_at"],
                    audit["rolled_back_at"],
                ),
            )


def seed_bookmaker_catalogue_from_existing(connection: sqlite3.Connection) -> None:
    timestamp = utc_now()
    connection.execute(
        """
        INSERT INTO fund_manager_settings (
          fund_manager_id,
          bookmaker_display_mode,
          created_at,
          updated_at
        ) VALUES ('fund-manager-local', 'Name', ?, ?)
        ON CONFLICT(fund_manager_id) DO NOTHING
        """,
        (timestamp, timestamp),
    )

    rows = connection.execute(
        """
        SELECT account AS brand_name
        FROM accounts
        WHERE type = 'Bookie' AND TRIM(account) <> ''
        UNION
        SELECT bookmaker AS brand_name
        FROM sportsbook_bets
        WHERE TRIM(bookmaker) <> ''
        UNION
        SELECT bookmaker AS brand_name
        FROM free_bets
        WHERE TRIM(bookmaker) <> ''
        UNION
        SELECT bookmaker AS brand_name
        FROM casino_offers
        WHERE TRIM(bookmaker) <> ''
        UNION
        SELECT option_value AS brand_name
        FROM profile_lookup_values
        WHERE lookup_type = 'bookmaker' AND TRIM(option_value) <> ''
        ORDER BY brand_name COLLATE NOCASE
        """
    ).fetchall()

    for row in rows:
        brand_name = str(row["brand_name"]).strip()
        existing = connection.execute(
            """
            SELECT bookmaker_id
            FROM bookmaker_catalogue
            WHERE brand_name = ? COLLATE NOCASE
            """,
            (brand_name,),
        ).fetchone()
        if existing is None:
            bookmaker_id = f"BM-{uuid4().hex[:10].upper()}"
            connection.execute(
                """
                INSERT INTO bookmaker_catalogue (
                  bookmaker_id,
                  brand_name,
                  short_display_name,
                  legal_operator,
                  operator_group,
                  platform,
                  risk_team,
                  licence_reference,
                  licence_status,
                  canonical_domain,
                  status,
                  foreground_colour,
                  background_colour,
                  logo_asset_path,
                  source,
                  confidence,
                  last_verified_date,
                  created_at,
                  updated_at
                ) VALUES (?, ?, ?, '', '', '', '', '', '', '', 'Active',
                          '#FFFFFF', '#455A64', '', 'Local historical authority',
                          'Unverified', '', ?, ?)
                """,
                (bookmaker_id, brand_name, brand_name[:32], timestamp, timestamp),
            )
        else:
            bookmaker_id = str(existing["bookmaker_id"])

        connection.execute(
            """
            UPDATE accounts
            SET bookmaker_id = ?
            WHERE type = 'Bookie'
              AND bookmaker_id IS NULL
              AND account = ? COLLATE NOCASE
            """,
            (bookmaker_id, brand_name),
        )


def migrate_multi_profile_opportunity_targets(connection: sqlite3.Connection) -> None:
    table = connection.execute(
        "SELECT sql FROM sqlite_master WHERE type = 'table' "
        "AND name = 'multi_profile_opportunity_targets'"
    ).fetchone()
    if table is None:
        return
    normalized_sql = " ".join(str(table["sql"] or "").lower().split())
    if "unique (opportunity_id, profile_id)" not in normalized_sql:
        return

    connection.executescript(
        """
        CREATE TABLE multi_profile_opportunity_targets_v2 (
          target_id TEXT PRIMARY KEY,
          opportunity_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          bookmaker TEXT NOT NULL DEFAULT '',
          eligibility_state TEXT NOT NULL,
          eligibility_reasons_json TEXT NOT NULL,
          workflow_reasons_json TEXT NOT NULL DEFAULT '[]',
          workflow_state TEXT NOT NULL,
          sportsbook_bet_id TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (opportunity_id)
            REFERENCES multi_profile_opportunities(opportunity_id)
            ON DELETE CASCADE,
          FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
          FOREIGN KEY (sportsbook_bet_id)
            REFERENCES sportsbook_bets(sportsbook_bet_id)
            ON DELETE SET NULL
        );
        INSERT INTO multi_profile_opportunity_targets_v2 (
          target_id, opportunity_id, profile_id, bookmaker,
          eligibility_state, eligibility_reasons_json, workflow_reasons_json,
          workflow_state, sportsbook_bet_id, created_at, updated_at
        )
        SELECT target_id, opportunity_id, profile_id, bookmaker,
               eligibility_state, eligibility_reasons_json, workflow_reasons_json,
               workflow_state, sportsbook_bet_id, created_at, updated_at
        FROM multi_profile_opportunity_targets;
        DROP TABLE multi_profile_opportunity_targets;
        ALTER TABLE multi_profile_opportunity_targets_v2
          RENAME TO multi_profile_opportunity_targets;
        """
    )


def migrate_import_source_identity(connection: sqlite3.Connection) -> None:
    """Replace the former global sheet key with a Profile-scoped logical identity."""

    columns = connection.execute("PRAGMA table_info(import_source_records)").fetchall()
    if not columns:
        return
    primary_key = [
        str(row["name"])
        for row in sorted((row for row in columns if int(row["pk"])), key=lambda row: row["pk"])
    ]
    has_namespace = any(str(row["name"]) == "source_namespace" for row in columns)
    expected_key = ["profile_id", "source_namespace", "source_record_id"]
    if not has_namespace or primary_key != expected_key:
        namespace_expression = (
            "CASE source_sheet "
            "WHEN 'Accounts' THEN 'account' "
            "WHEN 'Sportsbook Bets' THEN 'sportsbook' "
            "WHEN 'Sportsbook' THEN 'sportsbook' "
            "WHEN 'Free Bets' THEN 'free_bet' "
            "WHEN 'Casino Offers' THEN 'casino' "
            "WHEN 'Casino' THEN 'casino' "
            "WHEN 'Each Way / Extra Places' THEN 'extra_place' "
            "WHEN 'Extra Places' THEN 'extra_place' "
            "WHEN 'Cash Adjustments' THEN 'cash_adjustment' "
            "ELSE 'legacy_' || lower(replace(trim(source_sheet), ' ', '_')) END"
        )
        source_namespace_select = (
            "source_namespace" if has_namespace else namespace_expression
        )
        connection.executescript(
            f"""
            CREATE TABLE import_source_records_v2 (
              source_namespace TEXT NOT NULL DEFAULT '',
              source_sheet TEXT NOT NULL,
              source_record_id TEXT NOT NULL,
              profile_id TEXT NOT NULL,
              source_hash TEXT NOT NULL,
              import_batch_id TEXT NOT NULL,
              entity_type TEXT NOT NULL DEFAULT '',
              entity_id TEXT NOT NULL DEFAULT '',
              imported_at TEXT NOT NULL,
              PRIMARY KEY (profile_id, source_namespace, source_record_id),
              FOREIGN KEY (profile_id) REFERENCES profiles(profile_id) ON DELETE CASCADE,
              FOREIGN KEY (import_batch_id) REFERENCES import_batches(import_batch_id)
            );
            INSERT INTO import_source_records_v2 (
              source_namespace, source_sheet, source_record_id, profile_id, source_hash,
              import_batch_id, entity_type, entity_id, imported_at
            )
            SELECT {source_namespace_select}, source_sheet, source_record_id, profile_id,
                   source_hash, import_batch_id, entity_type, entity_id, imported_at
            FROM import_source_records;
            DROP TABLE import_source_records;
            ALTER TABLE import_source_records_v2 RENAME TO import_source_records;
            """
        )

    connection.execute(
        """
        UPDATE free_bets
        SET origin_qual_bet_resolution_state = 'not_applicable',
            origin_qual_bet_resolution_json = '{"schema_version":1,"basis":"no_parent"}'
        WHERE TRIM(origin_qual_bet_id) = ''
        """
    )
    connection.executescript(
        """
        CREATE TRIGGER IF NOT EXISTS free_bet_parent_resolution_guard_insert
        BEFORE INSERT ON free_bets
        WHEN NEW.origin_qual_bet_resolution_state NOT IN (
               'resolved', 'missing', 'ambiguous', 'legacy_unresolved', 'not_applicable'
             )
          OR (NEW.origin_qual_bet_resolution_state = 'resolved' AND (
                trim(NEW.origin_qual_bet_id) = ''
                OR trim(NEW.origin_qual_bet_native_id) = ''
                OR NOT EXISTS (
                  SELECT 1 FROM sportsbook_bets
                  WHERE profile_id = NEW.profile_id
                    AND sportsbook_bet_id = NEW.origin_qual_bet_native_id
                )
             ))
          OR (NEW.origin_qual_bet_resolution_state <> 'resolved'
              AND trim(NEW.origin_qual_bet_native_id) <> '')
        BEGIN SELECT RAISE(ABORT, 'invalid Profile-scoped imported-parent resolution'); END;

        CREATE TRIGGER IF NOT EXISTS free_bet_parent_resolution_guard_update
        BEFORE UPDATE OF profile_id, origin_qual_bet_id, origin_qual_bet_native_id,
                         origin_qual_bet_resolution_state ON free_bets
        WHEN NEW.origin_qual_bet_resolution_state NOT IN (
               'resolved', 'missing', 'ambiguous', 'legacy_unresolved', 'not_applicable'
             )
          OR (NEW.origin_qual_bet_resolution_state = 'resolved' AND (
                trim(NEW.origin_qual_bet_id) = ''
                OR trim(NEW.origin_qual_bet_native_id) = ''
                OR NOT EXISTS (
                  SELECT 1 FROM sportsbook_bets
                  WHERE profile_id = NEW.profile_id
                    AND sportsbook_bet_id = NEW.origin_qual_bet_native_id
                )
             ))
          OR (NEW.origin_qual_bet_resolution_state <> 'resolved'
              AND trim(NEW.origin_qual_bet_native_id) <> '')
        BEGIN SELECT RAISE(ABORT, 'invalid Profile-scoped imported-parent resolution'); END;
        """
    )
    connection.execute(
        """
        UPDATE free_bets
        SET origin_qual_bet_source_namespace = 'sportsbook',
            origin_qual_bet_resolution_state = 'legacy_unresolved',
            origin_qual_bet_resolution_json =
              '{"schema_version":1,"basis":"historical_relationship_not_reconstructed"}'
        WHERE TRIM(origin_qual_bet_id) <> ''
          AND origin_qual_bet_resolution_state = 'legacy_unresolved'
        """
    )


def ensure_column(
    connection: sqlite3.Connection,
    table_name: str,
    column_name: str,
    column_definition: str,
) -> None:
    existing = {
        row["name"] for row in connection.execute(f"PRAGMA table_info({table_name})").fetchall()
    }
    if column_name not in existing:
        connection.execute(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {column_definition}")


def seed_database(connection: sqlite3.Connection) -> None:
    profile_count = connection.execute("SELECT COUNT(*) FROM profiles").fetchone()[0]
    account_count = connection.execute("SELECT COUNT(*) FROM accounts").fetchone()[0]
    sportsbook_count = connection.execute("SELECT COUNT(*) FROM sportsbook_bets").fetchone()[0]
    free_bet_count = connection.execute("SELECT COUNT(*) FROM free_bets").fetchone()[0]
    cash_adjustment_count = connection.execute("SELECT COUNT(*) FROM cash_adjustments").fetchone()[
        0
    ]
    casino_offer_count = connection.execute("SELECT COUNT(*) FROM casino_offers").fetchone()[0]
    commission_count = connection.execute(
        "SELECT COUNT(*) FROM profile_exchange_commissions"
    ).fetchone()[0]
    tracker_settings_count = connection.execute(
        "SELECT COUNT(*) FROM profile_tracker_settings"
    ).fetchone()[0]
    lookup_value_count = connection.execute(
        "SELECT COUNT(*) FROM profile_lookup_values"
    ).fetchone()[0]

    def seed_workbook_offer_name_lookup_values() -> None:
        workbook_offer_names = load_workbook_offer_name_lookup_values()
        if not workbook_offer_names:
            return

        profile_ids = [
            row[0]
            for row in connection.execute(
                """
                SELECT profile_id
                FROM profiles
                ORDER BY profile_id ASC
                """
            ).fetchall()
        ]
        if not profile_ids:
            return

        timestamp = utc_now()
        existing_values = {
            (row["profile_id"], row["option_value"].casefold())
            for row in connection.execute(
                """
                SELECT profile_id, option_value
                FROM profile_lookup_values
                WHERE lookup_type = 'offer_name'
                """
            ).fetchall()
        }

        for profile_id in profile_ids:
            for option_value in workbook_offer_names:
                key = (profile_id, option_value.casefold())
                if key in existing_values:
                    continue
                existing_values.add(key)
                connection.execute(
                    """
                    INSERT INTO profile_lookup_values (
                      lookup_value_id,
                      profile_id,
                      lookup_type,
                      option_value,
                      created_at,
                      updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        f"LOOKUP-{uuid4().hex[:8].upper()}",
                        profile_id,
                        "offer_name",
                        option_value,
                        timestamp,
                        timestamp,
                    ),
                )

    if (
        profile_count > 0
        and account_count > 0
        and sportsbook_count > 0
        and free_bet_count > 0
        and cash_adjustment_count > 0
        and casino_offer_count > 0
        and commission_count > 0
        and tracker_settings_count > 0
        and lookup_value_count > 0
    ):
        seed_workbook_offer_name_lookup_values()
        return

    seed = load_tracker_seed()
    if seed is None:
        seed_workbook_offer_name_lookup_values()
        return

    if profile_count == 0:
        for profile in seed.get("profiles", []):
            connection.execute(
                """
                INSERT INTO profiles (
                  profile_id,
                  display_name,
                  profile_code,
                  status,
                  tracking_start_date,
                  management_fee_percent,
                  investment_fee_percent,
                  current_cash_snapshot
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    profile["profileId"],
                    profile["displayName"],
                    profile["profileCode"],
                    profile["status"],
                    profile["trackingStartDate"],
                    profile["managementFeePercent"],
                    profile["investmentFeePercent"],
                    profile["currentCashSnapshot"],
                ),
            )

    if account_count == 0:
        timestamp = utc_now()
        for profile in seed.get("profiles", []):
            for row in profile.get("trackerData", {}).get("accounts", []):
                payload = {
                    "account_id": row.get("id", f"seed-{uuid4().hex[:8]}"),
                    "profile_id": profile["profileId"],
                    "account": normalize_seed_text(row.get("account"), "Account"),
                    "type": normalize_seed_text(row.get("type"), "Bookie"),
                    "counts_in_cash_total": int(
                        parse_seed_bool(row.get("countsInCashTotal", True))
                    ),
                    "channel": normalize_seed_text(row.get("channel"), "Unknown"),
                    "access_channels_json": __import__(
                        "openforge_api.account_channels", fromlist=["access_channels_json"]
                    ).access_channels_json(
                        __import__(
                            "openforge_api.account_channels",
                            fromlist=["access_channels_from_legacy"],
                        ).access_channels_from_legacy(
                            normalize_seed_text(row.get("channel"), "Unknown")
                        )
                    ),
                    "status": normalize_seed_text(row.get("status"), "Active"),
                    "current_balance": normalize_seed_text(row.get("currentBalance")),
                    "pending_withdrawal_amount": normalize_seed_text(
                        row.get("pendingWithdrawalAmount")
                    ),
                    "last_balance_update": normalize_seed_text(row.get("lastBalanceUpdate")),
                    "group_name": normalize_seed_text(row.get("group")),
                    "platform": normalize_seed_text(row.get("platform")),
                    "created_at": timestamp,
                    "updated_at": timestamp,
                }
                connection.execute(
                    """
                    INSERT INTO accounts (
                      account_id,
                      profile_id,
                      account,
                      type,
                      counts_in_cash_total,
                      channel,
                      access_channels_json,
                      status,
                      current_balance,
                      pending_withdrawal_amount,
                      last_balance_update,
                      group_name,
                      platform,
                      created_at,
                      updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    tuple(payload.values()),
                )
                write_account_audit_entry(
                    connection=connection,
                    account_id=payload["account_id"],
                    profile_id=payload["profile_id"],
                    action="seeded",
                    payload=payload,
                )

    if commission_count == 0:
        timestamp = utc_now()
        seeded_settings: set[tuple[str, str]] = set()
        for profile in seed.get("profiles", []):
            profile_id = profile["profileId"]
            sportsbook_rows = profile.get("trackerData", {}).get("sportsbook-bets", [])
            free_bet_rows = profile.get("trackerData", {}).get("free-bets", [])
            for row in [*sportsbook_rows, *free_bet_rows]:
                exchange_name = normalize_seed_text(row.get("exchange"))
                if not exchange_name:
                    continue
                key = (profile_id, exchange_name)
                if key in seeded_settings:
                    continue
                seeded_settings.add(key)
                commission_rate = normalize_seed_text(row.get("layCommission1"))
                connection.execute(
                    """
                    INSERT INTO profile_exchange_commissions (
                      profile_id,
                      exchange_name,
                      commission_rate,
                      created_at,
                      updated_at
                    ) VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        profile_id,
                        exchange_name,
                        commission_rate,
                        timestamp,
                        timestamp,
                    ),
                )

    if tracker_settings_count == 0:
        timestamp = utc_now()
        for profile in seed.get("profiles", []):
            connection.execute(
                """
                INSERT INTO profile_tracker_settings (
                  profile_id,
                  active_date_preset,
                  custom_start_date,
                  custom_end_date,
                  range_back_days,
                  range_forward_days,
                  mug_bet_frequency_days,
                  free_bet_expiry_alert_window_days,
                  use_global_date_range_toggle,
                  this_month_mode,
                  default_free_bet_underlay_factor,
                  default_free_bet_overlay_factor,
                  default_bonus_retention_percent,
                  default_exchange_name,
                  dashboard_view_mode,
                  weekly_profit_target,
                  monthly_profit_target,
                  annual_profit_target,
                  created_at,
                  updated_at
                ) VALUES (
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                )
                """,
                (
                    profile["profileId"],
                    "Week (Mon-Sun)",
                    "",
                    "",
                    0,
                    0,
                    14,
                    3,
                    1,
                    "Calendar",
                    "0.928",
                    "1.3",
                    "0.7",
                    "",
                    "High-Density",
                    "",
                    "",
                    "",
                    timestamp,
                    timestamp,
                ),
            )

    if lookup_value_count == 0:
        timestamp = utc_now()
        seeded_values: set[tuple[str, str, str]] = set()

        def seed_lookup_value(profile_id: str, lookup_type: str, option_value: str) -> None:
            normalized_value = normalize_seed_text(option_value)
            if not normalized_value:
                return
            key = (profile_id, lookup_type, normalized_value.casefold())
            if key in seeded_values:
                return
            seeded_values.add(key)
            connection.execute(
                """
                INSERT INTO profile_lookup_values (
                  lookup_value_id,
                  profile_id,
                  lookup_type,
                  option_value,
                  created_at,
                  updated_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    f"LOOKUP-{uuid4().hex[:8].upper()}",
                    profile_id,
                    lookup_type,
                    normalized_value,
                    timestamp,
                    timestamp,
                ),
            )

        for profile in seed.get("profiles", []):
            profile_id = profile["profileId"]
            tracker_data = profile.get("trackerData", {})
            for row in tracker_data.get("accounts", []):
                account_name = normalize_seed_text(row.get("account"))
                account_type = normalize_seed_text(row.get("type"))
                if account_type == "Bookie":
                    seed_lookup_value(profile_id, "bookmaker", account_name)
                if account_type == "Exchange":
                    seed_lookup_value(profile_id, "exchange", account_name)
                seed_lookup_value(profile_id, "group", row.get("group"))
                seed_lookup_value(profile_id, "platform", row.get("platform"))
            for row in tracker_data.get("sportsbook-bets", []):
                seed_lookup_value(profile_id, "bookmaker", row.get("bookmaker"))
                seed_lookup_value(profile_id, "exchange", row.get("exchange"))
            for row in tracker_data.get("free-bets", []):
                seed_lookup_value(profile_id, "bookmaker", row.get("bookmaker"))
                seed_lookup_value(profile_id, "exchange", row.get("exchange"))
            for row in tracker_data.get("casino-offers", []):
                seed_lookup_value(profile_id, "bookmaker", row.get("bookmaker"))
                seed_lookup_value(profile_id, "casino_offer_name", row.get("offerName"))

    seed_workbook_offer_name_lookup_values()

    if sportsbook_count == 0:
        timestamp = utc_now()
        for profile in seed.get("profiles", []):
            for row in profile.get("trackerData", {}).get("sportsbook-bets", []):
                payload = {
                    "sportsbook_bet_id": row.get("id", f"seed-{uuid4().hex[:8]}"),
                    "profile_id": profile["profileId"],
                    "event_name": normalize_seed_text(
                        row.get("eventName"), f"Seed event {row.get('id', '')}".strip()
                    ),
                    "offer_text": normalize_seed_text(row.get("offer")),
                    "bookmaker": normalize_seed_text(row.get("bookmaker"), "Bookmaker A"),
                    "offer_type": normalize_seed_text(row.get("offerType")),
                    "bet_type": normalize_seed_text(row.get("betType")),
                    "offer_name": normalize_seed_text(row.get("offerName")),
                    "fixture_type": normalize_seed_text(row.get("fixtureType")),
                    "market": normalize_seed_text(row.get("market")),
                    "status": normalize_seed_text(row.get("status"), "Prospecting"),
                    "result": normalize_seed_text(row.get("result"), "Pending"),
                    "back_stake": normalize_seed_text(row.get("backStake")),
                    "back_odds": normalize_seed_text(row.get("backOdds")),
                    "bonus_trigger": "",
                    "maximum_bonus": "",
                    "bonus_retention_rate": "70",
                    "match_strategy": normalize_seed_text(row.get("matchStrategy"), "Standard"),
                    "lay_odds_1": normalize_seed_text(row.get("layOdds1")),
                    "multi_lay_outcome_1_name": "",
                    "multi_lay_outcomes_json": "[]",
                    "lay_actual": normalize_seed_text(row.get("layActual")),
                    "lay_matched_stake_1": normalize_seed_text(row.get("layMatchedStake1")),
                    "lay_commission_1": normalize_seed_text(row.get("layCommission1")),
                    "exchange_name": normalize_seed_text(row.get("exchange"), "Exchange A"),
                    "date_settled": normalize_seed_text(row.get("dateSettling")),
                    "user_notes": "",
                    "manual_override_value": "",
                    "manual_override_reason": "",
                    "created_at": timestamp,
                    "updated_at": timestamp,
                }
                connection.execute(
                    """
                    INSERT INTO sportsbook_bets (
                      sportsbook_bet_id,
                      profile_id,
                      event_name,
                      offer_text,
                      bookmaker,
                      offer_type,
                      bet_type,
                      offer_name,
                      fixture_type,
                      market,
                      status,
                      result,
                      back_stake,
                      back_odds,
                      bonus_trigger,
                      maximum_bonus,
                      bonus_retention_rate,
                      match_strategy,
                      lay_odds_1,
                      multi_lay_outcome_1_name,
                      multi_lay_outcomes_json,
                      lay_actual,
                      lay_matched_stake_1,
                      lay_commission_1,
                      exchange_name,
                      date_settled,
                      user_notes,
                      manual_override_value,
                      manual_override_reason,
                      created_at,
                      updated_at
                    ) VALUES (
                      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                    )
                    """,
                    tuple(payload.values()),
                )
                write_audit_entry(
                    connection=connection,
                    sportsbook_bet_id=payload["sportsbook_bet_id"],
                    profile_id=payload["profile_id"],
                    action="seeded",
                    payload=payload,
                )

    if free_bet_count == 0:
        timestamp = utc_now()
        for profile in seed.get("profiles", []):
            for row in profile.get("trackerData", {}).get("free-bets", []):
                payload = {
                    "free_bet_id": row.get("id", f"seed-{uuid4().hex[:8]}"),
                    "profile_id": profile["profileId"],
                    "event_name": normalize_seed_text(
                        row.get("eventName"), f"Seed event {row.get('id', '')}".strip()
                    ),
                    "offer_text": normalize_seed_text(row.get("offer")),
                    "bookmaker": normalize_seed_text(row.get("bookmaker"), "Bookmaker A"),
                    "offer_type": normalize_seed_text(row.get("offerType")),
                    "bet_type": normalize_seed_text(row.get("betType")),
                    "offer_name": normalize_seed_text(row.get("offerName")),
                    "fixture_type": normalize_seed_text(row.get("fixtureType")),
                    "status": normalize_seed_text(row.get("status"), "Prospecting"),
                    "result": normalize_seed_text(row.get("result"), "Pending"),
                    "retention_mode": normalize_seed_text(row.get("retentionMode"), "SNR"),
                    "free_bet_value": normalize_seed_text(row.get("freeBetValue")),
                    "back_odds": normalize_seed_text(row.get("backOdds")),
                    "match_strategy": normalize_seed_text(row.get("matchStrategy"), "Standard"),
                    "lay_odds_1": normalize_seed_text(row.get("layOdds1")),
                    "lay_actual": normalize_seed_text(row.get("layActual")),
                    "lay_matched_stake_1": normalize_seed_text(row.get("layMatchedStake1")),
                    "lay_commission_1": normalize_seed_text(row.get("layCommission1")),
                    "exchange_name": normalize_seed_text(row.get("exchange"), "Exchange A"),
                    "expiry_datetime": normalize_seed_text(row.get("expiryDateTime")),
                    "date_settled": normalize_seed_text(row.get("dateSettling")),
                    "origin_qual_bet_id": normalize_seed_text(row.get("originQualBetID")),
                    "offer_group_id": normalize_seed_text(row.get("offerGroupID")),
                    "user_notes": "",
                    "manual_override_value": "",
                    "manual_override_reason": "",
                    "created_at": timestamp,
                    "updated_at": timestamp,
                }
                connection.execute(
                    """
                    INSERT INTO free_bets (
                      free_bet_id,
                      profile_id,
                      event_name,
                      offer_text,
                      bookmaker,
                      offer_type,
                      bet_type,
                      offer_name,
                      fixture_type,
                      status,
                      result,
                      retention_mode,
                      free_bet_value,
                      back_odds,
                      match_strategy,
                      lay_odds_1,
                      lay_actual,
                      lay_matched_stake_1,
                      lay_commission_1,
                      exchange_name,
                      expiry_datetime,
                      date_settled,
                      origin_qual_bet_id,
                      offer_group_id,
                      user_notes,
                      manual_override_value,
                      manual_override_reason,
                      created_at,
                      updated_at
                    ) VALUES (
                      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                    )
                    """,
                    tuple(payload.values()),
                )
                write_free_bet_audit_entry(
                    connection=connection,
                    free_bet_id=payload["free_bet_id"],
                    profile_id=payload["profile_id"],
                    action="seeded",
                    payload=payload,
                )

    if cash_adjustment_count == 0:
        timestamp = utc_now()
        for profile in seed.get("profiles", []):
            for row in profile.get("trackerData", {}).get("cash-adjustments", []):
                payload = {
                    "cash_adjustment_id": row.get("id", f"seed-{uuid4().hex[:8]}"),
                    "profile_id": profile["profileId"],
                    "adjustment_date": normalize_seed_text(row.get("adjustmentDate")),
                    "direction": normalize_seed_text(row.get("direction"), "Out"),
                    "amount": normalize_seed_text(row.get("amount")),
                    "adjustment_type": normalize_seed_text(
                        row.get("adjustmentType"),
                        "Withdrawal",
                    ),
                    "affects_investment": int(parse_seed_bool(row.get("affectsInvestment"))),
                    "affects_cash_snapshot": int(parse_seed_bool(row.get("affectsCashSnapshot"))),
                    "linked_account": normalize_seed_text(row.get("linkedAccount")),
                    "description": normalize_seed_text(row.get("description")),
                    "created_at": timestamp,
                    "updated_at": timestamp,
                }
                connection.execute(
                    """
                    INSERT INTO cash_adjustments (
                      cash_adjustment_id,
                      profile_id,
                      adjustment_date,
                      direction,
                      amount,
                      adjustment_type,
                      affects_investment,
                      affects_cash_snapshot,
                      linked_account,
                      description,
                      created_at,
                      updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    tuple(payload.values()),
                )
                write_cash_adjustment_audit_entry(
                    connection=connection,
                    cash_adjustment_id=payload["cash_adjustment_id"],
                    profile_id=payload["profile_id"],
                    action="seeded",
                    payload=payload,
                )

    if casino_offer_count == 0:
        timestamp = utc_now()
        for profile in seed.get("profiles", []):
            for row in profile.get("trackerData", {}).get("casino-offers", []):
                payload = {
                    "casino_offer_id": row.get("id", f"seed-{uuid4().hex[:8]}"),
                    "profile_id": profile["profileId"],
                    "offer_group_id": normalize_seed_text(row.get("offerGroupId")),
                    "date_started": normalize_seed_text(row.get("dateStarted")),
                    "date_settling": normalize_seed_text(
                        row.get("dateSettling"),
                        normalize_seed_text(row.get("dateStarted")),
                    ),
                    "expiry_datetime": normalize_seed_text(row.get("expiryDateTime")),
                    "bookmaker": normalize_seed_text(row.get("bookmaker"), "Bookmaker A"),
                    "offer_type": normalize_seed_text(row.get("offerType"), "None"),
                    "offer_name": normalize_seed_text(row.get("offerName")),
                    "game": normalize_seed_text(row.get("game")),
                    "cash_stake": normalize_seed_text(row.get("cashStake")),
                    "credit_amount": normalize_seed_text(row.get("creditAmount")),
                    "bonus_amount": normalize_seed_text(row.get("bonusAmount")),
                    "wager_multiplier": normalize_seed_text(row.get("wagerMultiplier")),
                    "wager_target": normalize_seed_text(row.get("wagerTarget")),
                    "required_spins": normalize_seed_text(row.get("requiredSpins")),
                    "spin_stake": normalize_seed_text(row.get("spinStake")),
                    "free_spins_awarded": normalize_seed_text(row.get("freeSpinsAwarded")),
                    "free_spins_value": normalize_seed_text(row.get("freeSpinsValue")),
                    "status": normalize_seed_text(row.get("status"), "Prospecting"),
                    "result": normalize_seed_text(row.get("result"), "Pending"),
                    "calc_net_pnl": normalize_seed_text(row.get("calcNetPnL")),
                    "final_net_pnl": normalize_seed_text(row.get("finalNetPnL")),
                    "user_notes": normalize_seed_text(row.get("userNotes")),
                    "created_at": timestamp,
                    "updated_at": timestamp,
                }
                connection.execute(
                    """
                    INSERT INTO casino_offers (
                      casino_offer_id,
                      profile_id,
                      offer_group_id,
                      date_started,
                      date_settling,
                      expiry_datetime,
                      bookmaker,
                      offer_type,
                      offer_name,
                      game,
                      cash_stake,
                      credit_amount,
                      bonus_amount,
                      wager_multiplier,
                      wager_target,
                      required_spins,
                      spin_stake,
                      free_spins_awarded,
                      free_spins_value,
                      status,
                      result,
                      calc_net_pnl,
                      final_net_pnl,
                      user_notes,
                      created_at,
                      updated_at
                    ) VALUES (
                      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                    )
                    """,
                    tuple(payload.values()),
                )
                write_casino_offer_audit_entry(
                    connection=connection,
                    casino_offer_id=payload["casino_offer_id"],
                    profile_id=payload["profile_id"],
                    action="seeded",
                    payload=payload,
                )


def write_audit_entry(
    connection: sqlite3.Connection,
    sportsbook_bet_id: str,
    profile_id: str,
    action: str,
    payload: dict[str, Any],
    changed_at: str | None = None,
) -> None:
    connection.execute(
        """
        INSERT INTO sportsbook_bet_audit (
          audit_id,
          sportsbook_bet_id,
          profile_id,
          action,
          changed_at,
          payload_json
        ) VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            f"audit-{uuid4().hex}",
            sportsbook_bet_id,
            profile_id,
            action,
            changed_at or utc_now(),
            json.dumps(payload, sort_keys=True),
        ),
    )


def write_account_audit_entry(
    connection: sqlite3.Connection,
    account_id: str,
    profile_id: str,
    action: str,
    payload: dict[str, Any],
    changed_at: str | None = None,
) -> None:
    connection.execute(
        """
        INSERT INTO account_audit (
          audit_id,
          account_id,
          profile_id,
          action,
          changed_at,
          payload_json
        ) VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            f"audit-{uuid4().hex}",
            account_id,
            profile_id,
            action,
            changed_at or utc_now(),
            json.dumps(payload, sort_keys=True),
        ),
    )


def write_free_bet_audit_entry(
    connection: sqlite3.Connection,
    free_bet_id: str,
    profile_id: str,
    action: str,
    payload: dict[str, Any],
) -> None:
    connection.execute(
        """
        INSERT INTO free_bet_audit (
          audit_id,
          free_bet_id,
          profile_id,
          action,
          changed_at,
          payload_json
        ) VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            f"audit-{uuid4().hex}",
            free_bet_id,
            profile_id,
            action,
            utc_now(),
            json.dumps(payload, sort_keys=True),
        ),
    )


def write_cash_adjustment_audit_entry(
    connection: sqlite3.Connection,
    cash_adjustment_id: str,
    profile_id: str,
    action: str,
    payload: dict[str, Any],
) -> None:
    connection.execute(
        """
        INSERT INTO cash_adjustment_audit (
          audit_id,
          cash_adjustment_id,
          profile_id,
          action,
          changed_at,
          payload_json
        ) VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            f"audit-{uuid4().hex}",
            cash_adjustment_id,
            profile_id,
            action,
            utc_now(),
            json.dumps(payload, sort_keys=True),
        ),
    )


def write_each_way_extra_place_audit_entry(
    connection: sqlite3.Connection,
    each_way_extra_place_id: str,
    profile_id: str,
    action: str,
    payload: dict[str, Any],
) -> None:
    connection.execute(
        """
        INSERT INTO each_way_extra_place_audit (
          audit_id,
          each_way_extra_place_id,
          profile_id,
          action,
          changed_at,
          payload_json
        ) VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            f"audit-{uuid4().hex}",
            each_way_extra_place_id,
            profile_id,
            action,
            utc_now(),
            json.dumps(payload, sort_keys=True),
        ),
    )


def write_casino_offer_audit_entry(
    connection: sqlite3.Connection,
    casino_offer_id: str,
    profile_id: str,
    action: str,
    payload: dict[str, Any],
) -> None:
    connection.execute(
        """
        INSERT INTO casino_offer_audit (
          audit_id,
          casino_offer_id,
          profile_id,
          action,
          changed_at,
          payload_json
        ) VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            f"audit-{uuid4().hex}",
            casino_offer_id,
            profile_id,
            action,
            utc_now(),
            json.dumps(payload, sort_keys=True),
        ),
    )


@dataclass(frozen=True)
class SportsbookBetRecord:
    sportsbook_bet_id: str
    profile_id: str
    event_name: str
    offer_text: str
    bookmaker: str
    offer_type: str
    bet_type: str
    offer_name: str
    fixture_type: str
    market: str
    status: str
    result: str
    back_stake: str
    back_odds: str
    profit_boost_mode: str
    profit_boost_source_json: str | None
    conditional_benefit_json: str | None
    offer_group_id: str
    bet_role: str
    wagering_contribution: str
    promotion_json: str | None
    base_back_odds: str
    profit_boost_percent: str
    maximum_boost_winnings: str
    actual_accepted_back_odds: str
    source_combo_preset_id: str
    source_combo_preset_version: int
    bonus_trigger: str
    maximum_bonus: str
    bonus_retention_rate: str
    match_strategy: str
    lay_odds_1: str
    multi_lay_outcome_1_name: str
    multi_lay_outcomes_json: str
    lay_actual: str
    lay_matched_stake_1: str
    back_placement_confirmed: int | None
    requested_lay_stake: str | None
    lay_commission_1: str
    exchange_name: str
    date_settled: str
    partial_lay_reminder_state: str
    partial_lay_reminder_due_at: str
    partial_lay_reminder_reason: str
    partial_lay_reminder_resolution_note: str
    partial_lay_reminder_resolved_at: str
    partial_lay_reminder_resolved_by: str
    user_notes: str
    manual_override_value: str
    manual_override_reason: str
    created_at: str
    updated_at: str
    lay_plan_json: str | None = None


@dataclass(frozen=True)
class FreeBetRecord:
    free_bet_id: str
    profile_id: str
    event_name: str
    offer_text: str
    bookmaker: str
    offer_type: str
    bet_type: str
    offer_name: str
    fixture_type: str
    status: str
    result: str
    retention_mode: str
    free_bet_value: str
    back_odds: str
    match_strategy: str
    lay_odds_1: str
    lay_actual: str
    lay_matched_stake_1: str
    lay_commission_1: str
    exchange_name: str
    expiry_datetime: str
    date_settled: str
    origin_qual_bet_id: str
    origin_qual_bet_source_namespace: str
    origin_qual_bet_native_id: str
    origin_qual_bet_resolution_state: str
    origin_qual_bet_resolution_json: str
    origin_qual_bet_import_run_id: str
    offer_group_id: str
    source_award_group_id: str
    source_award_split_index: int
    source_award_split_total: int
    source_award_expected_value: str
    source_award_variance_reason: str
    follow_up_reminder_state: str
    follow_up_reminder_due_at: str
    follow_up_reminder_reason: str
    follow_up_reminder_resolution_note: str
    follow_up_reminder_resolved_at: str
    follow_up_reminder_resolved_by: str
    user_notes: str
    manual_override_value: str
    manual_override_reason: str
    created_at: str
    updated_at: str
    lay_plan_json: str | None = None


@dataclass(frozen=True)
class CashAdjustmentRecord:
    cash_adjustment_id: str
    profile_id: str
    adjustment_date: str
    direction: str
    amount: str
    adjustment_type: str
    affects_investment: bool
    affects_cash_snapshot: bool
    linked_account: str
    description: str
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class EachWayExtraPlaceRecord:
    each_way_extra_place_id: str
    profile_id: str
    placed_at: str
    runner: str
    race: str
    bookmaker: str
    bookmaker_account: str
    mode: str
    each_way_stake: str
    back_odds: str
    place_term_numerator: str
    place_term_denominator: str
    bookmaker_places: str
    exchange_places: str
    win_exchange: str
    win_lay_odds: str
    win_commission: str
    actual_win_lay_stake: str
    place_exchange: str
    place_lay_odds: str
    place_commission: str
    actual_place_lay_stake: str
    status: str
    result: str
    finishing_position: str
    imported_historical_pnl: str
    calculation_provenance: str
    import_run_id: str
    source_import_id: str
    user_notes: str
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class CasinoOfferRecord:
    casino_offer_id: str
    profile_id: str
    offer_group_id: str
    date_started: str
    date_settling: str
    expiry_datetime: str
    bookmaker: str
    offer_type: str
    offer_name: str
    game: str
    cash_stake: str
    credit_amount: str
    bonus_amount: str
    wager_multiplier: str
    wager_target: str
    required_spins: str
    spin_stake: str
    free_spins_awarded: str
    free_spins_value: str
    wagering_base: str
    custom_wager_base: str
    wagering_completed: str
    rtp_percent: str
    reward_type: str
    reward_wager_multiplier: str
    reward_wager_target: str
    reward_required_spins: str
    reward_wagering_completed: str
    reward_rtp_percent: str
    expected_reward_cash_value: str
    qualifying_expected_loss: str
    reward_expected_loss: str
    other_expected_costs: str
    campaign_ev: str
    own_cash_committed: str
    cash_returned: str
    settlement_other_costs: str
    status: str
    result: str
    calc_net_pnl: str
    final_net_pnl: str
    user_notes: str
    created_at: str
    updated_at: str


def map_row(row: sqlite3.Row) -> SportsbookBetRecord:
    return SportsbookBetRecord(**dict(row))


def map_free_bet_row(row: sqlite3.Row) -> FreeBetRecord:
    return FreeBetRecord(**dict(row))


def map_cash_adjustment_row(row: sqlite3.Row) -> CashAdjustmentRecord:
    record = dict(row)
    record["affects_investment"] = bool(record["affects_investment"])
    record["affects_cash_snapshot"] = bool(record["affects_cash_snapshot"])
    return CashAdjustmentRecord(**record)


def map_each_way_extra_place_row(row: sqlite3.Row) -> EachWayExtraPlaceRecord:
    return EachWayExtraPlaceRecord(**dict(row))


def map_casino_offer_row(row: sqlite3.Row) -> CasinoOfferRecord:
    return CasinoOfferRecord(**dict(row))


def list_sportsbook_bets(profile_id: str) -> list[SportsbookBetRecord]:
    with connect_read_only() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM sportsbook_bets
            WHERE profile_id = ?
            ORDER BY date_settled DESC, sportsbook_bet_id DESC
            """,
            (profile_id,),
        ).fetchall()
    return [map_row(row) for row in rows]


def get_sportsbook_bet(profile_id: str, sportsbook_bet_id: str) -> SportsbookBetRecord | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM sportsbook_bets
            WHERE profile_id = ? AND sportsbook_bet_id = ?
            """,
            (profile_id, sportsbook_bet_id),
        ).fetchone()
    return None if row is None else map_row(row)


def get_sportsbook_bet_by_id(sportsbook_bet_id: str) -> SportsbookBetRecord | None:
    with connect() as connection:
        row = connection.execute(
            "SELECT * FROM sportsbook_bets WHERE sportsbook_bet_id = ?",
            (sportsbook_bet_id,),
        ).fetchone()
    return None if row is None else map_row(row)


def list_free_bets(profile_id: str) -> list[FreeBetRecord]:
    with connect_read_only() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM free_bets
            WHERE profile_id = ?
            ORDER BY expiry_datetime DESC, free_bet_id DESC
            """,
            (profile_id,),
        ).fetchall()
    return [map_free_bet_row(row) for row in rows]


def get_free_bet(profile_id: str, free_bet_id: str) -> FreeBetRecord | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM free_bets
            WHERE profile_id = ? AND free_bet_id = ?
            """,
            (profile_id, free_bet_id),
        ).fetchone()
    return None if row is None else map_free_bet_row(row)


def get_free_bet_by_id(free_bet_id: str) -> FreeBetRecord | None:
    with connect() as connection:
        row = connection.execute(
            "SELECT * FROM free_bets WHERE free_bet_id = ?",
            (free_bet_id,),
        ).fetchone()
    return None if row is None else map_free_bet_row(row)


def list_cash_adjustments(profile_id: str) -> list[CashAdjustmentRecord]:
    with connect_read_only() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM cash_adjustments
            WHERE profile_id = ?
            ORDER BY adjustment_date DESC, cash_adjustment_id DESC
            """,
            (profile_id,),
        ).fetchall()
    return [map_cash_adjustment_row(row) for row in rows]


def get_cash_adjustment(
    profile_id: str,
    cash_adjustment_id: str,
) -> CashAdjustmentRecord | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM cash_adjustments
            WHERE profile_id = ? AND cash_adjustment_id = ?
            """,
            (profile_id, cash_adjustment_id),
        ).fetchone()
    return None if row is None else map_cash_adjustment_row(row)


def get_cash_adjustment_by_id(
    cash_adjustment_id: str,
) -> CashAdjustmentRecord | None:
    with connect() as connection:
        row = connection.execute(
            "SELECT * FROM cash_adjustments WHERE cash_adjustment_id = ?",
            (cash_adjustment_id,),
        ).fetchone()
    return None if row is None else map_cash_adjustment_row(row)


def list_each_way_extra_places(profile_id: str) -> list[EachWayExtraPlaceRecord]:
    with connect_read_only() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM each_way_extra_places
            WHERE profile_id = ?
            ORDER BY placed_at DESC, each_way_extra_place_id DESC
            """,
            (profile_id,),
        ).fetchall()
    return [map_each_way_extra_place_row(row) for row in rows]


def get_each_way_extra_place(
    profile_id: str,
    each_way_extra_place_id: str,
) -> EachWayExtraPlaceRecord | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM each_way_extra_places
            WHERE profile_id = ? AND each_way_extra_place_id = ?
            """,
            (profile_id, each_way_extra_place_id),
        ).fetchone()
    return None if row is None else map_each_way_extra_place_row(row)


def list_casino_offers(profile_id: str) -> list[CasinoOfferRecord]:
    with connect_read_only() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM casino_offers
            WHERE profile_id = ?
            ORDER BY date_settling DESC, casino_offer_id DESC
            """,
            (profile_id,),
        ).fetchall()
    return [map_casino_offer_row(row) for row in rows]


def get_casino_offer(profile_id: str, casino_offer_id: str) -> CasinoOfferRecord | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM casino_offers
            WHERE profile_id = ? AND casino_offer_id = ?
            """,
            (profile_id, casino_offer_id),
        ).fetchone()
    return None if row is None else map_casino_offer_row(row)


def get_casino_offer_by_id(casino_offer_id: str) -> CasinoOfferRecord | None:
    with connect() as connection:
        row = connection.execute(
            "SELECT * FROM casino_offers WHERE casino_offer_id = ?",
            (casino_offer_id,),
        ).fetchone()
    return None if row is None else map_casino_offer_row(row)


def create_sportsbook_bet(profile_id: str, payload: dict[str, Any], *,
                         prepare_response: Callable[[SportsbookBetRecord, dict[str, str]], object] | None = None) -> SportsbookBetRecord:
    from openforge_api.sportsbook import validate_write_payload, prepare_write_response
    history_metadata = {
        key: value for key, value in payload.items() if key.startswith("_history_")
    }
    payload = validate_write_payload(profile_id, payload)
    payload.update(history_metadata)
    commissions = get_profile_exchange_commission_map(profile_id)
    record = {
        "sportsbook_bet_id": payload.get("sportsbook_bet_id") or f"SB-{uuid4().hex[:8].upper()}",
        "profile_id": profile_id,
        "event_name": payload["event_name"],
        "offer_text": payload["offer_text"],
        "bookmaker": payload["bookmaker"],
        "offer_type": payload["offer_type"],
        "bet_type": payload.get("bet_type", ""),
        "offer_name": payload.get("offer_name", ""),
        "fixture_type": payload.get("fixture_type", ""),
        "market": payload.get("market", ""),
        "status": payload["status"],
        "result": payload["result"],
        "back_stake": payload["back_stake"],
        "back_odds": payload["back_odds"],
        "profit_boost_mode": payload.get("profit_boost_mode", ""),
        "profit_boost_source_json": payload.get("profit_boost_source_json"),
        "conditional_benefit_json": payload.get("conditional_benefit_json"),
        "offer_group_id": payload.get("offer_group_id", ""),
        "bet_role": payload.get("bet_role", "Standalone"),
        "wagering_contribution": payload.get("wagering_contribution", ""),
        "promotion_json": payload.get("promotion_json"),
        "base_back_odds": payload.get("base_back_odds", ""),
        "profit_boost_percent": payload.get("profit_boost_percent", ""),
        "maximum_boost_winnings": payload.get("maximum_boost_winnings", ""),
        "actual_accepted_back_odds": payload.get("actual_accepted_back_odds", ""),
        "source_combo_preset_id": payload.get("source_combo_preset_id", ""),
        "source_combo_preset_version": int(payload.get("source_combo_preset_version", 0)),
        "bonus_trigger": payload.get("bonus_trigger", ""),
        "maximum_bonus": payload.get("maximum_bonus", ""),
        "bonus_retention_rate": payload.get("bonus_retention_rate", "70"),
        "match_strategy": payload["match_strategy"],
        "lay_odds_1": payload["lay_odds_1"],
        "multi_lay_outcome_1_name": payload.get("multi_lay_outcome_1_name", ""),
        "multi_lay_outcomes_json": payload.get("multi_lay_outcomes_json", "[]"),
        "lay_actual": payload["lay_actual"],
        "lay_matched_stake_1": payload["lay_matched_stake_1"],
        # Workbook parity: commission is derived from profile exchange settings,
        # not entered or stored as a row-owned source field.
        "lay_commission_1": payload.get("lay_commission_1", "") if payload.get("lay_plan_json") and (payload.get("lay_actual") or payload.get("lay_matched_stake_1")) else "",
        "exchange_name": payload["exchange_name"],
        "date_settled": payload["date_settled"],
        "partial_lay_reminder_state": "Not Set",
        "partial_lay_reminder_due_at": "",
        "partial_lay_reminder_reason": "",
        "partial_lay_reminder_resolution_note": "",
        "partial_lay_reminder_resolved_at": "",
        "partial_lay_reminder_resolved_by": "",
        "user_notes": payload["user_notes"],
        "manual_override_value": payload["manual_override_value"],
        "manual_override_reason": payload["manual_override_reason"],
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO sportsbook_bets (
              sportsbook_bet_id,
              profile_id,
              event_name,
              offer_text,
              bookmaker,
              offer_type,
              bet_type,
              offer_name,
              fixture_type,
              market,
              status,
              result,
              back_stake,
              back_odds,
              profit_boost_mode,
              profit_boost_source_json,
              conditional_benefit_json,
              offer_group_id,
              bet_role,
              wagering_contribution,
              promotion_json,
              base_back_odds,
              profit_boost_percent,
              maximum_boost_winnings,
              actual_accepted_back_odds,
              source_combo_preset_id,
              source_combo_preset_version,
              bonus_trigger,
              maximum_bonus,
              bonus_retention_rate,
              match_strategy,
              lay_odds_1,
              multi_lay_outcome_1_name,
              multi_lay_outcomes_json,
              lay_actual,
              lay_matched_stake_1,
              lay_commission_1,
              exchange_name,
              date_settled,
              partial_lay_reminder_state,
              partial_lay_reminder_due_at,
              partial_lay_reminder_reason,
              partial_lay_reminder_resolution_note,
              partial_lay_reminder_resolved_at,
              partial_lay_reminder_resolved_by,
              user_notes,
              manual_override_value,
              manual_override_reason,
              created_at,
              updated_at
            ) VALUES (
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            """,
            tuple(record.values()),
        )
        connection.execute(
            "UPDATE sportsbook_bets SET back_placement_confirmed=?, "
            "requested_lay_stake=? WHERE profile_id=? AND sportsbook_bet_id=?",
            (
                1 if payload.get("back_placement_confirmed") else None,
                payload.get("requested_lay_stake"),
                profile_id,
                record["sportsbook_bet_id"],
            ),
        )
        record["back_placement_confirmed"] = 1 if payload.get("back_placement_confirmed") else None
        record["requested_lay_stake"] = payload.get("requested_lay_stake")
        from openforge_api.lay_plan import store_plan
        record["lay_plan_json"] = store_plan(connection, "sportsbook_bets", profile_id, record["sportsbook_bet_id"], payload.get("lay_plan_json"))
        write_audit_entry(
            connection=connection,
            sportsbook_bet_id=record["sportsbook_bet_id"],
            profile_id=profile_id,
            action="created",
            payload=record,
        )
        stored = connection.execute("SELECT * FROM sportsbook_bets WHERE profile_id=? AND sportsbook_bet_id=?",
                                    (profile_id, record["sportsbook_bet_id"])).fetchone()
        assert stored is not None
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="sportsbook",
            activity_id=record["sportsbook_bet_id"], operation="created",
            before=None, after=stored, payload=payload,
        )
        created = map_row(stored)
        (prepare_response or prepare_write_response)(created, commissions)
    return created


def update_sportsbook_bet(
    profile_id: str,
    sportsbook_bet_id: str,
    payload: dict[str, Any],
    *, prepare_response: Callable[[SportsbookBetRecord, dict[str, str]], object] | None = None,
    transaction: Any | None = None,
    expected_record_revision: str | None = None,
) -> SportsbookBetRecord | None:
    existing = get_sportsbook_bet(profile_id, sportsbook_bet_id)
    if existing is None:
        return None

    from openforge_api.sportsbook import validate_write_payload, prepare_write_response
    from openforge_api.lay_plan import capture_first_placement_commission
    history_metadata = {
        key: value for key, value in payload.items() if key.startswith("_history_")
    }
    account_fields_to_validate: set[str] | None = {
        key
        for key in ("bookmaker", "exchange_name", "multi_lay_outcomes_json")
        if key in payload and payload[key] != getattr(existing, key)
    }
    if existing.status in {"Prospecting", "Not Placed"} and payload.get("status") in {
        "Placed", "Settled", "Void", "Cancelled", "Free Bet Awarded"
    }:
        account_fields_to_validate = None
    payload = capture_first_placement_commission(existing, payload)
    payload = validate_write_payload(
        profile_id,
        {**existing.__dict__, **payload},
        account_fields_to_validate=account_fields_to_validate,
    )
    if payload.get("multi_lay_correction_reason", "").strip():
        history_metadata.update(_history_reason=payload["multi_lay_correction_reason"].strip(), _history_operation="corrected")
    payload.update(history_metadata)
    commissions = get_profile_exchange_commission_map(profile_id)

    updated = {
        "event_name": payload["event_name"],
        "offer_text": payload["offer_text"],
        "bookmaker": payload["bookmaker"],
        "offer_type": payload["offer_type"],
        "bet_type": payload.get("bet_type", ""),
        "offer_name": payload.get("offer_name", ""),
        "fixture_type": payload.get("fixture_type", ""),
        "market": payload.get("market", ""),
        "status": payload["status"],
        "result": payload["result"],
        "back_stake": payload["back_stake"],
        "back_odds": payload["back_odds"],
        "profit_boost_mode": payload.get("profit_boost_mode", ""),
        "profit_boost_source_json": payload.get("profit_boost_source_json"),
        "conditional_benefit_json": payload.get("conditional_benefit_json"),
        "offer_group_id": payload.get("offer_group_id", ""),
        "bet_role": payload.get("bet_role", "Standalone"),
        "wagering_contribution": payload.get("wagering_contribution", ""),
        "promotion_json": payload.get("promotion_json"),
        "base_back_odds": payload.get("base_back_odds", ""),
        "profit_boost_percent": payload.get("profit_boost_percent", ""),
        "maximum_boost_winnings": payload.get("maximum_boost_winnings", ""),
        "actual_accepted_back_odds": payload.get("actual_accepted_back_odds", ""),
        "source_combo_preset_id": payload.get("source_combo_preset_id", ""),
        "source_combo_preset_version": int(payload.get("source_combo_preset_version", 0)),
        "bonus_trigger": payload.get("bonus_trigger", ""),
        "maximum_bonus": payload.get("maximum_bonus", ""),
        "bonus_retention_rate": payload.get("bonus_retention_rate", "70"),
        "match_strategy": payload["match_strategy"],
        "lay_odds_1": payload["lay_odds_1"],
        "multi_lay_outcome_1_name": payload.get("multi_lay_outcome_1_name", ""),
        "multi_lay_outcomes_json": payload.get("multi_lay_outcomes_json", "[]"),
        "lay_actual": payload["lay_actual"],
        "lay_matched_stake_1": payload["lay_matched_stake_1"],
        "back_placement_confirmed": 1 if payload.get("back_placement_confirmed") else None,
        "requested_lay_stake": payload.get("requested_lay_stake"),
        "lay_commission_1": payload.get("lay_commission_1", "") if payload.get("lay_plan_json") and (payload.get("lay_actual") or payload.get("lay_matched_stake_1")) else "",
        "exchange_name": payload["exchange_name"],
        "date_settled": payload["date_settled"],
        "user_notes": payload["user_notes"],
        "manual_override_value": payload["manual_override_value"],
        "manual_override_reason": payload["manual_override_reason"],
    }
    with (nullcontext(transaction) if transaction is not None else connect()) as connection:
        lock_award_profile(connection, profile_id)
        current = connection.execute("SELECT * FROM sportsbook_bets WHERE profile_id=? AND sportsbook_bet_id=?", (profile_id, sportsbook_bet_id)).fetchone()
        if current is None:
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail="Sportsbook source no longer exists.")
        if (
            expected_record_revision is not None
            and expected_record_revision != current["updated_at"]
        ):
            from fastapi import HTTPException
            raise HTTPException(
                status_code=409,
                detail=(
                    "This Sportsbook bet changed elsewhere. Refresh and review "
                    "the recorded execution before retrying; your draft is retained."
                ),
            )
        updated["updated_at"] = _next_sportsbook_record_revision(str(current["updated_at"]))
        from openforge_api.lay_plan import store_plan
        updated["lay_plan_json"] = store_plan(connection, "sportsbook_bets", profile_id, sportsbook_bet_id, payload.get("lay_plan_json"), updating=True)
        from openforge_api.sportsbook_offer_metadata import advance_metadata_revision
        updated["profit_boost_source_json"] = advance_metadata_revision(
            current["profit_boost_source_json"],
            updated["profit_boost_source_json"],
            kind="profit_boost",
        )
        updated["conditional_benefit_json"] = advance_metadata_revision(
            current["conditional_benefit_json"],
            updated["conditional_benefit_json"],
            kind="conditional_benefit",
        )
        settled_financial_fields = {
            "status", "result", "back_stake", "back_odds", "actual_accepted_back_odds",
            "back_placement_confirmed", "requested_lay_stake",
            "match_strategy", "lay_odds_1", "lay_actual", "lay_matched_stake_1",
            "lay_commission_1", "exchange_name", "date_settled", "manual_override_value",
            "bonus_trigger", "maximum_bonus", "bonus_retention_rate",
        }
        is_terminal_correction = current["status"] in {
            "Settled", "Void", "Cancelled", "Free Bet Awarded"
        } and any(
            str(updated.get(field) or "") != str(current[field] or "")
            for field in settled_financial_fields
        )
        if is_terminal_correction:
            correction_reason = str(payload.get("correction_reason", "")).strip()
            if not correction_reason:
                from fastapi import HTTPException
                raise HTTPException(
                    status_code=422,
                    detail="correction_reason: Explain this settled financial correction.",
                )
            history_metadata.update(
                _history_reason=correction_reason,
                _history_operation="corrected",
            )
            payload.update(history_metadata)
        from openforge_api.multi_lay_actual import guard_update, execution_from
        updated["multi_lay_outcomes_json"] = guard_update(dict(current), updated, correction=bool(history_metadata.get("_history_reason")))
        linked = connection.execute("SELECT free_bet_id FROM free_bets WHERE profile_id=? AND origin_qual_bet_id=? LIMIT 1", (profile_id, sportsbook_bet_id)).fetchone()
        operation = connection.execute("SELECT audit_id FROM sportsbook_bet_audit WHERE profile_id=? AND sportsbook_bet_id=? AND action IN ('award_operation','award_child_removed') LIMIT 1", (profile_id, sportsbook_bet_id)).fetchone()
        qualifying_activity = current["offer_type"] in {"Bet & Get", "Sign up / Welcome", "Reload", "Refund", "Cashback"} and current["status"] in {"Placed", "Settled", "Free Bet Awarded"}
        if (linked or operation or qualifying_activity) and (payload["status"] == "Prospecting" or (current["result"] != "Pending" and payload["result"] == "Pending") or (qualifying_activity and payload["offer_type"] != current["offer_type"])):
            from fastapi import HTTPException
            raise HTTPException(status_code=409, detail="Linked awards protect the qualifying result. Review the award history before reversing its source.")
        if all(
            (json.loads(current[key]) == json.loads(value) if key == "multi_lay_outcomes_json" else current[key] == value)
            for key, value in updated.items() if key != "updated_at"
        ):
            saved = map_row(current)
            (prepare_response or prepare_write_response)(saved, commissions)
            return saved
        connection.execute(
            """
            UPDATE sportsbook_bets
            SET
              event_name = ?,
              offer_text = ?,
              bookmaker = ?,
              offer_type = ?,
              bet_type = ?,
              offer_name = ?,
              fixture_type = ?,
              market = ?,
              status = ?,
              result = ?,
              back_stake = ?,
              back_odds = ?,
              profit_boost_mode = ?,
              profit_boost_source_json = ?,
              conditional_benefit_json = ?,
              offer_group_id = ?,
              bet_role = ?,
              wagering_contribution = ?,
              promotion_json = ?,
              base_back_odds = ?,
              profit_boost_percent = ?,
              maximum_boost_winnings = ?,
              actual_accepted_back_odds = ?,
              source_combo_preset_id = ?,
              source_combo_preset_version = ?,
              bonus_trigger = ?,
              maximum_bonus = ?,
              bonus_retention_rate = ?,
              match_strategy = ?,
              lay_odds_1 = ?,
              multi_lay_outcome_1_name = ?,
              multi_lay_outcomes_json = ?,
              lay_actual = ?,
              lay_matched_stake_1 = ?,
              back_placement_confirmed = ?,
              requested_lay_stake = ?,
              lay_commission_1 = ?,
              exchange_name = ?,
              date_settled = ?,
              user_notes = ?,
              manual_override_value = ?,
              manual_override_reason = ?,
              updated_at = ?
            WHERE profile_id = ? AND sportsbook_bet_id = ?
            """,
            (
                updated["event_name"],
                updated["offer_text"],
                updated["bookmaker"],
                updated["offer_type"],
                updated["bet_type"],
                updated["offer_name"],
                updated["fixture_type"],
                updated["market"],
                updated["status"],
                updated["result"],
                updated["back_stake"],
                updated["back_odds"],
                updated["profit_boost_mode"],
                updated["profit_boost_source_json"],
                updated["conditional_benefit_json"],
                updated["offer_group_id"],
                updated["bet_role"],
                updated["wagering_contribution"],
                updated["promotion_json"],
                updated["base_back_odds"],
                updated["profit_boost_percent"],
                updated["maximum_boost_winnings"],
                updated["actual_accepted_back_odds"],
                updated["source_combo_preset_id"],
                updated["source_combo_preset_version"],
                updated["bonus_trigger"],
                updated["maximum_bonus"],
                updated["bonus_retention_rate"],
                updated["match_strategy"],
                updated["lay_odds_1"],
                updated["multi_lay_outcome_1_name"],
                updated["multi_lay_outcomes_json"],
                updated["lay_actual"],
                updated["lay_matched_stake_1"],
                updated["back_placement_confirmed"],
                updated["requested_lay_stake"],
                updated["lay_commission_1"],
                updated["exchange_name"],
                updated["date_settled"],
                updated["user_notes"],
                updated["manual_override_value"],
                updated["manual_override_reason"],
                updated["updated_at"],
                profile_id,
                sportsbook_bet_id,
            ),
        )
        write_audit_entry(
            connection=connection,
            sportsbook_bet_id=sportsbook_bet_id,
            profile_id=profile_id,
            action="updated",
            payload={"sportsbook_bet_id": sportsbook_bet_id, "profile_id": profile_id, **updated},
        )
        stored = connection.execute("SELECT * FROM sportsbook_bets WHERE profile_id=? AND sportsbook_bet_id=?",
                                    (profile_id, sportsbook_bet_id)).fetchone()
        assert stored is not None
        operation = str(payload.get("_history_operation") or (
            "settled" if current["status"] != "Settled" and updated["status"] == "Settled"
            else "placement_recorded" if current["status"] in {"Prospecting", "Not Placed"} and updated["status"] == "Placed"
            else "placement_recorded" if not execution_from(current["multi_lay_outcomes_json"]) and execution_from(updated["multi_lay_outcomes_json"])
            else "placement_recorded" if not str(current["lay_actual"] or current["lay_matched_stake_1"]).strip() and str(updated["lay_actual"] or updated["lay_matched_stake_1"]).strip()
            else "edited"
        ))
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="sportsbook",
            activity_id=sportsbook_bet_id, operation=operation,
            before=current, after=stored, payload=payload,
        )
        saved = map_row(stored)
        (prepare_response or prepare_write_response)(saved, commissions)
    return saved


def update_sportsbook_partial_lay_reminder(
    profile_id: str,
    sportsbook_bet_id: str,
    *,
    state: str,
    due_at: str,
    reason: str,
    resolution_note: str,
    actor_id: str,
) -> SportsbookBetRecord | None:
    existing = get_sportsbook_bet(profile_id, sportsbook_bet_id)
    if existing is None:
        return None

    previous_state = existing.partial_lay_reminder_state
    resolved = state in {"Resolved", "Dismissed"}
    resolved_at = utc_now() if resolved else ""
    resolved_by = actor_id if resolved else ""
    # Reminder revisions form the durable notification identity. Keep sub-second
    # precision so a resolve/reopen sequence cannot collapse into one event.
    updated_at = datetime.now(UTC).isoformat(timespec="microseconds").replace(
        "+00:00", "Z"
    )

    if state == "Active":
        if previous_state in {"Resolved", "Dismissed"}:
            action = "partial_lay_reminder_reopened"
        elif previous_state == "Active":
            action = "partial_lay_reminder_updated"
        else:
            action = "partial_lay_reminder_created"
    elif state == "Resolved":
        action = "partial_lay_reminder_resolved"
    else:
        action = "partial_lay_reminder_dismissed"

    audit_payload = {
        "sportsbook_bet_id": sportsbook_bet_id,
        "profile_id": profile_id,
        "previous_state": previous_state,
        "state": state,
        "due_at": due_at,
        "reason": reason,
        "resolution_note": resolution_note,
        "resolved_at": resolved_at,
        "actor_id": actor_id,
    }

    with connect() as connection:
        connection.execute(
            """
            UPDATE sportsbook_bets
            SET partial_lay_reminder_state = ?,
                partial_lay_reminder_due_at = ?,
                partial_lay_reminder_reason = ?,
                partial_lay_reminder_resolution_note = ?,
                partial_lay_reminder_resolved_at = ?,
                partial_lay_reminder_resolved_by = ?,
                updated_at = ?
            WHERE profile_id = ? AND sportsbook_bet_id = ?
            """,
            (
                state,
                due_at,
                reason,
                resolution_note,
                resolved_at,
                resolved_by,
                updated_at,
                profile_id,
                sportsbook_bet_id,
            ),
        )
        write_audit_entry(
            connection=connection,
            sportsbook_bet_id=sportsbook_bet_id,
            profile_id=profile_id,
            action=action,
            payload=audit_payload,
            changed_at=updated_at,
        )

    return get_sportsbook_bet(profile_id, sportsbook_bet_id)


def list_sportsbook_partial_lay_reminder_audit(
    profile_id: str,
    sportsbook_bet_id: str,
) -> list[dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT action, changed_at, payload_json
            FROM sportsbook_bet_audit
            WHERE profile_id = ?
              AND sportsbook_bet_id = ?
              AND action LIKE 'partial_lay_reminder_%'
            ORDER BY changed_at DESC,
              CASE action
                WHEN 'partial_lay_reminder_reopened' THEN 4
                WHEN 'partial_lay_reminder_resolved' THEN 3
                WHEN 'partial_lay_reminder_updated' THEN 2
                WHEN 'partial_lay_reminder_created' THEN 1
                ELSE 0
              END DESC,
              audit_id DESC
            """,
            (profile_id, sportsbook_bet_id),
        ).fetchall()

    return [
        {
            "action": row["action"],
            "changed_at": row["changed_at"],
            **json.loads(row["payload_json"]),
        }
        for row in rows
    ]


def list_partial_lay_notifications() -> list[dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT
              sportsbook_bets.sportsbook_bet_id,
              sportsbook_bets.profile_id,
              profiles.display_name AS profile_name,
              sportsbook_bets.event_name,
              sportsbook_bets.offer_text,
              sportsbook_bets.bookmaker,
              sportsbook_bets.date_settled AS settles_at,
              sportsbook_bets.partial_lay_reminder_due_at AS due_at,
              sportsbook_bets.partial_lay_reminder_reason AS reason,
              sportsbook_bets.partial_lay_reminder_state AS reminder_state,
              sportsbook_bets.partial_lay_reminder_resolved_at AS resolved_at,
              COALESCE(
                (
                  SELECT sportsbook_bet_audit.changed_at
                  FROM sportsbook_bet_audit
                  WHERE sportsbook_bet_audit.profile_id = sportsbook_bets.profile_id
                    AND sportsbook_bet_audit.sportsbook_bet_id = sportsbook_bets.sportsbook_bet_id
                    AND sportsbook_bet_audit.action LIKE 'partial_lay_reminder_%'
                  ORDER BY sportsbook_bet_audit.changed_at DESC,
                           sportsbook_bet_audit.audit_id DESC
                  LIMIT 1
                ),
                sportsbook_bets.updated_at
              ) AS reminder_changed_at
            FROM sportsbook_bets
            INNER JOIN profiles ON profiles.profile_id = sportsbook_bets.profile_id
            WHERE sportsbook_bets.partial_lay_reminder_state IN ('Active', 'Resolved')
            ORDER BY CASE sportsbook_bets.partial_lay_reminder_state
                       WHEN 'Active' THEN 0
                       ELSE 1
                     END,
                     sportsbook_bets.partial_lay_reminder_due_at ASC,
                     sportsbook_bets.updated_at DESC
            """
        ).fetchall()

    return [dict(row) for row in rows]


def delete_sportsbook_bet(
    profile_id: str, sportsbook_bet_id: str, deletion_reason: str = ""
) -> bool:
    existing = get_sportsbook_bet(profile_id, sportsbook_bet_id)
    if existing is None:
        return False

    with connect() as connection:
        lock_award_profile(connection, profile_id)
        current_source = connection.execute(
            "SELECT offer_type,status FROM sportsbook_bets WHERE profile_id=? AND sportsbook_bet_id=?",
            (profile_id, sportsbook_bet_id),
        ).fetchone()
        if current_source is None:
            return False
        if current_source["status"] not in {"Prospecting", "Not Placed", "Pending"}:
            from fastapi import HTTPException
            raise HTTPException(status_code=409, detail="Placed or settled Sportsbook activity cannot be physically deleted; correct, void or archive it.")
        if not deletion_reason.strip():
            from fastapi import HTTPException
            raise HTTPException(status_code=422, detail="A reason is required to remove a Sportsbook draft.")
        if current_source["offer_type"] in {"Bet & Get", "Sign up / Welcome", "Reload", "Refund", "Cashback"} and current_source["status"] in {"Placed", "Settled", "Free Bet Awarded"}:
            from fastapi import HTTPException
            raise HTTPException(status_code=409, detail="This qualifying source has recorded activity. Retain its financial history; do not delete it while issuing or reviewing awards.")
        if connection.execute("SELECT 1 FROM free_bets WHERE profile_id=? AND origin_qual_bet_id=? LIMIT 1", (profile_id, sportsbook_bet_id)).fetchone() or connection.execute("SELECT 1 FROM sportsbook_bet_audit WHERE profile_id=? AND sportsbook_bet_id=? AND action IN ('award_operation','award_child_removed') LIMIT 1", (profile_id, sportsbook_bet_id)).fetchone():
            from fastapi import HTTPException
            raise HTTPException(status_code=409, detail="This source has linked award history and cannot be deleted.")
        write_audit_entry(
            connection=connection,
            sportsbook_bet_id=sportsbook_bet_id,
            profile_id=profile_id,
            action="deleted",
            payload={"sportsbook_bet_id": sportsbook_bet_id, "profile_id": profile_id},
        )
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="sportsbook",
            activity_id=sportsbook_bet_id, operation="removed",
            before=existing.__dict__, after=None,
            payload={"_history_reason": deletion_reason},
        )
        connection.execute(
            """
            DELETE FROM sportsbook_bet_audit
            WHERE profile_id = ? AND sportsbook_bet_id = ?
            """,
            (profile_id, sportsbook_bet_id),
        )
        deleted = connection.execute(
            """
            DELETE FROM sportsbook_bets
            WHERE profile_id = ? AND sportsbook_bet_id = ?
            """,
            (profile_id, sportsbook_bet_id),
        )
    return deleted.rowcount > 0


def count_audit_rows(profile_id: str, sportsbook_bet_id: str) -> int:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM sportsbook_bet_audit
            WHERE profile_id = ? AND sportsbook_bet_id = ?
            """,
            (profile_id, sportsbook_bet_id),
        ).fetchone()
    return int(row["count"])


def create_multi_profile_entry_batch(
    *,
    source_profile_id: str,
    source_sportsbook_bet_id: str,
    actor_id: str,
    targets: list[dict[str, Any]],
) -> str:
    batch_id = f"MPB-{uuid4().hex[:10].upper()}"
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO multi_profile_entry_batches (
              batch_id, source_profile_id, source_sportsbook_bet_id,
              actor_id, state, created_at, updated_at
            ) VALUES (?, ?, ?, ?, 'In Progress', ?, ?)
            """,
            (
                batch_id,
                source_profile_id,
                source_sportsbook_bet_id,
                actor_id,
                timestamp,
                timestamp,
            ),
        )
        for target in targets:
            connection.execute(
                """
                INSERT INTO multi_profile_entry_targets (
                  target_id, batch_id, target_profile_id, eligibility_state,
                  eligibility_reasons_json, copied_fields_json, changed_fields_json,
                  submit_state, created_sportsbook_bet_id, submitted_at,
                  created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, '{}', '{}', ?, NULL, '', ?, ?)
                """,
                (
                    f"MPT-{uuid4().hex[:10].upper()}",
                    batch_id,
                    target["profile_id"],
                    target["eligibility_state"],
                    json.dumps(target.get("eligibility_reasons", []), sort_keys=True),
                    target["submit_state"],
                    timestamp,
                    timestamp,
                ),
            )
    return batch_id


def get_multi_profile_entry_batch_target(
    batch_id: str,
    target_profile_id: str,
) -> dict[str, Any] | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT b.*, t.*
            FROM multi_profile_entry_batches b
            JOIN multi_profile_entry_targets t ON t.batch_id = b.batch_id
            WHERE b.batch_id = ? AND t.target_profile_id = ?
            """,
            (batch_id, target_profile_id),
        ).fetchone()
    return None if row is None else dict(row)


def update_multi_profile_entry_target(
    *,
    batch_id: str,
    target_profile_id: str,
    eligibility_state: str | None = None,
    eligibility_reasons: list[str] | None = None,
    submit_state: str,
    copied_fields: dict[str, Any] | None = None,
    changed_fields: dict[str, Any] | None = None,
    created_sportsbook_bet_id: str | None = None,
) -> None:
    timestamp = utc_now()
    with connect() as connection:
        current = connection.execute(
            """
            SELECT eligibility_state, eligibility_reasons_json
            FROM multi_profile_entry_targets
            WHERE batch_id = ? AND target_profile_id = ?
            """,
            (batch_id, target_profile_id),
        ).fetchone()
        if current is None:
            raise ValueError("Multi-profile target does not exist")
        connection.execute(
            """
            UPDATE multi_profile_entry_targets
            SET eligibility_state = ?, eligibility_reasons_json = ?,
                copied_fields_json = ?, changed_fields_json = ?, submit_state = ?,
                created_sportsbook_bet_id = ?, submitted_at = ?, updated_at = ?
            WHERE batch_id = ? AND target_profile_id = ?
            """,
            (
                eligibility_state or current["eligibility_state"],
                json.dumps(eligibility_reasons, sort_keys=True)
                if eligibility_reasons is not None
                else current["eligibility_reasons_json"],
                json.dumps(copied_fields or {}, sort_keys=True),
                json.dumps(changed_fields or {}, sort_keys=True),
                submit_state,
                created_sportsbook_bet_id,
                timestamp if submit_state == "Created" else "",
                timestamp,
                batch_id,
                target_profile_id,
            ),
        )
        pending_count = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM multi_profile_entry_targets
            WHERE batch_id = ? AND submit_state = 'Pending'
            """,
            (batch_id,),
        ).fetchone()["count"]
        if pending_count == 0:
            connection.execute(
                """
                UPDATE multi_profile_entry_batches
                SET state = 'Complete', updated_at = ?
                WHERE batch_id = ?
                """,
                (timestamp, batch_id),
            )


def list_multi_profile_entry_batch_targets(batch_id: str) -> list[dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM multi_profile_entry_targets
            WHERE batch_id = ?
            ORDER BY created_at, target_profile_id
            """,
            (batch_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def begin_calculator_conversion_target(
    *,
    source_id: str,
    source_checksum: str,
    source_family: str,
    source_version: str,
    source_mode: str,
    source_envelope_json: str,
    destination_kind: str,
    target_profile_id: str,
    target_account: str,
) -> dict[str, Any]:
    """Reserve one source/target conversion and return the durable attempt."""
    timestamp = utc_now()
    attempt_id = f"CCT-{uuid4().hex[:12].upper()}"
    with connect() as connection:
        if source_family == "blackjack_strategy" and destination_kind == "casino":
            # Full checksum primary-key identity protects concurrent first saves across
            # processes/Profiles. Existing target-scoped claims are reused, not migrated.
            attempt_id = f"CCT-BJ-{source_checksum}"
            previous = connection.execute(
                """SELECT * FROM calculator_conversion_targets
                   WHERE source_family = 'blackjack_strategy' AND destination_kind = 'casino'
                     AND (source_checksum = ? OR source_id = ?)
                   ORDER BY CASE state WHEN 'Succeeded' THEN 0 WHEN 'Pending' THEN 1 ELSE 2 END,
                            created_at, attempt_id LIMIT 1""",
                (source_checksum, source_id),
            ).fetchone()
            if previous is not None and previous["source_checksum"] != source_checksum:
                raise CompletedSourceConflictError("Completed Blackjack source identity conflicts")
            if previous is not None and previous["state"] in {"Succeeded", "Pending"}:
                if (previous["target_profile_id"] != target_profile_id
                        or previous["target_account"] != target_account):
                    raise CompletedSourceConflictError(
                        "This completed Blackjack session is already saved or in progress"
                    )
                return {**dict(previous), "_claimed": False}
            # Also refuse legacy orphaned activities; never silently clean/recreate them.
            if connection.execute(
                "SELECT casino_offer_id FROM casino_offers WHERE offer_group_id = ? LIMIT 1",
                (source_id,),
            ).fetchone() is not None:
                raise CompletedSourceConflictError(
                    "This completed Blackjack session already has a Casino activity"
                )
            if previous is not None:
                retried = connection.execute(
                    """UPDATE calculator_conversion_targets SET state = 'Pending',
                         failure_reason = '', target_profile_id = ?, target_account = ?,
                         updated_at = ?
                       WHERE attempt_id = ? AND state = 'Failed'""",
                    (target_profile_id, target_account, timestamp, previous["attempt_id"]),
                )
                row = connection.execute(
                    "SELECT * FROM calculator_conversion_targets WHERE attempt_id = ?",
                    (previous["attempt_id"],),
                ).fetchone()
                assert row is not None
                if (row["target_profile_id"] != target_profile_id
                        or row["target_account"] != target_account):
                    raise CompletedSourceConflictError(
                        "This completed Blackjack session is already saved or in progress"
                    )
                return {**dict(row), "_claimed": retried.rowcount > 0}
        inserted = connection.execute(
            """
            INSERT INTO calculator_conversion_targets (
              attempt_id, source_id, source_checksum, source_family, source_version,
              source_mode, source_envelope_json, destination_kind, target_profile_id,
              target_account, destination_record_id, state, failure_reason,
              notification_title, notification_body, notification_link, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'Pending', '', '', '', '', ?, ?)
            ON CONFLICT DO NOTHING
            """,
            (
                attempt_id, source_id, source_checksum, source_family, source_version,
                source_mode, source_envelope_json, destination_kind, target_profile_id,
                target_account, timestamp, timestamp,
            ),
        )
        claimed = inserted.rowcount > 0
        if source_family == "blackjack_strategy" and destination_kind == "casino":
            row = connection.execute(
                "SELECT * FROM calculator_conversion_targets WHERE attempt_id = ?", (attempt_id,),
            ).fetchone()
            assert row is not None
            if (row["target_profile_id"] != target_profile_id
                    or row["target_account"] != target_account):
                raise CompletedSourceConflictError(
                    "This completed Blackjack session is already saved or in progress"
                )
            return {**dict(row), "_claimed": claimed}
        if not claimed:
            retried = connection.execute(
                """
                UPDATE calculator_conversion_targets
                SET state = 'Pending', failure_reason = '', updated_at = ?
                WHERE source_id = ? AND destination_kind = ?
                  AND target_profile_id = ? AND target_account = ? AND state = 'Failed'
                """,
                (timestamp, source_id, destination_kind, target_profile_id, target_account),
            )
            claimed = retried.rowcount > 0
        row = connection.execute(
            """
            SELECT * FROM calculator_conversion_targets
            WHERE source_id = ? AND destination_kind = ?
              AND target_profile_id = ? AND target_account = ?
            """,
            (source_id, destination_kind, target_profile_id, target_account),
        ).fetchone()
    assert row is not None
    return {**dict(row), "_claimed": claimed}


def complete_calculator_conversion_target(
    attempt_id: str,
    *,
    destination_record_id: str,
    notification_title: str,
    notification_body: str,
    notification_link: str,
    connection: Any | None = None,
) -> None:
    if connection is None:
        with connect() as transaction:
            complete_calculator_conversion_target(
                attempt_id, destination_record_id=destination_record_id,
                notification_title=notification_title, notification_body=notification_body,
                notification_link=notification_link, connection=transaction,
            )
        return
    if connection is not None:
        connection.execute(
            """
            UPDATE calculator_conversion_targets
            SET destination_record_id = ?, state = 'Succeeded', failure_reason = '',
                notification_title = ?, notification_body = ?, notification_link = ?,
                updated_at = ?
            WHERE attempt_id = ? AND state != 'Succeeded'
            """,
            (
                destination_record_id, notification_title, notification_body,
                notification_link, utc_now(), attempt_id,
            ),
        )


def fail_calculator_conversion_target(attempt_id: str, reason: str) -> None:
    with connect() as connection:
        connection.execute(
            """
            UPDATE calculator_conversion_targets
            SET state = 'Failed', failure_reason = ?, updated_at = ?
            WHERE attempt_id = ? AND state != 'Succeeded'
            """,
            (reason, utc_now(), attempt_id),
        )


def list_calculator_conversion_notifications() -> list[dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT attempt_id, notification_title, notification_body,
                   notification_link, target_profile_id, created_at
            FROM calculator_conversion_targets
            WHERE state = 'Succeeded' AND notification_title != ''
            ORDER BY created_at DESC
            """
        ).fetchall()
    return [dict(row) for row in rows]


def create_multi_profile_opportunity(
    *,
    actor_id: str,
    payload: dict[str, Any],
    targets: list[dict[str, Any]],
) -> str:
    opportunity_id = f"MPO-{uuid4().hex[:10].upper()}"
    timestamp = datetime.now(UTC).isoformat(timespec="microseconds").replace("+00:00", "Z")
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO multi_profile_opportunities (
              opportunity_id, actor_id, offer_text, bookmaker, offer_type,
              bet_type, offer_name, fixture_type, minimum_back_odds,
              default_back_stake, expected_settlement, reward_timing,
              preset_id, preset_version, preferred_strategy, state, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'In Progress', ?, ?)
            """,
            (
                opportunity_id,
                actor_id,
                payload["offer_text"],
                payload["bookmaker"],
                payload["offer_type"],
                payload.get("bet_type", ""),
                payload.get("offer_name", ""),
                payload.get("fixture_type", ""),
                payload.get("minimum_back_odds", ""),
                payload.get("default_back_stake", ""),
                payload.get("expected_settlement", ""),
                payload.get("reward_timing", ""),
                payload.get("preset_id", ""),
                int(payload.get("preset_version", 0)),
                payload.get("preferred_strategy", ""),
                timestamp,
                timestamp,
            ),
        )
        for target in targets:
            connection.execute(
                """
                INSERT INTO multi_profile_opportunity_targets (
                  target_id, opportunity_id, profile_id, bookmaker, eligibility_state,
                  eligibility_reasons_json, workflow_reasons_json,
                  workflow_state, sportsbook_bet_id,
                  created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?)
                """,
                (
                    target.get("target_id") or f"MPOT-{uuid4().hex[:10].upper()}",
                    opportunity_id,
                    target["profile_id"],
                    target.get("bookmaker", payload.get("bookmaker", "")),
                    target["eligibility_state"],
                    json.dumps(target.get("eligibility_reasons", []), sort_keys=True),
                    target["workflow_state"],
                    target.get("sportsbook_bet_id"),
                    timestamp,
                    timestamp,
                ),
            )
    return opportunity_id


def update_multi_profile_opportunity_target(
    *,
    opportunity_id: str,
    target_id: str,
    workflow_state: str,
    sportsbook_bet_id: str | None = None,
    workflow_reasons: list[str] | None = None,
    bookmaker: str | None = None,
) -> None:
    timestamp = datetime.now(UTC).isoformat(timespec="microseconds").replace("+00:00", "Z")
    with connect() as connection:
        connection.execute(
            """
            UPDATE multi_profile_opportunity_targets
            SET workflow_state = ?,
                sportsbook_bet_id = COALESCE(?, sportsbook_bet_id),
                workflow_reasons_json = ?,
                bookmaker = COALESCE(?, bookmaker),
                updated_at = ?
            WHERE opportunity_id = ? AND target_id = ?
            """,
            (
                workflow_state,
                sportsbook_bet_id,
                json.dumps(workflow_reasons or [], sort_keys=True),
                bookmaker,
                timestamp,
                opportunity_id,
                target_id,
            ),
        )
        connection.execute(
            """
            UPDATE multi_profile_opportunities
            SET updated_at = ?
            WHERE opportunity_id = ?
            """,
            (timestamp, opportunity_id),
        )
        remaining = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM multi_profile_opportunity_targets
            WHERE opportunity_id = ?
              AND workflow_state IN ('Prospecting', 'Draft')
            """,
            (opportunity_id,),
        ).fetchone()["count"]
        if remaining == 0:
            connection.execute(
                """
                UPDATE multi_profile_opportunities
                SET state = 'Complete', updated_at = ?
                WHERE opportunity_id = ?
                """,
                (timestamp, opportunity_id),
            )


def add_or_restore_multi_profile_opportunity_target(
    *,
    opportunity_id: str,
    profile_id: str,
    bookmaker: str,
    eligibility_state: str,
    eligibility_reasons: list[str],
    sportsbook_bet_id: str,
) -> str:
    timestamp = utc_now()
    with connect() as connection:
        existing = connection.execute(
            """
            SELECT target_id
            FROM multi_profile_opportunity_targets
            WHERE opportunity_id = ? AND profile_id = ? AND bookmaker = ?
              AND workflow_state IN ('Removed', 'Skipped')
            ORDER BY updated_at DESC
            LIMIT 1
            """,
            (opportunity_id, profile_id, bookmaker),
        ).fetchone()
        target_id = (
            str(existing["target_id"])
            if existing is not None
            else f"MPOT-{uuid4().hex[:10].upper()}"
        )
        if existing is None:
            connection.execute(
                """
                INSERT INTO multi_profile_opportunity_targets (
                  target_id, opportunity_id, profile_id, bookmaker, eligibility_state,
                  eligibility_reasons_json, workflow_reasons_json, workflow_state,
                  sportsbook_bet_id, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, '[]', 'Prospecting', ?, ?, ?)
                """,
                (
                    target_id,
                    opportunity_id,
                    profile_id,
                    bookmaker,
                    eligibility_state,
                    json.dumps(eligibility_reasons, sort_keys=True),
                    sportsbook_bet_id,
                    timestamp,
                    timestamp,
                ),
            )
        else:
            connection.execute(
                """
                UPDATE multi_profile_opportunity_targets
                SET eligibility_state = ?, eligibility_reasons_json = ?,
                    workflow_reasons_json = '[]', workflow_state = 'Prospecting',
                    sportsbook_bet_id = ?, updated_at = ?
                WHERE target_id = ?
                """,
                (
                    eligibility_state,
                    json.dumps(eligibility_reasons, sort_keys=True),
                    sportsbook_bet_id,
                    timestamp,
                    target_id,
                ),
            )
        connection.execute(
            """
            UPDATE multi_profile_opportunities
            SET state = 'In Progress', updated_at = ?
            WHERE opportunity_id = ?
            """,
            (timestamp, opportunity_id),
        )
    return target_id


def remove_multi_profile_opportunity_target_row(*, opportunity_id: str, target_id: str) -> None:
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            UPDATE multi_profile_opportunity_targets
            SET workflow_state = 'Removed', sportsbook_bet_id = NULL,
                workflow_reasons_json = '[]', updated_at = ?
            WHERE opportunity_id = ? AND target_id = ?
            """,
            (timestamp, opportunity_id, target_id),
        )
        connection.execute(
            """
            UPDATE multi_profile_opportunities
            SET updated_at = ? WHERE opportunity_id = ?
            """,
            (timestamp, opportunity_id),
        )


def get_multi_profile_opportunity(opportunity_id: str) -> dict[str, Any] | None:
    with connect() as connection:
        row = connection.execute(
            "SELECT * FROM multi_profile_opportunities WHERE opportunity_id = ?",
            (opportunity_id,),
        ).fetchone()
    return None if row is None else dict(row)


def list_multi_profile_opportunity_targets(opportunity_id: str) -> list[dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT t.*, p.display_name, p.profile_code
            FROM multi_profile_opportunity_targets t
            JOIN profiles p ON p.profile_id = t.profile_id
            WHERE t.opportunity_id = ?
            ORDER BY LOWER(p.display_name), LOWER(t.bookmaker), t.created_at
            """,
            (opportunity_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def list_multi_profile_opportunities(*, include_complete: bool = False) -> list[dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM multi_profile_opportunities
            WHERE ? = 1 OR state = 'In Progress'
            ORDER BY updated_at DESC, opportunity_id DESC
            """,
            (int(include_complete),),
        ).fetchall()
    return [dict(row) for row in rows]


def set_multi_profile_opportunity_state(opportunity_id: str, state: str) -> bool:
    with connect() as connection:
        updated = connection.execute(
            """
            UPDATE multi_profile_opportunities
            SET state = ?, updated_at = ?
            WHERE opportunity_id = ?
            """,
            (state, utc_now(), opportunity_id),
        )
    return updated.rowcount > 0


def delete_multi_profile_opportunity(opportunity_id: str) -> bool:
    with connect() as connection:
        deleted = connection.execute(
            "DELETE FROM multi_profile_opportunities WHERE opportunity_id = ?",
            (opportunity_id,),
        )
    return deleted.rowcount > 0


def get_most_used_profile_exchange(profile_id: str) -> str:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT exchange_name, COUNT(*) AS usage_count
            FROM sportsbook_bets
            WHERE profile_id = ? AND TRIM(exchange_name) != ''
            GROUP BY exchange_name
            ORDER BY usage_count DESC, LOWER(exchange_name)
            LIMIT 1
            """,
            (profile_id,),
        ).fetchone()
    return "" if row is None else str(row["exchange_name"])


def create_free_bet(
    profile_id: str,
    payload: dict[str, Any],
    *,
    prepare_response: Callable[
        [FreeBetRecord, ProfileTrackerSettingsRecord, dict[str, str]], object
    ] | None = None,
    transaction: Any | None = None,
) -> FreeBetRecord:
    from openforge_api.free_bets import prepare_write_response, validate_write_payload

    history_metadata = {
        key: value for key, value in payload.items() if key.startswith("_history_")
    }
    payload = validate_write_payload(profile_id, payload)
    payload.update(history_metadata)
    if any(payload.get(f) for f in ("origin_qual_bet_id","source_award_group_id","source_award_split_index","source_award_split_total")) and transaction is None:
        from fastapi import HTTPException
        raise HTTPException(status_code=409, detail="Use the reviewed server award operation to create linked free bets.")
    tracker_settings = get_profile_tracker_settings(profile_id)
    commission_cache = get_profile_exchange_commission_map(profile_id)
    origin_id = str(payload.get("origin_qual_bet_id") or "")
    record = {
        "free_bet_id": payload.get("free_bet_id") or f"FB-{uuid4().hex[:8].upper()}",
        "profile_id": profile_id,
        "event_name": payload["event_name"],
        "offer_text": payload["offer_text"],
        "bookmaker": payload["bookmaker"],
        "offer_type": payload.get("offer_type", ""),
        "bet_type": payload.get("bet_type", ""),
        "offer_name": payload.get("offer_name", ""),
        "fixture_type": payload.get("fixture_type", ""),
        "status": payload["status"],
        "result": payload["result"],
        "retention_mode": payload["retention_mode"],
        "free_bet_value": payload["free_bet_value"],
        "back_odds": payload["back_odds"],
        "match_strategy": payload["match_strategy"],
        "lay_odds_1": payload["lay_odds_1"],
        "lay_actual": payload["lay_actual"],
        "lay_matched_stake_1": payload["lay_matched_stake_1"],
        # Workbook parity: commission is derived from profile exchange settings,
        # not entered or stored as a row-owned source field.
        "lay_commission_1": payload.get("lay_commission_1", "") if payload.get("lay_plan_json") and (payload.get("lay_actual") or payload.get("lay_matched_stake_1")) else "",
        "exchange_name": payload["exchange_name"],
        "expiry_datetime": payload["expiry_datetime"],
        "date_settled": payload["date_settled"],
        "origin_qual_bet_id": origin_id,
        "origin_qual_bet_source_namespace": "sportsbook" if origin_id else "",
        "origin_qual_bet_native_id": origin_id,
        "origin_qual_bet_resolution_state": "resolved" if origin_id else "not_applicable",
        "origin_qual_bet_resolution_json": json.dumps(
            {
                "schema_version": 1,
                "basis": "native_reviewed_award" if origin_id else "no_parent",
            },
            sort_keys=True,
        ),
        "origin_qual_bet_import_run_id": "",
        "offer_group_id": payload.get("offer_group_id", ""),
        "source_award_group_id": payload.get("source_award_group_id", ""),
        "source_award_split_index": payload.get("source_award_split_index", 0),
        "source_award_split_total": payload.get("source_award_split_total", 0),
        "source_award_expected_value": payload.get("source_award_expected_value", ""),
        "source_award_variance_reason": payload.get("source_award_variance_reason", ""),
        "follow_up_reminder_state": "Not Set",
        "follow_up_reminder_due_at": "",
        "follow_up_reminder_reason": "",
        "follow_up_reminder_resolution_note": "",
        "follow_up_reminder_resolved_at": "",
        "follow_up_reminder_resolved_by": "",
        "user_notes": payload["user_notes"],
        "manual_override_value": payload["manual_override_value"],
        "manual_override_reason": payload["manual_override_reason"],
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    with (nullcontext(transaction) if transaction is not None else connect()) as connection, reuse_mutation_connection(connection):
        connection.execute(
            """
            INSERT INTO free_bets (
              free_bet_id,
              profile_id,
              event_name,
              offer_text,
              bookmaker,
              offer_type,
              bet_type,
              offer_name,
              fixture_type,
              status,
              result,
              retention_mode,
              free_bet_value,
              back_odds,
              match_strategy,
              lay_odds_1,
              lay_actual,
              lay_matched_stake_1,
              lay_commission_1,
              exchange_name,
              expiry_datetime,
              date_settled,
              origin_qual_bet_id,
              origin_qual_bet_source_namespace,
              origin_qual_bet_native_id,
              origin_qual_bet_resolution_state,
              origin_qual_bet_resolution_json,
              origin_qual_bet_import_run_id,
              offer_group_id,
              source_award_group_id,
              source_award_split_index,
              source_award_split_total,
              source_award_expected_value,
              source_award_variance_reason,
              follow_up_reminder_state,
              follow_up_reminder_due_at,
              follow_up_reminder_reason,
              follow_up_reminder_resolution_note,
              follow_up_reminder_resolved_at,
              follow_up_reminder_resolved_by,
              user_notes,
              manual_override_value,
              manual_override_reason,
              created_at,
              updated_at
            ) VALUES (
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            """,
            tuple(record.values()),
        )
        created_free_bet_id = cast(str, record["free_bet_id"])
        from openforge_api.lay_plan import store_plan
        record["lay_plan_json"] = store_plan(
            connection,
            "free_bets",
            profile_id,
            created_free_bet_id,
            cast(str | None, payload.get("lay_plan_json")),
        )
        write_free_bet_audit_entry(
            connection=connection,
            free_bet_id=created_free_bet_id,
            profile_id=profile_id,
            action="created",
            payload=record,
        )
        stored = connection.execute(
            "SELECT * FROM free_bets WHERE profile_id=? AND free_bet_id=?",
            (profile_id, created_free_bet_id),
        ).fetchone()
        assert stored is not None
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="free_bet",
            activity_id=created_free_bet_id, operation="created",
            before=None, after=stored, payload=payload,
        )
        created = map_free_bet_row(stored)
        # Calculation, response validation and serialization must finish before commit.
        (prepare_response or prepare_write_response)(created, tracker_settings, commission_cache)
    return created


def update_free_bet(
    profile_id: str,
    free_bet_id: str,
    payload: dict[str, Any],
    *,
    prepare_response: Callable[
        [FreeBetRecord, ProfileTrackerSettingsRecord, dict[str, str]], object
    ] | None = None,
) -> FreeBetRecord | None:
    existing = get_free_bet(profile_id, free_bet_id)
    if existing is None:
        return None
    from openforge_api.free_bets import prepare_write_response, validate_write_payload

    from openforge_api.lay_plan import capture_first_placement_commission
    history_metadata = {
        key: value for key, value in payload.items() if key.startswith("_history_")
    }
    account_fields_to_validate = {
        key
        for key in ("bookmaker", "exchange_name")
        if key in payload and payload[key] != getattr(existing, key)
    }
    notes_only = all(
        key == "user_notes"
        or key.startswith("_history_")
        or value == getattr(existing, key, object())
        for key, value in payload.items()
    )
    payload = capture_first_placement_commission(existing, payload)
    payload = validate_write_payload(
        profile_id,
        {**existing.__dict__, **payload},
        account_fields_to_validate=account_fields_to_validate,
        notes_only=notes_only,
    )
    payload.update(history_metadata)
    tracker_settings = get_profile_tracker_settings(profile_id)
    commission_cache = get_profile_exchange_commission_map(profile_id)

    updated = {
        "event_name": payload["event_name"],
        "offer_text": payload["offer_text"],
        "bookmaker": payload["bookmaker"],
        "offer_type": payload.get("offer_type", ""),
        "bet_type": payload.get("bet_type", ""),
        "offer_name": payload.get("offer_name", ""),
        "fixture_type": payload.get("fixture_type", ""),
        "status": payload["status"],
        "result": payload["result"],
        "retention_mode": payload["retention_mode"],
        "free_bet_value": payload["free_bet_value"],
        "back_odds": payload["back_odds"],
        "match_strategy": payload["match_strategy"],
        "lay_odds_1": payload["lay_odds_1"],
        "lay_actual": payload["lay_actual"],
        "lay_matched_stake_1": payload["lay_matched_stake_1"],
        "lay_commission_1": payload.get("lay_commission_1", "") if payload.get("lay_plan_json") and (payload.get("lay_actual") or payload.get("lay_matched_stake_1")) else "",
        "exchange_name": payload["exchange_name"],
        "expiry_datetime": payload["expiry_datetime"],
        "date_settled": payload["date_settled"],
        "origin_qual_bet_id": payload.get("origin_qual_bet_id", ""),
        "offer_group_id": payload.get("offer_group_id", ""),
        "source_award_group_id": payload.get(
            "source_award_group_id", existing.source_award_group_id
        ),
        "source_award_split_index": payload.get(
            "source_award_split_index", existing.source_award_split_index
        ),
        "source_award_split_total": payload.get(
            "source_award_split_total", existing.source_award_split_total
        ),
        "source_award_expected_value": payload.get(
            "source_award_expected_value", existing.source_award_expected_value
        ),
        "source_award_variance_reason": payload.get(
            "source_award_variance_reason", existing.source_award_variance_reason
        ),
        "user_notes": payload["user_notes"],
        "manual_override_value": payload["manual_override_value"],
        "manual_override_reason": payload["manual_override_reason"],
        "updated_at": utc_now(),
    }
    with connect() as connection, reuse_mutation_connection(connection):
        lock_award_profile(connection, profile_id)
        current = connection.execute("SELECT * FROM free_bets WHERE profile_id=? AND free_bet_id=?", (profile_id, free_bet_id)).fetchone()
        if current is None:
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail="Free bet no longer exists.")
        from openforge_api.lay_plan import store_plan
        updated["lay_plan_json"] = store_plan(
            connection,
            "free_bets",
            profile_id,
            free_bet_id,
            cast(str | None, payload.get("lay_plan_json")),
            updating=True,
        )
        if current["origin_qual_bet_id"]:
            identity_fields = ("origin_qual_bet_id","source_award_group_id","offer_group_id","source_award_split_index","source_award_split_total")
            if any(payload.get(field) != current[field] for field in identity_fields):
                from fastapi import HTTPException
                raise HTTPException(status_code=409, detail="Award source/group identity cannot be cleared or reassigned.")
        connection.execute(
            """
            UPDATE free_bets
            SET
              event_name = ?,
              offer_text = ?,
              bookmaker = ?,
              offer_type = ?,
              bet_type = ?,
              offer_name = ?,
              fixture_type = ?,
              status = ?,
              result = ?,
              retention_mode = ?,
              free_bet_value = ?,
              back_odds = ?,
              match_strategy = ?,
              lay_odds_1 = ?,
              lay_actual = ?,
              lay_matched_stake_1 = ?,
              lay_commission_1 = ?,
              exchange_name = ?,
              expiry_datetime = ?,
              date_settled = ?,
              origin_qual_bet_id = ?,
              offer_group_id = ?,
              source_award_group_id = ?,
              source_award_split_index = ?,
              source_award_split_total = ?,
              source_award_expected_value = ?,
              source_award_variance_reason = ?,
              user_notes = ?,
              manual_override_value = ?,
              manual_override_reason = ?,
              updated_at = ?
            WHERE profile_id = ? AND free_bet_id = ?
            """,
            (
                updated["event_name"],
                updated["offer_text"],
                updated["bookmaker"],
                updated["offer_type"],
                updated["bet_type"],
                updated["offer_name"],
                updated["fixture_type"],
                updated["status"],
                updated["result"],
                updated["retention_mode"],
                updated["free_bet_value"],
                updated["back_odds"],
                updated["match_strategy"],
                updated["lay_odds_1"],
                updated["lay_actual"],
                updated["lay_matched_stake_1"],
                updated["lay_commission_1"],
                updated["exchange_name"],
                updated["expiry_datetime"],
                updated["date_settled"],
                updated["origin_qual_bet_id"],
                updated["offer_group_id"],
                updated["source_award_group_id"],
                updated["source_award_split_index"],
                updated["source_award_split_total"],
                updated["source_award_expected_value"],
                updated["source_award_variance_reason"],
                updated["user_notes"],
                updated["manual_override_value"],
                updated["manual_override_reason"],
                updated["updated_at"],
                profile_id,
                free_bet_id,
            ),
        )
        write_free_bet_audit_entry(
            connection=connection,
            free_bet_id=free_bet_id,
            profile_id=profile_id,
            action="updated",
            payload={"free_bet_id": free_bet_id, "profile_id": profile_id, **updated},
        )
        stored = connection.execute(
            "SELECT * FROM free_bets WHERE profile_id=? AND free_bet_id=?",
            (profile_id, free_bet_id),
        ).fetchone()
        assert stored is not None
        operation = str(payload.get("_history_operation") or (
            "settled" if current["status"] != "Settled" and updated["status"] == "Settled"
            else "placement_recorded" if not str(current["lay_actual"] or current["lay_matched_stake_1"]).strip() and str(updated["lay_actual"] or updated["lay_matched_stake_1"]).strip()
            else "edited"
        ))
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="free_bet",
            activity_id=free_bet_id, operation=operation,
            before=current, after=stored, payload=payload,
        )
        saved = map_free_bet_row(stored)
        (prepare_response or prepare_write_response)(saved, tracker_settings, commission_cache)
    return saved


def update_free_bet_follow_up_reminder(
    profile_id: str,
    free_bet_id: str,
    *,
    state: str,
    due_at: str,
    reason: str,
    resolution_note: str,
    actor_id: str,
) -> FreeBetRecord | None:
    existing = get_free_bet(profile_id, free_bet_id)
    if existing is None:
        return None

    previous_state = existing.follow_up_reminder_state
    resolved = state in {"Resolved", "Dismissed"}
    resolved_at = utc_now() if resolved else ""
    resolved_by = actor_id if resolved else ""
    updated_at = utc_now()

    if state == "Active":
        action = (
            "follow_up_reminder_reopened"
            if previous_state in {"Resolved", "Dismissed"}
            else "follow_up_reminder_updated"
            if previous_state == "Active"
            else "follow_up_reminder_created"
        )
    elif state == "Resolved":
        action = "follow_up_reminder_resolved"
    else:
        action = "follow_up_reminder_dismissed"

    audit_payload = {
        "free_bet_id": free_bet_id,
        "profile_id": profile_id,
        "previous_state": previous_state,
        "state": state,
        "due_at": due_at,
        "reason": reason,
        "resolution_note": resolution_note,
        "resolved_at": resolved_at,
        "actor_id": actor_id,
    }

    with connect() as connection:
        connection.execute(
            """
            UPDATE free_bets
            SET follow_up_reminder_state = ?,
                follow_up_reminder_due_at = ?,
                follow_up_reminder_reason = ?,
                follow_up_reminder_resolution_note = ?,
                follow_up_reminder_resolved_at = ?,
                follow_up_reminder_resolved_by = ?,
                updated_at = ?
            WHERE profile_id = ? AND free_bet_id = ?
            """,
            (
                state,
                due_at,
                reason,
                resolution_note,
                resolved_at,
                resolved_by,
                updated_at,
                profile_id,
                free_bet_id,
            ),
        )
        write_free_bet_audit_entry(
            connection=connection,
            free_bet_id=free_bet_id,
            profile_id=profile_id,
            action=action,
            payload=audit_payload,
        )

    return get_free_bet(profile_id, free_bet_id)


def list_free_bet_follow_up_reminder_audit(
    profile_id: str,
    free_bet_id: str,
) -> list[dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT action, changed_at, payload_json
            FROM free_bet_audit
            WHERE profile_id = ?
              AND free_bet_id = ?
              AND action LIKE 'follow_up_reminder_%'
            ORDER BY changed_at DESC,
              CASE action
                WHEN 'free_bet_follow_up_reminder_reopened' THEN 4
                WHEN 'free_bet_follow_up_reminder_resolved' THEN 3
                WHEN 'free_bet_follow_up_reminder_updated' THEN 2
                WHEN 'free_bet_follow_up_reminder_created' THEN 1
                ELSE 0
              END DESC,
              audit_id DESC
            """,
            (profile_id, free_bet_id),
        ).fetchall()

    return [
        {
            "action": row["action"],
            "changed_at": row["changed_at"],
            **json.loads(row["payload_json"]),
        }
        for row in rows
    ]


def list_free_bet_follow_up_notifications() -> list[dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT
              free_bets.free_bet_id,
              free_bets.profile_id,
              profiles.display_name AS profile_name,
              free_bets.event_name,
              free_bets.offer_text,
              free_bets.bookmaker,
              free_bets.status,
              free_bets.expiry_datetime,
              free_bets.date_settled,
              free_bets.follow_up_reminder_due_at AS due_at,
              free_bets.follow_up_reminder_reason AS reason,
              free_bets.follow_up_reminder_state AS reminder_state,
              free_bets.follow_up_reminder_resolved_at AS resolved_at,
              COALESCE(
                (
                  SELECT free_bet_audit.changed_at
                  FROM free_bet_audit
                  WHERE free_bet_audit.profile_id = free_bets.profile_id
                    AND free_bet_audit.free_bet_id = free_bets.free_bet_id
                    AND free_bet_audit.action LIKE 'follow_up_reminder_%'
                  ORDER BY free_bet_audit.changed_at DESC, free_bet_audit.audit_id DESC
                  LIMIT 1
                ),
                free_bets.updated_at
              ) AS reminder_changed_at
            FROM free_bets
            INNER JOIN profiles ON profiles.profile_id = free_bets.profile_id
            WHERE free_bets.follow_up_reminder_state IN ('Active', 'Resolved')
            ORDER BY CASE free_bets.follow_up_reminder_state
                       WHEN 'Active' THEN 0
                       ELSE 1
                     END,
                     free_bets.follow_up_reminder_due_at ASC,
                     free_bets.updated_at DESC
            """
        ).fetchall()

    return [dict(row) for row in rows]


def lock_award_profile(connection: Any, profile_id: str) -> None:
    """Database row/write lock, shared by issuance, removal and placement."""
    from fastapi import HTTPException
    if connection.execute("UPDATE profiles SET profile_id=profile_id WHERE profile_id=?", (profile_id,)).rowcount == 0:
        raise HTTPException(status_code=404, detail="Profile not found.")
    row = connection.execute("SELECT status FROM profiles WHERE profile_id=?", (profile_id,)).fetchone()
    if row["status"] == "Archived":
        raise HTTPException(status_code=409, detail="Profile is archived.")


def linked_free_bet_removal_block_reason(
    connection: Any,
    current: Any,
    *,
    audit_payloads: list[str] | None = None,
    parent_exists: bool | None = None,
) -> str:
    from decimal import Decimal, InvalidOperation
    current_map = dict(current)
    native_parent_id = str(current_map.get("origin_qual_bet_native_id") or "")
    if not native_parent_id and current_map.get("origin_qual_bet_resolution_state") == "not_applicable":
        native_parent_id = str(current_map.get("origin_qual_bet_id") or "")
    if not current_map.get("origin_qual_bet_id"):
        return ""
    def protected(record: Any) -> bool:
        if record.get("status", "") in {"Placed", "Settled"} or record.get("result", "Pending") != "Pending":
            return True
        for field in ("lay_actual", "lay_matched_stake_1", "manual_override_value"):
            raw = str(record.get(field, "")).strip()
            try:
                if raw and (not Decimal(raw).is_finite() or Decimal(raw) != 0):
                    return True
            except InvalidOperation:
                return True
        return False
    if current["status"] not in {
        "Prospecting",
        "Available",
        "Not Yet Awarded",
    } or protected(dict(current)):
        return "This linked free bet has protected actual activity and cannot be deleted."
    if audit_payloads is None:
        audits = connection.execute(
            "SELECT payload_json FROM free_bet_audit "
            "WHERE profile_id=? AND free_bet_id=?",
            (current["profile_id"], current["free_bet_id"]),
        ).fetchall()
        audit_payloads = [str(a["payload_json"]) for a in audits]
    if any(protected(json.loads(payload)) for payload in audit_payloads):
        return "This linked free bet retains protected placement/settlement history."
    if parent_exists is None:
        parent_exists = bool(native_parent_id) and bool(connection.execute(
            "SELECT 1 FROM sportsbook_bets WHERE profile_id=? AND sportsbook_bet_id=?",
            (current["profile_id"], native_parent_id),
        ).fetchone())
    if not native_parent_id or not parent_exists:
        state = current_map.get("origin_qual_bet_resolution_state") or "legacy_unresolved"
        return f"Imported award source is {state}; review its parent identity before removal."
    return ""


def delete_free_bet(
    profile_id: str, free_bet_id: str, deletion_reason: str = ""
) -> bool:
    existing = get_free_bet(profile_id, free_bet_id)
    if existing is None:
        return False

    with connect() as connection:
        lock_award_profile(connection, profile_id)
        current = connection.execute("SELECT * FROM free_bets WHERE profile_id=? AND free_bet_id=?", (profile_id, free_bet_id)).fetchone()
        if current is None:
            return False
        protected_actual_fields = (
            str(current["lay_actual"] or "").strip(),
            str(current["lay_matched_stake_1"] or "").strip(),
            str(current["manual_override_value"] or "").strip(),
        )
        if (
            current["status"] in {"Placed", "Settled"}
            or current["result"] != "Pending"
            or any(value not in {"", "0", "0.00"} for value in protected_actual_fields)
        ):
            from fastapi import HTTPException

            raise HTTPException(
                status_code=409,
                detail=(
                    "Placed or settled Free Bet activity cannot be physically deleted; "
                    "correct, void or archive it."
                ),
            )
        if not deletion_reason.strip():
            from fastapi import HTTPException
            raise HTTPException(status_code=422, detail="A reason is required to remove a Free Bet draft.")
        if current["origin_qual_bet_id"]:
            from fastapi import HTTPException
            reason = linked_free_bet_removal_block_reason(connection,current)
            if reason:
                raise HTTPException(status_code=409, detail=reason)
            child_audits = [dict(r) for r in connection.execute("SELECT * FROM free_bet_audit WHERE profile_id=? AND free_bet_id=?", (profile_id, free_bet_id)).fetchall()]
            native_parent_id = str(current["origin_qual_bet_native_id"] or "")
            if not native_parent_id and current["origin_qual_bet_resolution_state"] == "not_applicable":
                native_parent_id = str(current["origin_qual_bet_id"] or "")
            if native_parent_id:
                write_audit_entry(connection, native_parent_id, profile_id, "award_child_removed", {"child":dict(current), "child_audit":child_audits})
        write_free_bet_audit_entry(
            connection=connection,
            free_bet_id=free_bet_id,
            profile_id=profile_id,
            action="deleted",
            payload={"free_bet_id": free_bet_id, "profile_id": profile_id},
        )
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="free_bet",
            activity_id=free_bet_id, operation="removed",
            before=current, after=None,
            payload={"_history_reason": deletion_reason},
        )
        connection.execute(
            """
            DELETE FROM free_bet_audit
            WHERE profile_id = ? AND free_bet_id = ?
            """,
            (profile_id, free_bet_id),
        )
        deleted = connection.execute(
            """
            DELETE FROM free_bets
            WHERE profile_id = ? AND free_bet_id = ?
            """,
            (profile_id, free_bet_id),
        )
    return deleted.rowcount > 0


def count_free_bet_audit_rows(profile_id: str, free_bet_id: str) -> int:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM free_bet_audit
            WHERE profile_id = ? AND free_bet_id = ?
            """,
            (profile_id, free_bet_id),
        ).fetchone()
    return int(row["count"])


def create_cash_adjustment(
    profile_id: str,
    payload: dict[str, Any],
) -> CashAdjustmentRecord:
    operation_id = str(payload.get("_history_operation_id") or "").strip()
    record = {
        "cash_adjustment_id": payload.get("cash_adjustment_id") or f"CA-{uuid4().hex[:8].upper()}",
        "profile_id": profile_id,
        "adjustment_date": payload["adjustment_date"],
        "direction": payload["direction"],
        "amount": payload["amount"],
        "adjustment_type": payload["adjustment_type"],
        "affects_investment": int(bool(payload["affects_investment"])),
        "affects_cash_snapshot": int(bool(payload["affects_cash_snapshot"])),
        "linked_account": payload["linked_account"],
        "description": payload["description"],
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    with connect() as connection:
        retried = _cash_adjustment_history_retry(
            connection,
            profile_id=profile_id,
            operation_id=operation_id,
            payload=payload,
        )
        if retried is not None:
            return retried
        inserted = connection.execute(
            """
            INSERT INTO cash_adjustments (
              cash_adjustment_id,
              profile_id,
              adjustment_date,
              direction,
              amount,
              adjustment_type,
              affects_investment,
              affects_cash_snapshot,
              linked_account,
              description,
              created_at,
              updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(cash_adjustment_id) DO NOTHING
            """,
            tuple(record.values()),
        )
        if inserted.rowcount == 0:
            existing = connection.execute(
                "SELECT * FROM cash_adjustments WHERE cash_adjustment_id = ?",
                (record["cash_adjustment_id"],),
            ).fetchone()
            assert existing is not None
            comparable_fields = (
                "profile_id",
                "adjustment_date",
                "direction",
                "amount",
                "adjustment_type",
                "affects_investment",
                "affects_cash_snapshot",
                "linked_account",
                "description",
            )
            existing_values = dict(existing)
            if any(
                existing_values[field] != record[field]
                for field in comparable_fields
            ):
                raise ValueError(
                    "This Cash Adjustment identity is already bound to different contents"
                )
            return map_cash_adjustment_row(existing)
        write_cash_adjustment_audit_entry(
            connection=connection,
            cash_adjustment_id=record["cash_adjustment_id"],
            profile_id=profile_id,
            action="created",
            payload=record,
        )
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="cash_adjustment",
            activity_id=record["cash_adjustment_id"], operation="created",
            before=None, after=record, payload=payload,
        )
        stored = connection.execute(
            "SELECT * FROM cash_adjustments WHERE cash_adjustment_id = ?",
            (record["cash_adjustment_id"],),
        ).fetchone()
        assert stored is not None
        return map_cash_adjustment_row(stored)


def update_cash_adjustment(
    profile_id: str,
    cash_adjustment_id: str,
    payload: dict[str, Any],
) -> CashAdjustmentRecord | None:
    operation_id = str(payload.get("_history_operation_id") or "").strip()
    existing = get_cash_adjustment(profile_id, cash_adjustment_id)
    if existing is None:
        return None

    updated = {
        "adjustment_date": payload["adjustment_date"],
        "direction": payload["direction"],
        "amount": payload["amount"],
        "adjustment_type": payload["adjustment_type"],
        "affects_investment": int(bool(payload["affects_investment"])),
        "affects_cash_snapshot": int(bool(payload["affects_cash_snapshot"])),
        "linked_account": payload["linked_account"],
        "description": payload["description"],
        "updated_at": utc_now(),
    }
    with connect() as connection:
        retried = _cash_adjustment_history_retry(
            connection,
            profile_id=profile_id,
            operation_id=operation_id,
            payload=payload,
        )
        if retried is not None:
            if retried.cash_adjustment_id != cash_adjustment_id:
                raise ValueError("This idempotency key belongs to another Cash Adjustment")
            return retried
        linked_fee_withdrawal = connection.execute(
            """
            SELECT 1 FROM fee_withdrawal_links
            WHERE profile_id = ? AND cash_adjustment_id = ?
            LIMIT 1
            """,
            (profile_id, cash_adjustment_id),
        ).fetchone()
        if linked_fee_withdrawal is not None:
            raise ValueError("fee_withdrawal_adjustment_locked")
        connection.execute(
            """
            UPDATE cash_adjustments
            SET
              adjustment_date = ?,
              direction = ?,
              amount = ?,
              adjustment_type = ?,
              affects_investment = ?,
              affects_cash_snapshot = ?,
              linked_account = ?,
              description = ?,
              updated_at = ?
            WHERE profile_id = ? AND cash_adjustment_id = ?
            """,
            (
                updated["adjustment_date"],
                updated["direction"],
                updated["amount"],
                updated["adjustment_type"],
                updated["affects_investment"],
                updated["affects_cash_snapshot"],
                updated["linked_account"],
                updated["description"],
                updated["updated_at"],
                profile_id,
                cash_adjustment_id,
            ),
        )
        write_cash_adjustment_audit_entry(
            connection=connection,
            cash_adjustment_id=cash_adjustment_id,
            profile_id=profile_id,
            action="updated",
            payload={
                "cash_adjustment_id": cash_adjustment_id,
                "profile_id": profile_id,
                **updated,
            },
        )
        stored = connection.execute(
            "SELECT * FROM cash_adjustments WHERE profile_id=? AND cash_adjustment_id=?",
            (profile_id, cash_adjustment_id),
        ).fetchone()
        financial_before = {
            "adjustment_date": existing.adjustment_date,
            "direction": existing.direction,
            "amount": existing.amount,
            "adjustment_type": existing.adjustment_type,
            "affects_investment": existing.affects_investment,
            "affects_cash_snapshot": existing.affects_cash_snapshot,
            "linked_account": existing.linked_account,
        }
        financial_after = {
            **{field: updated[field] for field in financial_before},
            "affects_investment": bool(updated["affects_investment"]),
            "affects_cash_snapshot": bool(updated["affects_cash_snapshot"]),
        }
        history_operation = (
            "corrected"
            if financial_before != financial_after
            else "edited"
        )
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="cash_adjustment",
            activity_id=cash_adjustment_id,
            operation=history_operation,
            before=existing.__dict__, after=stored, payload=payload,
        )
    return get_cash_adjustment(profile_id, cash_adjustment_id)


def delete_cash_adjustment(profile_id: str, cash_adjustment_id: str) -> bool:
    existing = get_cash_adjustment(profile_id, cash_adjustment_id)
    if existing is None:
        return False

    raise ValueError("financial_cash_adjustment_requires_correction_or_reversal")


def count_cash_adjustment_audit_rows(profile_id: str, cash_adjustment_id: str) -> int:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM cash_adjustment_audit
            WHERE profile_id = ? AND cash_adjustment_id = ?
            """,
            (profile_id, cash_adjustment_id),
        ).fetchone()
    return int(row["count"])


EACH_WAY_EXTRA_PLACE_FIELDS = (
    "placed_at",
    "runner",
    "race",
    "bookmaker",
    "bookmaker_account",
    "mode",
    "each_way_stake",
    "back_odds",
    "place_term_numerator",
    "place_term_denominator",
    "bookmaker_places",
    "exchange_places",
    "win_exchange",
    "win_lay_odds",
    "win_commission",
    "actual_win_lay_stake",
    "place_exchange",
    "place_lay_odds",
    "place_commission",
    "actual_place_lay_stake",
    "status",
    "result",
    "finishing_position",
    "imported_historical_pnl",
    "calculation_provenance",
    "user_notes",
)


def create_each_way_extra_place(
    profile_id: str,
    payload: dict[str, Any],
) -> EachWayExtraPlaceRecord:
    record = {
        "each_way_extra_place_id": payload.get("each_way_extra_place_id")
        or f"EWP-{uuid4().hex[:8].upper()}",
        "profile_id": profile_id,
        **{field: str(payload.get(field, "")) for field in EACH_WAY_EXTRA_PLACE_FIELDS},
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    with connect() as connection:
        columns = ", ".join(record)
        placeholders = ", ".join("?" for _ in record)
        connection.execute(
            f"INSERT INTO each_way_extra_places ({columns}) VALUES ({placeholders})",
            tuple(record.values()),
        )
        write_each_way_extra_place_audit_entry(
            connection,
            record["each_way_extra_place_id"],
            profile_id,
            "created",
            record,
        )
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="extra_place",
            activity_id=record["each_way_extra_place_id"], operation="created",
            before=None, after=record, payload=payload,
        )
    created = get_each_way_extra_place(profile_id, record["each_way_extra_place_id"])
    assert created is not None
    return created


def update_each_way_extra_place(
    profile_id: str,
    each_way_extra_place_id: str,
    payload: dict[str, Any],
) -> EachWayExtraPlaceRecord | None:
    existing = get_each_way_extra_place(profile_id, each_way_extra_place_id)
    if existing is None:
        return None
    updated = {
        **{field: str(payload.get(field, "")) for field in EACH_WAY_EXTRA_PLACE_FIELDS},
        "updated_at": utc_now(),
    }
    assignments = ", ".join(f"{field} = ?" for field in updated)
    with connect() as connection:
        connection.execute(
            f"UPDATE each_way_extra_places SET {assignments} "
            "WHERE profile_id = ? AND each_way_extra_place_id = ?",
            (*updated.values(), profile_id, each_way_extra_place_id),
        )
        write_each_way_extra_place_audit_entry(
            connection,
            each_way_extra_place_id,
            profile_id,
            "updated",
            {
                "each_way_extra_place_id": each_way_extra_place_id,
                "profile_id": profile_id,
                **updated,
            },
        )
        stored = connection.execute(
            "SELECT * FROM each_way_extra_places WHERE profile_id=? AND each_way_extra_place_id=?",
            (profile_id, each_way_extra_place_id),
        ).fetchone()
        history_operation = str(payload.get("_history_operation") or (
            "voided"
            if existing.status != "Void" and updated["status"] == "Void"
            else "settled"
            if existing.status != "Settled" and updated["status"] == "Settled"
            else "edited"
        ))
        history_payload = dict(payload)
        if history_operation == "voided" and not _history_reason(history_payload):
            history_payload["_history_reason"] = "Result recorded as Void / NR."
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="extra_place",
            activity_id=each_way_extra_place_id, operation=history_operation,
            before=existing.__dict__, after=stored, payload=history_payload,
        )
    return get_each_way_extra_place(profile_id, each_way_extra_place_id)


def delete_each_way_extra_place(
    profile_id: str,
    each_way_extra_place_id: str,
    deletion_reason: str = "",
) -> bool:
    existing = get_each_way_extra_place(profile_id, each_way_extra_place_id)
    if existing is None:
        return False
    if existing.status not in {"Prospecting", "Pending", "Not Placed"}:
        raise ValueError("financial_extra_place_cannot_be_physically_deleted")
    if not deletion_reason.strip():
        raise ValueError("extra_place_removal_requires_reason")
    with connect() as connection:
        write_each_way_extra_place_audit_entry(
            connection,
            each_way_extra_place_id,
            profile_id,
            "deleted",
            {
                "each_way_extra_place_id": each_way_extra_place_id,
                "profile_id": profile_id,
                "deletion_reason": deletion_reason.strip(),
            },
        )
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="extra_place",
            activity_id=each_way_extra_place_id, operation="removed",
            before=existing.__dict__, after=None,
            payload={"_history_reason": deletion_reason},
        )
        deleted = connection.execute(
            "DELETE FROM each_way_extra_places WHERE profile_id = ? "
            "AND each_way_extra_place_id = ?",
            (profile_id, each_way_extra_place_id),
        )
    return deleted.rowcount > 0


def create_casino_offer(
    profile_id: str,
    payload: dict[str, str],
    prepare_response: Callable[[CasinoOfferRecord, Any], Any] | None = None,
) -> CasinoOfferRecord:
    record = {
        "casino_offer_id": payload.get("casino_offer_id") or f"CO-{uuid4().hex[:8].upper()}",
        "profile_id": profile_id,
        "offer_group_id": payload["offer_group_id"],
        "date_started": payload["date_started"],
        "date_settling": payload["date_settling"],
        "expiry_datetime": payload["expiry_datetime"],
        "bookmaker": payload["bookmaker"],
        "offer_type": payload["offer_type"],
        "offer_name": payload["offer_name"],
        "game": payload["game"],
        "cash_stake": payload["cash_stake"],
        "credit_amount": payload["credit_amount"],
        "bonus_amount": payload["bonus_amount"],
        "wager_multiplier": payload["wager_multiplier"],
        "wager_target": payload["wager_target"],
        "required_spins": payload["required_spins"],
        "spin_stake": payload["spin_stake"],
        "free_spins_awarded": payload["free_spins_awarded"],
        "free_spins_value": payload["free_spins_value"],
        "wagering_base": payload.get("wagering_base", ""),
        "custom_wager_base": payload.get("custom_wager_base", ""),
        "wagering_completed": payload.get("wagering_completed", ""),
        "rtp_percent": payload.get("rtp_percent", ""),
        "reward_type": payload.get("reward_type", ""),
        "reward_wager_multiplier": payload.get("reward_wager_multiplier", ""),
        "reward_wager_target": payload.get("reward_wager_target", ""),
        "reward_required_spins": payload.get("reward_required_spins", ""),
        "reward_wagering_completed": payload.get("reward_wagering_completed", ""),
        "reward_rtp_percent": payload.get("reward_rtp_percent", ""),
        "expected_reward_cash_value": payload.get("expected_reward_cash_value", ""),
        "qualifying_expected_loss": payload.get("qualifying_expected_loss", ""),
        "reward_expected_loss": payload.get("reward_expected_loss", ""),
        "other_expected_costs": payload.get("other_expected_costs", ""),
        "campaign_ev": payload.get("campaign_ev", ""),
        "own_cash_committed": payload.get("own_cash_committed", ""),
        "cash_returned": payload.get("cash_returned", ""),
        "settlement_other_costs": payload.get("settlement_other_costs", ""),
        "status": payload["status"],
        "result": payload["result"],
        "calc_net_pnl": payload["calc_net_pnl"],
        "final_net_pnl": payload["final_net_pnl"],
        "user_notes": payload["user_notes"],
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO casino_offers (
              casino_offer_id,
              profile_id,
              offer_group_id,
              date_started,
              date_settling,
              expiry_datetime,
              bookmaker,
              offer_type,
              offer_name,
              game,
              cash_stake,
              credit_amount,
              bonus_amount,
              wager_multiplier,
              wager_target,
              required_spins,
              spin_stake,
              free_spins_awarded,
              free_spins_value,
              wagering_base,
              custom_wager_base,
              wagering_completed,
              rtp_percent,
              reward_type,
              reward_wager_multiplier,
              reward_wager_target,
              reward_required_spins,
              reward_wagering_completed,
              reward_rtp_percent,
              expected_reward_cash_value,
              qualifying_expected_loss,
              reward_expected_loss,
              other_expected_costs,
              campaign_ev,
              own_cash_committed,
              cash_returned,
              settlement_other_costs,
              status,
              result,
              calc_net_pnl,
              final_net_pnl,
              user_notes,
              created_at,
              updated_at
            ) VALUES (
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            """,
            tuple(record.values()),
        )
        write_casino_offer_audit_entry(
            connection=connection,
            casino_offer_id=record["casino_offer_id"],
            profile_id=profile_id,
            action="created",
            payload=record,
        )
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="casino",
            activity_id=record["casino_offer_id"], operation="created",
            before=None, after=record, payload=dict(payload),
        )
        if prepare_response is not None:
            prepared_created = CasinoOfferRecord(**record)
            prepare_response(prepared_created, connection)
            return prepared_created
    persisted_created = get_casino_offer(profile_id, record["casino_offer_id"])
    assert persisted_created is not None
    return persisted_created


def update_casino_offer(
    profile_id: str,
    casino_offer_id: str,
    payload: dict[str, str],
) -> CasinoOfferRecord | None:
    existing = get_casino_offer(profile_id, casino_offer_id)
    if existing is None:
        return None

    updated = {
        "offer_group_id": payload["offer_group_id"],
        "date_started": payload["date_started"],
        "date_settling": payload["date_settling"],
        "expiry_datetime": payload["expiry_datetime"],
        "bookmaker": payload["bookmaker"],
        "offer_type": payload["offer_type"],
        "offer_name": payload["offer_name"],
        "game": payload["game"],
        "cash_stake": payload["cash_stake"],
        "credit_amount": payload["credit_amount"],
        "bonus_amount": payload["bonus_amount"],
        "wager_multiplier": payload["wager_multiplier"],
        "wager_target": payload["wager_target"],
        "required_spins": payload["required_spins"],
        "spin_stake": payload["spin_stake"],
        "free_spins_awarded": payload["free_spins_awarded"],
        "free_spins_value": payload["free_spins_value"],
        "wagering_base": payload.get("wagering_base", ""),
        "custom_wager_base": payload.get("custom_wager_base", ""),
        "wagering_completed": payload.get("wagering_completed", ""),
        "rtp_percent": payload.get("rtp_percent", ""),
        "reward_type": payload.get("reward_type", ""),
        "reward_wager_multiplier": payload.get("reward_wager_multiplier", ""),
        "reward_wager_target": payload.get("reward_wager_target", ""),
        "reward_required_spins": payload.get("reward_required_spins", ""),
        "reward_wagering_completed": payload.get("reward_wagering_completed", ""),
        "reward_rtp_percent": payload.get("reward_rtp_percent", ""),
        "expected_reward_cash_value": payload.get("expected_reward_cash_value", ""),
        "qualifying_expected_loss": payload.get("qualifying_expected_loss", ""),
        "reward_expected_loss": payload.get("reward_expected_loss", ""),
        "other_expected_costs": payload.get("other_expected_costs", ""),
        "campaign_ev": payload.get("campaign_ev", ""),
        "own_cash_committed": payload.get("own_cash_committed", ""),
        "cash_returned": payload.get("cash_returned", ""),
        "settlement_other_costs": payload.get("settlement_other_costs", ""),
        "status": payload["status"],
        "result": payload["result"],
        "calc_net_pnl": payload["calc_net_pnl"],
        "final_net_pnl": payload["final_net_pnl"],
        "user_notes": payload["user_notes"],
        "updated_at": utc_now(),
    }
    with connect() as connection:
        connection.execute(
            """
            UPDATE casino_offers
            SET
              offer_group_id = ?,
              date_started = ?,
              date_settling = ?,
              expiry_datetime = ?,
              bookmaker = ?,
              offer_type = ?,
              offer_name = ?,
              game = ?,
              cash_stake = ?,
              credit_amount = ?,
              bonus_amount = ?,
              wager_multiplier = ?,
              wager_target = ?,
              required_spins = ?,
              spin_stake = ?,
              free_spins_awarded = ?,
              free_spins_value = ?,
              wagering_base = ?,
              custom_wager_base = ?,
              wagering_completed = ?,
              rtp_percent = ?,
              reward_type = ?,
              reward_wager_multiplier = ?,
              reward_wager_target = ?,
              reward_required_spins = ?,
              reward_wagering_completed = ?,
              reward_rtp_percent = ?,
              expected_reward_cash_value = ?,
              qualifying_expected_loss = ?,
              reward_expected_loss = ?,
              other_expected_costs = ?,
              campaign_ev = ?,
              own_cash_committed = ?,
              cash_returned = ?,
              settlement_other_costs = ?,
              status = ?,
              result = ?,
              calc_net_pnl = ?,
              final_net_pnl = ?,
              user_notes = ?,
              updated_at = ?
            WHERE profile_id = ? AND casino_offer_id = ?
            """,
            (
                updated["offer_group_id"],
                updated["date_started"],
                updated["date_settling"],
                updated["expiry_datetime"],
                updated["bookmaker"],
                updated["offer_type"],
                updated["offer_name"],
                updated["game"],
                updated["cash_stake"],
                updated["credit_amount"],
                updated["bonus_amount"],
                updated["wager_multiplier"],
                updated["wager_target"],
                updated["required_spins"],
                updated["spin_stake"],
                updated["free_spins_awarded"],
                updated["free_spins_value"],
                updated["wagering_base"],
                updated["custom_wager_base"],
                updated["wagering_completed"],
                updated["rtp_percent"],
                updated["reward_type"],
                updated["reward_wager_multiplier"],
                updated["reward_wager_target"],
                updated["reward_required_spins"],
                updated["reward_wagering_completed"],
                updated["reward_rtp_percent"],
                updated["expected_reward_cash_value"],
                updated["qualifying_expected_loss"],
                updated["reward_expected_loss"],
                updated["other_expected_costs"],
                updated["campaign_ev"],
                updated["own_cash_committed"],
                updated["cash_returned"],
                updated["settlement_other_costs"],
                updated["status"],
                updated["result"],
                updated["calc_net_pnl"],
                updated["final_net_pnl"],
                updated["user_notes"],
                updated["updated_at"],
                profile_id,
                casino_offer_id,
            ),
        )
        write_casino_offer_audit_entry(
            connection=connection,
            casino_offer_id=casino_offer_id,
            profile_id=profile_id,
            action="updated",
            payload={"casino_offer_id": casino_offer_id, "profile_id": profile_id, **updated},
        )
        stored = connection.execute(
            "SELECT * FROM casino_offers WHERE profile_id=? AND casino_offer_id=?",
            (profile_id, casino_offer_id),
        ).fetchone()
        settled_financial_fields = (
            "own_cash_committed",
            "cash_returned",
            "settlement_other_costs",
            "final_net_pnl",
        )
        operation = str(payload.get("_history_operation") or (
            "settled"
            if existing.status != "Settled" and updated["status"] == "Settled"
            else "corrected"
            if existing.status == "Settled"
            and updated["status"] == "Settled"
            and any(
                str(getattr(existing, field)) != str(updated[field])
                for field in settled_financial_fields
            )
            else "edited"
        ))
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="casino",
            activity_id=casino_offer_id, operation=operation,
            before=existing.__dict__, after=stored, payload=dict(payload),
        )
    return get_casino_offer(profile_id, casino_offer_id)


def delete_casino_offer(
    profile_id: str, casino_offer_id: str, deletion_reason: str = ""
) -> bool:
    existing = get_casino_offer(profile_id, casino_offer_id)
    if existing is None:
        return False

    if existing.status not in {"Prospecting", "Pending", "Not Started"}:
        raise ValueError("financial_casino_activity_cannot_be_physically_deleted")
    if any(str(value).strip() not in {"", "0", "0.00"} for value in (
        existing.own_cash_committed, existing.cash_returned, existing.final_net_pnl
    )):
        raise ValueError("financial_casino_activity_cannot_be_physically_deleted")
    if not deletion_reason.strip():
        raise ValueError("casino_removal_requires_reason")
    with connect() as connection:
        write_casino_offer_audit_entry(
            connection=connection,
            casino_offer_id=casino_offer_id,
            profile_id=profile_id,
            action="deleted",
            payload={"casino_offer_id": casino_offer_id, "profile_id": profile_id},
        )
        _append_financial_history(
            connection, profile_id=profile_id, ledger_type="casino",
            activity_id=casino_offer_id, operation="removed",
            before=existing.__dict__, after=None,
            payload={"_history_reason": deletion_reason},
        )
        connection.execute(
            """
            DELETE FROM casino_offer_audit
            WHERE profile_id = ? AND casino_offer_id = ?
            """,
            (profile_id, casino_offer_id),
        )
        deleted = connection.execute(
            """
            DELETE FROM casino_offers
            WHERE profile_id = ? AND casino_offer_id = ?
            """,
            (profile_id, casino_offer_id),
        )
    return deleted.rowcount > 0


def count_casino_offer_audit_rows(profile_id: str, casino_offer_id: str) -> int:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM casino_offer_audit
            WHERE profile_id = ? AND casino_offer_id = ?
            """,
            (profile_id, casino_offer_id),
        ).fetchone()
    return int(row["count"])


@dataclass(frozen=True)
class ProfileRecord:
    profile_id: str
    display_name: str
    profile_code: str
    status: str
    tracking_start_date: str
    management_fee_percent: str
    investment_fee_percent: str
    current_cash_snapshot: str
    profile_relationship: str = ""


@dataclass(frozen=True)
class BookmakerCatalogueRecord:
    bookmaker_id: str
    brand_name: str
    short_display_name: str
    legal_operator: str
    operator_group: str
    platform: str
    risk_team: str
    licence_reference: str
    licence_status: str
    canonical_domain: str
    status: str
    foreground_colour: str
    background_colour: str
    logo_asset_path: str
    source: str
    confidence: str
    last_verified_date: str
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class BookmakerDisplaySettingsRecord:
    global_mode: str
    profile_override: str
    resolved_mode: str


@dataclass(frozen=True)
class ProfileExchangeCommissionRecord:
    profile_id: str
    exchange_name: str
    commission_rate: str
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class ResolvedExchangeCommission:
    commission_rate: str
    source: str
    source_label: str
    offer_id: str = ""


@dataclass(frozen=True)
class ProfileTrackerSettingsRecord:
    profile_id: str
    active_date_preset: str
    custom_start_date: str
    custom_end_date: str
    range_back_days: int
    range_forward_days: int
    mug_bet_frequency_days: int
    free_bet_expiry_alert_window_days: int
    use_global_date_range_toggle: bool
    this_month_mode: str
    default_free_bet_underlay_factor: str
    default_free_bet_overlay_factor: str
    default_bonus_retention_percent: str
    default_exchange_name: str
    dashboard_view_mode: str
    weekly_profit_target: str
    monthly_profit_target: str
    annual_profit_target: str
    weekly_extra_place_loss_budget: str
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class ProfileOnboardingSettingsRecord:
    profile_id: str
    iteration_number: int
    starting_bankroll: str
    main_bank_catalogue_id: str
    enabled_modules_json: str
    preferences_json: str
    onboarding_status: str
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class ProfileLookupValueRecord:
    lookup_value_id: str
    profile_id: str
    lookup_type: str
    option_value: str
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class FundManagerLookupValueRecord:
    lookup_value_id: str
    lookup_type: str
    option_value: str
    status: str
    sort_order: int
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class FundManagerComboPresetRecord:
    preset_id: str
    name: str
    ledger_type: str
    bookmaker: str
    bookmakers_json: str
    offer_type: str
    bet_type: str
    offer_name: str
    fixture_type: str
    default_back_stake: str
    minimum_back_odds: str
    game: str
    cash_stake: str
    credit_amount: str
    bonus_amount: str
    wager_multiplier: str
    required_spins: str
    spin_stake: str
    free_spins_awarded: str
    free_spins_value: str
    default_strategy: str
    allowed_strategies_json: str
    quick_add_json: str
    status: str
    version: int
    sort_order: int
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class ProfileQuickAddLoadoutOverrideRecord:
    profile_id: str
    preset_id: str
    enabled: bool
    bookmaker_override: str
    defaults_json: str
    availability_reason: str
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class ProfileQuickAddLoadoutFavouriteRecord:
    profile_id: str
    preset_id: str
    ledger_type: str
    favourite_order: int
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class ProfileQuickActionRecord:
    action_id: str
    profile_id: str
    ledger_type: str
    label: str
    enabled_fields_json: str
    defaults_json: str
    enabled: bool
    is_favourite: bool
    favourite_order: int
    sort_order: int
    archived: bool
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class AccountRecord:
    account_id: str
    profile_id: str
    catalogue_id: str | None
    bookmaker_id: str | None
    account: str
    type: str
    counts_in_cash_total: bool
    channel: str
    access_channels_json: str
    status: str
    lifecycle_status: str
    signup_offer_status: str
    restrictions_json: str
    stake_access: str
    promo_access: str
    restriction_details_json: str
    access_evidence_note: str
    access_source: str
    access_observed_at: str
    current_balance: str
    pending_withdrawal_amount: str
    last_balance_update: str
    group_name: str
    platform: str
    sign_up_date: str
    notes: str
    created_at: str
    updated_at: str


@dataclass(frozen=True)
class BalanceSnapshotRecord:
    balance_snapshot_id: str
    profile_id: str
    snapshot_at: str
    snapshot_type: str
    account_id: str | None
    balance_amount: str
    notes: str
    created_at: str


@dataclass(frozen=True)
class ImportBatchRecord:
    import_batch_id: str
    profile_id: str
    source_filename: str
    source_type: str
    mapping_version: str
    status: str
    row_count: int
    error_count: int
    warning_count: int
    summary_json: str
    backup_snapshot_id: str
    started_at: str
    completed_at: str


@dataclass(frozen=True)
class ImportStagedRowRecord:
    import_staged_row_id: str
    import_batch_id: str
    profile_id: str
    source_sheet: str
    source_record_id: str
    source_row: int | None
    source_hash: str
    staged_action: str
    errors_json: str
    warnings_json: str
    payload_json: str
    mapped_payload_json: str


@dataclass(frozen=True)
class ImportSourceRecord:
    source_sheet: str
    source_record_id: str
    profile_id: str
    source_hash: str
    import_batch_id: str
    entity_type: str
    entity_id: str
    imported_at: str
    source_namespace: str = ""
    requires_workbook_review: bool = False


@dataclass(frozen=True)
class BackupSnapshotRecord:
    backup_snapshot_id: str
    created_at: str
    backup_scope: str
    schema_version: str
    storage_path: str
    status: str
    notes: str
    checksum_sha256: str
    byte_size: int
    integrity_check: str


def map_exchange_commission_row(row: sqlite3.Row) -> ProfileExchangeCommissionRecord:
    return ProfileExchangeCommissionRecord(**dict(row))


def map_profile_row(row: sqlite3.Row) -> ProfileRecord:
    return ProfileRecord(**dict(row))


def map_bookmaker_catalogue_row(row: sqlite3.Row) -> BookmakerCatalogueRecord:
    return BookmakerCatalogueRecord(**dict(row))


def map_tracker_settings_row(row: sqlite3.Row) -> ProfileTrackerSettingsRecord:
    record = dict(row)
    record["use_global_date_range_toggle"] = bool(record["use_global_date_range_toggle"])
    return ProfileTrackerSettingsRecord(**record)


def map_profile_onboarding_settings_row(
    row: sqlite3.Row,
) -> ProfileOnboardingSettingsRecord:
    return ProfileOnboardingSettingsRecord(**dict(row))


def map_lookup_value_row(row: sqlite3.Row) -> ProfileLookupValueRecord:
    return ProfileLookupValueRecord(**dict(row))


def map_account_row(row: sqlite3.Row) -> AccountRecord:
    record = dict(row)
    record["counts_in_cash_total"] = bool(record["counts_in_cash_total"])
    return AccountRecord(**record)


def map_balance_snapshot_row(row: sqlite3.Row) -> BalanceSnapshotRecord:
    return BalanceSnapshotRecord(**dict(row))


def map_import_batch_row(row: sqlite3.Row) -> ImportBatchRecord:
    return ImportBatchRecord(**dict(row))


def map_import_staged_row(row: sqlite3.Row) -> ImportStagedRowRecord:
    return ImportStagedRowRecord(**dict(row))


def map_import_source_row(row: sqlite3.Row) -> ImportSourceRecord:
    return ImportSourceRecord(**dict(row))


def map_backup_snapshot_row(row: sqlite3.Row) -> BackupSnapshotRecord:
    return BackupSnapshotRecord(**dict(row))


def list_bookmaker_catalogue(*, include_archived: bool = True) -> list[BookmakerCatalogueRecord]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM bookmaker_catalogue
            WHERE ? = 1 OR status <> 'Archived'
            ORDER BY LOWER(brand_name), bookmaker_id
            """,
            (int(include_archived),),
        ).fetchall()
    return [map_bookmaker_catalogue_row(row) for row in rows]


def get_bookmaker_catalogue_entry(bookmaker_id: str) -> BookmakerCatalogueRecord | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM bookmaker_catalogue
            WHERE bookmaker_id = ?
            """,
            (bookmaker_id,),
        ).fetchone()
    return None if row is None else map_bookmaker_catalogue_row(row)


def create_bookmaker_catalogue_entry(payload: dict[str, Any]) -> BookmakerCatalogueRecord:
    timestamp = utc_now()
    bookmaker_id = payload.get("bookmaker_id") or f"BM-{uuid4().hex[:10].upper()}"
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO bookmaker_catalogue (
              bookmaker_id, brand_name, short_display_name, legal_operator,
              operator_group, platform, risk_team, licence_reference, licence_status,
              canonical_domain, status, foreground_colour, background_colour,
              logo_asset_path, source, confidence, last_verified_date, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                bookmaker_id,
                payload["brand_name"],
                payload["short_display_name"],
                payload["legal_operator"],
                payload["operator_group"],
                payload["platform"],
                payload["risk_team"],
                payload["licence_reference"],
                payload["licence_status"],
                payload["canonical_domain"],
                payload["status"],
                payload["foreground_colour"],
                payload["background_colour"],
                payload["logo_asset_path"],
                payload["source"],
                payload["confidence"],
                payload["last_verified_date"],
                timestamp,
                timestamp,
            ),
        )
    created = get_bookmaker_catalogue_entry(bookmaker_id)
    assert created is not None
    return created


def update_bookmaker_catalogue_entry(
    bookmaker_id: str, payload: dict[str, Any]
) -> BookmakerCatalogueRecord | None:
    if get_bookmaker_catalogue_entry(bookmaker_id) is None:
        return None
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            UPDATE bookmaker_catalogue
            SET brand_name = ?, short_display_name = ?, legal_operator = ?,
                operator_group = ?, platform = ?, risk_team = ?, licence_reference = ?,
                licence_status = ?, canonical_domain = ?, status = ?,
                foreground_colour = ?, background_colour = ?, logo_asset_path = ?,
                source = ?, confidence = ?, last_verified_date = ?, updated_at = ?
            WHERE bookmaker_id = ?
            """,
            (
                payload["brand_name"],
                payload["short_display_name"],
                payload["legal_operator"],
                payload["operator_group"],
                payload["platform"],
                payload["risk_team"],
                payload["licence_reference"],
                payload["licence_status"],
                payload["canonical_domain"],
                payload["status"],
                payload["foreground_colour"],
                payload["background_colour"],
                payload["logo_asset_path"],
                payload["source"],
                payload["confidence"],
                payload["last_verified_date"],
                timestamp,
                bookmaker_id,
            ),
        )
        connection.execute(
            """
            UPDATE accounts
            SET account = ?, group_name = ?, platform = ?, updated_at = ?
            WHERE bookmaker_id = ?
            """,
            (
                payload["brand_name"],
                payload["operator_group"],
                payload["platform"],
                timestamp,
                bookmaker_id,
            ),
        )
    return get_bookmaker_catalogue_entry(bookmaker_id)


def get_bookmaker_display_settings(profile_id: str) -> BookmakerDisplaySettingsRecord:
    with connect() as connection:
        global_row = connection.execute(
            """
            SELECT bookmaker_display_mode
            FROM fund_manager_settings
            WHERE fund_manager_id = 'fund-manager-local'
            """
        ).fetchone()
        profile_row = connection.execute(
            """
            SELECT bookmaker_display_mode_override
            FROM profile_bookmaker_display_settings
            WHERE profile_id = ?
            """,
            (profile_id,),
        ).fetchone()
    global_mode = str(global_row["bookmaker_display_mode"]) if global_row else "Name"
    profile_override = (
        str(profile_row["bookmaker_display_mode_override"]) if profile_row else "Inherit"
    )
    resolved_mode = global_mode if profile_override == "Inherit" else profile_override
    return BookmakerDisplaySettingsRecord(global_mode, profile_override, resolved_mode)


def update_global_bookmaker_display_mode(mode: str) -> None:
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO fund_manager_settings (
              fund_manager_id, bookmaker_display_mode, created_at, updated_at
            ) VALUES ('fund-manager-local', ?, ?, ?)
            ON CONFLICT(fund_manager_id) DO UPDATE SET
              bookmaker_display_mode = excluded.bookmaker_display_mode,
              updated_at = excluded.updated_at
            """,
            (mode, timestamp, timestamp),
        )


def get_fund_manager_selected_range() -> dict[str, str | None]:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT selected_range_preset, selected_range_custom_start,
                   selected_range_custom_end
            FROM fund_manager_settings
            WHERE fund_manager_id = 'fund-manager-local'
            """
        ).fetchone()
    if row is None:
        return {
            "selected_range_preset": "Week (Mon-Sun)",
            "selected_range_custom_start": None,
            "selected_range_custom_end": None,
        }
    return {
        "selected_range_preset": str(row["selected_range_preset"]),
        "selected_range_custom_start": row["selected_range_custom_start"],
        "selected_range_custom_end": row["selected_range_custom_end"],
    }


def update_fund_manager_selected_range(
    *, preset: str, custom_start: str | None, custom_end: str | None
) -> dict[str, str | None]:
    timestamp = utc_now()
    start = custom_start if preset == "Custom" else None
    end = custom_end if preset == "Custom" else None
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO fund_manager_settings (
              fund_manager_id, bookmaker_display_mode, selected_range_preset,
              selected_range_custom_start, selected_range_custom_end,
              created_at, updated_at
            ) VALUES ('fund-manager-local', 'Name', ?, ?, ?, ?, ?)
            ON CONFLICT(fund_manager_id) DO UPDATE SET
              selected_range_preset = excluded.selected_range_preset,
              selected_range_custom_start = excluded.selected_range_custom_start,
              selected_range_custom_end = excluded.selected_range_custom_end,
              updated_at = excluded.updated_at
            """,
            (preset, start, end, timestamp, timestamp),
        )
    return get_fund_manager_selected_range()


def get_oddsmatcher_preferences_json() -> str:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT oddsmatcher_preferences_json
            FROM fund_manager_settings
            WHERE fund_manager_id = 'fund-manager-local'
            """
        ).fetchone()
    if row is None:
        return ODDSMATCHER_PREFERENCES_V1_DEFAULT_JSON
    return str(row["oddsmatcher_preferences_json"])


def update_oddsmatcher_preferences_json(value: str) -> None:
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO fund_manager_settings (
              fund_manager_id, bookmaker_display_mode,
              oddsmatcher_preferences_json, created_at, updated_at
            ) VALUES ('fund-manager-local', 'Name', ?, ?, ?)
            ON CONFLICT(fund_manager_id) DO UPDATE SET
              oddsmatcher_preferences_json = excluded.oddsmatcher_preferences_json,
              updated_at = excluded.updated_at
            """,
            (value, timestamp, timestamp),
        )


def get_financial_motion_preference() -> dict[str, bool | int]:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT
              financial_motion_enabled,
              financial_motion_replay_delay_ms,
              financial_motion_duration_ms,
              financial_motion_stagger_ms
            FROM fund_manager_settings
            WHERE fund_manager_id = 'fund-manager-local'
            """
        ).fetchone()
    if row is None:
        return {
            "enabled": True,
            "replay_delay_ms": 1500,
            "duration_ms": 520,
            "stagger_ms": 80,
        }
    return {
        "enabled": bool(row["financial_motion_enabled"]),
        "replay_delay_ms": int(row["financial_motion_replay_delay_ms"]),
        "duration_ms": int(row["financial_motion_duration_ms"]),
        "stagger_ms": int(row["financial_motion_stagger_ms"]),
    }


def update_financial_motion_preference(
    *,
    enabled: bool,
    replay_delay_ms: int,
    duration_ms: int,
    stagger_ms: int,
) -> dict[str, bool | int]:
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO fund_manager_settings (
              fund_manager_id, bookmaker_display_mode, financial_motion_enabled,
              financial_motion_replay_delay_ms, financial_motion_duration_ms,
              financial_motion_stagger_ms,
              created_at, updated_at
            ) VALUES ('fund-manager-local', 'Name', ?, ?, ?, ?, ?, ?)
            ON CONFLICT(fund_manager_id) DO UPDATE SET
              financial_motion_enabled = excluded.financial_motion_enabled,
              financial_motion_replay_delay_ms = excluded.financial_motion_replay_delay_ms,
              financial_motion_duration_ms = excluded.financial_motion_duration_ms,
              financial_motion_stagger_ms = excluded.financial_motion_stagger_ms,
              updated_at = excluded.updated_at
            """,
            (
                int(enabled),
                replay_delay_ms,
                duration_ms,
                stagger_ms,
                timestamp,
                timestamp,
            ),
        )
    return {
        "enabled": enabled,
        "replay_delay_ms": replay_delay_ms,
        "duration_ms": duration_ms,
        "stagger_ms": stagger_ms,
    }


def update_profile_bookmaker_display_mode(profile_id: str, mode: str) -> None:
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO profile_bookmaker_display_settings (
              profile_id, bookmaker_display_mode_override, created_at, updated_at
            ) VALUES (?, ?, ?, ?)
            ON CONFLICT(profile_id) DO UPDATE SET
              bookmaker_display_mode_override = excluded.bookmaker_display_mode_override,
              updated_at = excluded.updated_at
            """,
            (profile_id, mode, timestamp, timestamp),
        )


def list_profile_exchange_commissions(
    profile_id: str,
) -> list[ProfileExchangeCommissionRecord]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM profile_exchange_commissions
            WHERE profile_id = ?
            ORDER BY exchange_name ASC
            """,
            (profile_id,),
        ).fetchall()
    return [map_exchange_commission_row(row) for row in rows]


def list_profiles() -> list[ProfileRecord]:
    with connect_read_only() as connection:
        rows = connection.execute(
            """
            SELECT
              profile_id,
              display_name,
              profile_code,
              status,
              tracking_start_date,
              management_fee_percent,
              investment_fee_percent,
              current_cash_snapshot,
              profile_relationship
            FROM profiles
            ORDER BY LOWER(display_name)
            """
        ).fetchall()
    return [map_profile_row(row) for row in rows]


def get_profile(profile_id: str) -> ProfileRecord | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT
              profile_id,
              display_name,
              profile_code,
              status,
              tracking_start_date,
              management_fee_percent,
              investment_fee_percent,
              current_cash_snapshot,
              profile_relationship
            FROM profiles
            WHERE profile_id = ?
            """,
            (profile_id,),
        ).fetchone()
    return map_profile_row(row) if row else None


def delete_archived_profile(
    profile_id: str, *, deleted_by: str = "local-fund-manager"
) -> ProfileDeletionResult | None:
    """Permanently remove one archived Profile through its database-owned cascade."""
    scope_queries: dict[str, tuple[tuple[str, str], ...]] = {
        "profile_settings": (
            ("profile_tracker_settings", "profile_id"),
            ("profile_onboarding_settings", "profile_id"),
            ("profile_bookmaker_display_settings", "profile_id"),
            ("profile_exchange_commissions", "profile_id"),
            ("profile_lookup_values", "profile_id"),
        ),
        "profile_accounts": (
            ("accounts", "profile_id"),
            ("balance_snapshots", "profile_id"),
        ),
        "sportsbook": (("sportsbook_bets", "profile_id"),),
        "free_bets": (("free_bets", "profile_id"),),
        "casino": (("casino_offers", "profile_id"),),
        "extra_places": (("each_way_extra_places", "profile_id"),),
        "cash_adjustments": (("cash_adjustments", "profile_id"),),
        "opportunities_and_quick_actions": (
            ("profile_quick_add_loadout_overrides", "profile_id"),
            ("profile_quick_add_loadout_favourites", "profile_id"),
            ("profile_quick_actions", "profile_id"),
            ("multi_profile_entry_batches", "source_profile_id"),
            ("multi_profile_entry_targets", "target_profile_id"),
            ("multi_profile_opportunity_targets", "profile_id"),
        ),
        "fees": (
            ("fee_periods", "profile_id"),
            ("fee_period_revisions", "profile_id"),
            ("fee_corrections", "profile_id"),
            ("fee_withdrawal_links", "profile_id"),
        ),
        "imports_and_provenance": (
            ("import_batches", "profile_id"),
            ("import_staged_rows", "profile_id"),
            ("import_source_records", "profile_id"),
            ("profile_import_runs", "profile_id"),
            ("profile_import_review_items", "profile_id"),
            ("profile_import_review_decisions", "profile_id"),
            ("profile_import_write_plans", "profile_id"),
            ("profile_import_checkpoints", "profile_id"),
            ("profile_import_write_audit", "profile_id"),
            ("profile_import_rollback_events", "profile_id"),
            ("profile_import_executions", "profile_id"),
            ("profile_import_attempt_write_audit", "profile_id"),
            ("profile_import_attempt_checkpoints", "profile_id"),
            ("profile_import_attempts", "profile_id"),
            ("profile_portable_restore_identity_map", "target_profile_id"),
            ("profile_portable_restored_provenance", "target_profile_id"),
        ),
        "audit_activity": (
            ("profile_audit", "profile_id"),
            ("account_audit", "profile_id"),
            ("sportsbook_bet_audit", "profile_id"),
            ("free_bet_audit", "profile_id"),
            ("cash_adjustment_audit", "profile_id"),
            ("each_way_extra_place_audit", "profile_id"),
            ("casino_offer_audit", "profile_id"),
        ),
    }
    with connect() as connection:
        profile = connection.execute(
            """
            SELECT profile_id, display_name, profile_code, status
            FROM profiles
            WHERE profile_id = ?
            """,
            (profile_id,),
        ).fetchone()
        if profile is None:
            return None
        if str(profile["status"]).casefold() != "archived":
            raise ValueError("Only an Archived Profile can be permanently deleted")
        retained_history = connection.execute(
            "SELECT COUNT(*) AS count FROM financial_activity_history WHERE profile_id = ?",
            (profile_id,),
        ).fetchone()
        if retained_history is not None and int(retained_history["count"]) > 0:
            raise ValueError(
                "Archived Profile contains retained financial history and cannot be "
                "permanently deleted without a governed retention/erasure process"
            )

        counts = {
            domain: sum(
                int(
                    connection.execute(
                        f"SELECT COUNT(*) AS count FROM {table_name} WHERE {profile_column} = ?",
                        (profile_id,),
                    ).fetchone()["count"]
                )
                for table_name, profile_column in table_names
            )
            for domain, table_names in scope_queries.items()
        }
        import_run_rows = connection.execute(
            """
            SELECT import_run_id, workbook_checksum, mapping_version
            FROM profile_import_runs
            WHERE profile_id = ?
            ORDER BY created_at, import_run_id
            """,
            (profile_id,),
        ).fetchall()
        if postgres_runtime_enabled():
            notification_patterns = [f"%:{profile_id}:%"] + [
                f"%:{row['import_run_id']}:%" for row in import_run_rows
            ]
            counts["fund_manager_relationships"] = int(
                connection.execute(
                    "SELECT COUNT(*) AS count FROM fund_manager_profile_links WHERE profile_id = ?",
                    (profile_id,),
                ).fetchone()["count"]
            )
            counts["notification_state"] = sum(
                int(
                    connection.execute(
                        "SELECT COUNT(*) AS count FROM notification_user_state "
                        "WHERE notification_id LIKE ?",
                        (pattern,),
                    ).fetchone()["count"]
                )
                for pattern in notification_patterns
            )
            for pattern in notification_patterns:
                connection.execute(
                    "DELETE FROM notification_user_state WHERE notification_id LIKE ?",
                    (pattern,),
                )
        deletion_audit_id = f"profile-deletion-{uuid4().hex}"
        connection.execute(
            """
            INSERT INTO profile_deletion_audit (
              deletion_audit_id, profile_id, display_name, profile_code,
              deleted_at, deleted_by, import_identity_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                deletion_audit_id,
                profile_id,
                str(profile["display_name"]),
                str(profile["profile_code"]),
                utc_now(),
                deleted_by,
                json.dumps(
                    [
                        {
                            "import_run_id": str(row["import_run_id"]),
                            "workbook_checksum": str(row["workbook_checksum"]),
                            "mapping_version": str(row["mapping_version"]),
                        }
                        for row in import_run_rows
                    ],
                    sort_keys=True,
                ),
            ),
        )
        deleted = connection.execute(
            "DELETE FROM profiles WHERE profile_id = ? AND status = 'Archived'",
            (profile_id,),
        )
        if deleted.rowcount != 1:
            raise RuntimeError("Profile deletion did not complete")
        return ProfileDeletionResult(
            profile_id=profile_id,
            display_name=str(profile["display_name"]),
            deletion_audit_id=deletion_audit_id,
            deleted_record_counts=counts,
        )


def get_profile_onboarding_settings(
    profile_id: str,
) -> ProfileOnboardingSettingsRecord | None:
    with connect() as connection:
        row = connection.execute(
            "SELECT * FROM profile_onboarding_settings WHERE profile_id = ?",
            (profile_id,),
        ).fetchone()
    return None if row is None else map_profile_onboarding_settings_row(row)


def profile_module_enabled(profile_id: str, module: str) -> bool:
    """Existing profiles remain compatible; onboarded profiles use explicit authority."""
    record = get_profile_onboarding_settings(profile_id)
    if record is None:
        return True
    try:
        enabled_modules = json.loads(record.enabled_modules_json)
    except json.JSONDecodeError:
        return False
    return isinstance(enabled_modules, list) and module in enabled_modules


def create_profile_with_onboarding(
    payload: dict[str, Any],
) -> tuple[ProfileRecord, ProfileOnboardingSettingsRecord]:
    """Create the Profile, settings, and selected catalogue accounts atomically."""
    timestamp = utc_now()
    profile_id = payload.get("profile_id") or f"profile-{uuid4().hex[:12]}"
    from openforge_api.money_input import validate_account_money_payload

    accounts = [validate_account_money_payload(account) for account in payload.get("accounts", [])]
    exchange_commissions = payload.get("exchange_commissions", [])
    quick_actions = payload.get("quick_actions", [])
    with connect() as connection:
        duplicate = connection.execute(
            "SELECT 1 FROM profiles WHERE profile_code = ?",
            (payload["profile_code"],),
        ).fetchone()
        if duplicate is not None:
            raise ValueError("Profile code must be unique")

        connection.execute(
            """
            INSERT INTO profiles (
              profile_id, display_name, profile_code, status, tracking_start_date,
              management_fee_percent, investment_fee_percent, current_cash_snapshot, profile_relationship
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                profile_id,
                payload["display_name"],
                payload["profile_code"],
                payload.get("status", "Active"),
                payload["tracking_start_date"],
                payload.get("management_fee_percent", "0.00"),
                payload.get("investment_fee_percent", "0.00"),
                payload["current_cash_snapshot"],
                payload.get("profile_relationship", ""),
            ),
        )
        connection.execute(
            """
            INSERT INTO profile_tracker_settings (
              profile_id, active_date_preset, custom_start_date, custom_end_date,
              range_back_days, range_forward_days, mug_bet_frequency_days,
              free_bet_expiry_alert_window_days, use_global_date_range_toggle,
              this_month_mode, default_free_bet_underlay_factor,
              default_free_bet_overlay_factor, default_bonus_retention_percent,
              default_exchange_name, dashboard_view_mode, weekly_profit_target,
              monthly_profit_target, annual_profit_target,
              weekly_extra_place_loss_budget, created_at, updated_at
            ) VALUES (?, ?, '', '', 0, 0, 14, 3, 1, 'Calendar', '0.928', '1.3',
              '0.7', ?, 'High-Density', '', '', '', ?, ?, ?)
            """,
            (
                profile_id,
                payload.get("active_date_preset", "This Month"),
                payload.get("default_exchange_name", ""),
                payload.get("weekly_extra_place_loss_budget", "15.00"),
                timestamp,
                timestamp,
            ),
        )
        connection.execute(
            """
            INSERT INTO profile_onboarding_settings (
              profile_id, iteration_number, starting_bankroll,
              main_bank_catalogue_id, enabled_modules_json, preferences_json,
              onboarding_status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'created', ?, ?)
            """,
            (
                profile_id,
                payload.get("iteration_number", 1),
                payload.get("starting_bankroll", "0.00"),
                payload.get("main_bank_catalogue_id", ""),
                json.dumps(payload["enabled_modules"], sort_keys=True),
                json.dumps(payload.get("preferences", {}), sort_keys=True),
                timestamp,
                timestamp,
            ),
        )
        connection.execute(
            """
            INSERT INTO profile_audit (
              audit_id, profile_id, action, changed_at, payload_json
            ) VALUES (?, ?, 'profile_created_via_onboarding', ?, ?)
            """,
            (
                f"profile-audit-{uuid4().hex}",
                profile_id,
                timestamp,
                json.dumps(
                    {
                        "enabled_modules": payload["enabled_modules"],
                        "iteration_number": payload.get("iteration_number", 1),
                        "selected_catalogue_ids": [account["catalogue_id"] for account in accounts],
                        "selected_quick_actions": [
                            {
                                "preset_id": action["preset_id"],
                                "ledger_type": action["ledger_type"],
                            }
                            for action in quick_actions
                        ],
                    },
                    sort_keys=True,
                ),
            ),
        )
        for account in accounts:
            account_id = account.get("account_id") or f"AC-{uuid4().hex[:8].upper()}"
            account_record = {
                "account_id": account_id,
                "profile_id": profile_id,
                "catalogue_id": account["catalogue_id"],
                "bookmaker_id": account.get("bookmaker_id"),
                "account": account["account"],
                "type": account["type"],
                "counts_in_cash_total": int(bool(account["counts_in_cash_total"])),
                "channel": account.get("channel", "Unknown"),
                "access_channels_json": account.get("access_channels_json", "[]"),
                "status": account["status"],
                "lifecycle_status": account["lifecycle_status"],
                "restrictions_json": account.get("restrictions_json", "[]"),
                "current_balance": account["current_balance"],
                "pending_withdrawal_amount": account.get("pending_withdrawal_amount", "0.00"),
                "last_balance_update": account.get("last_balance_update", timestamp),
                "group_name": account.get("group_name", ""),
                "platform": account.get("platform", ""),
                "sign_up_date": account.get("sign_up_date", ""),
                "notes": account.get("notes", ""),
                "created_at": timestamp,
                "updated_at": timestamp,
            }
            connection.execute(
                """
                INSERT INTO accounts (
                  account_id, profile_id, catalogue_id, bookmaker_id, account, type,
                  counts_in_cash_total, channel, access_channels_json, status, lifecycle_status,
                  restrictions_json, current_balance, pending_withdrawal_amount,
                  last_balance_update, group_name, platform, sign_up_date, notes,
                  created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                tuple(account_record.values()),
            )
            write_account_audit_entry(
                connection=connection,
                account_id=account_id,
                profile_id=profile_id,
                action="onboarded",
                payload=account_record,
            )

        for exchange in exchange_commissions:
            connection.execute(
                """
                INSERT INTO profile_exchange_commissions (
                  profile_id, exchange_name, commission_rate, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?)
                """,
                (
                    profile_id,
                    exchange["exchange_name"],
                    exchange["commission_rate"],
                    timestamp,
                    timestamp,
                ),
            )

        for action in quick_actions:
            connection.execute(
                """
                INSERT INTO profile_quick_add_loadout_favourites (
                  profile_id, preset_id, ledger_type, favourite_order,
                  created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    profile_id,
                    action["preset_id"],
                    action["ledger_type"],
                    action["favourite_order"],
                    timestamp,
                    timestamp,
                ),
            )

        profile_row = connection.execute(
            "SELECT * FROM profiles WHERE profile_id = ?", (profile_id,)
        ).fetchone()
        onboarding_row = connection.execute(
            "SELECT * FROM profile_onboarding_settings WHERE profile_id = ?",
            (profile_id,),
        ).fetchone()
    assert profile_row is not None and onboarding_row is not None
    return map_profile_row(profile_row), map_profile_onboarding_settings_row(onboarding_row)


def update_profile_metadata(
    profile_id: str,
    *,
    display_name: str | None = None,
    profile_code: str | None = None,
    status: str | None = None,
    profile_relationship: str | None = None,
    tracking_start_date: str | None = None,
    management_fee_percent: str | None = None,
    investment_fee_percent: str | None = None,
) -> ProfileRecord | None:
    with connect() as connection, reuse_mutation_connection(connection):
        if not postgres_runtime_enabled() and not connection.in_transaction:
            connection.execute("BEGIN IMMEDIATE")
        suffix = " FOR UPDATE" if postgres_runtime_enabled() else ""
        row = connection.execute("SELECT * FROM profiles WHERE profile_id = ?" + suffix, (profile_id,)).fetchone()
        current = map_profile_row(row) if row else None
        if current is None:
            return None

        next_display_name = display_name if display_name is not None else current.display_name
        next_profile_code = profile_code if profile_code is not None else current.profile_code
        next_status = status if status is not None else current.status
        next_tracking_start_date = (
            tracking_start_date if tracking_start_date is not None else current.tracking_start_date
        )
        next_management_fee = (
            management_fee_percent
            if management_fee_percent is not None
            else current.management_fee_percent
        )
        next_investment_fee = (
            investment_fee_percent
            if investment_fee_percent is not None
            else current.investment_fee_percent
        )
        if float(next_management_fee) + float(next_investment_fee) > 100:
            raise ValueError("Combined management and investment fees cannot exceed 100%")

        next_relationship = profile_relationship if profile_relationship is not None else current.profile_relationship
        if next_relationship not in ("", "Personal", "Managed subscriber"):
            raise ValueError("Choose Personal or Managed subscriber")
        if next_relationship == "Personal" and (Decimal(next_management_fee) != 0 or Decimal(next_investment_fee) != 0):
            raise ValueError("Personal Profiles require 0% management and investment fees")
        if profile_relationship == "Managed subscriber" and current.profile_relationship != profile_relationship and (management_fee_percent is None or investment_fee_percent is None):
            raise ValueError("Enter both agreed fees when choosing Managed subscriber")

        changes = {
            key: {"from": old_value, "to": new_value}
            for key, old_value, new_value in (
                ("display_name", current.display_name, next_display_name),
                ("profile_code", current.profile_code, next_profile_code),
                ("status", current.status, next_status),
                ("profile_relationship", current.profile_relationship, next_relationship),
                ("tracking_start_date", current.tracking_start_date, next_tracking_start_date),
                ("management_fee_percent", current.management_fee_percent, next_management_fee),
                ("investment_fee_percent", current.investment_fee_percent, next_investment_fee),
            )
            if old_value != new_value
        }
        if not changes:
            return current

        duplicate = connection.execute(
            "SELECT 1 FROM profiles WHERE profile_code = ? AND profile_id <> ?",
            (next_profile_code, profile_id),
        ).fetchone()
        if duplicate is not None:
            raise ValueError("Profile code must be unique")
        connection.execute(
            """
            UPDATE profiles
            SET display_name = ?, profile_code = ?, status = ?, tracking_start_date = ?,
                management_fee_percent = ?, investment_fee_percent = ?, profile_relationship = ?
            WHERE profile_id = ?
            """,
            (
                next_display_name,
                next_profile_code,
                next_status,
                next_tracking_start_date,
                next_management_fee,
                next_investment_fee,
                next_relationship,
                profile_id,
            ),
        )
        connection.execute(
            """
            INSERT INTO profile_audit (audit_id, profile_id, action, changed_at, payload_json)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                f"audit-{uuid4().hex}",
                profile_id,
                "metadata_updated",
                utc_now(),
                json.dumps({"changes": changes}, sort_keys=True),
            ),
        )
        return get_profile(profile_id)


def count_profile_audit_rows(profile_id: str) -> int:
    with connect() as connection:
        row = connection.execute(
            "SELECT COUNT(*) AS count FROM profile_audit WHERE profile_id = ?",
            (profile_id,),
        ).fetchone()
    return int(row["count"])


def get_profile_exchange_commission(profile_id: str, exchange_name: str) -> str:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT commission_rate
            FROM profile_exchange_commissions
            WHERE profile_id = ? AND exchange_name = ?
            """,
            (profile_id, exchange_name),
        ).fetchone()
    if row is None:
        return ""
    return str(row["commission_rate"])


def resolve_profile_exchange_commission(
    profile_id: str,
    exchange_name: str,
    *,
    effective_date: str,
    explicit_override: str = "",
) -> ResolvedExchangeCommission:
    """Resolve prospective commission without rewriting historical row snapshots."""
    if explicit_override.strip():
        return ResolvedExchangeCommission(
            commission_rate=explicit_override.strip(),
            source="explicit_override",
            source_label="Bet commission override",
        )
    with connect_read_only() as connection:
        account = connection.execute(
            """
            SELECT account_id FROM accounts
            WHERE profile_id = ? AND type = 'Exchange' AND LOWER(account) = LOWER(?)
            ORDER BY CASE WHEN lifecycle_status = 'Active' THEN 0 ELSE 1 END, created_at
            LIMIT 1
            """,
            (profile_id, exchange_name),
        ).fetchone()
        if account is not None:
            offer = connection.execute(
                """
                SELECT offer_id, commission_rate, source_label
                FROM profile_exchange_commission_offers
                WHERE profile_id = ? AND account_id = ? AND status = 'Active'
                  AND effective_start <= ? AND effective_end >= ?
                ORDER BY effective_start DESC, created_at DESC
                LIMIT 1
                """,
                (profile_id, str(account["account_id"]), effective_date, effective_date),
            ).fetchone()
            if offer is not None:
                return ResolvedExchangeCommission(
                    commission_rate=str(offer["commission_rate"]),
                    source="commission_offer",
                    source_label=str(offer["source_label"]),
                    offer_id=str(offer["offer_id"]),
                )
        base = connection.execute(
            """
            SELECT commission_rate FROM profile_exchange_commissions
            WHERE profile_id = ? AND LOWER(exchange_name) = LOWER(?)
            """,
            (profile_id, exchange_name),
        ).fetchone()
    if base is not None and str(base["commission_rate"]).strip():
        return ResolvedExchangeCommission(
            commission_rate=str(base["commission_rate"]),
            source="account_default",
            source_label="Account default",
        )
    return ResolvedExchangeCommission(
        commission_rate="",
        source="unavailable",
        source_label="Commission unavailable",
    )


def get_profile_exchange_commission_map(profile_id: str) -> dict[str, str]:
    """Return one profile's exchange defaults without opening a connection per row."""
    with connect_read_only() as connection:
        rows = connection.execute(
            """
            SELECT exchange_name, commission_rate
            FROM profile_exchange_commissions
            WHERE profile_id = ?
            """,
            (profile_id,),
        ).fetchall()
    return {str(row["exchange_name"]): str(row["commission_rate"]) for row in rows}


def get_profile_tracker_settings(profile_id: str) -> ProfileTrackerSettingsRecord:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM profile_tracker_settings
            WHERE profile_id = ?
            """,
            (profile_id,),
        ).fetchone()
        if row is None:
            timestamp = utc_now()
            connection.execute(
                """
                INSERT INTO profile_tracker_settings (
                  profile_id,
                  active_date_preset,
                  custom_start_date,
                  custom_end_date,
                  range_back_days,
                  range_forward_days,
                  mug_bet_frequency_days,
                  free_bet_expiry_alert_window_days,
                  use_global_date_range_toggle,
                  this_month_mode,
                  default_free_bet_underlay_factor,
                  default_free_bet_overlay_factor,
                  default_bonus_retention_percent,
                  default_exchange_name,
                  dashboard_view_mode,
                  weekly_profit_target,
                  monthly_profit_target,
                  annual_profit_target,
                  weekly_extra_place_loss_budget,
                  created_at,
                  updated_at
                ) VALUES (
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                )
                """,
                (
                    profile_id,
                    "Week (Mon-Sun)",
                    "",
                    "",
                    0,
                    0,
                    14,
                    3,
                    1,
                    "Calendar",
                    "0.928",
                    "1.3",
                    "0.7",
                    "",
                    "High-Density",
                    "",
                    "",
                    "",
                    "15",
                    timestamp,
                    timestamp,
                ),
            )
            row = connection.execute(
                """
                SELECT *
                FROM profile_tracker_settings
                WHERE profile_id = ?
                """,
                (profile_id,),
            ).fetchone()
    return map_tracker_settings_row(row)


def upsert_profile_tracker_settings(
    profile_id: str, payload: dict[str, Any]
) -> ProfileTrackerSettingsRecord:
    timestamp = utc_now()
    with connect() as connection:
        existing = connection.execute(
            """
            SELECT created_at
            FROM profile_tracker_settings
            WHERE profile_id = ?
            """,
            (profile_id,),
        ).fetchone()
        created_at = timestamp if existing is None else str(existing["created_at"])
        connection.execute(
            """
            INSERT INTO profile_tracker_settings (
              profile_id,
              active_date_preset,
              custom_start_date,
              custom_end_date,
              range_back_days,
              range_forward_days,
              mug_bet_frequency_days,
                            free_bet_expiry_alert_window_days,
                            use_global_date_range_toggle,
                            this_month_mode,
                            default_free_bet_underlay_factor,
                            default_free_bet_overlay_factor,
                            default_bonus_retention_percent,
                            default_exchange_name,
                            dashboard_view_mode,
                            weekly_profit_target,
                            monthly_profit_target,
                            annual_profit_target,
                            weekly_extra_place_loss_budget,
              created_at,
              updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(profile_id) DO UPDATE SET
              active_date_preset = excluded.active_date_preset,
              custom_start_date = excluded.custom_start_date,
              custom_end_date = excluded.custom_end_date,
              range_back_days = excluded.range_back_days,
              range_forward_days = excluded.range_forward_days,
              mug_bet_frequency_days = excluded.mug_bet_frequency_days,
                            free_bet_expiry_alert_window_days =
                                excluded.free_bet_expiry_alert_window_days,
                            use_global_date_range_toggle = excluded.use_global_date_range_toggle,
                            this_month_mode = excluded.this_month_mode,
                            default_free_bet_underlay_factor =
                                excluded.default_free_bet_underlay_factor,
                            default_free_bet_overlay_factor =
                                excluded.default_free_bet_overlay_factor,
                            default_bonus_retention_percent =
                                excluded.default_bonus_retention_percent,
                            default_exchange_name = excluded.default_exchange_name,
                            dashboard_view_mode = excluded.dashboard_view_mode,
                            weekly_profit_target = excluded.weekly_profit_target,
                            monthly_profit_target = excluded.monthly_profit_target,
                            annual_profit_target = excluded.annual_profit_target,
                            weekly_extra_place_loss_budget =
                              excluded.weekly_extra_place_loss_budget,
              updated_at = excluded.updated_at
            """,
            (
                profile_id,
                payload["active_date_preset"],
                payload["custom_start_date"],
                payload["custom_end_date"],
                payload["range_back_days"],
                payload["range_forward_days"],
                payload["mug_bet_frequency_days"],
                payload["free_bet_expiry_alert_window_days"],
                int(payload["use_global_date_range_toggle"]),
                payload["this_month_mode"],
                payload["default_free_bet_underlay_factor"],
                payload["default_free_bet_overlay_factor"],
                payload["default_bonus_retention_percent"],
                payload.get("default_exchange_name", ""),
                payload.get("dashboard_view_mode", "High-Density"),
                payload.get("weekly_profit_target", ""),
                payload.get("monthly_profit_target", ""),
                payload.get("annual_profit_target", ""),
                payload.get("weekly_extra_place_loss_budget", "15"),
                created_at,
                timestamp,
            ),
        )
        row = connection.execute(
            """
            SELECT *
            FROM profile_tracker_settings
            WHERE profile_id = ?
            """,
            (profile_id,),
        ).fetchone()
    return map_tracker_settings_row(row)


def list_profile_lookup_values(profile_id: str) -> list[ProfileLookupValueRecord]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM profile_lookup_values
            WHERE profile_id = ?
            ORDER BY lookup_type ASC, option_value ASC, lookup_value_id ASC
            """,
            (profile_id,),
        ).fetchall()
    return [map_lookup_value_row(row) for row in rows]


def map_fund_manager_lookup_value_row(row: sqlite3.Row) -> FundManagerLookupValueRecord:
    return FundManagerLookupValueRecord(
        lookup_value_id=str(row["lookup_value_id"]),
        lookup_type=str(row["lookup_type"]),
        option_value=str(row["option_value"]),
        status=str(row["status"]),
        sort_order=int(row["sort_order"]),
        created_at=str(row["created_at"]),
        updated_at=str(row["updated_at"]),
    )


def list_fund_manager_lookup_values(
    *, active_only: bool = False
) -> list[FundManagerLookupValueRecord]:
    where_clause = "WHERE status = 'Active'" if active_only else ""
    with connect() as connection:
        rows = connection.execute(
            f"""
            SELECT * FROM fund_manager_lookup_values
            {where_clause}
            ORDER BY lookup_type ASC, sort_order ASC, option_value ASC
            """
        ).fetchall()
    return [map_fund_manager_lookup_value_row(row) for row in rows]


def get_fund_manager_lookup_value(
    lookup_value_id: str,
) -> FundManagerLookupValueRecord | None:
    with connect() as connection:
        row = connection.execute(
            "SELECT * FROM fund_manager_lookup_values WHERE lookup_value_id = ?",
            (lookup_value_id,),
        ).fetchone()
    return None if row is None else map_fund_manager_lookup_value_row(row)


def create_fund_manager_lookup_value(
    payload: dict[str, Any],
) -> FundManagerLookupValueRecord:
    record = {
        "lookup_value_id": payload.get("lookup_value_id") or f"FMLOOKUP-{uuid4().hex[:8].upper()}",
        "lookup_type": payload["lookup_type"],
        "option_value": str(payload["option_value"]).strip(),
        "status": payload.get("status", "Active"),
        "sort_order": int(payload.get("sort_order", 0)),
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO fund_manager_lookup_values (
              lookup_value_id, lookup_type, option_value, status, sort_order,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            tuple(record.values()),
        )
    created = get_fund_manager_lookup_value(record["lookup_value_id"])
    assert created is not None
    return created


def update_fund_manager_lookup_value(
    lookup_value_id: str, payload: dict[str, Any]
) -> FundManagerLookupValueRecord | None:
    if get_fund_manager_lookup_value(lookup_value_id) is None:
        return None
    with connect() as connection:
        connection.execute(
            """
            UPDATE fund_manager_lookup_values
            SET lookup_type = ?, option_value = ?, status = ?, sort_order = ?, updated_at = ?
            WHERE lookup_value_id = ?
            """,
            (
                payload["lookup_type"],
                str(payload["option_value"]).strip(),
                payload.get("status", "Active"),
                int(payload.get("sort_order", 0)),
                utc_now(),
                lookup_value_id,
            ),
        )
    return get_fund_manager_lookup_value(lookup_value_id)


def map_fund_manager_combo_preset_row(
    row: sqlite3.Row,
) -> FundManagerComboPresetRecord:
    return FundManagerComboPresetRecord(
        preset_id=str(row["preset_id"]),
        name=str(row["name"]),
        ledger_type=str(row["ledger_type"]),
        bookmaker=str(row["bookmaker"]),
        bookmakers_json=str(row["bookmakers_json"]),
        offer_type=str(row["offer_type"]),
        bet_type=str(row["bet_type"]),
        offer_name=str(row["offer_name"]),
        fixture_type=str(row["fixture_type"]),
        default_back_stake=str(row["default_back_stake"]),
        minimum_back_odds=str(row["minimum_back_odds"]),
        game=str(row["game"]),
        cash_stake=str(row["cash_stake"]),
        credit_amount=str(row["credit_amount"]),
        bonus_amount=str(row["bonus_amount"]),
        wager_multiplier=str(row["wager_multiplier"]),
        required_spins=str(row["required_spins"]),
        spin_stake=str(row["spin_stake"]),
        free_spins_awarded=str(row["free_spins_awarded"]),
        free_spins_value=str(row["free_spins_value"]),
        default_strategy=str(row["default_strategy"]),
        allowed_strategies_json=str(row["allowed_strategies_json"]),
        quick_add_json=str(row["quick_add_json"]),
        status=str(row["status"]),
        version=int(row["version"]),
        sort_order=int(row["sort_order"]),
        created_at=str(row["created_at"]),
        updated_at=str(row["updated_at"]),
    )


def list_fund_manager_combo_presets(
    *, active_only: bool = False
) -> list[FundManagerComboPresetRecord]:
    where_clause = "WHERE status = 'Active'" if active_only else ""
    with connect() as connection:
        rows = connection.execute(
            f"""
            SELECT * FROM fund_manager_combo_presets
            {where_clause}
            ORDER BY sort_order ASC, name ASC, preset_id ASC
            """
        ).fetchall()
    return [map_fund_manager_combo_preset_row(row) for row in rows]


def delete_fund_manager_combo_presets(preset_ids: set[str]) -> int:
    if not preset_ids:
        return 0
    placeholders = ", ".join("?" for _ in preset_ids)
    with connect() as connection:
        cursor = connection.execute(
            f"DELETE FROM fund_manager_combo_presets WHERE preset_id IN ({placeholders})",
            tuple(sorted(preset_ids)),
        )
    return cursor.rowcount


def get_fund_manager_combo_preset(
    preset_id: str,
) -> FundManagerComboPresetRecord | None:
    with connect() as connection:
        row = connection.execute(
            "SELECT * FROM fund_manager_combo_presets WHERE preset_id = ?",
            (preset_id,),
        ).fetchone()
    return None if row is None else map_fund_manager_combo_preset_row(row)


def create_fund_manager_combo_preset(
    payload: dict[str, Any],
) -> FundManagerComboPresetRecord:
    bookmakers = [
        str(value).strip() for value in payload.get("bookmakers", []) if str(value).strip()
    ]
    legacy_bookmaker = str(payload.get("bookmaker", "")).strip()
    if not bookmakers and legacy_bookmaker:
        bookmakers = [legacy_bookmaker]
    record = {
        "preset_id": payload.get("preset_id") or f"COMBO-{uuid4().hex[:8].upper()}",
        "name": str(payload["name"]).strip(),
        "ledger_type": payload.get("ledger_type", "Sportsbook"),
        "bookmaker": bookmakers[0] if len(bookmakers) == 1 else "",
        "bookmakers_json": json.dumps(bookmakers, sort_keys=True),
        "offer_type": str(payload.get("offer_type", "")).strip(),
        "bet_type": str(payload.get("bet_type", "")).strip(),
        "offer_name": str(payload.get("offer_name", "")).strip(),
        "fixture_type": str(payload.get("fixture_type", "")).strip(),
        "default_back_stake": str(payload.get("default_back_stake", "")).strip(),
        "minimum_back_odds": str(payload.get("minimum_back_odds", "")).strip(),
        "game": str(payload.get("game", "")).strip(),
        "cash_stake": str(payload.get("cash_stake", "")).strip(),
        "credit_amount": str(payload.get("credit_amount", "")).strip(),
        "bonus_amount": str(payload.get("bonus_amount", "")).strip(),
        "wager_multiplier": str(payload.get("wager_multiplier", "")).strip(),
        "required_spins": str(payload.get("required_spins", "")).strip(),
        "spin_stake": str(payload.get("spin_stake", "")).strip(),
        "free_spins_awarded": str(payload.get("free_spins_awarded", "")).strip(),
        "free_spins_value": str(payload.get("free_spins_value", "")).strip(),
        "default_strategy": str(payload.get("default_strategy", "")).strip(),
        "allowed_strategies_json": json.dumps(
            payload.get("allowed_strategies", []), sort_keys=True
        ),
        "quick_add_json": json.dumps(payload.get("quick_add", {}), sort_keys=True),
        "status": payload.get("status", "Active"),
        "version": 1,
        "sort_order": int(payload.get("sort_order", 0)),
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO fund_manager_combo_presets (
              preset_id, name, ledger_type, bookmaker, bookmakers_json, offer_type, bet_type,
              offer_name, fixture_type, default_back_stake, minimum_back_odds,
              game, cash_stake, credit_amount, bonus_amount, wager_multiplier,
              required_spins, spin_stake, free_spins_awarded, free_spins_value,
              default_strategy, allowed_strategies_json, quick_add_json,
              status, version, sort_order,
              created_at, updated_at
            ) VALUES (
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            """,
            tuple(record.values()),
        )
    created = get_fund_manager_combo_preset(record["preset_id"])
    assert created is not None
    return created


def seed_fund_manager_combo_presets(
    *, defaults: tuple[dict[str, Any], ...], retired_ids: set[str]
) -> None:
    """Apply shipped Quick Action defaults in one idempotent transaction."""
    with connect() as connection:
        if retired_ids:
            placeholders = ", ".join("?" for _ in retired_ids)
            connection.execute(
                f"DELETE FROM fund_manager_combo_presets WHERE preset_id IN ({placeholders})",
                tuple(sorted(retired_ids)),
            )
        for payload in defaults:
            bookmakers = [
                str(value).strip() for value in payload.get("bookmakers", []) if str(value).strip()
            ]
            legacy_bookmaker = str(payload.get("bookmaker", "")).strip()
            if not bookmakers and legacy_bookmaker:
                bookmakers = [legacy_bookmaker]
            timestamp = utc_now()
            values = (
                payload["preset_id"],
                str(payload["name"]).strip(),
                payload.get("ledger_type", "Sportsbook"),
                bookmakers[0] if len(bookmakers) == 1 else "",
                json.dumps(bookmakers, sort_keys=True),
                str(payload.get("offer_type", "")).strip(),
                str(payload.get("bet_type", "")).strip(),
                str(payload.get("offer_name", "")).strip(),
                str(payload.get("fixture_type", "")).strip(),
                str(payload.get("default_back_stake", "")).strip(),
                str(payload.get("minimum_back_odds", "")).strip(),
                str(payload.get("game", "")).strip(),
                str(payload.get("cash_stake", "")).strip(),
                str(payload.get("credit_amount", "")).strip(),
                str(payload.get("bonus_amount", "")).strip(),
                str(payload.get("wager_multiplier", "")).strip(),
                str(payload.get("required_spins", "")).strip(),
                str(payload.get("spin_stake", "")).strip(),
                str(payload.get("free_spins_awarded", "")).strip(),
                str(payload.get("free_spins_value", "")).strip(),
                str(payload.get("default_strategy", "")).strip(),
                json.dumps(payload.get("allowed_strategies", []), sort_keys=True),
                json.dumps(payload.get("quick_add", {}), sort_keys=True),
                payload.get("status", "Active"),
                int(payload.get("sort_order", 0)),
                timestamp,
                timestamp,
            )
            connection.execute(
                """
                INSERT INTO fund_manager_combo_presets (
                  preset_id, name, ledger_type, bookmaker, bookmakers_json,
                  offer_type, bet_type, offer_name, fixture_type,
                  default_back_stake, minimum_back_odds, game, cash_stake,
                  credit_amount, bonus_amount, wager_multiplier, required_spins,
                  spin_stake, free_spins_awarded, free_spins_value,
                  default_strategy, allowed_strategies_json, quick_add_json,
                  status, version, sort_order, created_at, updated_at
                ) VALUES (
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                  ?, ?, ?, ?, 1, ?, ?, ?
                )
                ON CONFLICT (preset_id) DO NOTHING
                """,
                values,
            )


def update_fund_manager_combo_preset(
    preset_id: str, payload: dict[str, Any]
) -> FundManagerComboPresetRecord | None:
    existing = get_fund_manager_combo_preset(preset_id)
    if existing is None:
        return None
    bookmakers = [
        str(value).strip() for value in payload.get("bookmakers", []) if str(value).strip()
    ]
    legacy_bookmaker = str(payload.get("bookmaker", "")).strip()
    if not bookmakers and legacy_bookmaker:
        bookmakers = [legacy_bookmaker]
    with connect() as connection:
        connection.execute(
            """
            UPDATE fund_manager_combo_presets
            SET name = ?, ledger_type = ?, bookmaker = ?, bookmakers_json = ?,
                offer_type = ?, bet_type = ?,
                offer_name = ?, fixture_type = ?, default_back_stake = ?,
                minimum_back_odds = ?, game = ?, cash_stake = ?, credit_amount = ?,
                bonus_amount = ?, wager_multiplier = ?, required_spins = ?,
                spin_stake = ?, free_spins_awarded = ?, free_spins_value = ?,
                default_strategy = ?,
                allowed_strategies_json = ?, quick_add_json = ?, status = ?,
                version = version + 1, sort_order = ?, updated_at = ?
            WHERE preset_id = ?
            """,
            (
                str(payload["name"]).strip(),
                payload.get("ledger_type", "Sportsbook"),
                bookmakers[0] if len(bookmakers) == 1 else "",
                json.dumps(bookmakers, sort_keys=True),
                str(payload.get("offer_type", "")).strip(),
                str(payload.get("bet_type", "")).strip(),
                str(payload.get("offer_name", "")).strip(),
                str(payload.get("fixture_type", "")).strip(),
                str(payload.get("default_back_stake", "")).strip(),
                str(payload.get("minimum_back_odds", "")).strip(),
                str(payload.get("game", "")).strip(),
                str(payload.get("cash_stake", "")).strip(),
                str(payload.get("credit_amount", "")).strip(),
                str(payload.get("bonus_amount", "")).strip(),
                str(payload.get("wager_multiplier", "")).strip(),
                str(payload.get("required_spins", "")).strip(),
                str(payload.get("spin_stake", "")).strip(),
                str(payload.get("free_spins_awarded", "")).strip(),
                str(payload.get("free_spins_value", "")).strip(),
                str(payload.get("default_strategy", "")).strip(),
                json.dumps(payload.get("allowed_strategies", []), sort_keys=True),
                json.dumps(payload.get("quick_add", {}), sort_keys=True),
                payload.get("status", "Active"),
                int(payload.get("sort_order", 0)),
                utc_now(),
                preset_id,
            ),
        )
    return get_fund_manager_combo_preset(preset_id)


def map_profile_quick_add_loadout_override_row(
    row: sqlite3.Row,
) -> ProfileQuickAddLoadoutOverrideRecord:
    return ProfileQuickAddLoadoutOverrideRecord(
        profile_id=str(row["profile_id"]),
        preset_id=str(row["preset_id"]),
        enabled=bool(row["enabled"]),
        bookmaker_override=str(row["bookmaker_override"]),
        defaults_json=str(row["defaults_json"]),
        availability_reason=str(row["availability_reason"]),
        created_at=str(row["created_at"]),
        updated_at=str(row["updated_at"]),
    )


def list_profile_quick_add_loadout_overrides(
    profile_id: str,
) -> list[ProfileQuickAddLoadoutOverrideRecord]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT * FROM profile_quick_add_loadout_overrides
            WHERE profile_id = ?
            ORDER BY preset_id ASC
            """,
            (profile_id,),
        ).fetchall()
    return [map_profile_quick_add_loadout_override_row(row) for row in rows]


def upsert_profile_quick_add_loadout_override(
    profile_id: str, preset_id: str, payload: dict[str, Any]
) -> ProfileQuickAddLoadoutOverrideRecord:
    now = utc_now()
    with connect() as connection:
        existing = connection.execute(
            """
            SELECT defaults_json FROM profile_quick_add_loadout_overrides
            WHERE profile_id = ? AND preset_id = ?
            """,
            (profile_id, preset_id),
        ).fetchone()
        defaults_json = (
            json.dumps(payload["defaults"], sort_keys=True)
            if payload.get("defaults") is not None
            else str(existing["defaults_json"])
            if existing is not None
            else "{}"
        )
        connection.execute(
            """
            INSERT INTO profile_quick_add_loadout_overrides (
              profile_id, preset_id, enabled, bookmaker_override, defaults_json,
              availability_reason, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(profile_id, preset_id) DO UPDATE SET
              enabled = excluded.enabled,
              bookmaker_override = excluded.bookmaker_override,
              defaults_json = excluded.defaults_json,
              availability_reason = excluded.availability_reason,
              updated_at = excluded.updated_at
            """,
            (
                profile_id,
                preset_id,
                int(bool(payload.get("enabled", True))),
                str(payload.get("bookmaker_override", "")).strip(),
                defaults_json,
                str(payload.get("availability_reason", "")).strip(),
                now,
                now,
            ),
        )
        row = connection.execute(
            """
            SELECT * FROM profile_quick_add_loadout_overrides
            WHERE profile_id = ? AND preset_id = ?
            """,
            (profile_id, preset_id),
        ).fetchone()
    assert row is not None
    return map_profile_quick_add_loadout_override_row(row)


def map_profile_quick_add_loadout_favourite_row(
    row: sqlite3.Row,
) -> ProfileQuickAddLoadoutFavouriteRecord:
    return ProfileQuickAddLoadoutFavouriteRecord(
        profile_id=str(row["profile_id"]),
        preset_id=str(row["preset_id"]),
        ledger_type=str(row["ledger_type"]),
        favourite_order=int(row["favourite_order"]),
        created_at=str(row["created_at"]),
        updated_at=str(row["updated_at"]),
    )


def list_profile_quick_add_loadout_favourites(
    profile_id: str,
    ledger_type: str | None = None,
) -> list[ProfileQuickAddLoadoutFavouriteRecord]:
    with connect() as connection:
        if ledger_type:
            rows = connection.execute(
                """
                SELECT * FROM profile_quick_add_loadout_favourites
                WHERE profile_id = ? AND ledger_type = ?
                ORDER BY favourite_order ASC, preset_id ASC
                """,
                (profile_id, ledger_type),
            ).fetchall()
        else:
            rows = connection.execute(
                """
                SELECT * FROM profile_quick_add_loadout_favourites
                WHERE profile_id = ?
                ORDER BY ledger_type ASC, favourite_order ASC, preset_id ASC
                """,
                (profile_id,),
            ).fetchall()
    return [map_profile_quick_add_loadout_favourite_row(row) for row in rows]


def set_profile_quick_add_loadout_favourite(
    profile_id: str,
    preset_id: str,
    ledger_type: str,
    *,
    is_favourite: bool,
    favourite_order: int | None = None,
) -> list[ProfileQuickAddLoadoutFavouriteRecord]:
    """Set a profile-and-ledger favourite without changing the shared template."""
    now = utc_now()
    with connect() as connection:
        existing_rows = connection.execute(
            """
            SELECT * FROM profile_quick_add_loadout_favourites
            WHERE profile_id = ? AND ledger_type = ?
            ORDER BY favourite_order ASC, preset_id ASC
            """,
            (profile_id, ledger_type),
        ).fetchall()
        current = [
            map_profile_quick_add_loadout_favourite_row(row)
            for row in existing_rows
            if str(row["preset_id"]) != preset_id
        ]
        if is_favourite:
            if len(current) >= 4:
                raise ValueError("A profile can keep up to four Quick Add favourites per ledger")
            position = max(1, min(favourite_order or len(current) + 1, len(current) + 1))
            current.insert(
                position - 1,
                ProfileQuickAddLoadoutFavouriteRecord(
                    profile_id=profile_id,
                    preset_id=preset_id,
                    ledger_type=ledger_type,
                    favourite_order=position,
                    created_at=now,
                    updated_at=now,
                ),
            )
        connection.execute(
            """
            DELETE FROM profile_quick_add_loadout_favourites
            WHERE profile_id = ? AND ledger_type = ?
            """,
            (profile_id, ledger_type),
        )
        for index, favourite in enumerate(current, start=1):
            connection.execute(
                """
                INSERT INTO profile_quick_add_loadout_favourites (
                  profile_id, preset_id, ledger_type, favourite_order, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    profile_id,
                    favourite.preset_id,
                    ledger_type,
                    index,
                    favourite.created_at,
                    now,
                ),
            )
        rows = connection.execute(
            """
            SELECT * FROM profile_quick_add_loadout_favourites
            WHERE profile_id = ? AND ledger_type = ?
            ORDER BY favourite_order ASC, preset_id ASC
            """,
            (profile_id, ledger_type),
        ).fetchall()
    return [map_profile_quick_add_loadout_favourite_row(row) for row in rows]


def map_profile_quick_action_row(row: sqlite3.Row) -> ProfileQuickActionRecord:
    record = dict(row)
    record["enabled"] = bool(record["enabled"])
    record["is_favourite"] = bool(record["is_favourite"])
    record["archived"] = bool(record["archived"])
    return ProfileQuickActionRecord(**record)


def list_profile_quick_actions(
    profile_id: str, *, include_archived: bool = False
) -> list[ProfileQuickActionRecord]:
    where_clause = "" if include_archived else "AND archived = 0"
    with connect() as connection:
        rows = connection.execute(
            f"""
            SELECT * FROM profile_quick_actions
            WHERE profile_id = ? {where_clause}
            ORDER BY ledger_type ASC, is_favourite DESC, favourite_order ASC,
                     sort_order ASC, LOWER(label) ASC, action_id ASC
            """,
            (profile_id,),
        ).fetchall()
    return [map_profile_quick_action_row(row) for row in rows]


def create_profile_quick_action(
    profile_id: str, payload: dict[str, Any]
) -> ProfileQuickActionRecord:
    now = utc_now()
    action_id = f"PQA-{uuid4().hex[:10].upper()}"
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO profile_quick_actions (
              action_id, profile_id, ledger_type, label, enabled_fields_json,
              defaults_json, enabled, is_favourite, favourite_order, sort_order,
              archived, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                action_id,
                profile_id,
                str(payload["ledger_type"]),
                str(payload["label"]).strip(),
                json.dumps(payload.get("enabled_fields", []), sort_keys=True),
                json.dumps(payload.get("defaults", {}), sort_keys=True),
                int(bool(payload.get("enabled", True))),
                int(bool(payload.get("is_favourite", False))),
                int(payload.get("favourite_order", 0)),
                int(payload.get("sort_order", 0)),
                int(bool(payload.get("archived", False))),
                now,
                now,
            ),
        )
        row = connection.execute(
            "SELECT * FROM profile_quick_actions WHERE action_id = ? AND profile_id = ?",
            (action_id, profile_id),
        ).fetchone()
    assert row is not None
    return map_profile_quick_action_row(row)


def update_profile_quick_action(
    profile_id: str, action_id: str, payload: dict[str, Any]
) -> ProfileQuickActionRecord | None:
    now = utc_now()
    with connect() as connection:
        existing = connection.execute(
            "SELECT * FROM profile_quick_actions WHERE action_id = ? AND profile_id = ?",
            (action_id, profile_id),
        ).fetchone()
        if existing is None:
            return None
        connection.execute(
            """
            UPDATE profile_quick_actions
            SET ledger_type = ?, label = ?, enabled_fields_json = ?, defaults_json = ?,
                enabled = ?, is_favourite = ?, favourite_order = ?, sort_order = ?,
                archived = ?, updated_at = ?
            WHERE action_id = ? AND profile_id = ?
            """,
            (
                str(payload["ledger_type"]),
                str(payload["label"]).strip(),
                json.dumps(payload.get("enabled_fields", []), sort_keys=True),
                json.dumps(payload.get("defaults", {}), sort_keys=True),
                int(bool(payload.get("enabled", True))),
                int(bool(payload.get("is_favourite", False))),
                int(payload.get("favourite_order", 0)),
                int(payload.get("sort_order", 0)),
                int(bool(payload.get("archived", False))),
                now,
                action_id,
                profile_id,
            ),
        )
        row = connection.execute(
            "SELECT * FROM profile_quick_actions WHERE action_id = ? AND profile_id = ?",
            (action_id, profile_id),
        ).fetchone()
    return None if row is None else map_profile_quick_action_row(row)


def archive_profile_quick_action(profile_id: str, action_id: str) -> bool:
    with connect() as connection:
        cursor = connection.execute(
            """
            UPDATE profile_quick_actions
            SET archived = 1, enabled = 0, is_favourite = 0, updated_at = ?
            WHERE action_id = ? AND profile_id = ?
            """,
            (utc_now(), action_id, profile_id),
        )
    return cursor.rowcount > 0


def get_profile_lookup_value(
    profile_id: str, lookup_value_id: str
) -> ProfileLookupValueRecord | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM profile_lookup_values
            WHERE profile_id = ? AND lookup_value_id = ?
            """,
            (profile_id, lookup_value_id),
        ).fetchone()
    return None if row is None else map_lookup_value_row(row)


def create_profile_lookup_value(
    profile_id: str, payload: dict[str, str]
) -> ProfileLookupValueRecord:
    record = {
        "lookup_value_id": payload.get("lookup_value_id") or f"LOOKUP-{uuid4().hex[:8].upper()}",
        "profile_id": profile_id,
        "lookup_type": payload["lookup_type"],
        "option_value": payload["option_value"].strip(),
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO profile_lookup_values (
              lookup_value_id,
              profile_id,
              lookup_type,
              option_value,
              created_at,
              updated_at
            ) VALUES (?, ?, ?, ?, ?, ?)
            """,
            tuple(record.values()),
        )
    created = get_profile_lookup_value(profile_id, record["lookup_value_id"])
    assert created is not None
    return created


def update_profile_lookup_value(
    profile_id: str, lookup_value_id: str, payload: dict[str, str]
) -> ProfileLookupValueRecord | None:
    existing = get_profile_lookup_value(profile_id, lookup_value_id)
    if existing is None:
        return None
    updated = {
        "lookup_type": payload["lookup_type"],
        "option_value": payload["option_value"].strip(),
        "updated_at": utc_now(),
    }
    with connect() as connection:
        connection.execute(
            """
            UPDATE profile_lookup_values
            SET
              lookup_type = ?,
              option_value = ?,
              updated_at = ?
            WHERE profile_id = ? AND lookup_value_id = ?
            """,
            (
                updated["lookup_type"],
                updated["option_value"],
                updated["updated_at"],
                profile_id,
                lookup_value_id,
            ),
        )
    return get_profile_lookup_value(profile_id, lookup_value_id)


def delete_profile_lookup_value(profile_id: str, lookup_value_id: str) -> bool:
    with connect() as connection:
        cursor = connection.execute(
            """
            DELETE FROM profile_lookup_values
            WHERE profile_id = ? AND lookup_value_id = ?
            """,
            (profile_id, lookup_value_id),
        )
    return cursor.rowcount > 0


def list_balance_snapshots(profile_id: str) -> list[BalanceSnapshotRecord]:
    with connect_read_only() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM balance_snapshots
            WHERE profile_id = ?
            ORDER BY snapshot_at DESC, created_at DESC, balance_snapshot_id ASC
            """,
            (profile_id,),
        ).fetchall()
    return [map_balance_snapshot_row(row) for row in rows]


def create_balance_snapshot(profile_id: str, payload: dict[str, Any]) -> BalanceSnapshotRecord:
    record = {
        "balance_snapshot_id": payload.get("balance_snapshot_id")
        or f"BS-{uuid4().hex[:8].upper()}",
        "profile_id": profile_id,
        "snapshot_at": payload["snapshot_at"],
        "snapshot_type": payload["snapshot_type"],
        "account_id": payload.get("account_id"),
        "balance_amount": payload["balance_amount"],
        "notes": payload["notes"],
        "created_at": utc_now(),
    }
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO balance_snapshots (
              balance_snapshot_id,
              profile_id,
              snapshot_at,
              snapshot_type,
              account_id,
              balance_amount,
              notes,
              created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            tuple(record.values()),
        )
    return BalanceSnapshotRecord(**record)


def create_import_batch(
    profile_id: str,
    payload: dict[str, Any],
    staged_rows: list[dict[str, Any]],
) -> ImportBatchRecord:
    timestamp = utc_now()
    record = {
        "import_batch_id": payload.get("import_batch_id") or f"IMPORT-{uuid4().hex[:8].upper()}",
        "profile_id": profile_id,
        "source_filename": payload["source_filename"],
        "source_type": payload["source_type"],
        "mapping_version": payload["mapping_version"],
        "status": payload["status"],
        "row_count": payload["row_count"],
        "error_count": payload["error_count"],
        "warning_count": payload["warning_count"],
        "summary_json": payload["summary_json"],
        "backup_snapshot_id": "",
        "started_at": timestamp,
        "completed_at": timestamp,
    }
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO import_batches (
              import_batch_id,
              profile_id,
              source_filename,
              source_type,
              mapping_version,
              status,
              row_count,
              error_count,
              warning_count,
              summary_json,
              backup_snapshot_id,
              started_at,
              completed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            tuple(record.values()),
        )
        for row in staged_rows:
            staged_record = {
                "import_staged_row_id": f"STAGED-{uuid4().hex[:8].upper()}",
                "import_batch_id": record["import_batch_id"],
                "profile_id": profile_id,
                "source_sheet": row["source_sheet"],
                "source_record_id": row["source_record_id"],
                "source_row": row.get("source_row"),
                "source_hash": row["source_hash"],
                "staged_action": row["staged_action"],
                "errors_json": row["errors_json"],
                "warnings_json": row["warnings_json"],
                "payload_json": row["payload_json"],
                "mapped_payload_json": row.get("mapped_payload_json", "{}"),
            }
            connection.execute(
                """
                INSERT INTO import_staged_rows (
                  import_staged_row_id,
                  import_batch_id,
                  profile_id,
                  source_sheet,
                  source_record_id,
                  source_row,
                  source_hash,
                  staged_action,
                  errors_json,
                  warnings_json,
                  payload_json,
                  mapped_payload_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                tuple(staged_record.values()),
            )
    return ImportBatchRecord(**record)


def list_import_batches(profile_id: str) -> list[ImportBatchRecord]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM import_batches
            WHERE profile_id = ?
            ORDER BY started_at DESC, import_batch_id DESC
            """,
            (profile_id,),
        ).fetchall()
    return [map_import_batch_row(row) for row in rows]


def get_import_batch(
    profile_id: str, import_batch_id: str
) -> tuple[ImportBatchRecord, list[ImportStagedRowRecord]] | None:
    with connect() as connection:
        batch_row = connection.execute(
            """
            SELECT *
            FROM import_batches
            WHERE profile_id = ? AND import_batch_id = ?
            """,
            (profile_id, import_batch_id),
        ).fetchone()
        if batch_row is None:
            return None
        staged_rows = connection.execute(
            """
            SELECT *
            FROM import_staged_rows
            WHERE profile_id = ? AND import_batch_id = ?
            ORDER BY source_sheet, source_row, import_staged_row_id
            """,
            (profile_id, import_batch_id),
        ).fetchall()
    return (
        map_import_batch_row(batch_row),
        [map_import_staged_row(row) for row in staged_rows],
    )


def delete_unconfirmed_import_batch(profile_id: str, import_batch_id: str) -> bool:
    with connect() as connection:
        batch = connection.execute(
            """
            SELECT status
            FROM import_batches
            WHERE profile_id = ? AND import_batch_id = ?
            """,
            (profile_id, import_batch_id),
        ).fetchone()
        if batch is None:
            return False
        if not str(batch["status"]).startswith("dry_run_"):
            raise ValueError("Confirmed import audit records cannot be deleted")
        connection.execute(
            "DELETE FROM import_staged_rows WHERE profile_id = ? AND import_batch_id = ?",
            (profile_id, import_batch_id),
        )
        connection.execute(
            "DELETE FROM import_batches WHERE profile_id = ? AND import_batch_id = ?",
            (profile_id, import_batch_id),
        )
    return True


def get_import_source_record(
    profile_id: str, source_namespace: str, source_record_id: str
) -> ImportSourceRecord | None:
    namespace = validate_source_namespace(source_namespace)
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM import_source_records
            WHERE profile_id = ? AND source_namespace = ? AND source_record_id = ?
            """,
            (profile_id, namespace, source_record_id),
        ).fetchone()
        if row is not None:
            return map_import_source_row(row)
        from openforge_api.source_identity import existing_import_identities

        matches = existing_import_identities(connection, profile_id).get(
            (namespace, source_record_id), []
        )
        if not matches:
            return None
        destinations = {(item["entity_type"], item["entity_id"]) for item in matches}
        entity_type, entity_id = next(iter(destinations)) if len(destinations) == 1 else ("", "")
        # Full-workbook/portable lineage is identity evidence, not a generic batch or
        # an interchangeable raw/mapped payload hash. The caller must require review.
        return ImportSourceRecord(
            source_sheet=str(matches[0].get("source_sheet") or namespace),
            source_record_id=source_record_id, profile_id=profile_id,
            source_hash=str(matches[0]["source_hash"]), import_batch_id="",
            entity_type=str(entity_type), entity_id=str(entity_id), imported_at="",
            source_namespace=namespace, requires_workbook_review=True,
        )


def reresolve_imported_free_bet_parent(
    profile_id: str,
    free_bet_id: str,
    *,
    operation_id: str,
    actor_id: str = "fund-manager-local",
    selected_native_parent_id: str = "",
) -> FreeBetRecord | None:
    """Explicitly resolve an imported parent without guessing or rewriting source identity."""
    with connect() as connection:
        lock_award_profile(connection, profile_id)
        current = connection.execute(
            "SELECT * FROM free_bets WHERE profile_id=? AND free_bet_id=?",
            (profile_id, free_bet_id),
        ).fetchone()
        if current is None:
            return None
        external_id = str(current["origin_qual_bet_id"] or "").strip()
        namespace = str(current["origin_qual_bet_source_namespace"] or "sportsbook")
        if not external_id:
            raise ValueError("This Free Bet has no supplied parent source identity")
        prior_evidence = json.loads(str(current["origin_qual_bet_resolution_json"] or "{}"))
        if prior_evidence.get("last_operation_id") == operation_id:
            return map_free_bet_row(current)
        source_rows = connection.execute(
            """
            SELECT entity_id FROM import_source_records
            WHERE profile_id=? AND source_namespace=? AND source_record_id=?
              AND entity_type='sportsbook_bet'
            """,
            (profile_id, namespace, external_id),
        ).fetchall()
        candidates = [
            str(row["entity_id"])
            for row in source_rows
            if connection.execute(
                "SELECT 1 FROM sportsbook_bets WHERE profile_id=? AND sportsbook_bet_id=?",
                (profile_id, row["entity_id"]),
            ).fetchone()
        ]
        for candidate in prior_evidence.get("candidate_native_ids", []):
            candidate_id = str(candidate).strip()
            if (
                candidate_id
                and candidate_id not in candidates
                and connection.execute(
                    "SELECT 1 FROM sportsbook_bets WHERE profile_id=? AND sportsbook_bet_id=?",
                    (profile_id, candidate_id),
                ).fetchone()
            ):
                candidates.append(candidate_id)
        selected_parent = selected_native_parent_id.strip()
        if selected_parent and selected_parent not in candidates:
            raise ValueError(
                "The selected qualifying bet is not an eligible same-Profile source"
            )
        if selected_parent:
            state, native_id = "resolved", selected_parent
        elif len(candidates) == 1:
            state, native_id = "resolved", candidates[0]
        elif not candidates:
            state, native_id = "missing", ""
        else:
            state, native_id = "ambiguous", ""
        evidence = {
            "schema_version": 1,
            "basis": "explicit_reresolution",
            "source_namespace": namespace,
            "source_external_id": external_id,
            "candidate_native_ids": candidates,
            "selected_native_parent_id": native_id,
            "last_operation_id": operation_id,
            "resolved_at": utc_now(),
            "resolved_by": actor_id,
        }
        connection.execute(
            """
            UPDATE free_bets
            SET origin_qual_bet_native_id=?, origin_qual_bet_resolution_state=?,
                origin_qual_bet_resolution_json=?, updated_at=?
            WHERE profile_id=? AND free_bet_id=?
            """,
            (native_id, state, json.dumps(evidence, sort_keys=True), utc_now(), profile_id, free_bet_id),
        )
        write_free_bet_audit_entry(
            connection, free_bet_id, profile_id, "import_parent_reresolved", evidence
        )
        stored = connection.execute(
            "SELECT * FROM free_bets WHERE profile_id=? AND free_bet_id=?",
            (profile_id, free_bet_id),
        ).fetchone()
        assert stored is not None
        return map_free_bet_row(stored)


def list_imported_free_bet_parent_candidates(
    profile_id: str, free_bet_id: str
) -> tuple[FreeBetRecord | None, list[dict[str, str]]]:
    """Return only eligible same-Profile Sportsbook parents for explicit review."""
    with connect() as connection:
        current = connection.execute(
            "SELECT * FROM free_bets WHERE profile_id=? AND free_bet_id=?",
            (profile_id, free_bet_id),
        ).fetchone()
        if current is None:
            return None, []
        external_id = str(current["origin_qual_bet_id"] or "").strip()
        namespace = str(current["origin_qual_bet_source_namespace"] or "sportsbook")
        if not external_id or namespace != "sportsbook":
            return map_free_bet_row(current), []
        rows = connection.execute(
            """
            SELECT DISTINCT b.sportsbook_bet_id, b.event_name, b.bookmaker,
                            b.date_settled, b.status, b.result
            FROM import_source_records s
            JOIN sportsbook_bets b
              ON b.profile_id=s.profile_id AND b.sportsbook_bet_id=s.entity_id
            WHERE s.profile_id=? AND s.source_namespace=? AND s.source_record_id=?
              AND s.entity_type='sportsbook_bet'
            ORDER BY b.date_settled, b.sportsbook_bet_id
            """,
            (profile_id, namespace, external_id),
        ).fetchall()
        candidate_ids = {str(row["sportsbook_bet_id"]) for row in rows}
        try:
            evidence = json.loads(str(current["origin_qual_bet_resolution_json"] or "{}"))
        except json.JSONDecodeError:
            evidence = {}
        for candidate in evidence.get("candidate_native_ids", []):
            candidate_id = str(candidate).strip()
            if candidate_id and candidate_id not in candidate_ids:
                row = connection.execute(
                    """
                    SELECT sportsbook_bet_id, event_name, bookmaker, date_settled, status, result
                    FROM sportsbook_bets WHERE profile_id=? AND sportsbook_bet_id=?
                    """,
                    (profile_id, candidate_id),
                ).fetchone()
                if row is not None:
                    rows.append(row)
                    candidate_ids.add(candidate_id)
        return map_free_bet_row(current), [dict(row) for row in rows]


def register_import_source_record(
    *,
    profile_id: str,
    source_sheet: str,
    source_record_id: str,
    source_hash: str,
    import_batch_id: str,
    entity_type: str = "",
    entity_id: str = "",
    source_namespace: str = "",
) -> ImportSourceRecord:
    namespace = validate_source_namespace(
        source_namespace or logical_source_namespace(source_sheet)
    )
    record = {
        "source_namespace": namespace,
        "source_sheet": source_sheet,
        "source_record_id": source_record_id,
        "profile_id": profile_id,
        "source_hash": source_hash,
        "import_batch_id": import_batch_id,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "imported_at": utc_now(),
    }
    with connect() as connection:
        existing = connection.execute(
            "SELECT * FROM import_source_records WHERE profile_id=? "
            "AND source_namespace=? AND source_record_id=?",
            (profile_id, namespace, source_record_id),
        ).fetchone()
        if existing is not None:
            same_result = (
                str(existing["source_hash"]) == source_hash
                and str(existing["entity_type"]) == entity_type
                and str(existing["entity_id"]) == entity_id
            )
            if not same_result:
                raise ValueError(
                    "Source identity already exists with changed contents or a different result"
                )
            return map_import_source_row(existing)
        connection.execute(
            """
            INSERT INTO import_source_records (
              source_namespace, source_sheet, source_record_id, profile_id, source_hash,
              import_batch_id, entity_type, entity_id, imported_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(profile_id, source_namespace, source_record_id) DO NOTHING
            """,
            tuple(record.values()),
        )
        stored = connection.execute(
            "SELECT * FROM import_source_records WHERE profile_id=? "
            "AND source_namespace=? AND source_record_id=?",
            (profile_id, namespace, source_record_id),
        ).fetchone()
        assert stored is not None
        if (
            str(stored["source_hash"]) != source_hash
            or str(stored["entity_type"]) != entity_type
            or str(stored["entity_id"]) != entity_id
        ):
            raise ValueError(
                "Source identity already exists with changed contents or a different result"
            )
    return map_import_source_row(stored)


def get_import_source_record_for_entity(
    profile_id: str, entity_type: str, entity_id: str
) -> ImportSourceRecord | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM import_source_records
            WHERE profile_id = ? AND entity_type = ? AND entity_id = ?
            """,
            (profile_id, entity_type, entity_id),
        ).fetchone()
    return None if row is None else map_import_source_row(row)


def confirm_sportsbook_import_batch(
    *,
    profile_id: str,
    import_batch_id: str,
    backup_snapshot_id: str,
    selected_staged_row_ids: set[str],
) -> list[str]:
    from openforge_api.sportsbook import prepare_write_response

    profile = get_profile(profile_id)
    if profile is None or profile.status == "Archived":
        raise ValueError("Select an existing, non-archived Profile for this import")
    commissions = get_profile_exchange_commission_map(profile_id)
    imported_ids: list[str] = []
    with connect() as connection:
        batch = connection.execute(
            """
            SELECT *
            FROM import_batches
            WHERE profile_id = ? AND import_batch_id = ?
            """,
            (profile_id, import_batch_id),
        ).fetchone()
        if batch is None:
            raise ValueError("Import batch was not found for this profile")
        if batch["status"] != "dry_run_ready":
            raise ValueError("Only a dry-run-ready batch can be confirmed")
        if batch["mapping_version"] != "sportsbook-v1":
            raise ValueError("Only sportsbook-v1 batches can use this confirmation path")

        staged_rows = connection.execute(
            """
            SELECT *
            FROM import_staged_rows
            WHERE profile_id = ? AND import_batch_id = ?
            ORDER BY source_row, import_staged_row_id
            """,
            (profile_id, import_batch_id),
        ).fetchall()
        if any(row["staged_action"] == "blocked" for row in staged_rows):
            raise ValueError("Blocked staged rows prevent confirmation")
        selectable_ids = {
            str(row["import_staged_row_id"])
            for row in staged_rows
            if row["staged_action"] == "insert"
        }
        if not selected_staged_row_ids:
            raise ValueError("At least one new sportsbook row must be selected")
        if not selected_staged_row_ids.issubset(selectable_ids):
            raise ValueError("Selected rows must be new rows from this import batch")

        for staged_row in staged_rows:
            if staged_row["import_staged_row_id"] not in selected_staged_row_ids:
                continue
            payload = json.loads(staged_row["mapped_payload_json"])
            timestamp = utc_now()
            record = {
                "sportsbook_bet_id": f"SB-{uuid4().hex[:8].upper()}",
                "profile_id": profile_id,
                "event_name": payload["event_name"],
                "offer_text": payload["offer_text"],
                "bookmaker": payload["bookmaker"],
                "offer_type": payload["offer_type"],
                "bet_type": payload["bet_type"],
                "offer_name": payload["offer_name"],
                "fixture_type": payload["fixture_type"],
                "market": payload["market"],
                "status": payload["status"],
                "result": payload["result"],
                "back_stake": payload["back_stake"],
                "back_odds": payload["back_odds"],
                "bonus_trigger": payload["bonus_trigger"],
                "maximum_bonus": payload["maximum_bonus"],
                "bonus_retention_rate": payload["bonus_retention_rate"],
                "match_strategy": payload["match_strategy"],
                "lay_odds_1": payload["lay_odds_1"],
                "multi_lay_outcome_1_name": payload["multi_lay_outcome_1_name"],
                "multi_lay_outcomes_json": payload["multi_lay_outcomes_json"],
                "lay_actual": payload["lay_actual"],
                "lay_matched_stake_1": payload["lay_matched_stake_1"],
                "lay_commission_1": "",
                "exchange_name": payload["exchange_name"],
                "date_settled": payload["date_settled"],
                "user_notes": payload["user_notes"],
                "manual_override_value": payload["manual_override_value"],
                "manual_override_reason": payload["manual_override_reason"],
                "created_at": timestamp,
                "updated_at": timestamp,
            }
            connection.execute(
                """
                INSERT INTO sportsbook_bets (
                  sportsbook_bet_id, profile_id, event_name, offer_text, bookmaker,
                  offer_type, bet_type, offer_name, fixture_type, market, status, result,
                  back_stake, back_odds, bonus_trigger, maximum_bonus, bonus_retention_rate,
                  match_strategy, lay_odds_1, multi_lay_outcome_1_name,
                  multi_lay_outcomes_json, lay_actual, lay_matched_stake_1, lay_commission_1,
                  exchange_name, date_settled, user_notes, manual_override_value,
                  manual_override_reason, created_at, updated_at
                ) VALUES (
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                  ?, ?, ?, ?, ?, ?, ?
                )
                """,
                tuple(record.values()),
            )
            write_audit_entry(
                connection=connection,
                sportsbook_bet_id=record["sportsbook_bet_id"],
                profile_id=profile_id,
                action="imported",
                payload={
                    **record,
                    "import_batch_id": import_batch_id,
                    "source_record_id": staged_row["source_record_id"],
                    "backup_snapshot_id": backup_snapshot_id,
                },
            )
            connection.execute(
                """
                INSERT INTO import_source_records (
                  source_namespace, source_sheet, source_record_id, profile_id, source_hash,
                  import_batch_id, entity_type, entity_id, imported_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    logical_source_namespace(staged_row["source_sheet"]),
                    staged_row["source_sheet"],
                    staged_row["source_record_id"],
                    profile_id,
                    staged_row["source_hash"],
                    import_batch_id,
                    "sportsbook_bet",
                    record["sportsbook_bet_id"],
                    timestamp,
                ),
            )
            connection.execute(
                """
                UPDATE import_staged_rows
                SET staged_action = 'imported'
                WHERE import_staged_row_id = ? AND import_batch_id = ?
                """,
                (staged_row["import_staged_row_id"], import_batch_id),
            )
            imported_ids.append(record["sportsbook_bet_id"])

            stored = connection.execute(
                "SELECT * FROM sportsbook_bets WHERE profile_id=? AND sportsbook_bet_id=?",
                (profile_id, record["sportsbook_bet_id"]),
            ).fetchone()
            assert stored is not None
            _append_financial_history(
                connection,
                profile_id=profile_id,
                ledger_type="sportsbook",
                activity_id=record["sportsbook_bet_id"],
                operation="baseline_observed",
                before=None,
                after=stored,
                payload={
                    "_history_operation_id": (
                        f"import:{import_batch_id}:{staged_row['source_record_id']}"
                    )
                },
            )
            # Import keeps approved source precision/lifecycle; strict read preparation
            # rejects corrupt finances before row, audit, provenance and batch commit.
            prepare_write_response(map_row(stored), commissions)

        connection.execute(
            """
            UPDATE import_staged_rows
            SET staged_action = 'skipped_by_operator'
            WHERE import_batch_id = ? AND profile_id = ? AND staged_action = 'insert'
            """,
            (import_batch_id, profile_id),
        )
        action_counts = connection.execute(
            """
            SELECT staged_action, COUNT(*) AS row_count
            FROM import_staged_rows
            WHERE import_batch_id = ? AND profile_id = ?
            GROUP BY staged_action
            """,
            (import_batch_id, profile_id),
        ).fetchall()
        confirmed_summary = {
            str(row["staged_action"]): int(row["row_count"]) for row in action_counts
        }
        connection.execute(
            """
            UPDATE import_batches
            SET status = ?, summary_json = ?, backup_snapshot_id = ?, completed_at = ?
            WHERE profile_id = ? AND import_batch_id = ?
            """,
            (
                "confirmed",
                json.dumps(confirmed_summary, sort_keys=True),
                backup_snapshot_id,
                utc_now(),
                profile_id,
                import_batch_id,
            ),
        )
    return imported_ids


def confirm_free_bet_import_batch(
    *,
    profile_id: str,
    import_batch_id: str,
    backup_snapshot_id: str,
    selected_staged_row_ids: set[str],
) -> list[str]:
    from openforge_api.free_bet_input import (
        MONEY_FIELDS,
        validate_free_bet_commission,
        validate_free_bet_date,
        validate_free_bet_money,
    )
    from openforge_api.free_bets import prepare_write_response
    from openforge_api.sportsbook_odds_input import validate_sportsbook_odds

    # Preserve imported source/legacy lifecycle semantics, but do not admit
    # malformed supplied finances through this alternate transactional writer.
    profile = get_profile(profile_id)
    if profile is None or profile.status == "Archived":
        raise ValueError("Select an existing, non-archived Profile for this import")
    tracker_settings = get_profile_tracker_settings(profile_id)
    commission_cache = get_profile_exchange_commission_map(profile_id)
    imported_ids: list[str] = []
    with connect() as connection, reuse_mutation_connection(connection):
        batch = connection.execute(
            """
            SELECT *
            FROM import_batches
            WHERE profile_id = ? AND import_batch_id = ?
            """,
            (profile_id, import_batch_id),
        ).fetchone()
        if batch is None:
            raise ValueError("Import batch was not found for this profile")
        if batch["status"] != "dry_run_ready":
            raise ValueError("Only a dry-run-ready batch can be confirmed")
        if batch["mapping_version"] != "free-bets-v1":
            raise ValueError("Only free-bets-v1 batches can use this confirmation path")

        staged_rows = connection.execute(
            """
            SELECT *
            FROM import_staged_rows
            WHERE profile_id = ? AND import_batch_id = ?
            ORDER BY source_row, import_staged_row_id
            """,
            (profile_id, import_batch_id),
        ).fetchall()
        if any(row["staged_action"] == "blocked" for row in staged_rows):
            raise ValueError("Blocked staged rows prevent confirmation")
        selectable_ids = {
            str(row["import_staged_row_id"])
            for row in staged_rows
            if row["staged_action"] == "insert"
        }
        if not selected_staged_row_ids:
            raise ValueError("At least one new free-bet row must be selected")
        if not selected_staged_row_ids.issubset(selectable_ids):
            raise ValueError("Selected rows must be new rows from this import batch")

        for staged_row in staged_rows:
            if staged_row["import_staged_row_id"] not in selected_staged_row_ids:
                continue
            payload = json.loads(staged_row["mapped_payload_json"])
            for field in MONEY_FIELDS:
                validate_free_bet_money(payload.get(field, ""), field)
            for field in ("back_odds", "lay_odds_1"):
                validate_sportsbook_odds(payload.get(field, ""))
            validate_free_bet_commission(payload.get("lay_commission_1", ""))
            for field in ("date_settled", "expiry_datetime"):
                validate_free_bet_date(payload.get(field, ""))
            timestamp = utc_now()
            parent_external_id = str(payload.get("origin_qual_bet_id") or "").strip()
            parent_native_id = ""
            parent_state = "not_applicable"
            parent_evidence: dict[str, Any] = {
                "schema_version": 1,
                "basis": "no_parent",
                "candidate_native_ids": [],
            }
            if parent_external_id:
                parent_source = connection.execute(
                    """
                    SELECT entity_type, entity_id, source_hash, import_batch_id
                    FROM import_source_records
                    WHERE profile_id = ? AND source_namespace = 'sportsbook'
                      AND source_record_id = ?
                    """,
                    (profile_id, parent_external_id),
                ).fetchone()
                parent_exists = None
                if parent_source is not None and parent_source["entity_type"] == "sportsbook_bet":
                    parent_exists = connection.execute(
                        "SELECT 1 FROM sportsbook_bets "
                        "WHERE profile_id = ? AND sportsbook_bet_id = ?",
                        (profile_id, parent_source["entity_id"]),
                    ).fetchone()
                if parent_source is not None and parent_exists is not None:
                    parent_native_id = str(parent_source["entity_id"])
                    parent_state = "resolved"
                    parent_evidence = {
                        "schema_version": 1,
                        "basis": "profile_scoped_import_source",
                        "candidate_native_ids": [parent_native_id],
                        "source_hash": str(parent_source["source_hash"]),
                    }
                else:
                    parent_state = "missing"
                    parent_evidence = {
                        "schema_version": 1,
                        "basis": "no_profile_scoped_parent_at_import",
                        "candidate_native_ids": [],
                    }
            record = {
                "free_bet_id": f"FB-{uuid4().hex[:8].upper()}",
                "profile_id": profile_id,
                "event_name": payload["event_name"],
                "offer_text": payload["offer_text"],
                "bookmaker": payload["bookmaker"],
                "offer_type": payload["offer_type"],
                "bet_type": payload["bet_type"],
                "offer_name": payload["offer_name"],
                "fixture_type": payload["fixture_type"],
                "status": payload["status"],
                "result": payload["result"],
                "retention_mode": payload["retention_mode"],
                "free_bet_value": payload["free_bet_value"],
                "back_odds": payload["back_odds"],
                "match_strategy": payload["match_strategy"],
                "lay_odds_1": payload["lay_odds_1"],
                "lay_actual": payload["lay_actual"],
                "lay_matched_stake_1": payload["lay_matched_stake_1"],
                "lay_commission_1": "",
                "exchange_name": payload["exchange_name"],
                "expiry_datetime": payload["expiry_datetime"],
                "date_settled": payload["date_settled"],
                "origin_qual_bet_id": parent_external_id,
                "origin_qual_bet_source_namespace": (
                    "sportsbook" if parent_external_id else ""
                ),
                "origin_qual_bet_native_id": parent_native_id,
                "origin_qual_bet_resolution_state": parent_state,
                "origin_qual_bet_resolution_json": json.dumps(
                    parent_evidence, sort_keys=True
                ),
                "origin_qual_bet_import_run_id": import_batch_id,
                "offer_group_id": payload["offer_group_id"],
                "user_notes": payload["user_notes"],
                "manual_override_value": payload["manual_override_value"],
                "manual_override_reason": payload["manual_override_reason"],
                "created_at": timestamp,
                "updated_at": timestamp,
            }
            connection.execute(
                """
                INSERT INTO free_bets (
                  free_bet_id, profile_id, event_name, offer_text, bookmaker,
                  offer_type, bet_type, offer_name, fixture_type, status, result,
                  retention_mode, free_bet_value, back_odds, match_strategy, lay_odds_1,
                  lay_actual, lay_matched_stake_1, lay_commission_1, exchange_name,
                  expiry_datetime, date_settled, origin_qual_bet_id,
                  origin_qual_bet_source_namespace, origin_qual_bet_native_id,
                  origin_qual_bet_resolution_state, origin_qual_bet_resolution_json,
                  origin_qual_bet_import_run_id, offer_group_id,
                  user_notes, manual_override_value, manual_override_reason, created_at,
                  updated_at
                ) VALUES (
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                )
                """,
                tuple(record.values()),
            )
            write_free_bet_audit_entry(
                connection=connection,
                free_bet_id=record["free_bet_id"],
                profile_id=profile_id,
                action="imported",
                payload={
                    **record,
                    "import_batch_id": import_batch_id,
                    "source_record_id": staged_row["source_record_id"],
                    "backup_snapshot_id": backup_snapshot_id,
                },
            )
            inserted = connection.execute(
                "SELECT * FROM free_bets WHERE profile_id = ? AND free_bet_id = ?",
                (profile_id, record["free_bet_id"]),
            ).fetchone()
            assert inserted is not None
            _append_financial_history(
                connection,
                profile_id=profile_id,
                ledger_type="free_bet",
                activity_id=record["free_bet_id"],
                operation="baseline_observed",
                before=None,
                after=inserted,
                payload={
                    "_history_operation_id": (
                        f"import:{import_batch_id}:{staged_row['source_record_id']}"
                    )
                },
            )
            prepare_write_response(map_free_bet_row(inserted), tracker_settings, commission_cache)
            connection.execute(
                """
                INSERT INTO import_source_records (
                  source_namespace, source_sheet, source_record_id, profile_id, source_hash,
                  import_batch_id, entity_type, entity_id, imported_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    logical_source_namespace(staged_row["source_sheet"]),
                    staged_row["source_sheet"],
                    staged_row["source_record_id"],
                    profile_id,
                    staged_row["source_hash"],
                    import_batch_id,
                    "free_bet",
                    record["free_bet_id"],
                    timestamp,
                ),
            )
            connection.execute(
                """
                UPDATE import_staged_rows
                SET staged_action = 'imported'
                WHERE import_staged_row_id = ? AND import_batch_id = ?
                """,
                (staged_row["import_staged_row_id"], import_batch_id),
            )
            imported_ids.append(record["free_bet_id"])

        connection.execute(
            """
            UPDATE import_staged_rows
            SET staged_action = 'skipped_by_operator'
            WHERE import_batch_id = ? AND profile_id = ? AND staged_action = 'insert'
            """,
            (import_batch_id, profile_id),
        )
        action_counts = connection.execute(
            """
            SELECT staged_action, COUNT(*) AS row_count
            FROM import_staged_rows
            WHERE import_batch_id = ? AND profile_id = ?
            GROUP BY staged_action
            """,
            (import_batch_id, profile_id),
        ).fetchall()
        confirmed_summary = {
            str(row["staged_action"]): int(row["row_count"]) for row in action_counts
        }
        connection.execute(
            """
            UPDATE import_batches
            SET status = ?, summary_json = ?, backup_snapshot_id = ?, completed_at = ?
            WHERE profile_id = ? AND import_batch_id = ?
            """,
            (
                "confirmed",
                json.dumps(confirmed_summary, sort_keys=True),
                backup_snapshot_id,
                utc_now(),
                profile_id,
                import_batch_id,
            ),
        )
    return imported_ids


def confirm_casino_offer_import_batch(
    *,
    profile_id: str,
    import_batch_id: str,
    backup_snapshot_id: str,
    selected_staged_row_ids: set[str],
) -> list[str]:
    imported_ids: list[str] = []
    with connect() as connection:
        batch = connection.execute(
            "SELECT * FROM import_batches WHERE profile_id = ? AND import_batch_id = ?",
            (profile_id, import_batch_id),
        ).fetchone()
        if batch is None:
            raise ValueError("Import batch was not found for this profile")
        if batch["status"] != "dry_run_ready":
            raise ValueError("Only a dry-run-ready batch can be confirmed")
        if batch["mapping_version"] != "casino-offers-v1":
            raise ValueError("Only casino-offers-v1 batches can use this confirmation path")

        staged_rows = connection.execute(
            """
            SELECT * FROM import_staged_rows
            WHERE profile_id = ? AND import_batch_id = ?
            ORDER BY source_row, import_staged_row_id
            """,
            (profile_id, import_batch_id),
        ).fetchall()
        if any(row["staged_action"] == "blocked" for row in staged_rows):
            raise ValueError("Blocked staged rows prevent confirmation")
        selectable_ids = {
            str(row["import_staged_row_id"])
            for row in staged_rows
            if row["staged_action"] == "insert"
        }
        if not selected_staged_row_ids:
            raise ValueError("At least one new casino-offer row must be selected")
        if not selected_staged_row_ids.issubset(selectable_ids):
            raise ValueError("Selected rows must be new rows from this import batch")

        for staged_row in staged_rows:
            if staged_row["import_staged_row_id"] not in selected_staged_row_ids:
                continue
            payload = json.loads(staged_row["mapped_payload_json"])
            timestamp = utc_now()
            record = {
                "casino_offer_id": f"CO-{uuid4().hex[:8].upper()}",
                "profile_id": profile_id,
                "offer_group_id": payload["offer_group_id"],
                "date_started": payload["date_started"],
                "date_settling": payload["date_settling"] or payload["date_started"],
                "expiry_datetime": payload["expiry_datetime"],
                "bookmaker": payload["bookmaker"],
                "offer_type": payload["offer_type"],
                "offer_name": payload["offer_name"],
                "game": payload["game"],
                "cash_stake": payload["cash_stake"],
                "credit_amount": payload["credit_amount"],
                "bonus_amount": payload["bonus_amount"],
                "wager_multiplier": payload["wager_multiplier"],
                "wager_target": payload["wager_target"],
                "required_spins": payload["required_spins"],
                "spin_stake": payload["spin_stake"],
                "free_spins_awarded": payload["free_spins_awarded"],
                "free_spins_value": payload["free_spins_value"],
                "status": payload["status"],
                "result": payload["result"],
                "calc_net_pnl": payload["calc_net_pnl"],
                "final_net_pnl": payload["final_net_pnl"],
                "user_notes": payload["user_notes"],
                "created_at": timestamp,
                "updated_at": timestamp,
            }
            connection.execute(
                """
                INSERT INTO casino_offers (
                  casino_offer_id, profile_id, offer_group_id, date_started, date_settling,
                  expiry_datetime, bookmaker, offer_type, offer_name, game, cash_stake,
                  credit_amount, bonus_amount, wager_multiplier, wager_target, required_spins,
                  spin_stake, free_spins_awarded, free_spins_value, status, result, calc_net_pnl,
                  final_net_pnl, user_notes, created_at, updated_at
                ) VALUES (
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                )
                """,
                tuple(record.values()),
            )
            write_casino_offer_audit_entry(
                connection=connection,
                casino_offer_id=record["casino_offer_id"],
                profile_id=profile_id,
                action="imported",
                payload={
                    **record,
                    "import_batch_id": import_batch_id,
                    "source_record_id": staged_row["source_record_id"],
                    "backup_snapshot_id": backup_snapshot_id,
                },
            )
            stored = connection.execute(
                "SELECT * FROM casino_offers WHERE profile_id=? AND casino_offer_id=?",
                (profile_id, record["casino_offer_id"]),
            ).fetchone()
            assert stored is not None
            _append_financial_history(
                connection,
                profile_id=profile_id,
                ledger_type="casino",
                activity_id=record["casino_offer_id"],
                operation="baseline_observed",
                before=None,
                after=stored,
                payload={
                    "_history_operation_id": (
                        f"import:{import_batch_id}:{staged_row['source_record_id']}"
                    )
                },
            )
            connection.execute(
                """
                INSERT INTO import_source_records (
                  source_namespace, source_sheet, source_record_id, profile_id, source_hash,
                  import_batch_id, entity_type, entity_id, imported_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    logical_source_namespace(staged_row["source_sheet"]),
                    staged_row["source_sheet"],
                    staged_row["source_record_id"],
                    profile_id,
                    staged_row["source_hash"],
                    import_batch_id,
                    "casino_offer",
                    record["casino_offer_id"],
                    timestamp,
                ),
            )
            connection.execute(
                """
                UPDATE import_staged_rows SET staged_action = 'imported'
                WHERE import_staged_row_id = ? AND import_batch_id = ?
                """,
                (staged_row["import_staged_row_id"], import_batch_id),
            )
            imported_ids.append(record["casino_offer_id"])

        connection.execute(
            """
            UPDATE import_staged_rows SET staged_action = 'skipped_by_operator'
            WHERE import_batch_id = ? AND profile_id = ? AND staged_action = 'insert'
            """,
            (import_batch_id, profile_id),
        )
        action_counts = connection.execute(
            """
            SELECT staged_action, COUNT(*) AS row_count FROM import_staged_rows
            WHERE import_batch_id = ? AND profile_id = ? GROUP BY staged_action
            """,
            (import_batch_id, profile_id),
        ).fetchall()
        confirmed_summary = {
            str(row["staged_action"]): int(row["row_count"]) for row in action_counts
        }
        connection.execute(
            """
            UPDATE import_batches
            SET status = ?, summary_json = ?, backup_snapshot_id = ?, completed_at = ?
            WHERE profile_id = ? AND import_batch_id = ?
            """,
            (
                "confirmed",
                json.dumps(confirmed_summary, sort_keys=True),
                backup_snapshot_id,
                utc_now(),
                profile_id,
                import_batch_id,
            ),
        )
    return imported_ids


def confirm_cash_adjustment_import_batch(
    *,
    profile_id: str,
    import_batch_id: str,
    backup_snapshot_id: str,
    selected_staged_row_ids: set[str],
) -> list[str]:
    imported_ids: list[str] = []
    with connect() as connection:
        batch = connection.execute(
            "SELECT * FROM import_batches WHERE profile_id = ? AND import_batch_id = ?",
            (profile_id, import_batch_id),
        ).fetchone()
        if batch is None:
            raise ValueError("Import batch was not found for this profile")
        if batch["status"] != "dry_run_ready":
            raise ValueError("Only a dry-run-ready batch can be confirmed")
        if batch["mapping_version"] != "cash-adjustments-v1":
            raise ValueError("Only cash-adjustments-v1 batches can use this confirmation path")

        staged_rows = connection.execute(
            """
            SELECT * FROM import_staged_rows
            WHERE profile_id = ? AND import_batch_id = ?
            ORDER BY source_row, import_staged_row_id
            """,
            (profile_id, import_batch_id),
        ).fetchall()
        if any(row["staged_action"] == "blocked" for row in staged_rows):
            raise ValueError("Blocked staged rows prevent confirmation")
        selectable_ids = {
            str(row["import_staged_row_id"])
            for row in staged_rows
            if row["staged_action"] == "insert"
        }
        if not selected_staged_row_ids:
            raise ValueError("At least one new cash-adjustment row must be selected")
        if not selected_staged_row_ids.issubset(selectable_ids):
            raise ValueError("Selected rows must be new rows from this import batch")

        for staged_row in staged_rows:
            if staged_row["import_staged_row_id"] not in selected_staged_row_ids:
                continue
            payload = json.loads(staged_row["mapped_payload_json"])
            timestamp = utc_now()
            record = {
                "cash_adjustment_id": f"CA-{uuid4().hex[:8].upper()}",
                "profile_id": profile_id,
                "adjustment_date": payload["adjustment_date"],
                "direction": payload["direction"],
                "amount": payload["amount"],
                "adjustment_type": payload["adjustment_type"],
                "affects_investment": int(bool(payload["affects_investment"])),
                "affects_cash_snapshot": int(bool(payload["affects_cash_snapshot"])),
                "linked_account": payload["linked_account"],
                "description": payload["description"],
                "created_at": timestamp,
                "updated_at": timestamp,
            }
            connection.execute(
                """
                INSERT INTO cash_adjustments (
                  cash_adjustment_id, profile_id, adjustment_date, direction, amount,
                  adjustment_type, affects_investment, affects_cash_snapshot,
                  linked_account, description, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                tuple(record.values()),
            )
            write_cash_adjustment_audit_entry(
                connection=connection,
                cash_adjustment_id=record["cash_adjustment_id"],
                profile_id=profile_id,
                action="imported",
                payload={
                    **record,
                    "import_batch_id": import_batch_id,
                    "source_record_id": staged_row["source_record_id"],
                    "backup_snapshot_id": backup_snapshot_id,
                },
            )
            stored = connection.execute(
                "SELECT * FROM cash_adjustments WHERE profile_id=? AND cash_adjustment_id=?",
                (profile_id, record["cash_adjustment_id"]),
            ).fetchone()
            assert stored is not None
            _append_financial_history(
                connection,
                profile_id=profile_id,
                ledger_type="cash_adjustment",
                activity_id=record["cash_adjustment_id"],
                operation="baseline_observed",
                before=None,
                after=stored,
                payload={
                    "_history_operation_id": (
                        f"import:{import_batch_id}:{staged_row['source_record_id']}"
                    )
                },
            )
            connection.execute(
                """
                INSERT INTO import_source_records (
                  source_namespace, source_sheet, source_record_id, profile_id, source_hash,
                  import_batch_id, entity_type, entity_id, imported_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    logical_source_namespace(staged_row["source_sheet"]),
                    staged_row["source_sheet"],
                    staged_row["source_record_id"],
                    profile_id,
                    staged_row["source_hash"],
                    import_batch_id,
                    "cash_adjustment",
                    record["cash_adjustment_id"],
                    timestamp,
                ),
            )
            connection.execute(
                """
                UPDATE import_staged_rows SET staged_action = 'imported'
                WHERE import_staged_row_id = ? AND import_batch_id = ?
                """,
                (staged_row["import_staged_row_id"], import_batch_id),
            )
            imported_ids.append(record["cash_adjustment_id"])

        connection.execute(
            """
            UPDATE import_staged_rows SET staged_action = 'skipped_by_operator'
            WHERE import_batch_id = ? AND profile_id = ? AND staged_action = 'insert'
            """,
            (import_batch_id, profile_id),
        )
        action_counts = connection.execute(
            """
            SELECT staged_action, COUNT(*) AS row_count FROM import_staged_rows
            WHERE import_batch_id = ? AND profile_id = ? GROUP BY staged_action
            """,
            (import_batch_id, profile_id),
        ).fetchall()
        confirmed_summary = {
            str(row["staged_action"]): int(row["row_count"]) for row in action_counts
        }
        connection.execute(
            """
            UPDATE import_batches
            SET status = ?, summary_json = ?, backup_snapshot_id = ?, completed_at = ?
            WHERE profile_id = ? AND import_batch_id = ?
            """,
            (
                "confirmed",
                json.dumps(confirmed_summary, sort_keys=True),
                backup_snapshot_id,
                utc_now(),
                profile_id,
                import_batch_id,
            ),
        )
    return imported_ids


def confirm_account_import_batch(
    *,
    profile_id: str,
    import_batch_id: str,
    backup_snapshot_id: str,
    selected_staged_row_ids: set[str],
) -> list[str]:
    imported_ids: list[str] = []
    with connect() as connection, reuse_mutation_connection(connection):
        lock_profile_account_authority(connection, profile_id)
        batch = connection.execute(
            "SELECT * FROM import_batches WHERE profile_id = ? AND import_batch_id = ?",
            (profile_id, import_batch_id),
        ).fetchone()
        if batch is None:
            raise ValueError("Import batch was not found for this profile")
        if batch["status"] != "dry_run_ready":
            raise ValueError("Only a dry-run-ready batch can be confirmed")
        if batch["mapping_version"] != "accounts-v1":
            raise ValueError("Only accounts-v1 batches can use this confirmation path")

        staged_rows = connection.execute(
            """
            SELECT * FROM import_staged_rows
            WHERE profile_id = ? AND import_batch_id = ?
            ORDER BY source_row, import_staged_row_id
            """,
            (profile_id, import_batch_id),
        ).fetchall()
        if any(row["staged_action"] == "blocked" for row in staged_rows):
            raise ValueError("Blocked staged rows prevent confirmation")
        selectable_ids = {
            str(row["import_staged_row_id"])
            for row in staged_rows
            if row["staged_action"] in {"insert", "update"}
        }
        if not selected_staged_row_ids:
            raise ValueError("At least one new or changed account row must be selected")
        if not selected_staged_row_ids.issubset(selectable_ids):
            raise ValueError("Selected rows must be new or changed rows from this import batch")

        from openforge_api.money_input import validate_account_money_payload

        # Preflight the complete selected set before Account/audit/source mutations.
        for staged_row in staged_rows:
            if staged_row["import_staged_row_id"] in selected_staged_row_ids:
                validate_account_money_payload(json.loads(staged_row["mapped_payload_json"]))

        for staged_row in staged_rows:
            if staged_row["import_staged_row_id"] not in selected_staged_row_ids:
                continue
            payload = validate_account_money_payload(json.loads(staged_row["mapped_payload_json"]))
            timestamp = utc_now()
            is_update = staged_row["staged_action"] == "update"
            source = connection.execute(
                """
                SELECT * FROM import_source_records
                WHERE profile_id = ? AND source_namespace = ? AND source_record_id = ?
                """,
                (
                    profile_id,
                    logical_source_namespace(staged_row["source_sheet"]),
                    staged_row["source_record_id"],
                ),
            ).fetchone()
            target_account_id = (
                str(source["entity_id"])
                if source is not None and source["entity_type"] == "account"
                else str(staged_row["source_record_id"])
            )
            existing = None
            if is_update:
                existing = connection.execute(
                    "SELECT * FROM accounts WHERE profile_id = ? AND account_id = ?",
                    (profile_id, target_account_id),
                ).fetchone()
                if existing is None:
                    raise ValueError("Changed account target was not found for this profile")
                from openforge_api.imports import account_mapped_fields, canonical_source_hash
                if payload.get("_reviewed_target_hash") != canonical_source_hash(account_mapped_fields(map_account_row(existing))):
                    raise ValueError("Account changed after review; repeat Accounts dry-run before approving an update")
            ensure_unique_profile_provider(connection, profile_id, payload,
                                           excluding=target_account_id if is_update else "")
            # Review may precede Catalogue edits. Recheck the same canonical authority before writes.
            from openforge_api.account_catalogue_source import load_master_account_catalogue
            provider = next((p for p in load_master_account_catalogue().records
                             if p.catalogue_id == payload.get("catalogue_id")), None)
            expected_type = "Bookmaker" if payload["type"] == "Bookie" else payload["type"]
            if provider is None or provider.account_type != expected_type or provider.brand_name != payload["account"]:
                raise ValueError("Provider authority changed after review; repeat Accounts dry-run")
            record = {
                "account_id": target_account_id if is_update else f"AC-{uuid4().hex[:8].upper()}",
                "profile_id": profile_id,
                "bookmaker_id": None,
                "catalogue_id": payload.get("catalogue_id"),
                "account": payload["account"],
                "type": payload["type"],
                "counts_in_cash_total": int(bool(payload["counts_in_cash_total"])),
                "channel": payload["channel"],
                "access_channels_json": payload.get("access_channels_json", "[]"),
                "status": payload["status"],
                "lifecycle_status": payload.get("lifecycle_status", "Active"),
                "signup_offer_status": payload.get("signup_offer_status", "Unknown"),
                "restrictions_json": json.dumps(payload.get("restrictions", [])),
                "stake_access": payload.get("stake_access", "Not Checked"),
                "promo_access": payload.get("promo_access", "Not Checked"),
                "restriction_details_json": payload.get("restriction_details_json", "{}"),
                "access_evidence_note": payload.get("access_evidence_note", ""),
                "access_source": payload.get("access_source") or "workbook_import",
                "access_observed_at": payload.get("access_observed_at", ""),
                "current_balance": payload["current_balance"],
                "pending_withdrawal_amount": payload["pending_withdrawal_amount"],
                "last_balance_update": payload["last_balance_update"],
                "group_name": payload["group_name"],
                "platform": payload["platform"],
                "sign_up_date": payload["sign_up_date"],
                "notes": payload["notes"],
                "created_at": str(existing["created_at"]) if existing is not None else timestamp,
                "updated_at": timestamp,
            }
            if is_update:
                connection.execute(
                    """
                    UPDATE accounts SET
                      bookmaker_id = ?, catalogue_id = ?, account = ?, type = ?, counts_in_cash_total = ?,
                      channel = ?, access_channels_json = ?, status = ?, lifecycle_status = ?, signup_offer_status = ?,
                      restrictions_json = ?, stake_access = ?, promo_access = ?,
                      restriction_details_json = ?, access_evidence_note = ?, access_source = ?,
                      access_observed_at = ?, current_balance = ?,
                      pending_withdrawal_amount = ?, last_balance_update = ?, group_name = ?,
                      platform = ?, sign_up_date = ?, notes = ?, updated_at = ?
                    WHERE profile_id = ? AND account_id = ?
                    """,
                    (
                        record["bookmaker_id"],
                        record["catalogue_id"],
                        record["account"],
                        record["type"],
                        record["counts_in_cash_total"],
                        record["channel"],
                        record["access_channels_json"],
                        record["status"],
                        record["lifecycle_status"],
                        record["signup_offer_status"],
                        record["restrictions_json"],
                        record["stake_access"],
                        record["promo_access"],
                        record["restriction_details_json"],
                        record["access_evidence_note"],
                        record["access_source"],
                        record["access_observed_at"],
                        record["current_balance"],
                        record["pending_withdrawal_amount"],
                        record["last_balance_update"],
                        record["group_name"],
                        record["platform"],
                        record["sign_up_date"],
                        record["notes"],
                        record["updated_at"],
                        profile_id,
                        record["account_id"],
                    ),
                )
            else:
                connection.execute(
                    """
                    INSERT INTO accounts (
                      account_id, profile_id, bookmaker_id, catalogue_id, account, type,
                      counts_in_cash_total, channel, access_channels_json, status, lifecycle_status,
                      signup_offer_status, restrictions_json, stake_access, promo_access,
                      restriction_details_json, access_evidence_note, access_source,
                      access_observed_at, current_balance,
                      pending_withdrawal_amount, last_balance_update, group_name,
                      platform, sign_up_date, notes, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    tuple(record.values()),
                )
            write_account_audit_entry(
                connection=connection,
                account_id=record["account_id"],
                profile_id=profile_id,
                action="imported_update" if is_update else "imported",
                payload={
                    **record,
                    "import_batch_id": import_batch_id,
                    "source_record_id": staged_row["source_record_id"],
                    "backup_snapshot_id": backup_snapshot_id,
                    "previous_record": dict(existing) if existing is not None else None,
                },
            )
            if record["type"] == "Exchange" and payload.get("commission_rate") is not None:
                upsert_profile_exchange_commission(profile_id, record["account"], str(payload["commission_rate"]))
            if source is None:
                connection.execute(
                    """
                    INSERT INTO import_source_records (
                      source_namespace, source_sheet, source_record_id, profile_id, source_hash,
                      import_batch_id, entity_type, entity_id, imported_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        logical_source_namespace(staged_row["source_sheet"]),
                        staged_row["source_sheet"],
                        staged_row["source_record_id"],
                        profile_id,
                        staged_row["source_hash"],
                        import_batch_id,
                        "account",
                        record["account_id"],
                        timestamp,
                    ),
                )
            else:
                connection.execute(
                    """
                    UPDATE import_source_records
                    SET source_hash = ?, import_batch_id = ?, entity_type = 'account',
                        entity_id = ?, imported_at = ?, source_sheet = ?
                    WHERE profile_id = ? AND source_namespace = ? AND source_record_id = ?
                    """,
                    (
                        staged_row["source_hash"],
                        import_batch_id,
                        record["account_id"],
                        timestamp,
                        staged_row["source_sheet"],
                        profile_id,
                        logical_source_namespace(staged_row["source_sheet"]),
                        staged_row["source_record_id"],
                    ),
                )
            connection.execute(
                """
                UPDATE import_staged_rows SET staged_action = 'imported'
                WHERE import_staged_row_id = ? AND import_batch_id = ?
                """,
                (staged_row["import_staged_row_id"], import_batch_id),
            )
            imported_ids.append(record["account_id"])

        connection.execute(
            """
            UPDATE import_staged_rows SET staged_action = 'skipped_by_operator'
            WHERE import_batch_id = ? AND profile_id = ?
              AND staged_action IN ('insert', 'update')
            """,
            (import_batch_id, profile_id),
        )
        action_counts = connection.execute(
            """
            SELECT staged_action, COUNT(*) AS row_count FROM import_staged_rows
            WHERE import_batch_id = ? AND profile_id = ? GROUP BY staged_action
            """,
            (import_batch_id, profile_id),
        ).fetchall()
        confirmed_summary = {
            str(row["staged_action"]): int(row["row_count"]) for row in action_counts
        }
        connection.execute(
            """
            UPDATE import_batches
            SET status = ?, summary_json = ?, backup_snapshot_id = ?, completed_at = ?
            WHERE profile_id = ? AND import_batch_id = ?
            """,
            (
                "confirmed",
                json.dumps(confirmed_summary, sort_keys=True),
                backup_snapshot_id,
                utc_now(),
                profile_id,
                import_batch_id,
            ),
        )
    return imported_ids


def create_backup_snapshot_record(payload: dict[str, Any]) -> BackupSnapshotRecord:
    record = {
        "backup_snapshot_id": payload.get("backup_snapshot_id")
        or f"BACKUP-{uuid4().hex[:8].upper()}",
        "created_at": payload["created_at"],
        "backup_scope": payload["backup_scope"],
        "schema_version": payload["schema_version"],
        "storage_path": payload["storage_path"],
        "status": payload["status"],
        "notes": payload["notes"],
        "checksum_sha256": payload["checksum_sha256"],
        "byte_size": payload["byte_size"],
        "integrity_check": payload["integrity_check"],
    }
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO backup_snapshots (
              backup_snapshot_id,
              created_at,
              backup_scope,
              schema_version,
              storage_path,
              status,
              notes,
              checksum_sha256,
              byte_size,
              integrity_check
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            tuple(record.values()),
        )
    return BackupSnapshotRecord(**record)


def list_backup_snapshot_records() -> list[BackupSnapshotRecord]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM backup_snapshots
            ORDER BY created_at DESC, backup_snapshot_id DESC
            """
        ).fetchall()
    return [map_backup_snapshot_row(row) for row in rows]


def delete_backup_snapshot_record(backup_snapshot_id: str) -> BackupSnapshotRecord | None:
    with connect() as connection:
        row = connection.execute(
            "SELECT * FROM backup_snapshots WHERE backup_snapshot_id = ?",
            (backup_snapshot_id,),
        ).fetchone()
        if row is None:
            return None
        connection.execute(
            "DELETE FROM backup_snapshots WHERE backup_snapshot_id = ?",
            (backup_snapshot_id,),
        )
    return map_backup_snapshot_row(row)


def update_backup_snapshot_status(
    backup_snapshot_id: str, *, status: str
) -> BackupSnapshotRecord | None:
    with connect() as connection:
        connection.execute(
            """
            UPDATE backup_snapshots
            SET status = ?
            WHERE backup_snapshot_id = ?
            """,
            (status, backup_snapshot_id),
        )
        row = connection.execute(
            "SELECT * FROM backup_snapshots WHERE backup_snapshot_id = ?",
            (backup_snapshot_id,),
        ).fetchone()
    return None if row is None else map_backup_snapshot_row(row)


def count_tracker_rows_created_after(created_after: str | None = None) -> int:
    tracker_tables = (
        "accounts",
        "sportsbook_bets",
        "free_bets",
        "casino_offers",
        "cash_adjustments",
        "balance_snapshots",
        "fee_periods",
        "fee_period_revisions",
        "fee_corrections",
        "fee_withdrawal_links",
    )
    total = 0
    with connect() as connection:
        for table_name in tracker_tables:
            if created_after:
                row = connection.execute(
                    f"SELECT COUNT(*) FROM {table_name} WHERE created_at > ?",
                    (created_after,),
                ).fetchone()
            else:
                row = connection.execute(f"SELECT COUNT(*) FROM {table_name}").fetchone()
            total += int(row[0] if row is not None else 0)
    return total


def list_accounts(profile_id: str) -> list[AccountRecord]:
    with connect_read_only() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM accounts
            WHERE profile_id = ?
            ORDER BY account ASC, account_id ASC
            """,
            (profile_id,),
        ).fetchall()
    return [map_account_row(row) for row in rows]


def get_account(profile_id: str, account_id: str) -> AccountRecord | None:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM accounts
            WHERE profile_id = ? AND account_id = ?
            """,
            (profile_id, account_id),
        ).fetchone()
    return None if row is None else map_account_row(row)


def get_account_by_id(account_id: str) -> AccountRecord | None:
    with connect() as connection:
        row = connection.execute(
            "SELECT * FROM accounts WHERE account_id = ?",
            (account_id,),
        ).fetchone()
    return None if row is None else map_account_row(row)


def lock_profile_account_authority(connection: Any, profile_id: str) -> None:
    if postgres_runtime_enabled():
        connection.execute("SELECT profile_id FROM profiles WHERE profile_id = ? FOR UPDATE", (profile_id,)).fetchone()
    elif not connection.in_transaction:
        connection.execute("BEGIN IMMEDIATE")


def ensure_unique_profile_provider(connection: Any, profile_id: str, payload: dict[str, Any], *, excluding: str = "") -> None:
    candidates = connection.execute(
        "SELECT account_id, catalogue_id, account FROM accounts WHERE profile_id = ? AND type = ?",
        (profile_id, payload["type"]),
    ).fetchall()
    for row in candidates:
        if row["account_id"] != excluding and (
            (payload.get("catalogue_id") and row["catalogue_id"] == payload["catalogue_id"])
            or str(row["account"]).strip().casefold() == str(payload["account"]).strip().casefold()
        ):
            raise DuplicateProfileAccountError("This Profile already has this provider. Review its existing Account; no automatic merge.")


def create_account_with_exchange_commission(
    profile_id: str,
    payload: dict[str, Any],
    commission_rate: str | None,
) -> AccountRecord:
    from openforge_api.money_input import validate_account_money_payload

    payload = validate_account_money_payload(payload)
    record = {
        "account_id": payload.get("account_id") or f"AC-{uuid4().hex[:8].upper()}",
        "profile_id": profile_id,
        "catalogue_id": payload.get("catalogue_id"),
        "bookmaker_id": payload.get("bookmaker_id"),
        "account": payload["account"],
        "type": payload["type"],
        "counts_in_cash_total": int(bool(payload["counts_in_cash_total"])),
        "channel": payload["channel"],
        "access_channels_json": payload.get("access_channels_json", "[]"),
        "status": payload["status"],
        "lifecycle_status": payload.get("lifecycle_status", "Active"),
        "signup_offer_status": payload.get("signup_offer_status", "Unknown"),
        "restrictions_json": payload.get("restrictions_json", "[]"),
        "stake_access": payload.get("stake_access", "Not Checked"),
        "promo_access": payload.get("promo_access", "Not Checked"),
        "restriction_details_json": payload.get("restriction_details_json", "{}"),
        "access_evidence_note": payload.get("access_evidence_note", ""),
        "access_source": payload.get("access_source", ""),
        "access_observed_at": payload.get("access_observed_at", ""),
        "current_balance": payload["current_balance"],
        "pending_withdrawal_amount": payload["pending_withdrawal_amount"],
        "last_balance_update": payload["last_balance_update"],
        "group_name": payload["group_name"],
        "platform": payload["platform"],
        "sign_up_date": payload.get("sign_up_date", ""),
        "notes": payload.get("notes", ""),
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    with connect() as connection:
        lock_profile_account_authority(connection, profile_id)
        ensure_unique_profile_provider(connection, profile_id, payload)
        connection.execute(
            """
            INSERT INTO accounts (
              account_id,
              profile_id,
              catalogue_id,
              bookmaker_id,
              account,
              type,
              counts_in_cash_total,
              channel,
              access_channels_json,
              status,
              lifecycle_status,
              signup_offer_status,
              restrictions_json,
              stake_access,
              promo_access,
              restriction_details_json,
              access_evidence_note,
              access_source,
              access_observed_at,
              current_balance,
              pending_withdrawal_amount,
              last_balance_update,
              group_name,
              platform,
              sign_up_date,
              notes,
              created_at,
              updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            tuple(record.values()),
        )
        write_account_audit_entry(
            connection=connection,
            account_id=record["account_id"],
            profile_id=profile_id,
            action="created",
            payload=record,
        )
        if commission_rate is not None:
            connection.execute(
                """
                INSERT INTO profile_exchange_commissions (
                  profile_id,
                  exchange_name,
                  commission_rate,
                  created_at,
                  updated_at
                ) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(profile_id, exchange_name)
                DO UPDATE SET
                  commission_rate = excluded.commission_rate,
                  updated_at = excluded.updated_at
                """,
                (
                    profile_id,
                    record["account"],
                    commission_rate,
                    record["created_at"],
                    record["updated_at"],
                ),
            )
    created = get_account(profile_id, record["account_id"])
    assert created is not None
    return created


def create_account(profile_id: str, payload: dict[str, Any]) -> AccountRecord:
    return create_account_with_exchange_commission(profile_id, payload, None)


def update_account(profile_id: str, account_id: str, payload: dict[str, Any]) -> AccountRecord | None:
    # Lock and re-read inside the transaction so balance evidence and latest state commit together.
    from openforge_api.account_observations import append_observation, observation_time
    from openforge_api.money_input import validate_account_money_payload

    with connect() as connection, reuse_mutation_connection(connection):
        suffix = " FOR UPDATE" if postgres_runtime_enabled() else ""
        row = connection.execute(
            "SELECT * FROM accounts WHERE profile_id=? AND account_id=?" + suffix,
            (profile_id, account_id),
        ).fetchone()
        if row is None:
            return None
        if payload.get("_expected_updated_at") is not None and payload["_expected_updated_at"] != row["updated_at"]:
            from fastapi import HTTPException
            raise HTTPException(409, "The Account changed elsewhere. Reopen it before saving; your draft has been retained.")
        payload = validate_account_money_payload(payload)
        balance_changed = "current_balance" in payload and payload["current_balance"] != row["current_balance"]
        timestamp = observation_time()
        payload["last_balance_update"] = (
            timestamp if balance_changed else row["last_balance_update"]
        )
        payload["_server_updated_at"] = timestamp
        money_changes = {}
        for field in ("current_balance", "pending_withdrawal_amount"):
            if field in payload and payload[field] != row[field]:
                money_changes[field] = {"before": row[field], "after": payload[field]}
        if money_changes:
            payload["_audit_money_changes"] = money_changes
            payload["_audit_source"] = "account-editor"
        payload["_audit_changed_at"] = timestamp
        updated = _update_account_fields(profile_id, account_id, payload)
        if balance_changed and payload["current_balance"]:
            append_observation(connection, profile_id, account_id, payload["current_balance"],
                               "", source="account-editor", timestamp=timestamp)
        return updated


def _update_account_fields(
    profile_id: str,
    account_id: str,
    payload: dict[str, Any],
) -> AccountRecord | None:
    existing = get_account(profile_id, account_id)
    if existing is None:
        return None

    from openforge_api.money_input import validate_account_money_payload

    payload = validate_account_money_payload(payload)

    commission_was_supplied = "_commission_rate" in payload
    commission_rate = str(payload.pop("_commission_rate", ""))
    updated = {
        "catalogue_id": payload.get("catalogue_id"),
        "bookmaker_id": payload.get("bookmaker_id"),
        "account": payload["account"],
        "type": payload["type"],
        "counts_in_cash_total": int(bool(payload["counts_in_cash_total"])),
        "channel": payload["channel"],
        "access_channels_json": payload.get(
            "access_channels_json", existing.access_channels_json
        ),
        "status": payload["status"],
        "lifecycle_status": payload.get("lifecycle_status", "Active"),
        "signup_offer_status": payload.get("signup_offer_status", "Unknown"),
        "restrictions_json": payload.get("restrictions_json", "[]"),
        "stake_access": payload.get("stake_access", existing.stake_access),
        "promo_access": payload.get("promo_access", existing.promo_access),
        "restriction_details_json": payload.get("restriction_details_json", existing.restriction_details_json),
        "access_evidence_note": payload.get("access_evidence_note", existing.access_evidence_note),
        "access_source": payload.get("access_source", existing.access_source),
        "access_observed_at": payload.get("access_observed_at", existing.access_observed_at),
        "current_balance": payload.get("current_balance", existing.current_balance),
        "pending_withdrawal_amount": payload.get(
            "pending_withdrawal_amount", existing.pending_withdrawal_amount
        ),
        "last_balance_update": payload.get("last_balance_update", existing.last_balance_update),
        "group_name": payload["group_name"],
        "platform": payload["platform"],
        "sign_up_date": payload.get("sign_up_date", ""),
        "notes": payload.get("notes", ""),
        "updated_at": payload.get("_server_updated_at", utc_now()),
    }
    with connect() as connection:
        connection.execute(
            """
            UPDATE accounts
            SET
              catalogue_id = ?,
              bookmaker_id = ?,
              account = ?,
              type = ?,
              counts_in_cash_total = ?,
              channel = ?,
              access_channels_json = ?,
              status = ?,
              lifecycle_status = ?,
              signup_offer_status = ?,
              restrictions_json = ?,
              stake_access = ?,
              promo_access = ?,
              restriction_details_json = ?,
              access_evidence_note = ?,
              access_source = ?,
              access_observed_at = ?,
              current_balance = ?,
              pending_withdrawal_amount = ?,
              last_balance_update = ?,
              group_name = ?,
              platform = ?,
              sign_up_date = ?,
              notes = ?,
              updated_at = ?
            WHERE profile_id = ? AND account_id = ?
            """,
            (
                updated["catalogue_id"],
                updated["bookmaker_id"],
                updated["account"],
                updated["type"],
                updated["counts_in_cash_total"],
                updated["channel"],
                updated["access_channels_json"],
                updated["status"],
                updated["lifecycle_status"],
                updated["signup_offer_status"],
                updated["restrictions_json"],
                updated["stake_access"],
                updated["promo_access"],
                updated["restriction_details_json"],
                updated["access_evidence_note"],
                updated["access_source"],
                updated["access_observed_at"],
                updated["current_balance"],
                updated["pending_withdrawal_amount"],
                updated["last_balance_update"],
                updated["group_name"],
                updated["platform"],
                updated["sign_up_date"],
                updated["notes"],
                updated["updated_at"],
                profile_id,
                account_id,
            ),
        )
        if commission_was_supplied and updated["type"] == "Exchange":
            connection.execute(
                """
                INSERT INTO profile_exchange_commissions (
                  profile_id, exchange_name, commission_rate, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(profile_id, exchange_name)
                DO UPDATE SET
                  commission_rate = excluded.commission_rate,
                  updated_at = excluded.updated_at
                """,
                (
                    profile_id,
                    updated["account"],
                    commission_rate,
                    updated["updated_at"],
                    updated["updated_at"],
                ),
            )
        write_account_audit_entry(
            connection=connection,
            account_id=account_id,
            profile_id=profile_id,
            action="updated",
            payload={
                "account_id": account_id,
                "profile_id": profile_id,
                **updated,
                **({"commission_rate": commission_rate} if commission_was_supplied else {}),
                **({"audit_version": 2, "money_changes": payload["_audit_money_changes"],
                    "source": payload["_audit_source"],
                    **({"actor": payload["_audit_actor"]} if payload.get("_audit_actor") else {})}
                   if payload.get("_audit_money_changes") else {}),
            },
            changed_at=payload.get("_audit_changed_at"),
        )
    return get_account(profile_id, account_id)


def count_account_audit_rows(profile_id: str, account_id: str) -> int:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM account_audit
            WHERE profile_id = ? AND account_id = ?
            """,
            (profile_id, account_id),
        ).fetchone()
    return int(row["count"])


def sort_account_audit_rows(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Order raw Account audit rows by instant, then stable audit identity."""
    def audit_order(entry: dict[str, Any]) -> tuple[datetime, str]:
        try:
            instant = datetime.fromisoformat(str(entry["changed_at"]))
            if instant.tzinfo is None:
                instant = instant.replace(tzinfo=UTC)
            return instant.astimezone(UTC), str(entry["audit_id"])
        except (TypeError, ValueError):
            return datetime.min.replace(tzinfo=UTC), str(entry["audit_id"])

    return sorted(entries, key=audit_order, reverse=True)


def list_account_audit_entries(
    profile_id: str,
    account_id: str,
) -> list[dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT audit_id, action, changed_at, payload_json
            FROM account_audit
            WHERE profile_id = ? AND account_id = ?
            ORDER BY changed_at DESC, audit_id DESC
            """,
            (profile_id, account_id),
        ).fetchall()
    entries: list[dict[str, Any]] = []
    for row in rows:
        try:
            payload = json.loads(str(row["payload_json"] or "{}"))
        except json.JSONDecodeError:
            payload = {}
        entries.append(
            {
                "audit_id": str(row["audit_id"]),
                "action": str(row["action"]),
                "changed_at": str(row["changed_at"]),
                "payload": payload if isinstance(payload, dict) else {},
            }
        )
    # Historical rows use second precision while native edits use microseconds.
    return sort_account_audit_rows(entries)


def upsert_profile_exchange_commission(
    profile_id: str,
    exchange_name: str,
    commission_rate: str,
) -> ProfileExchangeCommissionRecord:
    timestamp = utc_now()
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO profile_exchange_commissions (
              profile_id,
              exchange_name,
              commission_rate,
              created_at,
              updated_at
            ) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(profile_id, exchange_name)
            DO UPDATE SET
              commission_rate = excluded.commission_rate,
              updated_at = excluded.updated_at
            """,
            (profile_id, exchange_name, commission_rate, timestamp, timestamp),
        )
        row = connection.execute(
            """
            SELECT *
            FROM profile_exchange_commissions
            WHERE profile_id = ? AND exchange_name = ?
            """,
            (profile_id, exchange_name),
        ).fetchone()
    assert row is not None
    return map_exchange_commission_row(row)
