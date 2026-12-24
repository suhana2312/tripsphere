from decimal import Decimal
import time
from fastapi.testclient import TestClient

from main import app
from search.models import PropertyCandidate, PropertySearchRequest
from search.ranker import compute_destination_analytics, rank_properties

client = TestClient(app)


def _sample_candidates():
    return [
        PropertyCandidate(
            property_id="p1",
            name="Horizon Kyoto Hotel",
            destination_slug="kyoto",
            destination_name="Kyoto",
            category="HOTEL",
            min_nightly_rate_minor=18000,
            available_rooms=4,
            max_guest_capacity=4,
            amenities=["wifi", "spa", "breakfast"],
            demo_rating=Decimal("4.8"),
            is_featured=True,
        ),
        PropertyCandidate(
            property_id="p2",
            name="Alder Kyoto Lodge",
            destination_slug="kyoto",
            destination_name="Kyoto",
            category="ECO_LODGE",
            min_nightly_rate_minor=12000,
            available_rooms=2,
            max_guest_capacity=3,
            amenities=["wifi"],
            demo_rating=Decimal("4.3"),
            is_featured=False,
        ),
        PropertyCandidate(
            property_id="p3",
            name="Soldout Kyoto Villa",
            destination_slug="kyoto",
            destination_name="Kyoto",
            category="VILLA",
            min_nightly_rate_minor=25000,
            available_rooms=0,
            max_guest_capacity=6,
            amenities=["wifi", "pool"],
            demo_rating=Decimal("4.9"),
            is_featured=True,
        ),
    ]


def test_search_excludes_unavailable_and_ranks_correctly():
    req = PropertySearchRequest(
        destination_query="kyoto",
        rooms_needed=1,
        guests=2,
        required_amenities=["wifi", "spa"],
        candidates=_sample_candidates(),
    )
    res = rank_properties(req)
    assert res.total_matched == 2
    ids = [r.property_id for r in res.results]
    assert "p3" not in ids  # 0 available rooms must never be bookable
    assert res.results[0].property_id == "p1"


def test_search_returns_alternatives_when_strict_filter_misses():
    req = PropertySearchRequest(
        destination_query="kyoto",
        rooms_needed=1,
        guests=2,
        max_price_minor=10000,  # too low for all candidates
        candidates=_sample_candidates(),
    )
    res = rank_properties(req)
    assert res.total_matched == 0
    assert len(res.alternatives) >= 1


def test_destination_analytics_endpoint():
    resp = client.post(
        "/analytics/destinations",
        json=[c.model_dump(mode="json") for c in _sample_candidates()],
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["destination_slug"] == "kyoto"
    assert data[0]["property_count"] == 3
    assert data[0]["available_property_count"] == 2


def test_search_benchmark():
    cands = _sample_candidates() * 20
    req = PropertySearchRequest(destination_query="kyoto", candidates=cands)
    start = time.perf_counter()
    res = rank_properties(req)
    elapsed = time.perf_counter() - start
    assert res.total_matched == 40
    assert elapsed < 0.25
