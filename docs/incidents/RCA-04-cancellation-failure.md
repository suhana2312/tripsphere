# RCA-04: Cancellation Failure & Duplicate Inventory Release

## Incident Description
A traveler or support agent submits concurrent cancellation requests, or a refund call fails mid-cancellation.

## Root Cause & Fix
- `cancelReservation` executes inside a single PostgreSQL transaction (`reservation.service.ts`).
- `assertValidTransition` rejects `CANCELLED -> CANCELLED` (`409 ALREADY_CANCELLED`).
- `Refund` creation checks `res.refunds.length === 0` to prevent duplicate refunds.
- Regression test: `tests/integration/incidents.test.ts`.
