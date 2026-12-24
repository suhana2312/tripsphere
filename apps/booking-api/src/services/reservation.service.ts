import crypto from 'crypto';
import { Prisma, ReservationStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { reservationConflictsTotal } from '../lib/metrics';

const ALLOWED_TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  PENDING_PAYMENT: ['CONFIRMED', 'PAYMENT_FAILED', 'EXPIRED'],
  PAYMENT_FAILED: ['PENDING_PAYMENT', 'EXPIRED'],
  CONFIRMED: ['CANCELLED'],
  EXPIRED: [],
  CANCELLED: [],
};

export function assertValidTransition(from: ReservationStatus, to: ReservationStatus) {
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new AppError(409, 'INVALID_STATE_TRANSITION', `Cannot transition reservation from ${from} to ${to}`);
  }
}

function generateBookingRef(): string {
  return `TRP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export async function createPendingReservation(input: {
  userId: string;
  holdId: string;
  guests: Array<{ fullName: string; email: string; phone?: string; isPrimary: boolean }>;
  idempotencyKey?: string;
}) {
  if (input.idempotencyKey) {
    const existingIdem = await prisma.idempotencyRecord.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existingIdem) {
      return existingIdem.responseBody;
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const hold = await tx.inventoryHold.findUnique({
      where: { id: input.holdId },
      include: { roomType: true, quotation: true, reservation: true },
    });
    if (!hold) throw new AppError(404, 'HOLD_NOT_FOUND', 'Inventory hold not found');
    if (hold.userId !== input.userId) throw new AppError(403, 'FORBIDDEN', 'Hold belongs to another user');
    if (hold.reservation) return hold.reservation;
    if (hold.status !== 'ACTIVE' || hold.expiresAt <= new Date()) {
      throw new AppError(409, 'HOLD_EXPIRED', 'Inventory hold has expired. Please check availability again.');
    }
    if (!hold.quotation) {
      throw new AppError(400, 'QUOTATION_MISSING', 'Price quotation missing for hold');
    }

    const nights = Math.max(1, Math.round((hold.checkOut.getTime() - hold.checkIn.getTime()) / 86400000));
    const nightlyAvgMinor = Math.round(hold.quotation.totalMinor / nights / hold.roomCount);

    const reservation = await tx.reservation.create({
      data: {
        bookingReference: generateBookingRef(),
        userId: input.userId,
        propertyId: hold.roomType.propertyId,
        holdId: hold.id,
        checkIn: hold.checkIn,
        checkOut: hold.checkOut,
        status: ReservationStatus.PENDING_PAYMENT,
        totalAmountMinor: hold.quotation.totalMinor,
        currency: hold.quotation.currency,
        rooms: {
          create: [{ roomTypeId: hold.roomTypeId, quantity: hold.roomCount, nightlyAvgMinor }],
        },
        guests: {
          create: input.guests,
        },
      },
      include: { rooms: true, guests: true },
    });

    await tx.priceQuotation.update({
      where: { id: hold.quotation.id },
      data: { reservationId: reservation.id },
    });

    return reservation;
  });

  if (input.idempotencyKey) {
    await prisma.idempotencyRecord.create({
      data: {
        idempotencyKey: input.idempotencyKey,
        endpoint: 'POST /api/v1/reservations',
        requestHash: crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex'),
        responseCode: 201,
        responseBody: result as unknown as Prisma.InputJsonValue,
        expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
      },
    });
  }

  return result;
}

export async function confirmReservationFromPayment(reservationId: string, paymentId: string) {
  return prisma.$transaction(async (tx) => {
    const res = await tx.reservation.findUnique({
      where: { id: reservationId },
      include: { hold: { include: { allocations: { where: { isActive: true } } } } },
    });
    if (!res) throw new AppError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found');

    if (res.status === 'CONFIRMED') {
      return { reservation: res, alreadyConfirmed: true, requiresRefund: false };
    }

    // Delayed payment after hold expiration: reconcile & require refund instead of double booking
    if (!res.hold || res.hold.status !== 'ACTIVE' || res.hold.expiresAt <= new Date()) {
      await tx.payment.update({ where: { id: paymentId }, data: { status: 'RECONCILED' } });
      await tx.refund.create({
        data: {
          reservationId: res.id,
          paymentId,
          amountMinor: res.totalAmountMinor,
          penaltyMinor: 0,
          currency: res.currency,
          status: 'PENDING',
          reason: 'Automatic refund: payment arrived after inventory hold expired',
        },
      });
      return { reservation: res, alreadyConfirmed: false, requiresRefund: true };
    }

    assertValidTransition(res.status, 'CONFIRMED');

    try {
      await tx.nightlyRoomAllocation.createMany({
        data: res.hold.allocations.map((a) => ({
          reservationId: res.id,
          physicalRoomId: a.physicalRoomId,
          stayDate: a.stayDate,
          isActive: true,
        })),
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        reservationConflictsTotal.inc();
        throw new AppError(409, 'ALLOCATION_CONFLICT', 'Physical room already allocated');
      }
      throw err;
    }

    await tx.holdAllocation.updateMany({ where: { holdId: res.hold.id }, data: { isActive: false } });
    await tx.inventoryHold.update({ where: { id: res.hold.id }, data: { status: 'CONVERTED' } });
    await tx.payment.update({ where: { id: paymentId }, data: { status: 'SUCCEEDED' } });

    const confirmed = await tx.reservation.update({
      where: { id: res.id },
      data: { status: 'CONFIRMED', confirmedAt: new Date() },
    });

    await tx.notification.create({
      data: {
        userId: res.userId,
        channel: 'EMAIL',
        subject: `Booking Confirmed: ${res.bookingReference}`,
        body: `Your TripSphere reservation ${res.bookingReference} is confirmed.`,
        status: 'PENDING',
      },
    });

    return { reservation: confirmed, alreadyConfirmed: false, requiresRefund: false };
  });
}

export async function cancelReservation(input: {
  reservationId: string;
  actorId: string;
  actorRoles: string[];
  reason: string;
}) {
  return prisma.$transaction(async (tx) => {
    const res = await tx.reservation.findUnique({
      where: { id: input.reservationId },
      include: {
        property: { include: { cancellationPolicy: true } },
        payments: { where: { status: 'SUCCEEDED' } },
        refunds: true,
      },
    });
    if (!res) throw new AppError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found');

    const isPrivileged = input.actorRoles.includes('ADMIN') || input.actorRoles.includes('SUPPORT_AGENT');
    if (!isPrivileged && res.userId !== input.actorId) {
      throw new AppError(403, 'FORBIDDEN', 'You cannot cancel another traveler reservation');
    }

    if (res.status === 'CANCELLED') {
      throw new AppError(409, 'ALREADY_CANCELLED', 'Reservation is already cancelled');
    }

    assertValidTransition(res.status, 'CANCELLED');

    // Release nightly room allocations atomically
    await tx.nightlyRoomAllocation.updateMany({
      where: { reservationId: res.id, isActive: true },
      data: { isActive: false },
    });

    const updated = await tx.reservation.update({
      where: { id: res.id },
      data: {
        status: 'CANCELLED',
        cancellationReason: input.reason,
        cancelledAt: new Date(),
      },
    });

    // Compute refund according to cancellation policy (prevent duplicate refunds)
    let refund = null;
    const paid = res.payments[0];
    if (paid && res.refunds.length === 0) {
      const hoursUntil = (res.checkIn.getTime() - Date.now()) / 3600000;
      const policy = res.property.cancellationPolicy;
      const isFree = hoursUntil >= policy.freeCancelHoursBefore;
      const penaltyMinor = isFree ? 0 : Math.round((paid.amountMinor * Number(policy.penaltyPercent)) / 100);
      const refundableMinor = Math.max(0, paid.amountMinor - penaltyMinor);

      refund = await tx.refund.create({
        data: {
          reservationId: res.id,
          paymentId: paid.id,
          amountMinor: refundableMinor,
          penaltyMinor,
          currency: res.currency,
          status: 'SUCCEEDED',
          providerRefundId: `re_sandbox_${crypto.randomBytes(6).toString('hex')}`,
          reason: input.reason,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: 'RESERVATION_CANCELLED',
        entityType: 'Reservation',
        entityId: res.id,
        metadata: { reason: input.reason, refundId: refund?.id },
      },
    });

    return { reservation: updated, refund };
  });
}
