import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import { DEMO_PROPERTIES, loadState } from '@/lib/serverStore';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const state = await loadState();
  const r = state.reservations[id];
  if (!r) {
    return NextResponse.json({ success: false, error: { code: 'RESERVATION_NOT_FOUND', message: 'Reservation not found.' } }, { status: 404 });
  }
  const isStaff = user!.roles.includes('ADMIN') || user!.roles.includes('SUPPORT_AGENT');
  if (!isStaff && r.userId !== user!.id) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'You do not have access to this reservation.' } }, { status: 403 });
  }

  const prop = DEMO_PROPERTIES.find((p) => p.id === r.propertyId);
  const rt = prop?.roomTypes.find((t) => t.id === r.roomTypeId);

  return NextResponse.json({
    success: true,
    data: {
      ...r,
      property: { name: prop?.name, address: prop?.address, destination: prop?.destination, cancellationPolicy: prop?.cancellationPolicy },
      roomType: { name: rt?.name, bedConfiguration: rt?.bedConfiguration },
    },
  });
}
