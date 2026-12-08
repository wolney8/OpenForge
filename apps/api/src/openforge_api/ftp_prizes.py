"""Profile-owned evidence for no-stake free-to-play prizes.

Credited cash is a reporting source, never a Cash Adjustment, Account balance,
Free Bet issuance, or fee-base source. The schema is installed offline only.
"""

from __future__ import annotations

import hashlib
import json
from datetime import UTC, date, datetime
from decimal import Decimal, InvalidOperation
from typing import Any, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator

from openforge_api.auth import require_request_session
from openforge_api.db import connect, connect_read_only

router = APIRouter(prefix="/profiles/{profile_id}/ftp-prizes", tags=["ftp-prizes"])

PrizeType = Literal["withdrawable_cash", "free_bet_token", "restricted_bonus", "unknown"]
CreditStatus = Literal["pending", "unverified", "credited", "retracted"]


def _money(value: str | None) -> str | None:
    if value is None or value.strip() == "":
        return None
    try:
        amount = Decimal(value)
    except InvalidOperation as error:
        raise ValueError("Enter a valid amount") from error
    exponent = amount.as_tuple().exponent
    if not amount.is_finite() or amount <= 0 or not isinstance(exponent, int) or exponent < -2:
        raise ValueError("Amount must be positive with at most two decimal places")
    return f"{amount:.2f}"


class RecordPrize(BaseModel):
    model_config = ConfigDict(extra="forbid")

    operation_id: UUID
    bookmaker: str = Field(min_length=1, max_length=120)
    game_round: str = Field(min_length=1, max_length=180)
    score: str = Field(default="", max_length=60)
    prize_type: PrizeType
    amount: str | None = None
    award_date: date
    credit_status: Literal["pending", "unverified"] = "pending"
    note: str = Field(default="", max_length=1000)

    @field_validator("amount")
    @classmethod
    def valid_amount(cls, value: str | None) -> str | None:
        return _money(value)


class ConfirmCredit(BaseModel):
    model_config = ConfigDict(extra="forbid")

    operation_id: UUID
    expected_revision: int = Field(ge=1)
    account_id: str = Field(min_length=1, max_length=100)
    credit_date: date
    credit_evidence_type: Literal["external_transaction", "statement"]
    credit_reference: str = Field(default="", max_length=240)
    note: str = Field(default="", max_length=1000)
    checked_external_evidence: Literal[True]


class CorrectPrize(BaseModel):
    model_config = ConfigDict(extra="forbid")

    operation_id: UUID
    expected_revision: int = Field(ge=1)
    reason: str = Field(min_length=3, max_length=500)
    bookmaker: str = Field(min_length=1, max_length=120)
    game_round: str = Field(min_length=1, max_length=180)
    score: str = Field(default="", max_length=60)
    prize_type: PrizeType
    amount: str | None = None
    award_date: date
    credit_status: Literal["pending", "unverified", "retracted"]
    note: str = Field(default="", max_length=1000)

    @field_validator("amount")
    @classmethod
    def valid_amount(cls, value: str | None) -> str | None:
        return _money(value)


class CorrectCreditedPrize(BaseModel):
    model_config = ConfigDict(extra="forbid")

    operation_id: UUID
    expected_revision: int = Field(ge=2)
    reason: str = Field(min_length=3, max_length=500)
    prize_type: PrizeType
    amount: str
    credit_date: date

    @field_validator("amount")
    @classmethod
    def valid_amount(cls, value: str) -> str:
        parsed = _money(value)
        if parsed is None:
            raise ValueError("Corrected amount must be recorded")
        return parsed

    @field_validator("reason")
    @classmethod
    def valid_reason(cls, value: str) -> str:
        if len(value.strip()) < 3:
            raise ValueError("Enter a reason for the correction")
        return value.strip()


class ReverseCredit(BaseModel):
    model_config = ConfigDict(extra="forbid")

    operation_id: UUID
    expected_revision: int = Field(ge=2)
    amount: str
    reversal_date: date
    account_id: str = Field(min_length=1, max_length=100)
    evidence_type: Literal["external_transaction", "statement"]
    evidence_reference: str = Field(min_length=1, max_length=240)
    reason: str = Field(min_length=3, max_length=500)
    checked_external_evidence: Literal[True]

    @field_validator("amount")
    @classmethod
    def valid_amount(cls, value: str) -> str:
        parsed = _money(value)
        if parsed is None:
            raise ValueError("Clawback amount must be recorded")
        return parsed

    @field_validator("reason", "evidence_reference")
    @classmethod
    def valid_evidence_text(cls, value: str) -> str:
        if len(value.strip()) < 3:
            raise ValueError("Enter the external reference and reason")
        return value.strip()


