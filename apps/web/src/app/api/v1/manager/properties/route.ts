import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import { DEMO_PROPERTIES, getState, saveState } from '@/lib/serverStore';

export async function GET(req: Request) {
  const { user, errorResponse } = await requireAuth(req, ['PROPERTY_MANAGER', 'ADMIN']);
  if (errorResponse) return errorResponse;

  const state = getState();
  const manager = state.users.find((u) => u.id === user!.id);
  const isAdmin = user!.roles.includes('ADMIN');

  const properties = isAdmin
    ? DEMO_PROPERTIES
    : DEMO_PROPERTIES.filter((p) => manager?.assignedPropertyIds.includes(p.id));

  const propIds = new Set(properties.map((p) => p.id));
  const reservations = Object.values(state.reservations).filter((r) => propIds.has(r.propertyId));

  return NextResponse.json({
    success: true,
    data: {
      properties,
      reservations,
      metrics: {
        totalReservations: reservations.length,
        confirmedCount: reservations.filter((r) => r.status === 'CONFIRMED').length,
        cancelledCount: reservations.filter((r) => r.status === 'CANCELLED').length,
        sandboxRevenueMinor: reservations.filter((r) => r.status === 'CONFIRMED').reduce((s, r) => s + r.totalAmountMinor, 0),
      },
    },
  });
}

export async function PUT(req: Request) {
  const { user, errorResponse } = await requireAuth(req, ['PROPERTY_MANAGER', 'ADMIN']);
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => ({}));
  const propertyId = String(body?.propertyId || '');
  const roomTypeId = String(body?.roomTypeId || '');
  const blockedUnits = Number(body?.blockedUnits ?? 0);

  const state = getState();
  const manager = state.users.find((u) => u.id === user!.id);
  if (!user!.roles.includes('ADMIN') && !manager?.assignedPropertyIds.includes(propertyId)) {
    return NextResponse.json({ success: false, error: { code: 'PROPERTY_FORBIDDEN', message: 'Not assigned to this property.' } }, { status: 403 });
  }

  const prop = DEMO_PROPERTIES.find((p) => p.id === propertyId);
  const rt = prop?.roomTypes.find((r) => r.id === roomTypeId);
  if (!rt) return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'Room type not found.' } }, { status: 404 });

  const committed = Object.values(state.reservations).filter((r) => r.roomTypeId === roomTypeId && r.status === 'CONFIRMED').length;
  if (rt.physicalRooms.length - blockedUnits < committed) {
    return NextResponse.json(
      { success: false, error: { code: 'INVENTORY_COMMITTED', message: `Cannot block rooms below ${committed} confirmed booking(s).` } },
      { status: 409 }
    );
  }

  state.inventoryOverrides[roomTypeId] = { blockedUnits };
  saveState();
  return NextResponse.json({ success: true, data: { roomTypeId, blockedUnits } });
}
