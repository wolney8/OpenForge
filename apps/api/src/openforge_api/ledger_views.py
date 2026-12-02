"""Viewer-scoped, versioned presentation preferences for V2 ledgers.

The route is mounted only behind an explicit runtime flag. The additive table is installed
by the separate reviewed migration, never by ordinary startup.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

from openforge_api.auth import require_request_session
from openforge_api.config import settings
from openforge_api.db import connect, connect_read_only
from openforge_api.notifications import notification_profile_scope
from openforge_api.runtime_safety import validate_runtime_contract

router = APIRouter(prefix="/fund-manager/ledger-views", tags=["ledger-views"])

COLUMNS: dict[str, tuple[str, ...]] = {
    "accounts": (
        "account_id",
        "account",
        "type",
        "status",
        "counts_in_cash_total",
        "current_balance",
        "pending_withdrawal_amount",
        "last_balance_update",
        "channel",
        "group_name",
        "platform",
        "actions",
    ),
    "sportsbook-bets": (
        "date_settled",
        "bookmaker",
        "event_name",
        "offer_name",
        "offer_details",
        "match_strategy",
        "lay_status",
        "back_bet_status",
        "displayed_value",
        "status",
        "actions",
    ),
    "free-bets": (
        "date_settled",
        "expiry_datetime",
        "bookmaker",
        "offer_name",
        "event_name",
        "offer_details",
        "match_strategy",
        "lay_status",
        "back_bet_status",
        "displayed_value",
        "status",
        "actions",
    ),
    "casino-offers": (
        "date_settling",
        "expiry_datetime",
        "bookmaker",
        "offer_name",
        "game",
        "offer_type",
        "status",
        "result",
        "displayed_value",
        "actions",
    ),
    "each-way-extra-places": (
        "date",
        "runner",
        "bookmaker",
        "stake",
        "backOdds",
        "terms",
        "placeOdds",
        "winLayOdds",
        "winLayStake",
        "winLiability",
        "placeLayOdds",
        "placeLayStake",
        "placeLiability",
        "rating",
        "impliedOdds",
        "qualLoss",
        "epProfit",
        "status",
        "actions",
    ),
    "cash-adjustments": (
        "cash_adjustment_id",
        "adjustment_date",
        "direction",
        "adjustment_type",
        "amount",
        "signed_amount",
        "affects_investment",
        "affects_cash_snapshot",
        "linked_account",
        "description",
        "week_label",
        "calculation_state",
        "actions",
    ),
}
HIDEABLE: dict[str, set[str]] = {
    "accounts": {
        "account_id",
        "type",
        "status",
        "counts_in_cash_total",
        "last_balance_update",
        "channel",
        "group_name",
        "platform",
    },
    "sportsbook-bets": {
        "date_settled",
        "bookmaker",
        "event_name",
        "offer_name",
        "offer_details",
        "match_strategy",
    },
    "free-bets": {
        "date_settled",
        "expiry_datetime",
        "bookmaker",
        "offer_name",
        "event_name",
        "offer_details",
        "match_strategy",
    },
    "casino-offers": {
        "date_settling",
        "expiry_datetime",
        "bookmaker",
        "offer_name",
        "game",
        "offer_type",
    },
    "each-way-extra-places": {
        "backOdds",
        "terms",
        "placeOdds",
        "winLayOdds",
        "winLayStake",
        "winLiability",
        "placeLayOdds",
        "placeLayStake",
        "placeLiability",
        "rating",
        "impliedOdds",
    },
    "cash-adjustments": {
        "cash_adjustment_id",
        "adjustment_date",
        "direction",
        "adjustment_type",
        "affects_investment",
        "affects_cash_snapshot",
        "linked_account",
        "description",
        "week_label",
        "calculation_state",
    },
}
FILTERS: dict[str, set[str]] = {
    "accounts": {
        "type",
        "status",
        "restriction",
        "channel",
        "issue",
        "cashTotal",
        "counts_in_cash_total",
        "issue_type",
    },
    "sportsbook-bets": {
        "bookmaker",
        "offer_type",
        "fixture_type",
        "bet_type",
        "match_strategy",
        "lay_status",
        "back_bet_status",
        "status",
        "issue_type",
        "min_value",
        "max_value",
    },
    "free-bets": {
        "bookmaker",
        "offer_type",
        "fixture_type",
        "bet_type",
        "retention_mode",
        "match_strategy",
        "lay_status",
        "back_bet_status",
        "status",
        "issue_type",
        "min_value",
        "max_value",
    },
    "casino-offers": {
        "bookmaker",
        "offer_type",
        "status",
        "result",
        "issue_type",
        "min_value",
        "max_value",
    },
    "each-way-extra-places": {
        "view",
        "mode",
        "bookmaker",
        "place_term_denominator",
        "win_exchange",
        "place_exchange",
        "status",
        "result",
        "issue_type",
    },
    "cash-adjustments": {
        "direction",
        "adjustment_type",
        "affects_investment",
        "affects_cash_snapshot",
        "calculation_state",
        "issue_type",
        "min_value",
        "max_value",
    },
}
COMBINED_FILTERS: dict[str, set[str]] = {
    "accounts": {"type", "status", "counts_in_cash_total", "issue_type"},
    "sportsbook-bets": {
        "bookmaker",
        "offer_type",
        "fixture_type",
        "bet_type",
        "match_strategy",
        "lay_status",
        "back_bet_status",
        "status",
        "issue_type",
    },
    "free-bets": {
        "bookmaker",
        "offer_type",
        "fixture_type",
        "bet_type",
        "retention_mode",
        "match_strategy",
        "lay_status",
        "back_bet_status",
        "status",
        "issue_type",
    },
    "casino-offers": {"bookmaker", "offer_type", "status", "result", "issue_type"},
    "each-way-extra-places": {
        "mode",
        "bookmaker",
        "place_term_denominator",
        "win_exchange",
        "place_exchange",
        "status",
        "result",
        "issue_type",
    },
    "cash-adjustments": {
        "direction",
        "adjustment_type",
        "affects_investment",
        "affects_cash_snapshot",
        "calculation_state",
        "issue_type",
    },
}
SORTABLE: dict[str, set[str]] = {
    "accounts": set(COLUMNS["accounts"]) - {"actions"},
    "sportsbook-bets": {"date_settled", "bookmaker", "displayed_value", "status"},
    "free-bets": {"date_settled", "bookmaker", "displayed_value", "status"},
    "casino-offers": {"date_settling", "bookmaker", "status", "displayed_value"},
    "each-way-extra-places": set(),
    "cash-adjustments": {
        "adjustment_date",
        "adjustment_type",
        "signed_amount",
        "calculation_state",
    },
}
MODES: dict[str, set[str]] = {
    "accounts": {
        "All",
        "Recent",
        "Active",
        "Not Signed Up",
        "Limited / Gubbed",
        "Bookie",
        "Exchange",
        "Bank",
        "Cash total",
    },
    "sportsbook-bets": {
        "recent",
        "settling-soon",
        "pending-placed",
        "prospecting",
        "underlays",
        "overlays",
    },
    "free-bets": {"recent", "settling-soon", "placed", "available", "underlays", "expiring-soon"},
    "casino-offers": {
        "recent",
        "settling-soon",
        "prospecting",
        "open",
        "wagering",
        "free-spins",
        "cashback",
        "overdue",
    },
    "each-way-extra-places": set(),
    "cash-adjustments": {"recent", "withdrawals", "costs", "investment", "cash-snapshot"},
}
FIXED_FILTER_VALUES: dict[str, dict[str, set[str]]] = {
    "accounts": {
        "type": {"", "Bookie", "Exchange", "Bank"},
        "cashTotal": {"", "yes", "no"},
        "issue": {"", "needs-attention", "all-issues", "not-signed-up", "restricted"},
    },
    "sportsbook-bets": {
        "issue_type": {
            "any",
            "",
            "all-issues",
            "back-unplaced",
            "no-settle-date",
            "outcome-needed",
            "lay-recheck",
        }
    },
    "free-bets": {
        "issue_type": {
            "any",
            "",
            "all-issues",
            "back-unplaced",
            "no-settle-date",
            "outcome-needed",
            "expiry-watch",
            "no-expiry",
        }
    },
    "casino-offers": {
        "issue_type": {
            "any",
            "",
            "all-issues",
            "offer-unplaced",
            "no-settle-date",
            "outcome-needed",
            "final-value-needed",
        }
    },
    "each-way-extra-places": {
        "view": {"all", "open", "settled", "issues"},
        "issue_type": {"any", "", "all-issues", "calculation", "outcome-needed"},
    },
    "cash-adjustments": {"issue_type": {"any", "", "no-account", "no-scope"}},
}


class SaveLedgerView(BaseModel):
    expected_revision: int = Field(ge=0)
    snapshot: dict[str, Any]


def _authority(
    request: Request, ledger: str, profile_id: str | None
) -> tuple[str, str, str, set[str]]:
    identity = validate_runtime_contract(settings)
    isolated = (
        identity.database_classification == "isolated"
        and identity.role in {"candidate", "test"}
        and settings.ledger_views_isolated_enabled
    )
    normal = (
        identity.database_classification == "normal-owner"
        and identity.role == "normal-owner"
        and settings.ledger_views_normal_enabled
    )
    if identity.database_engine != "sqlite" or not (isolated or normal):
        raise HTTPException(503, "Saved ledger views await activation")
    if ledger not in COLUMNS:
        raise HTTPException(404, "Ledger unavailable")
    session = require_request_session(request)
    if session.role != "fund_manager":
        raise HTTPException(403, "Access unavailable")
    viewer = session.email.strip().casefold()
    owned = notification_profile_scope(viewer, active_only=False)
    if profile_id is not None and profile_id not in owned:
        raise HTTPException(404, "Profile unavailable")
    return viewer, "owned" if profile_id is not None else "combined", profile_id or "", owned


def _installed(connection: Any) -> None:
    if (
        connection.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='ledger_view_preferences'"
        ).fetchone()
        is None
    ):
        raise HTTPException(503, "Saved ledger view schema awaits activation")


def _validate_snapshot(ledger: str, scope: str, snapshot: dict[str, Any]) -> dict[str, Any]:
    if (
        set(snapshot) != {"version", "columns", "filters", "sort", "search", "profile_filter"}
        or type(snapshot["version"]) is not int
        or snapshot["version"] != 1
    ):
        raise HTTPException(422, "Unsupported saved view version or fields")
    columns = snapshot["columns"]
    if not isinstance(columns, dict) or set(columns) != {"order", "widths", "hidden"}:
        raise HTTPException(422, "Invalid column layout")
    order, widths, hidden = columns["order"], columns["widths"], columns["hidden"]
    allowed = set(COLUMNS[ledger])
    if (
        not isinstance(order, list)
        or any(not isinstance(key, str) for key in order)
        or len(order) != len(set(order))
        or set(order) != allowed
        or order[-1] != "actions"
    ):
        raise HTTPException(422, "Invalid column order")
    if not isinstance(widths, dict) or any(
        key not in allowed or key == "actions" or type(value) is not int or not 64 <= value <= 2000
        for key, value in widths.items()
    ):
        raise HTTPException(422, "Invalid column widths")
    if (
        not isinstance(hidden, list)
        or any(not isinstance(key, str) for key in hidden)
        or len(hidden) != len(set(hidden))
        or any(key not in HIDEABLE[ledger] for key in hidden)
    ):
        raise HTTPException(422, "Invalid hidden columns")
    filters = snapshot["filters"]
    filter_keys = (FILTERS[ledger] | {"__mode"}) if scope == "owned" else COMBINED_FILTERS[ledger]
    if not isinstance(filters, dict) or any(
        key not in filter_keys or not isinstance(value, str) or len(value) > 128
        for key, value in filters.items()
    ):
        raise HTTPException(422, "Invalid ledger filters")
    if "__mode" in filters and filters["__mode"] not in MODES[ledger]:
        raise HTTPException(422, "Unsupported ledger view mode")
    fixed_values = (
        FIXED_FILTER_VALUES[ledger]
        if scope == "owned"
        else {
            key: choices
            for key, choices in FIXED_FILTER_VALUES[ledger].items()
            if key == "type" and ledger == "accounts"
        }
    )
    if any(value not in fixed_values.get(key, {value}) for key, value in filters.items()):
        raise HTTPException(422, "Unsupported ledger filter value")
    if any(any(ord(character) < 32 for character in value) for value in filters.values()):
        raise HTTPException(422, "Invalid ledger filter text")
    sort = snapshot["sort"]
    sortable = (
        (set(COLUMNS[ledger]) - {"actions"} | {"profile_name"})
        if scope == "combined"
        else SORTABLE[ledger]
    )
    if (
        not isinstance(sort, dict)
        or set(sort) != {"key", "direction"}
        or not isinstance(sort["key"], str)
        or sort["key"] not in (sortable | {""})
        or not isinstance(sort["direction"], str)
        or sort["direction"] not in {"asc", "desc"}
    ):
        raise HTTPException(422, "Invalid ledger sort")
    if not isinstance(snapshot["search"], str) or len(snapshot["search"]) > 256:
        raise HTTPException(422, "Invalid ledger search")
    profile_filter = snapshot["profile_filter"]
    if (
        scope == "owned"
        and profile_filter != ""
        or scope == "combined"
        and (not isinstance(profile_filter, str) or len(profile_filter) > 128)
    ):
        raise HTTPException(422, "Invalid Profile filter")
    return snapshot


@router.get("/{ledger}")
def read_view(
    request: Request, ledger: str, profile_id: str | None = Query(default=None)
) -> dict[str, Any]:
    viewer, scope, profile, owned = _authority(request, ledger, profile_id)
    with connect_read_only() as connection:
        _installed(connection)
        row = connection.execute(
            "SELECT revision,snapshot_json FROM ledger_view_preferences "
            "WHERE viewer_email=? AND scope_kind=? AND profile_id=? AND ledger_key=?",
            (viewer, scope, profile, ledger),
        ).fetchone()
    if row is None:
        return {"revision": 0, "snapshot": None, "unavailable_profile_filter": False}
    snapshot = json.loads(row["snapshot_json"])
    selected = snapshot.get("profile_filter", "")
    return {
        "revision": row["revision"],
        "snapshot": snapshot,
        "unavailable_profile_filter": scope == "combined"
        and selected not in {"", "all"}
        and selected not in owned,
    }


@router.put("/{ledger}")
def save_view(
    request: Request,
    ledger: str,
    payload: SaveLedgerView,
    profile_id: str | None = Query(default=None),
) -> dict[str, Any]:
    viewer, scope, profile, owned = _authority(request, ledger, profile_id)
    snapshot = _validate_snapshot(ledger, scope, payload.snapshot)
    selected = snapshot["profile_filter"]
    if scope == "combined" and selected not in {"", "all"} and selected not in owned:
        raise HTTPException(403, "Saved Profile filter is unavailable")
    encoded = json.dumps(snapshot, sort_keys=True, separators=(",", ":"))
    with connect() as connection:
        _installed(connection)
        connection.commit()
        connection.execute("BEGIN IMMEDIATE")
        row = connection.execute(
            "SELECT revision FROM ledger_view_preferences "
            "WHERE viewer_email=? AND scope_kind=? AND profile_id=? AND ledger_key=?",
            (viewer, scope, profile, ledger),
        ).fetchone()
        current = int(row["revision"]) if row else 0
        if current != payload.expected_revision:
            raise HTTPException(
                409, "Saved view changed in another session. Reload it before saving again."
            )
        revision = current + 1
        now = datetime.now(UTC).isoformat(timespec="microseconds").replace("+00:00", "Z")
        connection.execute(
            "INSERT INTO ledger_view_preferences("
            "viewer_email,scope_kind,profile_id,ledger_key,revision,snapshot_json,updated_at) "
            "VALUES(?,?,?,?,?,?,?) "
            "ON CONFLICT(viewer_email,scope_kind,profile_id,ledger_key) "
            "DO UPDATE SET revision=excluded.revision,"
            "snapshot_json=excluded.snapshot_json,updated_at=excluded.updated_at",
            (viewer, scope, profile, ledger, revision, encoded, now),
        )
    return {"revision": revision, "snapshot": snapshot, "unavailable_profile_filter": False}
