import crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { confirmReservationFromPayment } from './reservation.service';

export async function createSandboxPaymentIntent(reservationId: string, userId: string) {
  const reservation = await prisma.reservation.findUnique({ where: { id: reservationId } });
  if (!reservation) throw new AppError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found');
  if (reservation.userId !== userId) throw new AppError(403, 'FORBIDDEN', 'Unauthorized payment attempt');
  if (reservation.status !== 'PENDING_PAYMENT') {
    throw new AppError(409, 'INVALID_RESERVATION_STATE', `Reservation is ${reservation.status}`);
  }

  const providerIntentId = `pi_sandbox_${crypto.randomBytes(8).toString('hex')}`;
  const payment = await prisma.payment.create({
    data: {
      reservationId: reservation.id,
      provider: 'stripe_sandbox',
      providerIntentId,
      amountMinor: reservation.totalAmountMinor,
      currency: reservation.currency,
      status: 'INITIATED',
    },
  });

  return {
    paymentId: payment.id,
    providerIntentId,
    amountMinor: payment.amountMinor,
    currency: payment.currency,
    clientSecret: `${providerIntentId}_secret_sandbox`,
  };
}

export function verifySandboxWebhookSignature(rawBody: string, signatureHeader?: string): boolean {
  if (!signatureHeader) return false;
  const expected = crypto
    .createHmac('sha256', env.stripeWebhookSecret)
    .update(rawBody)
    .digest('hex');
  return signatureHeader === expected || signatureHeader === `sha256=${expected}`;
}

export async function processPaymentWebhook(input: {
  rawBody: string;
  signatureHeader?: string;
  eventId: string;
  eventType: 'payment_intent.succeeded' | 'payment_intent.payment_failed';
  providerIntentId: string;
  failureReason?: string;
}) {
  if (!verifySandboxWebhookSignature(input.rawBody, input.signatureHeader)) {
    throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook signature verification failed');
  }

  // Deduplicate webhook events
  const existingEvent = await prisma.paymentWebhookEvent.findUnique({
    where: { providerEventId: input.eventId },
  });
  if (existingEvent) {
    return { deduplicated: true, eventId: input.eventId };
  }

  const payment = await prisma.payment.findUnique({
    where: { providerIntentId: input.providerIntentId },
  });
  if (!payment) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment intent not found');
  }

  await prisma.paymentWebhookEvent.create({
    data: {
      providerEventId: input.eventId,
      eventType: input.eventType,
      payloadHash: crypto.createHash('sha256').update(input.rawBody).digest('hex'),
    },
  });

  if (input.eventType === 'payment_intent.payment_failed') {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED', failureReason: input.failureReason || 'Card declined in sandbox' },
      });
      await tx.reservation.updateMany({
        where: { id: payment.reservationId, status: 'PENDING_PAYMENT' },
        data: { status: 'PAYMENT_FAILED' },
      });
    });
    return { deduplicated: false, status: 'PAYMENT_FAILED' };
  }

  const outcome = await confirmReservationFromPayment(payment.reservationId, payment.id);
  return { deduplicated: false, ...outcome };
}
