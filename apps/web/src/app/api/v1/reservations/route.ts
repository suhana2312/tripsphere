import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import { DEMO_PROPERTIES, getState, saveState } from '@/lib/serverStore';

function enrichReservation(r: ReturnType<typeof getState>['reservations'][string]) {
  const prop = DEMO_PROPERTIES.find((p) => p.id === r.propertyId);
  const rt = prop?.roomTypes.find((t) => t.id === r.roomTypeId);
  return {
    ...r,
    property: { name: prop?.name, destination: prop?.destination, cancellationPolicy: prop?.cancellationPolicy },
    roomType: { name: rt?.name, bedConfiguration: rt?.bedConfiguration },
  };
}

export async function GET(req: Request) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const state = getState();
  const mine = Object.values(state.reservations)
    .filter((r) => r.userId === user!.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(enrichReservation);

  return NextResponse.json({ success: true, data: mine });
}

export async function POST(req: Request) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => ({}));
  const holdId = String(body?.holdId || '');
  const guests = Array.isArray(body?.guests) ? body.guests : [];

  if (!holdId || guests.length === 0 || !guests[0]?.fullName || !String(guests[0]?.email || '').includes('@')) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'Valid holdId and primary guest name/email are required.' } },
      { status: 400 }
    );
  }

  const state = getState();
  const hold = state.holds[holdId];
  if (!hold) {
    return NextResponse.json({ success: false, error: { code: 'HOLD_NOT_FOUND', message: 'Inventory hold not found.' } }, { status: 404 });
  }
  if (hold.userId !== user!.id) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'Hold belongs to another user.' } }, { status: 403 });
  }
  if (hold.status !== 'ACTIVE' || new Date(hold.expiresAt).getTime() <= Date.now()) {
    hold.status = 'EXPIRED';
    saveState();
    return NextResponse.json({ success: false, error: { code: 'HOLD_EXPIRED', message: 'Inventory hold has expired. Please check availability again.' } }, { status: 409 });
  }

  // Idempotent return if reservation already created for this hold
  const existing = Object.values(state.reservations).find((r) => r.holdId === holdId);
  if (existing) {
    return NextResponse.json({ success: true, data: enrichReservation(existing) });
  }

  const id = `res_${crypto.randomUUID()}`;
  const bookingReference = `TRP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  const newRes = {
    id,
    bookingReference,
    userId: user!.id,
    propertyId: hold.propertyId,
    roomTypeId: hold.roomTypeId,
    holdId: hold.id,
    checkIn: hold.checkIn,
    checkOut: hold.checkOut,
    roomCount: hold.roomCount,
    guestsCount: hold.guests,
    allocatedRoomIds: hold.allocatedRoomIds,
    status: 'PENDING_PAYMENT' as const,
    totalAmountMinor: hold.quotation.totalMinor,
    currency: hold.quotation.currency,
    quotation: hold.quotation,
    guests: guests.map((g: { fullName: string; email: string; phone?: string; isPrimary?: boolean }, idx: number) => ({
      fullName: String(g.fullName).trim(),
      email: String(g.email).trim(),
      phone: g.phone ? String(g.phone).trim() : undefined,
      isPrimary: idx === 0 || Boolean(g.isPrimary),
    })),
    createdAt: now,
    timeline: [
      { event: 'HOLD_CREATED', at: hold.createdAt, detail: `Hold ${hold.id}` },
      { event: 'RESERVATION_PENDING_PAYMENT', at: now, detail: `Ref ${bookingReference}` },
    ],
  };

  state.reservations[id] = newRes;
  saveState();

  return NextResponse.json({ success: true, data: enrichReservation(newRes) }, { status: 201 });
}
