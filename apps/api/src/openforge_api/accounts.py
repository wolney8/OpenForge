from __future__ import annotations

import json
import logging
from collections.abc import Sequence
from decimal import Decimal, InvalidOperation
from typing import Literal, cast

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field, ValidationInfo, field_validator, model_validator

from openforge_api.account_catalogue_source import (
    MasterAccountCatalogueRecord,
    load_master_account_catalogue,
)
from openforge_api.account_channels import (
    access_channels_from_json,
    access_channels_from_legacy,
    access_channels_json,
    legacy_channel_projection,
    normalize_access_channels,
)
from openforge_api.db import (
    DuplicateProfileAccountError,
    create_account,
    create_account_with_exchange_commission,
    get_account,
    get_bookmaker_catalogue_entry,
    get_profile,
    list_account_audit_entries,
    list_accounts,
    list_bookmaker_catalogue,
    update_account,
    upsert_profile_exchange_commission,
)
from openforge_api.extra_place_account_health import resolve_extra_place_account_health
from openforge_api.money_input import AccountMoneyError, normalize_money_input

router = APIRouter(prefix="/profiles/{profile_id}/accounts", tags=["accounts"])
logger = logging.getLogger(__name__)

AccountTypeValue = Literal["Bookie", "Exchange", "Bank"]
CHANNEL_LABELS = {"Online", "Mobile", "Retail", "Unknown"}
StatusValue = Literal[
    "Not Signed Up",
    "Active",
    "Bonus Restricted",
    "Promo Restricted",
    "Stake Restricted",
    "Limited",
    "Gubbed",
    "Blocked",
    "Not Using",
    "Closed",
    "Pending Sign Up",
    "Inactive",
    "Suspended",
    "Archived",
]
LifecycleValue = Literal[
    "Not Signed Up",
    "Pending Sign Up",
    "Verification Pending",
    "Active",
    "Suspended",
    "Closed",
    "Archived",
]
SignupOfferStatusValue = Literal["Unknown", "Yes", "No"]
StakeAccessValue = Literal["Normal", "Limited", "Severely Limited", "Blocked", "Not Checked"]
PromoAccessValue = Literal["Full", "Restricted", "None", "Not Checked"]
RestrictionValue = Literal[
    "Bonus Restricted",
    "Soft Limited",
    "Casino Only",
    "Sportsbook Only",
    "KYC Blocked",
    "Risk Blocked",
    "Deposit Restricted",
    "Withdrawal Restricted",
    "Login Restricted",
]

LEGACY_ACCOUNT_STATES: dict[str, tuple[LifecycleValue, list[RestrictionValue]]] = {
    "not signed up": ("Not Signed Up", []),
    "pending sign up": ("Pending Sign Up", []),
    "verification pending": ("Verification Pending", []),
    "gubbed": ("Active", ["Bonus Restricted"]),
    "bonus restricted": ("Active", ["Bonus Restricted"]),
    "limited": ("Active", ["Soft Limited"]),
    "stake restricted": ("Active", ["Soft Limited"]),
    "promo restricted": ("Active", ["Bonus Restricted"]),
    "blocked": ("Suspended", []),
    "inactive": ("Not Signed Up", []),
    "not using": ("Not Signed Up", []),
    "suspended": ("Suspended", []),
    "closed": ("Closed", []),
    "archived": ("Archived", []),
}

LIFECYCLE_STATUSES = frozenset(
    {
        "Not Signed Up",
        "Pending Sign Up",
        "Verification Pending",
        "Active",
        "Suspended",
        "Closed",
        "Archived",
    }
)
RESTRICTION_STATUSES = frozenset(
    {
        "Bonus Restricted",
        "Soft Limited",
        "Casino Only",
        "Sportsbook Only",
        "KYC Blocked",
        "Risk Blocked",
        "Deposit Restricted",
        "Withdrawal Restricted",
        "Login Restricted",
    }
)
_RESTRICTION_ALIASES = {
    "bonus_restricted": "Bonus Restricted",
    "soft_limited": "Soft Limited",
}


