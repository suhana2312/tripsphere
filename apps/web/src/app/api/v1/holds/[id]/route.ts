import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import { DEMO_PROPERTIES, loadState, persistState } from '@/lib/serverStore';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const state = await loadState();
  const hold = state.holds[id];
  if (!hold) {
    return NextResponse.json({ success: false, error: { code: 'HOLD_NOT_FOUND', message: 'Inventory hold not found.' } }, { status: 404 });
  }
  if (hold.userId !== user!.id && !user!.roles.includes('ADMIN')) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'You do not own this inventory hold.' } }, { status: 403 });
  }

  const prop = DEMO_PROPERTIES.find((p) => p.id === hold.propertyId);
  const rt = prop?.roomTypes.find((r) => r.id === hold.roomTypeId);

  return NextResponse.json({
    success: true,
    data: {
      ...hold,
      roomType: { name: rt?.name, property: { name: prop?.name, cancellationPolicy: prop?.cancellationPolicy } },
    },
  });
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const state = await loadState();
  const hold = state.holds[id];
  if (!hold) {
    return NextResponse.json({ success: false, error: { code: 'HOLD_NOT_FOUND', message: 'Hold not found.' } }, { status: 404 });
  }
  if (hold.userId !== user!.id && !user!.roles.includes('ADMIN')) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden.' } }, { status: 403 });
  }
  if (hold.status === 'ACTIVE') {
    hold.status = 'RELEASED';
    await persistState(state);
  }
  return NextResponse.json({ success: true, data: hold });
}
