import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import { DEMO_PROPERTIES, loadState, persistState } from '@/lib/serverStore';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const reason = String(body?.reason || '').trim();
  if (reason.length < 3) {
    return NextResponse.json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Cancellation reason is required.' } }, { status: 400 });
  }

  const state = await loadState();
  const res = state.reservations[id];
  if (!res) {
    return NextResponse.json({ success: false, error: { code: 'RESERVATION_NOT_FOUND', message: 'Reservation not found.' } }, { status: 404 });
  }
  const isStaff = user!.roles.includes('ADMIN') || user!.roles.includes('SUPPORT_AGENT');
  if (!isStaff && res.userId !== user!.id) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'Cannot cancel another traveler reservation.' } }, { status: 403 });
  }
  if (res.status === 'CANCELLED') {
    return NextResponse.json({ success: false, error: { code: 'ALREADY_CANCELLED', message: 'Reservation is already cancelled.' } }, { status: 409 });
  }
  if (res.status !== 'CONFIRMED' && res.status !== 'PENDING_PAYMENT' && res.status !== 'PAYMENT_FAILED') {
    return NextResponse.json({ success: false, error: { code: 'INVALID_STATE', message: `Cannot cancel reservation in ${res.status} state.` } }, { status: 409 });
  }

  const prop = DEMO_PROPERTIES.find((p) => p.id === res.propertyId);
  const policyName = prop?.cancellationPolicy.name || 'Flexible 24h';
  const penaltyPct = policyName.includes('Strict') ? 100 : policyName.includes('Moderate') ? 25 : 0;

  const now = new Date().toISOString();
  res.status = 'CANCELLED';
  res.cancellationReason = reason;
  res.cancelledAt = now;
  res.allocatedRoomIds = [];

  const hold = state.holds[res.holdId];
  if (hold && hold.status === 'ACTIVE') {
    hold.status = 'RELEASED';
  }

  if (res.payment?.status === 'SUCCEEDED' && !res.refund) {
    const penaltyMinor = Math.round((res.payment.amountMinor * penaltyPct) / 100);
    const refundableMinor = Math.max(0, res.payment.amountMinor - penaltyMinor);
    res.refund = {
      id: `ref_${crypto.randomUUID().slice(0, 8)}`,
      providerRefundId: `sim_ref_${crypto.randomBytes(6).toString('hex')}`,
      amountMinor: refundableMinor,
      penaltyMinor,
      status: 'SUCCEEDED',
      reason,
      createdAt: now,
    };
  }

  res.timeline.push({
    event: 'RESERVATION_CANCELLED',
    at: now,
    detail: res.refund ? `Refunded $${(res.refund.amountMinor / 100).toFixed(2)} (${policyName})` : 'Cancelled before payment',
  });

  state.notifications.unshift({
    id: `notif_${crypto.randomUUID().slice(0, 8)}`,
    userId: res.userId,
    subject: `Reservation Cancelled: ${res.bookingReference}`,
    body: res.refund ? `Refund of $${(res.refund.amountMinor / 100).toFixed(2)} processed.` : 'Reservation cancelled.',
    status: 'UNREAD',
    createdAt: now,
  });

  state.auditLogs.unshift({
    id: `al_${crypto.randomUUID().slice(0, 8)}`,
    actorId: user!.id,
    action: 'RESERVATION_CANCELLED',
    entityType: 'Reservation',
    entityId: res.id,
    createdAt: now,
  });

  await persistState(state);
  return NextResponse.json({ success: true, data: { reservation: res, refund: res.refund } });
}
