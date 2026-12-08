"""Disposable FTP prize authority, migration, audit and reporting source checks."""

from __future__ import annotations

import sqlite3
from datetime import date
from hashlib import sha256
from uuid import uuid4

import pytest
from test_calculator_conversions import authenticated_client, configure_temp_database

from openforge_api.config import settings
from openforge_api.db import connect
from openforge_api.fee_base_reporting import build_monthly_settled_fee_base
from openforge_api.ftp_prize_migration import apply_to_disposable_database, inspect
from openforge_api.ftp_prizes import router
from openforge_api.main import app

if not any(
    getattr(route, "path", "") == "/profiles/{profile_id}/ftp-prizes" for route in app.routes
):
    app.include_router(router)


@pytest.fixture(autouse=True)
def preserve_flag():
    original = settings.ftp_prizes_isolated_enabled
    yield
    settings.ftp_prizes_isolated_enabled = original


def prepare(tmp_path):
    configure_temp_database(tmp_path)
    with connect() as connection:
        connection.commit()
    before = None
    with sqlite3.connect(settings.database_path) as connection:
        before = {
            table: connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in ("profiles", "accounts", "sportsbook_bets", "cash_adjustments")
        }
        assert not inspect(connection)["installed"]
    assert apply_to_disposable_database(settings.database_path) == {
        "installed": True,
        "prizes": 0,
        "audit": 0,
        "reversals": 0,
    }
    with sqlite3.connect(settings.database_path) as connection:
        assert connection.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert connection.execute("PRAGMA foreign_key_check").fetchall() == []
        assert before == {
            table: connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in before
        }
    settings.ftp_prizes_isolated_enabled = True
    client = authenticated_client()
    for profile_id in ("profile-demo-001", "profile-demo-002"):
        result = client.post(
            f"/profiles/{profile_id}/accounts",
            json={
                "account": "Bookmaker A",
                "type": "Bookie",
                "status": "Active",
                "lifecycle_status": "Active",
                "channel": "Online",
                "restrictions": [],
            },
        )
        assert result.status_code == 201, result.text
        if profile_id == "profile-demo-001":
            account_id = result.json()["account_id"]
    return client, account_id


def prize_payload(**changes):
    return {
        "operation_id": str(uuid4()),
        "bookmaker": "Bookmaker A",
        "game_round": "Fictional football quiz — round 1",
        "score": "6/6",
        "prize_type": "withdrawable_cash",
        "amount": "45.00",
        "award_date": "2026-12-01",
        "credit_status": "pending",
        "note": "No stake; award notice is not credit proof",
        **changes,
    }


def test_disposable_migration_backup_and_rollback_rehearsal(tmp_path):
    configure_temp_database(tmp_path)
    with connect() as connection:
        connection.commit()
    backup_path = tmp_path / "synthetic-before-ftp.sqlite3"
    with sqlite3.connect(settings.database_path) as source, sqlite3.connect(backup_path) as backup:
        source.backup(backup)
    digest = sha256(backup_path.read_bytes()).hexdigest()
    with sqlite3.connect(backup_path) as backup:
        baseline = backup.execute("SELECT COUNT(*) FROM profiles").fetchone()[0]
        assert backup.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert backup.execute("PRAGMA foreign_key_check").fetchall() == []
        assert inspect(backup)["installed"] is False
    assert apply_to_disposable_database(settings.database_path)["installed"] is True
    with sqlite3.connect(settings.database_path) as migrated:
        assert migrated.execute("SELECT COUNT(*) FROM profiles").fetchone()[0] == baseline
        assert migrated.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert migrated.execute("PRAGMA foreign_key_check").fetchall() == []
    assert sha256(backup_path.read_bytes()).hexdigest() == digest
    with sqlite3.connect(backup_path) as recovered:
        assert inspect(recovered)["installed"] is False
        assert recovered.execute("SELECT COUNT(*) FROM profiles").fetchone()[0] == baseline


