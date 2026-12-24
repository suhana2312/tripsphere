import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireAuth, type RoleName } from '@/lib/authServer';
import { DEMO_PROPERTIES, loadState, persistState } from '@/lib/serverStore';

export async function GET(req: Request) {
  const { errorResponse } = await requireAuth(req, ['ADMIN']);
  if (errorResponse) return errorResponse;

  const state = await loadState();
  const allReservations = Object.values(state.reservations);
  const statuses = ['CONFIRMED', 'PENDING_PAYMENT', 'PAYMENT_FAILED', 'EXPIRED', 'CANCELLED'] as const;

  let fastApiHealthy = false;
  try {
    const r = await fetch(`${process.env.TRAVEL_ENGINE_URL || 'https://tripsphere-engine.vercel.app'}/health`, {
      signal: AbortSignal.timeout(2500),
    });
    fastApiHealthy = r.ok;
  } catch {
    fastApiHealthy = false;
  }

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
      systemHealth: {
        frontend: 'ok',
        fastApiEngine: fastApiHealthy ? 'ok' : 'degraded',
        storage: process.env.BLOB_READ_WRITE_TOKEN ? 'vercel_blob_shared_state' : 'local_tmp_fallback',
        payments: process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ? 'stripe_test_mode' : 'local_payment_simulator',
      },
    },
  });
}

export async function PATCH(req: Request) {
  const { user, errorResponse } = await requireAuth(req, ['ADMIN']);
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => ({}));
  const targetUserId = String(body?.userId || '');
  const isActive = typeof body?.isActive === 'boolean' ? body.isActive : undefined;
  const role = body?.role as RoleName | undefined;

  const state = await loadState();
  const target = state.users.find((u) => u.id === targetUserId);
  if (!target) {
    return NextResponse.json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found.' } }, { status: 404 });
  }
  if (isActive !== undefined) target.isActive = isActive;
  if (role && ['TRAVELER', 'PROPERTY_MANAGER', 'SUPPORT_AGENT', 'ADMIN'].includes(role)) {
    target.roles = [role];
  }

  state.auditLogs.unshift({
    id: `al_${crypto.randomUUID().slice(0, 8)}`,
    actorId: user!.id,
    action: 'USER_UPDATED',
    entityType: 'User',
    entityId: target.id,
    createdAt: new Date().toISOString(),
  });

  await persistState(state);
  const { passwordHash: _pw, ...safeUser } = target;
  return NextResponse.json({ success: true, data: safeUser });
}