class AccountRestrictionDetails(BaseModel):
    fixed_maximum_stake: str = Field(default="", max_length=40)
    stake_restriction_type: Literal[
        "", "fixed_maximum", "odds_dependent", "market_specific", "bookmaker_selected"
    ] = ""
    stake_restriction_note: str = Field(default="", max_length=500)
    available_promotion_types: list[
        Literal["Boosts", "Free Bets", "Reloads", "Selected promotions"]
    ] = Field(default_factory=list)
    promotion_restriction_note: str = Field(default="", max_length=500)

    @field_validator("fixed_maximum_stake")
    @classmethod
    def validate_fixed_maximum_stake(cls, value: str) -> str:
        return normalize_money_input(value, "fixed maximum stake") if value.strip() else ""


class AccountPayload(BaseModel):
    account_id: str | None = Field(default=None, max_length=64)
    catalogue_id: str | None = Field(default=None, max_length=64)
    bookmaker_id: str | None = Field(default=None, max_length=64)
    account: str = Field(min_length=1, max_length=120)
    type: AccountTypeValue
    counts_in_cash_total: bool = True
    channel: str = "Unknown"
    access_channels: list[str] = Field(default_factory=list)
    status: StatusValue
    lifecycle_status: LifecycleValue | None = None
    signup_offer_status: SignupOfferStatusValue = "Unknown"
    restrictions: list[RestrictionValue] = Field(default_factory=list)
    stake_access: StakeAccessValue = "Not Checked"
    promo_access: PromoAccessValue = "Not Checked"
    restriction_details: AccountRestrictionDetails = Field(default_factory=AccountRestrictionDetails)
    access_evidence_note: str = Field(default="", max_length=1000)
    access_source: str = Field(default="", max_length=120)
    access_observed_at: str = Field(default="", max_length=60)
    current_balance: str = Field(default="", max_length=40)
    pending_withdrawal_amount: str = Field(default="", max_length=40)
    last_balance_update: str = Field(default="", max_length=60)
    group_name: str = Field(default="", max_length=120)
    platform: str = Field(default="", max_length=120)
    sign_up_date: str = Field(default="", max_length=20)
    notes: str = Field(default="", max_length=1000)

    @model_validator(mode="before")
    @classmethod
    def translate_legacy_channel(cls, value: object) -> object:
        if not isinstance(value, dict):
            return value
        translated = dict(value)
        if "access_channels" not in translated:
            translated["access_channels"] = access_channels_from_legacy(
                str(translated.get("channel") or "")
            )
        return translated

    @field_validator("access_channels")
    @classmethod
    def validate_access_channels(cls, value: list[str]) -> list[str]:
        return normalize_access_channels(value)

    @model_validator(mode="after")
    def project_legacy_channel(self) -> "AccountPayload":
        self.channel = legacy_channel_projection(self.access_channels)
        return self


class AccountResponse(AccountPayload):
    account_id: str
    profile_id: str
    created_at: str
    updated_at: str
    extra_places_access_state: Literal["not_checked", "warning", "planning", "blocked"]
    extra_places_capability_state: Literal["NotChecked"]
    extra_places_access_reason: str
    extra_places_allows_planning: bool
    extra_places_allows_operational_use: bool
    catalogue_lifecycle: str
    catalogue_eligible_for_new_activity: bool


class AccountAuditResponse(BaseModel):
    audit_id: str
    action: str
    changed_at: str
    payload: dict[str, object]


