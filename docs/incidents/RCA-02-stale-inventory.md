# RCA-02: Stale Cached Inventory

## Incident Description
Search results cached in Redis show 1 room available, while the authoritative PostgreSQL database has 0 rooms remaining.

## Reproduction Steps
1. Cache search response in Redis.
2. Reserve the final room directly via `POST /api/v1/holds`.
3. Second traveler clicks "Reserve" from stale search UI.

## Expected vs Actual Behavior
- **Expected**: Hold creation rechecks PostgreSQL authoritatively, rejects with `409 INVENTORY_UNAVAILABLE`, and invalidates stale cache.

## Root Cause
Trusting read-cache availability during write/hold operations.

## Implemented Fix & Prevention
- `createInventoryHold` always queries PostgreSQL inside a transaction (`hold.service.ts`), never Redis.