def test_cash_prize_credit_is_once_profile_owned_and_audited(tmp_path):
    client, account_id = prepare(tmp_path)
    base = "/profiles/profile-demo-001/ftp-prizes"
    payload = prize_payload()
    created = client.post(base, json=payload)
    assert created.status_code == 201, created.text
    row = created.json()
    prize_id = row["prize_id"]
    assert row["credit_date"] is None and row["credit_status"] == "pending"
    assert client.post(base, json=payload).json()["prize_id"] == prize_id
    assert client.get(f"/profiles/profile-demo-002/ftp-prizes/{prize_id}").status_code == 404
    assert client.post(base, json={**payload, "amount": "46.00"}).status_code == 409

    url = f"{base}/{prize_id}/confirm-credit"
    confirmation = {
        "operation_id": str(uuid4()),
        "expected_revision": 1,
        "account_id": account_id,
        "credit_date": "2026-12-03",
        "credit_evidence_type": "statement",
        "credit_reference": "SYNTHETIC-STMT-001",
        "checked_external_evidence": True,
    }
    assert (
        client.post(url, json={**confirmation, "checked_external_evidence": False}).status_code
        == 422
    )
    foreign_account = client.get("/profiles/profile-demo-002/accounts").json()[0]["account_id"]
    assert client.post(url, json={**confirmation, "account_id": foreign_account}).status_code == 422
    saved = client.post(url, json=confirmation)
    assert saved.status_code == 200, saved.text
    assert saved.json()["credit_status"] == "credited"
    assert saved.json()["credit_date"] == "2026-12-03"
    assert saved.json()["revision"] == 2
    assert client.post(url, json=confirmation).json()["revision"] == 2
    assert client.post(url, json={**confirmation, "operation_id": str(uuid4())}).status_code == 409
    assert client.get(f"{base}/{prize_id}").json()["amount"] == "45.00"
    assert [entry["operation"] for entry in client.get(f"{base}/{prize_id}/history").json()] == [
        "record",
        "confirm_credit",
    ]
    assert (
        client.post(
            f"{base}/{prize_id}/correct",
            json={
                "operation_id": str(uuid4()),
                "expected_revision": 2,
                "reason": "Incorrect amount",
                "bookmaker": "Bookmaker A",
                "game_round": "Fictional football quiz — round 1",
                "score": "6/6",
                "prize_type": "withdrawable_cash",
                "amount": "40.00",
                "award_date": "2026-12-01",
                "credit_status": "pending",
            },
        ).status_code
        == 409
    )

    summary = client.get("/profiles/profile-demo-001/tracker-summary-sources")
    assert summary.status_code == 200, summary.text
    assert [
        (item["prize_id"], item["amount"], item["credit_date"])
        for item in summary.json()["ftp_prizes"]
    ] == [(prize_id, "45.00", "2026-12-03")]
    other = client.get("/profiles/profile-demo-002/tracker-summary-sources")
    assert other.json()["ftp_prizes"] == []
    with connect() as connection:
        assert connection.execute("SELECT COUNT(*) FROM cash_adjustments").fetchone()[0] == 0
        assert connection.execute(
            "SELECT current_balance FROM accounts WHERE account_id=?", (account_id,)
        ).fetchone()[0] in (None, "")
    fee = build_monthly_settled_fee_base(
        "profile-demo-001", period_start=date(2026, 12, 1), period_end=date(2026, 12, 31)
    )
    assert fee.eligible_period_profit == 0
    assert prize_id not in fee.included_record_ids