class AccountWritePayload(AccountPayload):
    expected_updated_at: str | None = Field(default=None, max_length=60)
    commission_rate: str | None = Field(default=None, max_length=40)

    @field_validator("current_balance", "pending_withdrawal_amount")
    @classmethod
    def validate_money(cls, value: str, info: ValidationInfo) -> str:
        return normalize_money_input(value, info.field_name or "money")

    @field_validator("commission_rate")
    @classmethod
    def validate_optional_commission(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        if not normalized:
            return ""
        try:
            parsed = Decimal(normalized)
        except InvalidOperation as error:
            raise ValueError("commission_rate must be a decimal fraction") from error
        if parsed < Decimal("0") or parsed > Decimal("1"):
            raise ValueError("commission_rate must be between 0 and 1")
        return normalized


class AccountCreatePayload(AccountWritePayload):
    pass


def resolve_account_lifecycle_and_restrictions(
    *,
    status: str,
    lifecycle_status: str | None,
    restrictions: Sequence[str],
) -> tuple[str, list[str]]:
    """Keep operational lifecycle distinct from legacy account-health statuses."""
    explicit_lifecycle = (lifecycle_status or "").strip()
    if explicit_lifecycle and explicit_lifecycle not in LIFECYCLE_STATUSES:
        raise ValueError(f"Invalid account lifecycle status: {explicit_lifecycle}")
    derived_lifecycle, derived_restrictions = LEGACY_ACCOUNT_STATES.get(
        status.strip().casefold(), ("Active", [])
    )
    normalized_restrictions = [
        _RESTRICTION_ALIASES.get(item.strip().casefold(), item.strip())
        for item in restrictions
        if item.strip()
    ]
    values = list(dict.fromkeys([*derived_restrictions, *normalized_restrictions]))
    invalid_restrictions = sorted(set(values) - RESTRICTION_STATUSES)
    if invalid_restrictions:
        raise ValueError(
            "Invalid account restriction value(s): " + ", ".join(invalid_restrictions)
        )
    return explicit_lifecycle or derived_lifecycle, values


class ProfileAccountCatalogueSelectionPayload(BaseModel):
    selected: bool
    status: StatusValue = "Not Signed Up"
    current_balance: str = Field(default="0.00", max_length=40)
    counts_in_cash_total: bool = True
    commission_rate: Decimal | None = Field(default=None, ge=0, le=1)

    @field_validator("current_balance")
    @classmethod
    def validate_balance(cls, value: str) -> str:
        return normalize_money_input(value, "current_balance")


def resolve_catalogue_fields(payload: AccountPayload) -> dict[str, object]:
    values = payload.model_dump()
    values.pop("commission_rate", None)
    lifecycle_status, restrictions = resolve_account_lifecycle_and_restrictions(
        status=payload.status,
        lifecycle_status=payload.lifecycle_status,
        restrictions=payload.restrictions,
    )
    values["lifecycle_status"] = lifecycle_status
    values["restrictions_json"] = json.dumps(restrictions)
    values["restriction_details_json"] = payload.restriction_details.model_dump_json()
    values.pop("restrictions", None)
    values.pop("restriction_details", None)
    values["access_channels_json"] = access_channels_json(payload.access_channels)
    values["channel"] = legacy_channel_projection(payload.access_channels)
    values.pop("access_channels", None)
    master_catalogue = load_master_account_catalogue()
    expected_master_type = "Bookmaker" if payload.type == "Bookie" else payload.type
    master_entry = next(
        (
            record
            for record in master_catalogue.records
            if record.account_type == expected_master_type
            and (
                (payload.catalogue_id and record.catalogue_id == payload.catalogue_id)
                or (
                    not payload.catalogue_id
                    and record.brand_name.casefold() == payload.account.strip().casefold()
                )
            )
            and record.status == "Active"
            and record.eligible_for_new_activity
        ),
        None,
    )
    if master_entry is None:
        raise HTTPException(status_code=422, detail="Account catalogue entry not found")
    values["catalogue_id"] = master_entry.catalogue_id
    if payload.type != "Bookie":
        values["bookmaker_id"] = None
        values.update(
            account=master_entry.brand_name,
            group_name=master_entry.operator_group,
            platform=master_entry.platform,
        )
        return values
    catalogue = (
        get_bookmaker_catalogue_entry(payload.bookmaker_id)
        if payload.bookmaker_id
        else next(
            (
                record
                for record in list_bookmaker_catalogue(include_archived=False)
                if record.brand_name.casefold() == payload.account.strip().casefold()
            ),
            None,
        )
    )
    values["bookmaker_id"] = catalogue.bookmaker_id if catalogue is not None else None
    values.update(
        account=master_entry.brand_name,
        group_name=master_entry.operator_group,
        platform=master_entry.platform,
    )
    return values


def build_account_response(
    record: object,
    *,
    master_catalogue_records: Sequence[MasterAccountCatalogueRecord] | None = None,
) -> AccountResponse:
    values = dict(record.__dict__)
    values["access_channels"] = access_channels_from_json(
        str(values.pop("access_channels_json", "[]"))
    )
    try:
        restrictions = json.loads(values.pop("restrictions_json", "[]"))
    except json.JSONDecodeError:
        restrictions = []
    values["restrictions"] = restrictions if isinstance(restrictions, list) else []
    try:
        restriction_details = json.loads(values.pop("restriction_details_json", "{}"))
    except json.JSONDecodeError:
        restriction_details = {}
    values["restriction_details"] = (
        restriction_details if isinstance(restriction_details, dict) else {}
    )
    extra_places_health = resolve_extra_place_account_health(
        status=str(values.get("status", "")),
        lifecycle_status=str(values.get("lifecycle_status", "")),
        restrictions_json=json.dumps(values["restrictions"]),
        stake_access=str(values.get("stake_access", "Not Checked")),
    )
    expected_master_type = "Bookmaker" if values.get("type") == "Bookie" else values.get("type")
    master_entry = next(
        (
            item
            for item in (
                master_catalogue_records
                if master_catalogue_records is not None
                else load_master_account_catalogue().records
            )
            if item.account_type == expected_master_type
            and (
                (values.get("catalogue_id") and item.catalogue_id == values.get("catalogue_id"))
                or (
                    not values.get("catalogue_id")
                    and item.brand_name.casefold() == str(values.get("account", "")).casefold()
                )
            )
        ),
        None,
    )
    values.update(
        extra_places_access_state=extra_places_health.access_state,
        extra_places_capability_state=extra_places_health.capability_state,
        extra_places_access_reason=extra_places_health.reason,
        extra_places_allows_planning=extra_places_health.allows_planning,
        extra_places_allows_operational_use=extra_places_health.allows_operational_use,
        catalogue_lifecycle=master_entry.lifecycle if master_entry is not None else "UNLISTED",
        catalogue_eligible_for_new_activity=(
            master_entry.status == "Active"
            and master_entry.lifecycle == "ACTIVE"
            and master_entry.eligible_for_new_activity
            if master_entry is not None
            else False
        ),
    )
    return AccountResponse.model_validate(values)


@router.get("", response_model=list[AccountResponse])
def list_profile_accounts(profile_id: str) -> list[AccountResponse]:
    master_catalogue_records = load_master_account_catalogue().records
    return [
        build_account_response(row, master_catalogue_records=master_catalogue_records)
        for row in list_accounts(profile_id)
    ]


@router.put(
    "/catalogue-selection/{catalogue_id}",
    response_model=AccountResponse,
)
def set_profile_catalogue_account_selection(
    profile_id: str,
    catalogue_id: str,
    payload: ProfileAccountCatalogueSelectionPayload,
) -> AccountResponse:
    if get_profile(profile_id) is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    catalogue = load_master_account_catalogue()
    provider = next(
        (
            record
            for record in catalogue.records
            if record.catalogue_id == catalogue_id
            and record.status == "Active"
            and record.eligible_for_new_activity
        ),
        None,
    )
    if provider is None:
        raise HTTPException(status_code=422, detail="Active Account Catalogue entry not found")

    expected_type = "Bookie" if provider.account_type == "Bookmaker" else provider.account_type
    existing = next(
        (
            row
            for row in list_accounts(profile_id)
            if row.catalogue_id == catalogue_id
            or (
                row.catalogue_id is None
                and row.type == expected_type
                and row.account.casefold() == provider.brand_name.casefold()
            )
        ),
        None,
    )
    if not payload.selected and existing is None:
        raise HTTPException(status_code=404, detail="Profile account selection not found")
    if not payload.selected and provider.account_type == "Exchange":
        assert existing is not None
        other_exchanges = [
            row
            for row in list_accounts(profile_id)
            if row.account_id != existing.account_id
            and row.type == "Exchange"
            and row.lifecycle_status != "Archived"
            and row.status != "Archived"
        ]
        if not other_exchanges:
            raise HTTPException(
                status_code=422,
                detail="A Profile must retain at least one Exchange",
            )
    if payload.selected and provider.account_type == "Exchange" and payload.commission_rate is None:
        raise HTTPException(
            status_code=422,
            detail="An Exchange commission rate is required",
        )

    type_value = cast(AccountTypeValue, expected_type)
    status: StatusValue = payload.status if payload.selected else "Archived"
    lifecycle: LifecycleValue = (
        LEGACY_ACCOUNT_STATES.get(status.casefold(), ("Active", []))[0]
        if payload.selected
        else "Archived"
    )
    account_payload = AccountPayload(
        account_id=existing.account_id if existing else None,
        catalogue_id=provider.catalogue_id,
        bookmaker_id=existing.bookmaker_id if existing else None,
        account=provider.brand_name,
        type=type_value,
        counts_in_cash_total=payload.counts_in_cash_total,
        access_channels=[
            {"web": "Online", "mobile": "Mobile", "retail": "Retail"}[channel]
            for channel in provider.operating_channels
        ],
        status=status,
        lifecycle_status=lifecycle,
        signup_offer_status=(
            cast(SignupOfferStatusValue, existing.signup_offer_status)
            if existing
            else "Unknown"
        ),
        restrictions=[] if existing is None else json.loads(existing.restrictions_json),
        current_balance=(
            payload.current_balance
            if payload.selected
            else existing.current_balance if existing is not None else "0.00"
        ),
        pending_withdrawal_amount=(
            existing.pending_withdrawal_amount if existing else "0.00"
        ),
        last_balance_update=existing.last_balance_update if existing else "",
        group_name=provider.operator_group,
        platform=provider.platform,
        sign_up_date=existing.sign_up_date if existing else "",
        notes=existing.notes if existing else "",
    )
    resolved = resolve_catalogue_fields(account_payload)
    if existing:
        # Selection toggles are metadata operations, not new balance observations.
        if "current_balance" not in payload.model_fields_set or not payload.selected:
            resolved.pop("current_balance", None)
        resolved.pop("pending_withdrawal_amount", None)
        resolved.pop("last_balance_update", None)
    try:
        saved = (
            update_account(profile_id, existing.account_id, resolved)
            if existing
            else create_account(profile_id, resolved)
        )
    except DuplicateProfileAccountError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except AccountMoneyError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    assert saved is not None
    if payload.selected and provider.account_type == "Exchange":
        assert payload.commission_rate is not None
        upsert_profile_exchange_commission(
            profile_id,
            provider.brand_name,
            str(payload.commission_rate),
        )
    return build_account_response(saved)


@router.get("/{account_id}", response_model=AccountResponse)
def get_profile_account(profile_id: str, account_id: str) -> AccountResponse:
    record = get_account(profile_id, account_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Account not found for this profile")
    return build_account_response(record)


@router.get("/{account_id}/history", response_model=list[AccountAuditResponse])
def get_profile_account_history(
    profile_id: str,
    account_id: str,
) -> list[AccountAuditResponse]:
    if get_account(profile_id, account_id) is None:
        raise HTTPException(status_code=404, detail="Account not found for this profile")
    return [
        AccountAuditResponse.model_validate(entry)
        for entry in list_account_audit_entries(profile_id, account_id)
    ]


@router.post("", response_model=AccountResponse, status_code=201)
def create_profile_account(profile_id: str, payload: AccountCreatePayload) -> AccountResponse:
    if payload.type == "Exchange" and not (payload.commission_rate or "").strip():
        raise HTTPException(
            status_code=422,
            detail="An Exchange commission rate is required",
        )
    resolved = resolve_catalogue_fields(payload)
    existing = next(
        (
            row
            for row in list_accounts(profile_id)
            if row.catalogue_id == resolved["catalogue_id"]
            or (
                row.account.casefold() == str(resolved["account"]).casefold()
                and row.type == resolved["type"]
            )
        ),
        None,
    )
    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="This Account Catalogue provider is already linked to the Profile",
        )
    try:
        created = create_account_with_exchange_commission(
            profile_id,
            resolved,
            payload.commission_rate if payload.type == "Exchange" else None,
        )
    except DuplicateProfileAccountError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return build_account_response(created)


@router.put("/{account_id}", response_model=AccountResponse)
def update_profile_account(
    profile_id: str,
    account_id: str,
    payload: AccountWritePayload,
    request: Request = None,
) -> AccountResponse:
    try:
        resolved = resolve_catalogue_fields(payload)
        if payload.type == "Exchange" and "commission_rate" in payload.model_fields_set:
            resolved["_commission_rate"] = payload.commission_rate or ""
        for field in ("current_balance", "pending_withdrawal_amount", "last_balance_update"):
            if field not in payload.model_fields_set:
                resolved.pop(field, None)
        if payload.expected_updated_at is not None:
            resolved["_expected_updated_at"] = payload.expected_updated_at
        session = getattr(request.state, "auth_session", None) if request is not None else None
        if session is not None:
            resolved["_audit_actor"] = session.email
        updated = update_account(profile_id, account_id, resolved)
    except AccountMoneyError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except HTTPException:
        raise
    except Exception as error:
        logger.exception(
            "Profile Account update failed",
            extra={"profile_id": profile_id, "account_id": account_id},
        )
        raise HTTPException(
            status_code=503,
            detail="Account could not be saved. Please try again.",
        ) from error
    if updated is None:
        raise HTTPException(status_code=404, detail="Account not found for this profile")
    return build_account_response(updated)


@router.delete("/{account_id}", response_model=AccountResponse)
def archive_profile_account(profile_id: str, account_id: str) -> AccountResponse:
    existing = get_account(profile_id, account_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Account not found for this profile")
    if existing.type == "Exchange":
        other_exchanges = [
            row
            for row in list_accounts(profile_id)
            if row.account_id != account_id
            and row.type == "Exchange"
            and row.lifecycle_status != "Archived"
            and row.status != "Archived"
        ]
        if not other_exchanges:
            raise HTTPException(
                status_code=422,
                detail="A Profile must retain at least one Exchange",
            )
    updated = update_account(
        profile_id,
        account_id,
        {
            "catalogue_id": existing.catalogue_id,
            "bookmaker_id": existing.bookmaker_id,
            "account": existing.account,
            "type": existing.type,
            "counts_in_cash_total": False,
            "channel": existing.channel,
            "access_channels_json": existing.access_channels_json,
            "status": "Archived",
            "lifecycle_status": "Archived",
            "restrictions_json": existing.restrictions_json,
            "stake_access": existing.stake_access,
            "promo_access": existing.promo_access,
            "restriction_details_json": existing.restriction_details_json,
            "access_evidence_note": existing.access_evidence_note,
            "access_source": existing.access_source,
            "access_observed_at": existing.access_observed_at,
            "current_balance": existing.current_balance,
            "pending_withdrawal_amount": existing.pending_withdrawal_amount,
            "last_balance_update": existing.last_balance_update,
            "group_name": existing.group_name,
            "platform": existing.platform,
            "sign_up_date": existing.sign_up_date,
            "notes": existing.notes,
        },
    )
    assert updated is not None
    return build_account_response(updated)
