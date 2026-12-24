# RCA-01: Concurrent Double Booking Prevention

## Incident Description
Two travelers simultaneously attempt to reserve the final remaining physical room of a `RoomType` for overlapping stay dates (`2027-03-10` to `2027-03-12`).

## Reproduction Steps
1. Identify a `RoomType` with 1 remaining unallocated `PhysicalRoom`.
2. Fire two concurrent `POST /api/v1/holds` requests with independent connections.

## Expected vs Actual Behavior
- **Expected**: One request succeeds (`201 Created`); the second fails safely (`409 INVENTORY_UNAVAILABLE`).
- **Actual (Fixed)**: Deterministic `SELECT ... FROM physical_rooms ORDER BY id FOR UPDATE` combined with PostgreSQL partial unique indexes (`uq_active_hold_room_night`, `uq_active_reservation_room_night`) rejects the second transaction.

## Root Cause (if unprotected)
Read-then-write availability checks without row-level locking or database unique constraints allow race conditions.

## Implemented Fix & Prevention
- Authoritative PostgreSQL partial unique indexes in `database/migrations/001_init.sql`.
- Deterministic row locking in `apps/booking-api/src/services/hold.service.ts`.
- Regression test: `tests/concurrency/double_booking.test.ts`.
