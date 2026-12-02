"""Synthetic Account money edits keep exact field evidence in the existing audit."""

import base64
import json

from test_calculator_conversions import authenticated_client, configure_temp_database
from test_profile_portable_export import workbook_rows

from openforge_api.db import connect
from openforge_api.profile_portable_export import build_profile_portable_export
from openforge_api.profile_portable_restore import (
    PortableRestoreAnalysisPayload,
    analyse_portable_restore,
    execute_portable_restore,
)


def test_account_money_audit_distinguishes_current_pending_and_unchanged(tmp_path):
    configure_temp_database(tmp_path)
    client = authenticated_client()
    created = client.post(
        "/profiles/onboarding",
        json={
            "profile_relationship": "Personal",
            "display_name": "Synthetic audit Profile",
            "profile_code": "AUDIT-001",
            "setup_path": "import",
            "tracking_start_date": "2026-09-01",
            "management_fee_percent": "0",
            "investment_fee_percent": "0",
            "enabled_modules": ["sportsbook-bets", "free-bets", "cash-adjustments"],
            "accounts": [],
            "quick_actions": [],
        },
    )
    assert created.status_code == 201, created.text
    profile = created.json()["profile"]["profile_id"]
    response = client.post(
        f"/profiles/{profile}/accounts",
        json={
            "account": "Bookmaker A",
            "type": "Bookie",
            "status": "Active",
            "lifecycle_status": "Active",
            "channel": "Online",
            "current_balance": "10.00",
            "pending_withdrawal_amount": "",
        },
    )
    assert response.status_code == 201, response.text
    account = response.json()
    url = f"/profiles/{profile}/accounts/{account['account_id']}"

    def save(row, **changes):
        result = client.put(url, json={**row, **changes, "expected_updated_at": row["updated_at"]})
        assert result.status_code == 200, result.text
        return result.json()

    def latest():
        result = client.get(url + "/history")
        assert result.status_code == 200, result.text
        return result.json()[0]

    pending = save(account, pending_withdrawal_amount="3.50")
    first = latest()
    assert first["payload"]["money_changes"] == {
        "pending_withdrawal_amount": {"before": "", "after": "3.50"}
    }
    assert first["changed_at"] == pending["updated_at"]
    assert first["payload"]["source"] == "account-editor"
    assert first["payload"]["actor"]
    assert pending["last_balance_update"] == account["last_balance_update"]
    with connect() as connection:
        assert (
            connection.execute(
                "SELECT COUNT(*) FROM balance_snapshots WHERE profile_id=? AND account_id=?",
                (profile, account["account_id"]),
            ).fetchone()[0]
            == 0
        )

    current = save(pending, current_balance="12.25")
    second = latest()
    assert second["payload"]["money_changes"] == {
        "current_balance": {"before": "10.00", "after": "12.25"}
    }
    assert second["changed_at"] == current["updated_at"] == current["last_balance_update"]
    with connect() as connection:
        snapshots = connection.execute(
            "SELECT balance_amount, snapshot_at FROM balance_snapshots "
            "WHERE profile_id=? AND account_id=?",
            (profile, account["account_id"]),
        ).fetchall()
        assert [(row["balance_amount"], row["snapshot_at"]) for row in snapshots] == [
            ("12.25", current["updated_at"])
        ]

    unchanged = save(current, notes="Synthetic note only")
    assert "money_changes" not in latest()["payload"]
    assert unchanged["last_balance_update"] == current["last_balance_update"]
    with connect() as connection:
        assert (
            connection.execute(
                "SELECT COUNT(*) FROM balance_snapshots WHERE profile_id=? AND account_id=?",
                (profile, account["account_id"]),
            ).fetchone()[0]
            == 1
        )

    combined = save(unchanged, current_balance="15.00", pending_withdrawal_amount="4.00")
    assert latest()["payload"]["money_changes"] == {
        "current_balance": {"before": "12.25", "after": "15.00"},
        "pending_withdrawal_amount": {"before": "3.50", "after": "4.00"},
    }
    archived = save(combined, status="Archived", lifecycle_status="Archived")
    assert archived["status"] == "Archived"
    archived_pending = save(archived, pending_withdrawal_amount="2.00")
    assert archived_pending["status"] == "Archived"
    assert latest()["payload"]["money_changes"] == {
        "pending_withdrawal_amount": {"before": "4.00", "after": "2.00"}
    }
    assert archived_pending["last_balance_update"] == combined["last_balance_update"]
    audit_before = len(client.get(url + "/history").json())
    invalid = client.put(
        url,
        json={
            **archived_pending,
            "current_balance": "1.234",
            "expected_updated_at": archived_pending["updated_at"],
        },
    )
    assert invalid.status_code == 422
    assert len(client.get(url + "/history").json()) == audit_before

    stale = client.put(
        url,
        json={**pending, "current_balance": "20.00", "expected_updated_at": pending["updated_at"]},
    )
    assert stale.status_code == 409
    assert client.get(url).json()["current_balance"] == "15.00"
    assert len(client.get(url + "/history").json()) == audit_before

    portable = build_profile_portable_export(profile, exported_at="2026-12-02T10:00:00Z")
    audit_rows = workbook_rows(portable.content, "Account Audit")
    saved_entry = next(row for row in audit_rows if row["audit_id"] == latest()["audit_id"])
    assert saved_entry["profile_id"] == profile
    assert saved_entry["account_id"] == account["account_id"]
    assert json.loads(saved_entry["payload_json"])["money_changes"] == {
        "pending_withdrawal_amount": {"before": "4.00", "after": "2.00"}
    }

    analysis = analyse_portable_restore(
        payload=PortableRestoreAnalysisPayload(
            source_filename="synthetic-account-audit.xlsx",
            content_base64=base64.b64encode(portable.content).decode("ascii"),
            target_display_name="Restored synthetic audit Profile",
            target_profile_code="AUDIT-RESTORED-001",
        ),
        owner_email="fund-manager@example.invalid",
    )
    assert analysis["status"] == "READY", analysis
    restored = execute_portable_restore(
        restore_run_id=analysis["restore_run_id"],
        owner_email="fund-manager@example.invalid",
        actor_email="fund-manager@example.invalid",
    )
    assert restored["status"] == "COMPLETE", restored
    restored_export = build_profile_portable_export(
        restored["target_profile_id"], exported_at="2026-12-02T10:05:00Z"
    )
    restored_audit = workbook_rows(restored_export.content, "Account Audit")
    restored_changes = [
        json.loads(row["payload_json"]).get("money_changes") for row in restored_audit
    ]
    assert {"pending_withdrawal_amount": {"before": "4.00", "after": "2.00"}} in restored_changes
