import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import {
  DEMO_PROPERTIES,
  getAvailablePhysicalRoomIds,
  getState,
  saveState,
  validateBookingDates,
} from '@/lib/serverStore';

const ENGINE_URL = process.env.TRAVEL_ENGINE_URL || 'https://tripsphere-engine.vercel.app';

export async function POST(req: Request) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => ({}));
  const roomTypeId = String(body?.roomTypeId || '');
  const checkIn = String(body?.checkIn || '');
  const checkOut = String(body?.checkOut || '');
  const roomCount = Number(body?.roomCount || 1);
  const guests = Number(body?.guests || 2);

  const dateErr = validateBookingDates(checkIn, checkOut);
  if (dateErr) {
    return NextResponse.json({ success: false, error: { code: 'INVALID_DATES', message: dateErr } }, { status: 400 });
  }
  if (!Number.isInteger(roomCount) || roomCount < 1 || roomCount > 10 || !Number.isInteger(guests) || guests < 1 || guests > 40) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_COUNTS', message: 'Room count (1-10) and guests (1-40) must be positive integers.' } },
      { status: 400 }
    );
  }

  const prop = DEMO_PROPERTIES.find((p) => p.roomTypes.some((r) => r.id === roomTypeId));
  const rt = prop?.roomTypes.find((r) => r.id === roomTypeId);
  if (!prop || !rt) {
    return NextResponse.json({ success: false, error: { code: 'ROOM_TYPE_NOT_FOUND', message: 'Selected room type does not exist.' } }, { status: 404 });
  }
  if (guests > rt.maxOccupancy * roomCount) {
    return NextResponse.json(
      { success: false, error: { code: 'OCCUPANCY_EXCEEDED', message: `Max occupancy for ${roomCount} room(s) is ${rt.maxOccupancy * roomCount} guests.` } },
      { status: 400 }
    );
  }

  const state = getState();
  const availableIds = getAvailablePhysicalRoomIds(state, rt.id, checkIn, checkOut);
  if (availableIds.length < roomCount) {
    return NextResponse.json(
      { success: false, error: { code: 'INVENTORY_UNAVAILABLE', message: `Only ${availableIds.length} room(s) available for selected dates.` } },
      { status: 409 }
    );
  }

  // Authoritative FastAPI Pricing Engine call
  let quotation;
  try {
    const resp = await fetch(`${ENGINE_URL}/pricing/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_type_id: rt.id,
        check_in: checkIn,
        check_out: checkOut,
        room_count: roomCount,
        guests,
        max_occupancy_per_room: rt.maxOccupancy,
        base_rate_minor: rt.baseRateMinor,
      }),
    });
    if (resp.ok) {
      const q = await resp.json();
      quotation = {
        id: `qt_${crypto.randomUUID().slice(0, 12)}`,
        ruleVersion: q.rule_version,
        baseSubtotalMinor: q.base_subtotal_minor,
        seasonalDeltaMinor: q.seasonal_delta_minor,
        weekendDeltaMinor: q.weekend_delta_minor,
        occupancyDeltaMinor: q.occupancy_delta_minor,
        extraGuestMinor: q.extra_guest_minor,
        discountMinor: q.discount_minor,
        taxMinor: q.tax_minor,
        serviceFeeMinor: q.service_fee_minor,
        totalMinor: q.total_minor,
        currency: q.currency,
      };
    }
  } catch {
    // fallback below
  }

  if (!quotation) {
    const nights = Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000);
    const baseSubtotal = rt.baseRateMinor * roomCount * nights;
    const tax = Math.round(baseSubtotal * 0.12);
    const serviceFee = 1500 * roomCount;
    quotation = {
      id: `qt_${crypto.randomUUID().slice(0, 12)}`,
      ruleVersion: '2026.1.0-fallback',
      baseSubtotalMinor: baseSubtotal,
      seasonalDeltaMinor: 0,
      weekendDeltaMinor: 0,
      occupancyDeltaMinor: 0,
      extraGuestMinor: 0,
      discountMinor: 0,
      taxMinor: tax,
      serviceFeeMinor: serviceFee,
      totalMinor: baseSubtotal + tax + serviceFee,
      currency: 'USD',
    };
  }

  // Opaque server-generated Hold ID (no encoded payload in URL)
  const holdId = `hold_${crypto.randomUUID()}`;
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  state.holds[holdId] = {
    id: holdId,
    userId: user!.id,
    propertyId: prop.id,
    roomTypeId: rt.id,
    checkIn,
    checkOut,
    roomCount,
    guests,
    allocatedRoomIds: availableIds.slice(0, roomCount),
    status: 'ACTIVE',
    expiresAt,
    quotation,
    createdAt: new Date().toISOString(),
  };
  saveState();

  return NextResponse.json({ success: true, data: { holdId, expiresAt, quotation } }, { status: 201 });
}
