# TripSphere FastAPI Travel Engine (`services/travel-engine`)

Covers **Assessment 05 (Python Pricing Engine)** and **Assessment 06 (FastAPI Search/Recommendation)**.

## Pricing Rules & Currency Precision
- All monetary values are integer minor units (e.g., USD cents) computed with Python `decimal.Decimal` and `ROUND_HALF_UP`.
- Adjustments applied in order:
  1. Base nightly rate × room count
  2. Seasonal multiplier (if `stay_date` falls within an active seasonal window)
  3. Weekend multiplier (Friday/Saturday nights, default `1.150x`)
  4. Occupancy surge multiplier (when `current_occupancy_ratio >= 0.80`, default `1.10x`)
  5. Extra guest fees (`max(0, guests - included) * extra_guest_fee_minor * nights`)
  6. Length-of-stay (`>= 5` nights -> 10%) + promo discount (capped at 70%)
  7. Configurable tax (`12%`) + flat per-room service fee (`$15.00`)

## Search Ranking Weights (`weighted_linear_v1`)
| Factor | Default Weight |
|---|---|
| Destination match | `0.25` |
| Availability score | `0.20` |
| Price competitiveness | `0.20` |
| Amenity match | `0.15` |
| Synthetic demo rating | `0.15` |
| Featured boost | `0.05` |

Unavailable properties (`available_rooms < rooms_needed` or `max_guest_capacity < guests`) are strictly excluded from bookable results.

## Running Locally
```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
pytest -v
uvicorn main:app --reload --port 8000
```
