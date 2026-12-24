-- ============================================================================
-- TripSphere Authoritative PostgreSQL Constraints & Concurrency Migration
-- Run after `prisma migrate` or directly during bootstrap.
-- ============================================================================

-- 1. Partial unique indexes: Prevent double-booking of the same physical room
--    on the same stay_date across active holds AND active reservations.
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_hold_room_night
  ON hold_allocations (physical_room_id, stay_date)
  WHERE is_active = true;

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_reservation_room_night
  ON nightly_room_allocations (physical_room_id, stay_date)
  WHERE is_active = true;

-- 2. Check constraints for date ranges and minor-unit monetary integrity
ALTER TABLE inventory_holds
  DROP CONSTRAINT IF EXISTS chk_hold_dates_valid,
  ADD CONSTRAINT chk_hold_dates_valid CHECK (check_out > check_in),
  DROP CONSTRAINT IF EXISTS chk_hold_room_count_pos,
  ADD CONSTRAINT chk_hold_room_count_pos CHECK (room_count > 0);

ALTER TABLE reservations
  DROP CONSTRAINT IF EXISTS chk_reservation_dates_valid,
  ADD CONSTRAINT chk_reservation_dates_valid CHECK (check_out > check_in),
  DROP CONSTRAINT IF EXISTS chk_reservation_total_nonneg,
  ADD CONSTRAINT chk_reservation_total_nonneg CHECK (total_amount_minor >= 0);

ALTER TABLE payments
  DROP CONSTRAINT IF EXISTS chk_payment_amount_pos,
  ADD CONSTRAINT chk_payment_amount_pos CHECK (amount_minor > 0);

ALTER TABLE refunds
  DROP CONSTRAINT IF EXISTS chk_refund_amount_nonneg,
  ADD CONSTRAINT chk_refund_amount_nonneg CHECK (amount_minor >= 0 AND penalty_minor >= 0);

ALTER TABLE room_types
  DROP CONSTRAINT IF EXISTS chk_room_base_rate_pos,
  ADD CONSTRAINT chk_room_base_rate_pos CHECK (base_rate_minor > 0),
  DROP CONSTRAINT IF EXISTS chk_room_occupancy_pos,
  ADD CONSTRAINT chk_room_occupancy_pos CHECK (max_occupancy >= 1 AND max_adults >= 1);

-- 3. Composite search performance indexes
CREATE INDEX IF NOT EXISTS idx_properties_search
  ON properties (is_active, category, demo_rating DESC);

CREATE INDEX IF NOT EXISTS idx_room_inventory_lookup
  ON room_inventory_by_date (room_type_id, inventory_date);
