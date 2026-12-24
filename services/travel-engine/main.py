from typing import List
from fastapi import FastAPI
from pricing.calculator import calculate_cancellation, calculate_price_quote
from pricing.models import (
    CancellationRequest,
    CancellationResponse,
    PriceQuoteRequest,
    PriceQuoteResponse,
)
from search.models import (
    DestinationAnalyticsItem,
    PropertyCandidate,
    PropertySearchRequest,
    PropertySearchResponse,
)
from search.ranker import compute_destination_analytics, rank_properties

app = FastAPI(
    title="TripSphere Travel Engine",
    version="1.0.0",
    description="FastAPI Pricing, Search Ranking, and Destination Analytics Service",
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "travel-engine"}


@app.get("/ready")
def ready():
    return {"status": "ready", "service": "travel-engine"}


@app.post("/pricing/quote", response_model=PriceQuoteResponse)
def quote_price(payload: PriceQuoteRequest):
    return calculate_price_quote(payload)


@app.post("/pricing/cancellation", response_model=CancellationResponse)
def quote_cancellation(payload: CancellationRequest):
    return calculate_cancellation(payload)


@app.post("/search/properties", response_model=PropertySearchResponse)
def search_properties(payload: PropertySearchRequest):
    return rank_properties(payload)


@app.post("/analytics/destinations", response_model=List[DestinationAnalyticsItem])
def destination_analytics(candidates: List[PropertyCandidate]):
    return compute_destination_analytics(candidates)
