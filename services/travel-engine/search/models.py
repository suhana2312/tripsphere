from decimal import Decimal
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class PropertyCandidate(BaseModel):
    property_id: str
    name: str
    destination_slug: str
    destination_name: str
    category: str
    min_nightly_rate_minor: int = Field(..., gt=0)
    available_rooms: int = Field(..., ge=0)
    max_guest_capacity: int = Field(..., ge=1)
    amenities: List[str] = Field(default_factory=list)
    demo_rating: Decimal = Field(default=Decimal("4.5"), ge=Decimal("1.0"), le=Decimal("5.0"))
    is_featured: bool = False
    cancellation_policy: str = "Flexible 24h"


class RankingWeights(BaseModel):
    destination_match: Decimal = Decimal("0.25")
    availability_score: Decimal = Decimal("0.20")
    price_competitiveness: Decimal = Decimal("0.20")
    amenity_match: Decimal = Decimal("0.15")
    rating_score: Decimal = Decimal("0.15")
    featured_boost: Decimal = Decimal("0.05")


class PropertySearchRequest(BaseModel):
    destination_query: Optional[str] = None
    rooms_needed: int = Field(default=1, ge=1)
    guests: int = Field(default=2, ge=1)
    min_price_minor: Optional[int] = Field(default=None, ge=0)
    max_price_minor: Optional[int] = Field(default=None, ge=0)
    required_amenities: List[str] = Field(default_factory=list)
    categories: List[str] = Field(default_factory=list)
    min_rating: Optional[Decimal] = Field(default=None, ge=Decimal("1.0"), le=Decimal("5.0"))
    sort_by: str = Field(default="relevance")
    weights: RankingWeights = Field(default_factory=RankingWeights)
    candidates: List[PropertyCandidate] = Field(default_factory=list)


class RankedProperty(BaseModel):
    property_id: str
    name: str
    destination_name: str
    category: str
    min_nightly_rate_minor: int
    available_rooms: int
    demo_rating: Decimal
    relevance_score: Decimal
    score_breakdown: Dict[str, Decimal]


class PropertySearchResponse(BaseModel):
    total_matched: int
    results: List[RankedProperty]
    alternatives: List[RankedProperty]
    ranking_algorithm: str = "weighted_linear_v1"


class DestinationAnalyticsItem(BaseModel):
    destination_slug: str
    destination_name: str
    property_count: int
    available_property_count: int
    avg_nightly_rate_minor: int
    avg_demo_rating: Decimal
