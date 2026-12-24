from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List

from .models import (
    DestinationAnalyticsItem,
    PropertyCandidate,
    PropertySearchRequest,
    PropertySearchResponse,
    RankedProperty,
)


def _q4(val: Decimal) -> Decimal:
    return val.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)


def rank_properties(req: PropertySearchRequest) -> PropertySearchResponse:
    dest_q = (req.destination_query or "").strip().lower()
    req_amenities = {a.strip().lower() for a in req.required_amenities if a.strip()}
    req_categories = {c.strip().upper() for c in req.categories if c.strip()}

    eligible: List[PropertyCandidate] = []
    alternatives_pool: List[PropertyCandidate] = []

    for c in req.candidates:
        if c.available_rooms < req.rooms_needed or c.max_guest_capacity < req.guests:
            # Keep as alternative if it is in the destination and has some rooms
            if c.available_rooms > 0:
                alternatives_pool.append(c)
            continue
        if req_categories and c.category.upper() not in req_categories:
            continue
        if req.min_price_minor is not None and c.min_nightly_rate_minor < req.min_price_minor:
            continue
        if req.max_price_minor is not None and c.min_nightly_rate_minor > req.max_price_minor:
            alternatives_pool.append(c)
            continue
        if req.min_rating is not None and c.demo_rating < req.min_rating:
            continue
        if dest_q and dest_q not in c.destination_name.lower() and dest_q not in c.destination_slug.lower() and dest_q not in c.name.lower():
            continue
        eligible.append(c)

    max_price = max((c.min_nightly_rate_minor for c in eligible), default=1)
    min_price = min((c.min_nightly_rate_minor for c in eligible), default=0)
    price_span = max(1, max_price - min_price)

    def score_candidate(c: PropertyCandidate) -> RankedProperty:
        w = req.weights
        dest_score = Decimal("1.0") if (not dest_q or dest_q in c.destination_slug.lower() or dest_q in c.destination_name.lower()) else Decimal("0.5")
        avail_score = min(Decimal("1.0"), Decimal(c.available_rooms) / Decimal(max(1, req.rooms_needed * 3)))
        price_score = Decimal("1.0") - (Decimal(c.min_nightly_rate_minor - min_price) / Decimal(price_span))
        if req_amenities:
            c_am = {a.lower() for a in c.amenities}
            amenity_score = Decimal(len(req_amenities & c_am)) / Decimal(len(req_amenities))
        else:
            amenity_score = Decimal("1.0")
        rating_score = (c.demo_rating - Decimal("1.0")) / Decimal("4.0")
        featured_score = Decimal("1.0") if c.is_featured else Decimal("0.0")

        breakdown = {
            "destination": _q4(dest_score * w.destination_match),
            "availability": _q4(avail_score * w.availability_score),
            "price": _q4(price_score * w.price_competitiveness),
            "amenities": _q4(amenity_score * w.amenity_match),
            "rating": _q4(rating_score * w.rating_score),
            "featured": _q4(featured_score * w.featured_boost),
        }
        total_score = _q4(sum(breakdown.values(), Decimal("0")))
        return RankedProperty(
            property_id=c.property_id,
            name=c.name,
            destination_name=c.destination_name,
            category=c.category,
            min_nightly_rate_minor=c.min_nightly_rate_minor,
            available_rooms=c.available_rooms,
            demo_rating=c.demo_rating,
            relevance_score=total_score,
            score_breakdown=breakdown,
        )

    ranked = [score_candidate(c) for c in eligible]
    if req.sort_by == "price_asc":
        ranked.sort(key=lambda r: (r.min_nightly_rate_minor, -r.relevance_score))
    elif req.sort_by == "price_desc":
        ranked.sort(key=lambda r: (-r.min_nightly_rate_minor, -r.relevance_score))
    elif req.sort_by == "rating":
        ranked.sort(key=lambda r: (-r.demo_rating, -r.relevance_score))
    else:
        ranked.sort(key=lambda r: (-r.relevance_score, r.min_nightly_rate_minor))

    alternatives = []
    if len(ranked) < 3 and alternatives_pool:
        alternatives = [score_candidate(c) for c in alternatives_pool[:3]]

    return PropertySearchResponse(
        total_matched=len(ranked),
        results=ranked,
        alternatives=alternatives,
    )


def compute_destination_analytics(candidates: List[PropertyCandidate]) -> List[DestinationAnalyticsItem]:
    grouped: Dict[str, List[PropertyCandidate]] = {}
    for c in candidates:
        grouped.setdefault(c.destination_slug, []).append(c)

    items: List[DestinationAnalyticsItem] = []
    for slug, props in grouped.items():
        avg_rate = sum(p.min_nightly_rate_minor for p in props) // len(props)
        avg_rating = (sum((p.demo_rating for p in props), Decimal("0")) / Decimal(len(props))).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        items.append(
            DestinationAnalyticsItem(
                destination_slug=slug,
                destination_name=props[0].destination_name,
                property_count=len(props),
                available_property_count=sum(1 for p in props if p.available_rooms > 0),
                avg_nightly_rate_minor=avg_rate,
                avg_demo_rating=avg_rating,
            )
        )
    items.sort(key=lambda i: -i.property_count)
    return items
