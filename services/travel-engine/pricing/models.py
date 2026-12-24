from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, Field, model_validator


class SeasonalAdjustment(BaseModel):
    name: str
    start_date: date
    end_date: date
    multiplier: Decimal = Field(..., gt=Decimal("0.1"), le=Decimal("5.0"))


class PricingRuleConfig(BaseModel):
    version: str = "2026.1.0"
    weekend_multiplier: Decimal = Field(default=Decimal("1.150"), ge=Decimal("1.0"))
    extra_guest_fee_minor: int = Field(default=2500, ge=0)
    los_threshold_nights: int = Field(default=5, ge=1)
    los_discount_percent: Decimal = Field(default=Decimal("10.00"), ge=Decimal("0"), le=Decimal("50"))
    tax_rate_percent: Decimal = Field(default=Decimal("12.00"), ge=Decimal("0"), le=Decimal("40"))
    service_fee_minor: int = Field(default=1500, ge=0)
    occupancy_surge_threshold: Optional[Decimal] = Field(default=Decimal("0.80"))
    occupancy_surge_multiplier: Decimal = Field(default=Decimal("1.10"), ge=Decimal("1.0"))


class PriceQuoteRequest(BaseModel):
    room_type_id: str
    check_in: date
    check_out: date
    room_count: int = Field(default=1, ge=1, le=20)
    guests: int = Field(default=2, ge=1, le=40)
    included_guests_per_room: int = Field(default=2, ge=1, le=10)
    max_occupancy_per_room: int = Field(default=4, ge=1, le=12)
    base_rate_minor: int = Field(..., gt=0)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    promo_discount_percent: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"), le=Decimal("60"))
    current_occupancy_ratio: Decimal = Field(default=Decimal("0.50"), ge=Decimal("0"), le=Decimal("1.0"))
    seasonal_rates: List[SeasonalAdjustment] = Field(default_factory=list)
    rules: PricingRuleConfig = Field(default_factory=PricingRuleConfig)
    quotation_ttl_minutes: int = Field(default=10, ge=1, le=60)

    @model_validator(mode="after")
    def validate_dates_and_capacity(self) -> "PriceQuoteRequest":
        if self.check_out <= self.check_in:
            raise ValueError("check_out must be strictly after check_in")
        if (self.check_out - self.check_in).days > 90:
            raise ValueError("stay duration cannot exceed 90 nights")
        if self.guests > self.room_count * self.max_occupancy_per_room:
            raise ValueError("guests exceed maximum occupancy for selected room count")
        return self


class NightlyBreakdown(BaseModel):
    stay_date: date
    is_weekend: bool
    base_minor: int
    seasonal_delta_minor: int
    weekend_delta_minor: int
    occupancy_delta_minor: int
    nightly_total_minor: int


class PriceQuoteResponse(BaseModel):
    room_type_id: str
    currency: str
    nights: int
    room_count: int
    rule_version: str
    rounding_policy: str = "ROUND_HALF_UP_MINOR_UNIT"
    base_subtotal_minor: int
    seasonal_delta_minor: int
    weekend_delta_minor: int
    occupancy_delta_minor: int
    extra_guest_minor: int
    discount_minor: int
    taxable_subtotal_minor: int
    tax_minor: int
    service_fee_minor: int
    total_minor: int
    nightly_breakdown: List[NightlyBreakdown]
    expires_at: datetime


class CancellationRequest(BaseModel):
    total_paid_minor: int = Field(..., ge=0)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    check_in_at: datetime
    cancelled_at: datetime
    free_cancel_hours_before: int = Field(..., ge=0)
    penalty_percent: Decimal = Field(..., ge=Decimal("0"), le=Decimal("100"))


class CancellationResponse(BaseModel):
    currency: str
    hours_until_check_in: Decimal
    is_free_cancellation: bool
    penalty_minor: int
    refundable_minor: int
