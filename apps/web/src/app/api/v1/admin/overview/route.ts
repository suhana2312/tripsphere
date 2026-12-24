import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import { DEMO_PROPERTIES, getState } from '@/lib/serverStore';

export async function GET(req: Request) {
  const { errorResponse } = await requireAuth(req, ['ADMIN']);
  if (errorResponse) return errorResponse;

  const state = getState();
  const allReservations = Object.values(state.reservations);
  const statuses = ['CONFIRMED', 'PENDING_PAYMENT', 'PAYMENT_FAILED', 'EXPIRED', 'CANCELLED'] as const;

  return NextResponse.json({
    success: true,
    data: {
      users: state.users.map(({ passwordHash: _pw, ...u }) => u),
      properties: DEMO_PROPERTIES.length,
      totalReservations: allReservations.length,
      activeHolds: Object.values(state.holds).filter((h) => h.status === 'ACTIVE').length,
      reservationsByStatus: statuses.map((s) => ({
        status: s,
        _count: { id: allReservations.filter((r) => r.status === s).length },
      })),
      failedJobs: [],
      auditLogs: state.auditLogs.slice(0, 30),
    },
  });
}
