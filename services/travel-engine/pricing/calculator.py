from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import List

from .models import (
    CancellationRequest,
    CancellationResponse,
    NightlyBreakdown,
    PriceQuoteRequest,
    PriceQuoteResponse,
)


def _round_minor(amount: Decimal) -> int:
    """Round a Decimal minor-unit value using explicit ROUND_HALF_UP policy."""
    return int(amount.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def calculate_price_quote(req: PriceQuoteRequest) -> PriceQuoteResponse:
    nights = (req.check_out - req.check_in).days
    rules = req.rules

    nightly_rows: List[NightlyBreakdown] = []
    base_subtotal = 0
    seasonal_total = 0
    weekend_total = 0
    occupancy_total = 0

    occupancy_applies = (
        rules.occupancy_surge_threshold is not None
        and req.current_occupancy_ratio >= rules.occupancy_surge_threshold
    )

    for offset in range(nights):
        stay_date = req.check_in + timedelta(days=offset)
        # Friday (4) and Saturday (5) nights count as weekend nights
        is_weekend = stay_date.weekday() in (4, 5)

        base_night = Decimal(req.base_rate_minor) * Decimal(req.room_count)

        # Seasonal multiplier (apply highest matching season if overlapping)
        season_mult = Decimal("1.0")
        for season in req.seasonal_rates:
            if season.start_date <= stay_date <= season.end_date:
                if season.multiplier > season_mult:
                    season_mult = season.multiplier

        seasonal_delta = _round_minor(base_night * (season_mult - Decimal("1.0")))
        after_season = base_night + Decimal(seasonal_delta)

        weekend_delta = (
            _round_minor(after_season * (rules.weekend_multiplier - Decimal("1.0")))
            if is_weekend
            else 0
        )
        after_weekend = after_season + Decimal(weekend_delta)

        occupancy_delta = (
            _round_minor(after_weekend * (rules.occupancy_surge_multiplier - Decimal("1.0")))
            if occupancy_applies
            else 0
        )

        base_night_int = _round_minor(base_night)
        night_total = base_night_int + seasonal_delta + weekend_delta + occupancy_delta

        base_subtotal += base_night_int
        seasonal_total += seasonal_delta
        weekend_total += weekend_delta
        occupancy_total += occupancy_delta

        nightly_rows.append(
            NightlyBreakdown(
                stay_date=stay_date,
                is_weekend=is_weekend,
                base_minor=base_night_int,
                seasonal_delta_minor=seasonal_delta,
                weekend_delta_minor=weekend_delta,
                occupancy_delta_minor=occupancy_delta,
                nightly_total_minor=night_total,
            )
        )

    # Extra guest fee beyond included guests per room
    included_total = req.room_count * req.included_guests_per_room
    extra_guests = max(0, req.guests - included_total)
    extra_guest_minor = extra_guests * rules.extra_guest_fee_minor * nights

    gross_room_charge = (
        base_subtotal + seasonal_total + weekend_total + occupancy_total + extra_guest_minor
    )

    # Length-of-stay discount + promotional discount (additive, capped at 70%)
    los_discount_pct = rules.los_discount_percent if nights >= rules.los_threshold_nights else Decimal("0")
    combined_discount_pct = min(Decimal("70"), los_discount_pct + req.promo_discount_percent)
    discount_minor = _round_minor(
        Decimal(gross_room_charge) * (combined_discount_pct / Decimal("100"))
    )

    taxable_subtotal = max(0, gross_room_charge - discount_minor)
    tax_minor = _round_minor(Decimal(taxable_subtotal) * (rules.tax_rate_percent / Decimal("100")))
    service_fee_minor = rules.service_fee_minor * req.room_count
    total_minor = taxable_subtotal + tax_minor + service_fee_minor

    expires_at = datetime.now(timezone.utc) + timedelta(minutes=req.quotation_ttl_minutes)

    return PriceQuoteResponse(
        room_type_id=req.room_type_id,
        currency=req.currency.upper(),
        nights=nights,
        room_count=req.room_count,
        rule_version=rules.version,
        base_subtotal_minor=base_subtotal,
        seasonal_delta_minor=seasonal_total,
        weekend_delta_minor=weekend_total,
        occupancy_delta_minor=occupancy_total,
        extra_guest_minor=extra_guest_minor,
        discount_minor=discount_minor,
        taxable_subtotal_minor=taxable_subtotal,
        tax_minor=tax_minor,
        service_fee_minor=service_fee_minor,
        total_minor=total_minor,
        nightly_breakdown=nightly_rows,
        expires_at=expires_at,
    )


def calculate_cancellation(req: CancellationRequest) -> CancellationResponse:
    delta_seconds = (req.check_in_at - req.cancelled_at).total_seconds()
    hours_until = Decimal(str(delta_seconds / 3600)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    if hours_until >= Decimal(req.free_cancel_hours_before):
        return CancellationResponse(
            currency=req.currency.upper(),
            hours_until_check_in=hours_until,
            is_free_cancellation=True,
            penalty_minor=0,
            refundable_minor=req.total_paid_minor,
        )

    penalty_minor = _round_minor(
        Decimal(req.total_paid_minor) * (req.penalty_percent / Decimal("100"))
    )
    penalty_minor = min(penalty_minor, req.total_paid_minor)
    refundable_minor = max(0, req.total_paid_minor - penalty_minor)

    return CancellationResponse(
        currency=req.currency.upper(),
        hours_until_check_in=hours_until,
        is_free_cancellation=False,
        penalty_minor=penalty_minor,
        refundable_minor=refundable_minor,
    )
