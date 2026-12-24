import { NextResponse } from 'next/server';
import { DEMO_PROPERTIES, getAvailablePhysicalRoomIds, loadState, validateBookingDates } from '@/lib/serverStore';

export async function GET(req: Request, context: { params: Promise<{ idOrSlug: string }> }) {
  const { idOrSlug } = await context.params;
  const { searchParams } = new URL(req.url);
  const checkIn = searchParams.get('checkIn') || '';
  const checkOut = searchParams.get('checkOut') || '';

  if (checkIn || checkOut) {
    const err = validateBookingDates(checkIn, checkOut);
    if (err) return NextResponse.json({ success: false, error: { code: 'INVALID_DATES', message: err } }, { status: 400 });
  }

  const prop = DEMO_PROPERTIES.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
  if (!prop) {
    return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'Property not found' } }, { status: 404 });
  }

  const state = await loadState();
  const roomTypes = prop.roomTypes.map((rt) => {
    const blocked = state.inventoryOverrides[rt.id]?.blockedUnits ?? 0;
    const availableIds = checkIn && checkOut
      ? getAvailablePhysicalRoomIds(state, rt.id, checkIn, checkOut)
      : rt.physicalRooms.slice(0, Math.max(0, rt.physicalRooms.length - blocked)).map((r) => r.id);
    return { ...rt, availableCount: availableIds.length };
  });

  return NextResponse.json({ success: true, data: { ...prop, roomTypes } });
}
