import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import { getState, saveState } from '@/lib/serverStore';

export async function POST(req: Request) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => ({}));
  const reservationId = String(body?.reservationId || '');
  const outcome: 'succeeded' | 'failed' = body?.outcome === 'failed' ? 'failed' : 'succeeded';

  const state = getState();
  const res = state.reservations[reservationId];
  if (!res) {
    return NextResponse.json({ success: false, error: { code: 'RESERVATION_NOT_FOUND', message: 'Reservation not found.' } }, { status: 404 });
  }
  if (res.userId !== user!.id) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'Unauthorized payment attempt.' } }, { status: 403 });
  }
  if (res.status === 'CONFIRMED') {
    return NextResponse.json({ success: true, data: { reservation: res, payment: res.payment } });
  }
  if (res.status !== 'PENDING_PAYMENT') {
    return NextResponse.json({ success: false, error: { code: 'INVALID_STATE', message: `Reservation is ${res.status}.` } }, { status: 409 });
  }

  const hold = state.holds[res.holdId];
  if (!hold || hold.status !== 'ACTIVE' || new Date(hold.expiresAt).getTime() <= Date.now()) {
    res.status = 'EXPIRED';
    res.allocatedRoomIds = [];
    if (hold) hold.status = 'EXPIRED';
    saveState();
    return NextResponse.json(
      { success: false, error: { code: 'HOLD_EXPIRED', message: 'Inventory hold expired before payment verification.' } },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  const providerIntentId = `pi_sandbox_${crypto.randomBytes(6).toString('hex')}`;

  if (outcome === 'failed') {
    res.payment = {
      id: `pay_${crypto.randomUUID().slice(0, 8)}`,
      providerIntentId,
      status: 'FAILED',
      amountMinor: res.totalAmountMinor,
      failureReason: 'Sandbox card declined (simulated failure)',
    };
    res.status = 'PAYMENT_FAILED';
    res.allocatedRoomIds = [];
    hold.status = 'RELEASED';
    res.timeline.push({ event: 'PAYMENT_FAILED', at: now, detail: 'Sandbox card declined; inventory released' });
    state.notifications.unshift({
      id: `notif_${crypto.randomUUID().slice(0, 8)}`,
      userId: res.userId,
      subject: `Payment Failed: ${res.bookingReference}`,
      body: 'Your sandbox payment was declined. No booking was confirmed.',
      status: 'UNREAD',
      createdAt: now,
    });
    saveState();
    return NextResponse.json(
      { success: false, error: { code: 'PAYMENT_FAILED', message: 'Sandbox payment was declined. Reservation was NOT confirmed.' } },
      { status: 402 }
    );
  }

  res.payment = {
    id: `pay_${crypto.randomUUID().slice(0, 8)}`,
    providerIntentId,
    status: 'SUCCEEDED',
    amountMinor: res.totalAmountMinor,
  };
  res.status = 'CONFIRMED';
  hold.status = 'CONVERTED';
  res.timeline.push({ event: 'PAYMENT_SUCCEEDED', at: now, detail: `Intent ${providerIntentId}` });
  res.timeline.push({ event: 'CONFIRMED', at: now, detail: `Booking ${res.bookingReference} confirmed` });

  state.notifications.unshift({
    id: `notif_${crypto.randomUUID().slice(0, 8)}`,
    userId: res.userId,
    subject: `Booking Confirmed: ${res.bookingReference}`,
    body: `Payment of $${(res.totalAmountMinor / 100).toFixed(2)} verified. Your stay is confirmed.`,
    status: 'UNREAD',
    createdAt: now,
  });

  state.auditLogs.unshift({
    id: `al_${crypto.randomUUID().slice(0, 8)}`,
    actorId: user!.id,
    action: 'RESERVATION_CONFIRMED',
    entityType: 'Reservation',
    entityId: res.id,
    createdAt: now,
  });

  saveState();
  return NextResponse.json({ success: true, data: { reservation: res, payment: res.payment } }, { status: 201 });
}
