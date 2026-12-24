from datetime import date, datetime, timezone
from decimal import Decimal
import time
import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from pricing.calculator import calculate_cancellation, calculate_price_quote
from pricing.models import CancellationRequest, PriceQuoteRequest, SeasonalAdjustment

client = TestClient(app)


def test_pricing_quote_with_season_weekend_los_and_tax():
    # 2026-07-03 is Friday, 2026-07-04 is Saturday, 2026-07-05..07 are Sun-Tue (5 nights total)
    req = PriceQuoteRequest(
        room_type_id="rt-1",
        check_in=date(2026, 7, 3),
        check_out=date(2026, 7, 8),
        room_count=1,
        guests=3,
        included_guests_per_room=2,
        max_occupancy_per_room=4,
        base_rate_minor=10000,
        promo_discount_percent=Decimal("5.00"),
        current_occupancy_ratio=Decimal("0.85"),
        seasonal_rates=[
            SeasonalAdjustment(
                name="Summer Peak",
                start_date=date(2026, 7, 1),
                end_date=date(2026, 7, 31),
                multiplier=Decimal("1.20"),
            )
        ],
    )
    res = calculate_price_quote(req)
    assert res.nights == 5
    assert res.base_subtotal_minor == 50000
    assert res.seasonal_delta_minor == 10000
    assert res.weekend_delta_minor > 0
    assert res.occupancy_delta_minor > 0
    assert res.extra_guest_minor == 12500  # 1 extra guest * 2500 * 5 nights
    assert res.discount_minor > 0  # 10% LOS + 5% promo = 15%
    assert res.tax_minor > 0
    assert res.service_fee_minor == 1500
    assert res.total_minor == res.taxable_subtotal_minor + res.tax_minor + res.service_fee_minor
    assert res.rounding_policy == "ROUND_HALF_UP_MINOR_UNIT"


def test_pricing_invalid_dates_and_occupancy_rejected():
    with pytest.raises(ValueError):
        PriceQuoteRequest(
            room_type_id="rt-1",
            check_in=date(2026, 7, 10),
            check_out=date(2026, 7, 10),
            base_rate_minor=10000,
        )
    with pytest.raises(ValueError):
        PriceQuoteRequest(
            room_type_id="rt-1",
            check_in=date(2026, 7, 10),
            check_out=date(2026, 7, 12),
            room_count=1,
            guests=6,
            max_occupancy_per_room=4,
            base_rate_minor=10000,
        )


def test_cancellation_free_vs_penalty():
    free = calculate_cancellation(
        CancellationRequest(
            total_paid_minor=40000,
            check_in_at=datetime(2026, 8, 10, 15, 0, tzinfo=timezone.utc),
            cancelled_at=datetime(2026, 8, 8, 10, 0, tzinfo=timezone.utc),
            free_cancel_hours_before=24,
            penalty_percent=Decimal("25"),
        )
    )
    assert free.is_free_cancellation is True
    assert free.penalty_minor == 0
    assert free.refundable_minor == 40000

    late = calculate_cancellation(
        CancellationRequest(
            total_paid_minor=40000,
            check_in_at=datetime(2026, 8, 10, 15, 0, tzinfo=timezone.utc),
            cancelled_at=datetime(2026, 8, 10, 10, 0, tzinfo=timezone.utc),
            free_cancel_hours_before=24,
            penalty_percent=Decimal("25"),
        )
    )
    assert late.is_free_cancellation is False
    assert late.penalty_minor == 10000
    assert late.refundable_minor == 30000


def test_pricing_http_endpoint_and_benchmark():
    payload = {
        "room_type_id": "rt-http-1",
        "check_in": "2026-09-01",
        "check_out": "2026-09-04",
        "room_count": 2,
        "guests": 4,
        "base_rate_minor": 15000,
    }
    resp = client.post("/pricing/quote", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["nights"] == 3
    assert data["base_subtotal_minor"] == 90000

    # Performance benchmark: 200 sequential pricing calculations < 0.5s
    req = PriceQuoteRequest(**payload)
    start = time.perf_counter()
    for _ in range(200):
        calculate_price_quote(req)
    elapsed = time.perf_counter() - start
    assert elapsed < 0.5


def test_horizon_kyoto_exact_pricing_reconciliation_regression():
    """
    Regression test for Audit Defect #1:
    2027-02-10..2027-02-13 at $145.00/night (includes Friday Feb 12 weekend 1.15x).
    Every component must sum strictly to total_minor ($526.56).
    """
    req = PriceQuoteRequest(
        room_type_id="rt-1-1",
        check_in=date(2027, 2, 10),
        check_out=date(2027, 2, 13),
        room_count=1,
        guests=2,
        base_rate_minor=14500,
    )
    res = calculate_price_quote(req)
    assert res.base_subtotal_minor == 43500
    assert res.weekend_delta_minor == 2175
    assert res.taxable_subtotal_minor == 45675
    assert res.tax_minor == 5481
    assert res.service_fee_minor == 1500
    assert res.total_minor == 52656

    reconciled = (
        res.base_subtotal_minor
        + res.seasonal_delta_minor
        + res.weekend_delta_minor
        + res.occupancy_delta_minor
        + res.extra_guest_minor
        - res.discount_minor
        + res.tax_minor
        + res.service_fee_minor
    )
    assert reconciled == res.total_minor

