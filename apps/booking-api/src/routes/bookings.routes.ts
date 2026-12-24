import { Router } from 'express';
import {
  cancelReservationSchema,
  createHoldSchema,
  createReservationSchema,
} from '@tripsphere/validation';
import { authenticate } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { ok, fail } from '../lib/response';
import { prisma } from '../lib/prisma';
import { createInventoryHold, releaseHold } from '../services/hold.service';
import { cancelReservation, createPendingReservation } from '../services/reservation.service';
import { createSandboxPaymentIntent, processPaymentWebhook } from '../services/payment.service';

const router = Router();

router.post('/holds', authenticate, validateBody(createHoldSchema), async (req, res, next) => {
  try {
    const result = await createInventoryHold({
      userId: req.user!.id,
      ...req.body,
    });
    return ok(res, req, result, 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/holds/:id', authenticate, async (req, res, next) => {
  try {
    const hold = await prisma.inventoryHold.findUnique({
      where: { id: String(req.params.id) },
      include: { quotation: true, roomType: { include: { property: true } } },
    });
    if (!hold) return fail(res, req, 404, 'HOLD_NOT_FOUND', 'Hold not found');
    if (hold.userId !== req.user!.id && !req.user!.roles.includes('ADMIN')) {
      return fail(res, req, 403, 'FORBIDDEN', 'Unauthorized hold access');
    }
    return ok(res, req, hold);
  } catch (err) {
    return next(err);
  }
});

router.delete('/holds/:id', authenticate, async (req, res, next) => {
  try {
    const released = await releaseHold(String(req.params.id), req.user!.id, req.user!.roles.includes('ADMIN'));
    return ok(res, req, released);
  } catch (err) {
    return next(err);
  }
});

router.post('/reservations', authenticate, validateBody(createReservationSchema), async (req, res, next) => {
  try {
    const idempotencyKey = req.headers['idempotency-key'] as string | undefined;
    const reservation = await createPendingReservation({
      userId: req.user!.id,
      holdId: req.body.holdId,
      guests: req.body.guests,
      idempotencyKey,
    });
    return ok(res, req, reservation, 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/reservations', authenticate, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
    const where = { userId: req.user!.id };
    const [total, items] = await Promise.all([
      prisma.reservation.count({ where }),
      prisma.reservation.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: { property: { include: { destination: true } }, rooms: { include: { roomType: true } }, payments: true, refunds: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return ok(res, req, items, 200, { page, limit, total });
  } catch (err) {
    return next(err);
  }
});

router.get('/reservations/:id', authenticate, async (req, res, next) => {
  try {
    const resRecord = await prisma.reservation.findUnique({
      where: { id: String(req.params.id) },
      include: {
        property: { include: { destination: true, cancellationPolicy: true } },
        rooms: { include: { roomType: true } },
        guests: true,
        quotation: true,
        payments: true,
        refunds: true,
      },
    });
    if (!resRecord) return fail(res, req, 404, 'RESERVATION_NOT_FOUND', 'Reservation not found');
    const isStaff = req.user!.roles.includes('ADMIN') || req.user!.roles.includes('SUPPORT_AGENT');
    if (!isStaff && resRecord.userId !== req.user!.id) {
      return fail(res, req, 403, 'FORBIDDEN', 'You do not have access to this reservation');
    }
    return ok(res, req, resRecord);
  } catch (err) {
    return next(err);
  }
});

router.post('/reservations/:id/cancel', authenticate, validateBody(cancelReservationSchema), async (req, res, next) => {
  try {
    const result = await cancelReservation({
      reservationId: String(req.params.id),
      actorId: req.user!.id,
      actorRoles: req.user!.roles,
      reason: req.body.reason,
    });
    return ok(res, req, result);
  } catch (err) {
    return next(err);
  }
});

router.post('/payments/intent', authenticate, async (req, res, next) => {
  try {
    const { reservationId } = req.body;
    if (!reservationId) return fail(res, req, 400, 'BAD_REQUEST', 'reservationId is required');
    const intent = await createSandboxPaymentIntent(reservationId, req.user!.id);
    return ok(res, req, intent, 201);
  } catch (err) {
    return next(err);
  }
});

router.post('/payments/webhook', async (req, res, next) => {
  try {
    const rawBody = JSON.stringify(req.body);
    const signatureHeader = req.headers['stripe-signature'] as string | undefined;
    const outcome = await processPaymentWebhook({
      rawBody,
      signatureHeader,
      eventId: req.body.eventId,
      eventType: req.body.eventType,
      providerIntentId: req.body.providerIntentId,
      failureReason: req.body.failureReason,
    });
    return ok(res, req, outcome);
  } catch (err) {
    return next(err);
  }
});

export default router;