def _actor(request: Request) -> str:
    session = require_request_session(request)
    if session.role != "fund_manager":
        raise HTTPException(403, "Fund Manager access is required")
    return session.email.strip().casefold()


def _profile(connection: Any, profile_id: str) -> None:
    if (
        connection.execute("SELECT 1 FROM profiles WHERE profile_id=?", (profile_id,)).fetchone()
        is None
    ):
        raise HTTPException(404, "Profile not found")


def _prize(connection: Any, profile_id: str, prize_id: str) -> dict[str, Any]:
    row = connection.execute(
        "SELECT * FROM ftp_prizes WHERE profile_id=? AND prize_id=?", (profile_id, prize_id)
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Prize not found for this Profile")
    return dict(row)


def _payload_hash(payload: BaseModel, operation: str, profile_id: str, prize_id: str) -> str:
    body = {
        "operation": operation,
        "profile_id": profile_id,
        "prize_id": prize_id,
        "payload": payload.model_dump(mode="json", exclude={"operation_id"}),
    }
    return hashlib.sha256(
        json.dumps(body, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


def _retry(connection: Any, operation_id: UUID, payload_hash: str) -> dict[str, Any] | None:
    row = connection.execute(
        "SELECT profile_id, payload_hash, after_json FROM ftp_prize_audit WHERE operation_id=?",
        (str(operation_id),),
    ).fetchone()
    if row is None:
        if connection.execute(
            "SELECT 1 FROM ftp_prize_reversals WHERE operation_id=?",
            (str(operation_id),),
        ).fetchone():
            raise HTTPException(409, "Operation identity already belongs to a clawback")
        return None
    if row["payload_hash"] != payload_hash:
        raise HTTPException(409, "Operation identity was reused with different details")
    return json.loads(str(row["after_json"]))


def _audit(
    connection: Any,
    *,
    profile_id: str,
    prize_id: str,
    operation_id: UUID,
    payload_hash: str,
    operation: str,
    reason: str,
    before: dict[str, Any] | None,
    after: dict[str, Any],
    actor: str,
    now: str,
) -> None:
    connection.execute(
        "INSERT INTO ftp_prize_audit (audit_id,prize_id,profile_id,operation_id,payload_hash,"
        "operation,reason,before_json,after_json,actor,recorded_at,schema_version) "
        "VALUES (?,?,?,?,?,?,?,?,?,?,?,1)",
        (
            str(uuid4()),
            prize_id,
            profile_id,
            str(operation_id),
            payload_hash,
            operation,
            reason,
            json.dumps(before, sort_keys=True) if before else None,
            json.dumps(after, sort_keys=True),
            actor,
            now,
        ),
    )


def _begin(connection: Any) -> None:
    # connect() may already own a transaction after schema compatibility checks.
    # Keep its transaction; a conditional revision UPDATE closes the stale-write race.
    if not connection.in_transaction:
        connection.execute("BEGIN IMMEDIATE")


@router.get("")
def list_prizes(profile_id: str, request: Request) -> list[dict[str, Any]]:
    _actor(request)
    with connect_read_only() as connection:
        _profile(connection, profile_id)
        return list_profile_prizes(connection, profile_id)


def list_profile_prizes(connection: Any, profile_id: str) -> list[dict[str, Any]]:
    return [
        dict(row)
        for row in connection.execute(
            "SELECT * FROM ftp_prizes WHERE profile_id=? ORDER BY award_date DESC, prize_id DESC",
            (profile_id,),
        ).fetchall()
    ]


def list_profile_prize_reversals(connection: Any, profile_id: str) -> list[dict[str, Any]]:
    return [dict(row) for row in connection.execute(
        "SELECT r.*,p.bookmaker,p.game_round FROM ftp_prize_reversals r "
        "JOIN ftp_prizes p ON p.prize_id=r.prize_id AND p.profile_id=r.profile_id "
        "WHERE r.profile_id=? ORDER BY r.reversal_date DESC,r.reversal_id DESC",
        (profile_id,),
    ).fetchall()]


@router.get("/{prize_id}/reversals")
def prize_reversals(profile_id: str, prize_id: str, request: Request) -> list[dict[str, Any]]:
    _actor(request)
    with connect_read_only() as connection:
        _prize(connection, profile_id, prize_id)
        return [row for row in list_profile_prize_reversals(connection, profile_id)
                if row["prize_id"] == prize_id]


@router.get("/{prize_id}")
def get_prize(profile_id: str, prize_id: str, request: Request) -> dict[str, Any]:
    _actor(request)
    with connect_read_only() as connection:
        return _prize(connection, profile_id, prize_id)


@router.get("/{prize_id}/history")
def prize_history(profile_id: str, prize_id: str, request: Request) -> list[dict[str, Any]]:
    _actor(request)
    with connect_read_only() as connection:
        _prize(connection, profile_id, prize_id)
        return [
            dict(row)
            for row in connection.execute(
                "SELECT * FROM ftp_prize_audit WHERE profile_id=? AND prize_id=? "
                "ORDER BY recorded_at, audit_id",
                (profile_id, prize_id),
            ).fetchall()
        ]


@router.post("", status_code=201)
def record_prize(profile_id: str, payload: RecordPrize, request: Request) -> dict[str, Any]:
    actor = _actor(request)
    prize_id = str(uuid4())
    digest = _payload_hash(payload, "record", profile_id, "")
    now = datetime.now(UTC).isoformat(timespec="microseconds")
    with connect() as connection:
        _begin(connection)
        _profile(connection, profile_id)
        previous = _retry(connection, payload.operation_id, digest)
        if previous is not None:
            if previous["profile_id"] != profile_id:
                raise HTTPException(409, "Operation belongs to another Profile")
            return previous
        connection.execute(
            "INSERT INTO ftp_prizes (prize_id,profile_id,bookmaker,game_round,score,prize_type,"
            "amount,award_date,credit_status,note,created_at,updated_at) "
            "VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                prize_id,
                profile_id,
                payload.bookmaker.strip(),
                payload.game_round.strip(),
                payload.score.strip(),
                payload.prize_type,
                payload.amount,
                payload.award_date.isoformat(),
                payload.credit_status,
                payload.note.strip(),
                now,
                now,
            ),
        )
        after = _prize(connection, profile_id, prize_id)
        _audit(
            connection,
            profile_id=profile_id,
            prize_id=prize_id,
            operation_id=payload.operation_id,
            payload_hash=digest,
            operation="record",
            reason="",
            before=None,
            after=after,
            actor=actor,
            now=now,
        )
        return after


@router.post("/{prize_id}/confirm-credit")
def confirm_credit(
    profile_id: str, prize_id: str, payload: ConfirmCredit, request: Request
) -> dict[str, Any]:
    actor = _actor(request)
    digest = _payload_hash(payload, "confirm_credit", profile_id, prize_id)
    now = datetime.now(UTC).isoformat(timespec="microseconds")
    with connect() as connection:
        _begin(connection)
        before = _prize(connection, profile_id, prize_id)
        retry = _retry(connection, payload.operation_id, digest)
        if retry is not None:
            return retry
        if before["revision"] != payload.expected_revision:
            raise HTTPException(409, "Prize changed. Refresh and review before retrying.")
        if before["credit_status"] == "credited":
            raise HTTPException(409, "Prize was already credited")
        if (
            before["credit_status"] == "retracted"
            or before["prize_type"] != "withdrawable_cash"
            or not before["amount"]
        ):
            raise HTTPException(422, "Only a recorded withdrawable-cash amount can be confirmed")
        account = connection.execute(
            "SELECT account_id,account,type FROM accounts WHERE profile_id=? AND account_id=?",
            (profile_id, payload.account_id),
        ).fetchone()
        if account is None:
            raise HTTPException(422, "Select an Account in the winning Profile")
        if str(account["type"]).casefold() not in {"bookie", "bookmaker"}:
            raise HTTPException(422, "Select the credited bookmaker Account")
        if (
            str(account["account"]).strip().casefold()
            != str(before["bookmaker"]).strip().casefold()
        ):
            raise HTTPException(422, "Credited Account must match the winning bookmaker")
        updated = connection.execute(
            "UPDATE ftp_prizes SET credit_status='credited',credit_date=?,account_id=?,"
            "credit_evidence_type=?,credit_reference=?,note=?,revision=revision+1,updated_at=? "
            "WHERE profile_id=? AND prize_id=? AND revision=?",
            (
                payload.credit_date.isoformat(),
                payload.account_id,
                payload.credit_evidence_type,
                payload.credit_reference.strip(),
                payload.note.strip() or before["note"],
                now,
                profile_id,
                prize_id,
                payload.expected_revision,
            ),
        )
        if updated.rowcount != 1:
            raise HTTPException(409, "Prize changed. Refresh and review before retrying.")
        after = _prize(connection, profile_id, prize_id)
        _audit(
            connection,
            profile_id=profile_id,
            prize_id=prize_id,
            operation_id=payload.operation_id,
            payload_hash=digest,
            operation="confirm_credit",
            reason="External credit checked by operator",
            before=before,
            after=after,
            actor=actor,
            now=now,
        )
        return after


@router.post("/{prize_id}/correct")
def correct_prize(
    profile_id: str, prize_id: str, payload: CorrectPrize, request: Request
) -> dict[str, Any]:
    actor = _actor(request)
    operation = "retract" if payload.credit_status == "retracted" else "correct"
    digest = _payload_hash(payload, operation, profile_id, prize_id)
    now = datetime.now(UTC).isoformat(timespec="microseconds")
    with connect() as connection:
        _begin(connection)
        before = _prize(connection, profile_id, prize_id)
        retry = _retry(connection, payload.operation_id, digest)
        if retry is not None:
            return retry
        if before["revision"] != payload.expected_revision:
            raise HTTPException(409, "Prize changed. Refresh and review before retrying.")
        if before["credit_status"] == "credited":
            raise HTTPException(
                409, "Credited-prize correction needs an approved historical reporting rule"
            )
        if before["credit_status"] == "retracted":
            raise HTTPException(409, "Retracted evidence cannot be changed")
        updated = connection.execute(
            "UPDATE ftp_prizes SET bookmaker=?,game_round=?,score=?,prize_type=?,amount=?,"
            "award_date=?,credit_status=?,note=?,revision=revision+1,updated_at=? "
            "WHERE profile_id=? AND prize_id=? AND revision=?",
            (
                payload.bookmaker.strip(),
                payload.game_round.strip(),
                payload.score.strip(),
                payload.prize_type,
                payload.amount,
                payload.award_date.isoformat(),
                payload.credit_status,
                payload.note.strip(),
                now,
                profile_id,
                prize_id,
                payload.expected_revision,
            ),
        )
        if updated.rowcount != 1:
            raise HTTPException(409, "Prize changed. Refresh and review before retrying.")
        after = _prize(connection, profile_id, prize_id)
        _audit(
            connection,
            profile_id=profile_id,
            prize_id=prize_id,
            operation_id=payload.operation_id,
            payload_hash=digest,
            operation=operation,
            reason=payload.reason.strip(),
            before=before,
            after=after,
            actor=actor,
            now=now,
        )
        return after


@router.post("/{prize_id}/correct-credited")
def correct_credited_prize(
    profile_id: str, prize_id: str, payload: CorrectCreditedPrize, request: Request
) -> dict[str, Any]:
    """Correct mistaken original evidence; retain the prior snapshot in audit."""
    actor = _actor(request)
    digest = _payload_hash(payload, "correct_credited", profile_id, prize_id)
    now = datetime.now(UTC).isoformat(timespec="microseconds")
    with connect() as connection:
        _begin(connection)
        before = _prize(connection, profile_id, prize_id)
        retry = _retry(connection, payload.operation_id, digest)
        if retry is not None:
            return retry
        if before["revision"] != payload.expected_revision:
            raise HTTPException(409, "Prize changed. Refresh and review before retrying.")
        if before["credit_status"] != "credited":
            raise HTTPException(409, "Only credited evidence uses this correction path")
        reversal = connection.execute(
            "SELECT 1 FROM ftp_prize_reversals WHERE prize_id=?", (prize_id,)
        ).fetchone()
        if reversal is not None:
            raise HTTPException(409, "A reversed credit needs separate review before correction")
        cash = payload.prize_type == "withdrawable_cash"
        updated = connection.execute(
            "UPDATE ftp_prizes SET prize_type=?,amount=?,credit_status=?,credit_date=?,"
            "account_id=?,credit_evidence_type=?,credit_reference=?,revision=revision+1,"
            "updated_at=? "
            "WHERE profile_id=? AND prize_id=? AND revision=?",
            (
                payload.prize_type, payload.amount,
                "credited" if cash else "unverified",
                payload.credit_date.isoformat() if cash else None,
                before["account_id"] if cash else None,
                before["credit_evidence_type"] if cash else None,
                before["credit_reference"] if cash else "",
                now, profile_id, prize_id, payload.expected_revision,
            ),
        )
        if updated.rowcount != 1:
            raise HTTPException(409, "Prize changed. Refresh and review before retrying.")
        after = _prize(connection, profile_id, prize_id)
        _audit(connection, profile_id=profile_id, prize_id=prize_id,
               operation_id=payload.operation_id, payload_hash=digest,
               operation="correct", reason=payload.reason.strip(), before=before,
               after=after, actor=actor, now=now)
        return after


@router.post("/{prize_id}/reverse-credit", status_code=201)
def reverse_credit(
    profile_id: str, prize_id: str, payload: ReverseCredit, request: Request
) -> dict[str, Any]:
    """Record an actual full cash clawback in its own verified period."""
    actor = _actor(request)
    digest = _payload_hash(payload, "reverse_credit", profile_id, prize_id)
    now = datetime.now(UTC).isoformat(timespec="microseconds")
    with connect() as connection:
        _begin(connection)
        before = _prize(connection, profile_id, prize_id)
        prior = connection.execute(
            "SELECT * FROM ftp_prize_reversals WHERE operation_id=?", (str(payload.operation_id),)
        ).fetchone()
        if prior is not None:
            if prior["payload_hash"] != digest or prior["profile_id"] != profile_id:
                raise HTTPException(409, "Operation identity was reused with different details")
            return dict(prior)
        if connection.execute(
            "SELECT 1 FROM ftp_prize_audit WHERE operation_id=?",
            (str(payload.operation_id),),
        ).fetchone():
            raise HTTPException(409, "Operation identity already belongs to prize history")
        if before["revision"] != payload.expected_revision:
            raise HTTPException(409, "Prize changed. Refresh and review before retrying.")
        if before["credit_status"] != "credited" or before["prize_type"] != "withdrawable_cash":
            raise HTTPException(409, "Only verified credited cash can be reversed")
        if connection.execute(
            "SELECT 1 FROM ftp_prize_reversals WHERE prize_id=?", (prize_id,)
        ).fetchone():
            raise HTTPException(409, "This credited prize already has a clawback")
        if payload.amount != before["amount"]:
            raise HTTPException(422, "This workflow records the full verified clawback amount")
        if payload.account_id != before["account_id"]:
            raise HTTPException(422, "Clawback Account must match the credited Account")
        if payload.reversal_date.isoformat() < str(before["credit_date"]):
            raise HTTPException(422, "Verified reversal date cannot precede the credit")
        updated = connection.execute(
            "UPDATE ftp_prizes SET revision=revision+1,updated_at=? "
            "WHERE profile_id=? AND prize_id=? AND revision=?",
            (now, profile_id, prize_id, payload.expected_revision),
        )
        if updated.rowcount != 1:
            raise HTTPException(409, "Prize changed. Refresh and review before retrying.")
        reversal_id = str(uuid4())
        connection.execute(
            "INSERT INTO ftp_prize_reversals "
            "(reversal_id,prize_id,profile_id,operation_id,payload_hash,amount,reversal_date,"
            "account_id,evidence_type,evidence_reference,reason,actor,recorded_at) "
            "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (reversal_id, prize_id, profile_id, str(payload.operation_id), digest,
             payload.amount, payload.reversal_date.isoformat(), payload.account_id,
             payload.evidence_type, payload.evidence_reference.strip(), payload.reason.strip(),
             actor, now),
        )
        return dict(connection.execute(
            "SELECT * FROM ftp_prize_reversals WHERE reversal_id=?", (reversal_id,)
        ).fetchone())