def test_credited_fact_correction_and_later_verified_clawback_are_distinct(tmp_path):
    client, account_id = prepare(tmp_path)
    base = "/profiles/profile-demo-001/ftp-prizes"
    created = client.post(base, json=prize_payload()).json()
    prize_id = created["prize_id"]
    assert (client.get("/profiles/profile-demo-001/tracker-summary-sources")
            .json()["ftp_prizes"][0]["credit_status"]) == "pending"
    credit = client.post(f"{base}/{prize_id}/confirm-credit", json={
        "operation_id": str(uuid4()), "expected_revision": 1, "account_id": account_id,
        "credit_date": "2026-11-23", "credit_evidence_type": "statement",
        "credit_reference": "SYNTHETIC-CREDIT-001", "checked_external_evidence": True,
    })
    assert credit.status_code == 200, credit.text
    correction = {"operation_id": str(uuid4()), "expected_revision": 2,
        "reason": "Original fictional statement showed 40, not 45",
        "amount": "40.00", "credit_date": "2026-11-23", "prize_type": "withdrawable_cash"}
    changed = client.post(f"{base}/{prize_id}/correct-credited", json=correction)
    assert changed.status_code == 200, changed.text
    assert changed.json()["amount"] == "40.00"
    retry = client.post(f"{base}/{prize_id}/correct-credited", json=correction)
    assert retry.json()["revision"] == 3
    reversal = {"operation_id": str(uuid4()), "expected_revision": 3,
        "amount": "40.00", "reversal_date": "2026-12-08", "account_id": account_id,
        "evidence_type": "statement", "evidence_reference": "SYNTHETIC-REVERSAL-001",
        "reason": "Bookmaker clawed back the credited prize", "checked_external_evidence": True}
    assert client.post(f"{base}/{prize_id}/reverse-credit", json={**reversal,
        "checked_external_evidence": False}).status_code == 422
    reversed_response = client.post(f"{base}/{prize_id}/reverse-credit", json=reversal)
    assert reversed_response.status_code == 201, reversed_response.text
    assert reversed_response.json()["amount"] == "40.00"
    retry = client.post(f"{base}/{prize_id}/reverse-credit", json=reversal)
    assert retry.json()["reversal_id"] == reversed_response.json()["reversal_id"]
    assert client.post(f"{base}/{prize_id}/reverse-credit", json={**reversal,
        "operation_id": str(uuid4())}).status_code == 409
    snapshot = client.get("/profiles/profile-demo-001/tracker-summary-sources").json()
    assert snapshot["ftp_prizes"][0]["amount"] == "40.00"
    assert snapshot["ftp_prize_reversals"][0]["reversal_date"] == "2026-12-08"
    foreign = client.get(f"/profiles/profile-demo-002/ftp-prizes/{prize_id}/reversals")
    assert foreign.status_code == 404
    history = client.get(f"{base}/{prize_id}/history").json()
    assert [item["operation"] for item in history] == ["record", "confirm_credit", "correct"]
    assert __import__("json").loads(history[-1]["before_json"])["amount"] == "45.00"
    with connect() as connection:
        assert connection.execute("SELECT COUNT(*) FROM cash_adjustments").fetchone()[0] == 0
        balance = connection.execute(
            "SELECT current_balance FROM accounts WHERE account_id=?", (account_id,)
        ).fetchone()[0]
        assert balance in (None, "")
    for start, end in ((date(2026, 11, 1), date(2026, 11, 30)),
                       (date(2026, 12, 1), date(2026, 12, 31))):
        fee = build_monthly_settled_fee_base("profile-demo-001", period_start=start, period_end=end)
        assert fee.eligible_period_profit == 0
        assert prize_id not in fee.included_record_ids


def test_offline_reversal_upgrade_preserves_existing_prize_evidence(tmp_path):
    from openforge_api.ftp_prize_migration import (
        BASE_SCHEMA,
        apply_reversal_to_disposable_database,
    )

    configure_temp_database(tmp_path)
    with connect() as connection:
        connection.commit()
    with sqlite3.connect(settings.database_path) as connection:
        connection.executescript(BASE_SCHEMA)
        connection.execute(
            "INSERT INTO ftp_prizes (prize_id,profile_id,bookmaker,game_round,score,prize_type,"
            "amount,award_date,credit_status,note,created_at,updated_at) VALUES "
            "('PRIZE-OLD','profile-demo-001','Bookmaker A','Synthetic round','',"
            "'withdrawable_cash',"
            "'45.00','2026-11-20','pending','','2026-11-20T12:00:00Z','2026-11-20T12:00:00Z')"
        )
        connection.commit()
    result = apply_reversal_to_disposable_database(settings.database_path)
    assert result == {"installed": True, "prizes": 1, "audit": 0, "reversals": 0}
    with sqlite3.connect(settings.database_path) as connection:
        amount = connection.execute(
            "SELECT amount FROM ftp_prizes WHERE prize_id='PRIZE-OLD'"
        ).fetchone()[0]
        assert amount == "45.00"
        assert connection.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert connection.execute("PRAGMA foreign_key_check").fetchall() == []


