import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import { DEMO_PROPERTIES, getState, saveState } from '@/lib/serverStore';

export async function GET(req: Request) {
  const { errorResponse } = await requireAuth(req, ['SUPPORT_AGENT', 'ADMIN']);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const ref = (searchParams.get('ref') || '').trim().toLowerCase();
  const state = getState();

  const bookings = Object.values(state.reservations)
    .filter((r) => !ref || r.bookingReference.toLowerCase().includes(ref))
    .map((r) => ({
      ...r,
      property: { name: DEMO_PROPERTIES.find((p) => p.id === r.propertyId)?.name || 'Unknown' },
      supportRecords: state.supportRecords.filter((s) => s.reservationId === r.id),
    }));

  return NextResponse.json({ success: true, data: bookings });
}

export async function POST(req: Request) {
  const { user, errorResponse } = await requireAuth(req, ['SUPPORT_AGENT', 'ADMIN']);
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => ({}));
  const reservationId = String(body?.reservationId || '');
  const internalNote = String(body?.internalNote || '').trim();
  if (!reservationId || !internalNote) {
    return NextResponse.json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'reservationId and internalNote required.' } }, { status: 400 });
  }

  const state = getState();
  const record = {
    id: `sup_${crypto.randomUUID().slice(0, 8)}`,
    reservationId,
    agentId: user!.id,
    category: String(body?.category || 'INVESTIGATION'),
    internalNote,
    createdAt: new Date().toISOString(),
  };
  state.supportRecords.unshift(record);
  saveState();
  return NextResponse.json({ success: true, data: record }, { status: 201 });
}