def test_credited_date_and_classification_correction_remove_old_credit_evidence(tmp_path):
    client, account_id = prepare(tmp_path)
    base = "/profiles/profile-demo-001/ftp-prizes"
    prize_id = client.post(base, json=prize_payload()).json()["prize_id"]
    credited = client.post(f"{base}/{prize_id}/confirm-credit", json={
        "operation_id": str(uuid4()), "expected_revision": 1, "account_id": account_id,
        "credit_date": "2026-11-23", "credit_evidence_type": "statement",
        "checked_external_evidence": True,
    })
    assert credited.status_code == 200, credited.text
    changed_date = client.post(f"{base}/{prize_id}/correct-credited", json={
        "operation_id": str(uuid4()), "expected_revision": 2,
        "reason": "Statement line was credited the following day",
        "prize_type": "withdrawable_cash",
        "amount": "45.00", "credit_date": "2026-11-24",
    })
    assert changed_date.status_code == 200, changed_date.text
    assert changed_date.json()["credit_date"] == "2026-11-24"
    changed_type = client.post(f"{base}/{prize_id}/correct-credited", json={
        "operation_id": str(uuid4()), "expected_revision": 3,
        "reason": "Statement actually described a restricted bonus",
        "prize_type": "restricted_bonus",
        "amount": "45.00", "credit_date": "2026-11-24",
    })
    assert changed_type.status_code == 200, changed_type.text
    assert changed_type.json()["credit_status"] == "unverified"
    assert changed_type.json()["credit_date"] is None
    assert changed_type.json()["account_id"] is None
    assert client.get(f"{base}/{prize_id}/reversals").json() == []


@pytest.mark.parametrize(
    "prize_type", ["withdrawable_cash", "free_bet_token", "restricted_bonus", "unknown"]
)
def test_uncredited_prizes_are_evidence_and_retraction_is_reasoned(tmp_path, prize_type):
    client, _account_id = prepare(tmp_path)
    base = "/profiles/profile-demo-001/ftp-prizes"
    initial = prize_payload(prize_type=prize_type)
    created = client.post(base, json=initial)
    assert created.status_code == 201, created.text
    row = created.json()
    correction = {
        **prize_payload(operation_id=str(uuid4()), amount="44.00"),
        "expected_revision": 1,
        "reason": "Corrected award notice",
        "credit_status": "unverified",
    }
    updated = client.post(f"{base}/{row['prize_id']}/correct", json=correction)
    assert updated.status_code == 200, updated.text
    assert updated.json()["amount"] == "44.00"
    original_retry = client.post(base, json=initial)
    assert original_retry.status_code == 201
    assert original_retry.json()["revision"] == 1
    assert original_retry.json()["amount"] == "45.00"
    assert (
        client.post(
            f"{base}/{row['prize_id']}/correct", json={**correction, "operation_id": str(uuid4())}
        ).status_code
        == 409
    )
    retracted = client.post(
        f"{base}/{row['prize_id']}/correct",
        json={
            **correction,
            "operation_id": str(uuid4()),
            "expected_revision": 2,
            "credit_status": "retracted",
            "reason": "Duplicate evidence",
        },
    )
    assert retracted.status_code == 200, retracted.text
    assert [
        item["operation"] for item in client.get(f"{base}/{row['prize_id']}/history").json()
    ] == ["record", "correct", "retract"]


def test_portable_round_trip_preserves_prize_credit_and_audit_links(tmp_path):
    from test_profile_portable_export import configure_database
    from test_profile_portable_restore import portable_payload

    from openforge_api.profile_portable_export import build_profile_portable_export
    from openforge_api.profile_portable_restore import (
        analyse_portable_restore,
        execute_portable_restore,
    )

    configure_database(tmp_path)
    with connect() as connection:
        connection.execute(
            "INSERT INTO profiles (profile_id,display_name,profile_code,status,tracking_start_date,"
            "management_fee_percent,investment_fee_percent,current_cash_snapshot) "
            "VALUES ('profile-portable-test','Synthetic FTP Profile','FTP-SOURCE-001','Active',"
            "'2026-01-01','0','0','0')"
        )
        connection.execute(
            "INSERT INTO accounts (account_id,profile_id,account,type,status,lifecycle_status,"
            "current_balance,pending_withdrawal_amount,channel,access_channels_json,"
            "restrictions_json,last_balance_update,group_name,platform,created_at,updated_at) "
            "VALUES ('ACCOUNT-A','profile-portable-test','Bookmaker A','Bookie','Active',"
            "'Active','0','0','Online','[\"Online\"]','[]','2026-12-01T10:00:00Z','','web','2026-12-01T10:00:00Z','2026-12-01T10:00:00Z')"
        )
        connection.execute(
            "INSERT INTO profile_tracker_settings (profile_id,active_date_preset,custom_start_date,"
            "custom_end_date,created_at,updated_at) VALUES "
            "('profile-portable-test','All Dates','','',"
            "'2026-12-01T10:00:00Z','2026-12-01T10:00:00Z')"
        )
        connection.execute(
            "INSERT INTO profile_onboarding_settings (profile_id,created_at,updated_at) VALUES "
            "('profile-portable-test','2026-12-01T10:00:00Z','2026-12-01T10:00:00Z')"
        )
        connection.commit()
    apply_to_disposable_database(settings.database_path)
    settings.ftp_prizes_isolated_enabled = True
    with connect() as connection:
        connection.execute(
            "INSERT INTO ftp_prizes (prize_id,profile_id,bookmaker,game_round,score,prize_type,"
            "amount,award_date,credit_status,credit_date,account_id,credit_evidence_type,"
            "credit_reference,note,revision,created_at,updated_at) VALUES "
            "('FTP-001','profile-portable-test','Bookmaker A','Football quiz — round 1','6/6',"
            "'withdrawable_cash','45.00','2026-12-01','credited','2026-12-03','ACCOUNT-A',"
            "'statement','SYNTHETIC-STMT-001','No stake',2,"
            "'2026-12-01T10:00:00Z','2026-12-03T12:00:00Z')"
        )
        row = dict(
            connection.execute("SELECT * FROM ftp_prizes WHERE prize_id='FTP-001'").fetchone()
        )
        connection.execute(
            "INSERT INTO ftp_prize_audit (audit_id,prize_id,profile_id,operation_id,payload_hash,"
            "operation,reason,before_json,after_json,actor,recorded_at) "
            "VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (
                "FTP-AUDIT-001",
                "FTP-001",
                "profile-portable-test",
                "FTP-OP-001",
                "synthetic-hash",
                "confirm_credit",
                "External statement checked",
                None,
                __import__("json").dumps(row),
                "owner@example.invalid",
                "2026-12-03T12:00:00Z",
            ),
        )
        connection.execute(
            "UPDATE ftp_prizes SET amount='40.00',revision=3,updated_at='2026-12-04T12:00:00Z' "
            "WHERE prize_id='FTP-001'"
        )
        corrected = dict(connection.execute(
            "SELECT * FROM ftp_prizes WHERE prize_id='FTP-001'"
        ).fetchone())
        connection.execute(
            "INSERT INTO ftp_prize_audit (audit_id,prize_id,profile_id,operation_id,payload_hash,"
            "operation,reason,before_json,after_json,actor,recorded_at) "
            "VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            ("FTP-AUDIT-002", "FTP-001", "profile-portable-test", "FTP-OP-002",
             "synthetic-correction-hash", "correct", "Original statement showed forty",
             __import__("json").dumps(row), __import__("json").dumps(corrected),
             "owner@example.invalid", "2026-12-04T12:00:00Z"),
        )
        connection.execute(
            "INSERT INTO ftp_prize_reversals (reversal_id,prize_id,profile_id,operation_id,"
            "payload_hash,amount,reversal_date,account_id,evidence_type,evidence_reference,"
            "reason,actor,recorded_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            ("FTP-REV-001", "FTP-001", "profile-portable-test", "FTP-OP-REV-001",
             "synthetic-reversal-hash", "40.00", "2026-12-08", "ACCOUNT-A", "statement",
             "SYNTHETIC-REV-001", "Synthetic later clawback", "owner@example.invalid",
             "2026-12-08T12:00:00Z"),
        )
    export = build_profile_portable_export("profile-portable-test")
    assert export.format_version == "profile-portable-export-v4"
    analysis = analyse_portable_restore(
        payload=portable_payload(export.content, profile_code="FTP-RESTORED-001"),
        owner_email="owner@example.invalid",
    )
    assert analysis["status"] == "READY", analysis
    restored = execute_portable_restore(
        restore_run_id=analysis["restore_run_id"],
        owner_email="owner@example.invalid",
        actor_email="owner@example.invalid",
    )
    assert restored["status"] == "COMPLETE", restored
    assert restored["attempts"][0]["parity"]["status"] == "PASS"
    with connect() as connection:
        prize = dict(
            connection.execute(
                "SELECT * FROM ftp_prizes WHERE profile_id=?", (restored["target_profile_id"],)
            ).fetchone()
        )
        audits = [dict(item) for item in connection.execute(
            "SELECT * FROM ftp_prize_audit WHERE profile_id=? ORDER BY recorded_at",
            (restored["target_profile_id"],),
        ).fetchall()]
        reversal = dict(connection.execute(
            "SELECT * FROM ftp_prize_reversals WHERE profile_id=?",
            (restored["target_profile_id"],),
        ).fetchone())
    assert prize["amount"] == "40.00" and prize["credit_date"] == "2026-12-03"
    assert prize["account_id"] != "ACCOUNT-A"
    assert len(audits) == 2
    assert all(audit["prize_id"] == prize["prize_id"] for audit in audits)
    assert __import__("json").loads(audits[0]["after_json"])["account_id"] == prize["account_id"]
    assert __import__("json").loads(audits[1]["before_json"])["amount"] == "45.00"
    assert __import__("json").loads(audits[1]["after_json"])["amount"] == "40.00"
    assert reversal["prize_id"] == prize["prize_id"]
    assert reversal["account_id"] == prize["account_id"]
    assert reversal["amount"] == "40.00" and reversal["reversal_date"] == "2026-12-08"

    # A pre-feature backup has no prize history; restore stays compatible and
    # absence must not be interpreted as evidence that no award ever existed.
    settings.ftp_prizes_isolated_enabled = False
    legacy_export = build_profile_portable_export("profile-portable-test")
    assert legacy_export.format_version == "profile-portable-export-v2"
    settings.ftp_prizes_isolated_enabled = True
    older = analyse_portable_restore(
        payload=portable_payload(legacy_export.content, profile_code="FTP-OLDER-001"),
        owner_email="owner@example.invalid",
    )
    assert older["status"] == "READY", older
    older_result = execute_portable_restore(
        restore_run_id=older["restore_run_id"],
        owner_email="owner@example.invalid",
        actor_email="owner@example.invalid",
    )
    assert older_result["status"] == "COMPLETE", older_result
    with connect() as connection:
        assert (
            connection.execute(
                "SELECT COUNT(*) FROM ftp_prizes WHERE profile_id=?",
                (older_result["target_profile_id"],),
            ).fetchone()[0]
            == 0
        )
