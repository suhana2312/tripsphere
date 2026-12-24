import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { reservationConflictsTotal } from '../lib/metrics';

function enumerateStayDates(checkInStr: string, checkOutStr: string): Date[] {
  const dates: Date[] = [];
  const cur = new Date(`${checkInStr}T00:00:00.000Z`);
  const end = new Date(`${checkOutStr}T00:00:00.000Z`);
  while (cur < end) {
    dates.push(new Date(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}

async function fetchPythonPriceQuote(params: {
  roomTypeId: string;
  checkIn: string;
  checkOut: string;
  roomCount: number;
  guests: number;
  maxOccupancy: number;
  baseRateMinor: number;
  currency: string;
  promoDiscountPercent: number;
}) {
  try {
    const resp = await fetch(`${env.travelEngineUrl}/pricing/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_type_id: params.roomTypeId,
        check_in: params.checkIn,
        check_out: params.checkOut,
        room_count: params.roomCount,
        guests: params.guests,
        max_occupancy_per_room: params.maxOccupancy,
        base_rate_minor: params.baseRateMinor,
        currency: params.currency,
        promo_discount_percent: params.promoDiscountPercent,
        quotation_ttl_minutes: env.holdDurationMinutes,
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (resp.ok) {
      return await resp.json();
    }
  } catch {
    // Fallback deterministic minor-unit calculation if travel-engine is temporarily unreachable
  }

  const nights = enumerateStayDates(params.checkIn, params.checkOut).length;
  const baseSubtotal = params.baseRateMinor * params.roomCount * nights;
  const taxMinor = Math.round(baseSubtotal * 0.12);
  const serviceFeeMinor = 1500 * params.roomCount;
  return {
    rule_version: '2026.1.0-fallback',
    base_subtotal_minor: baseSubtotal,
    seasonal_delta_minor: 0,
    weekend_delta_minor: 0,
    extra_guest_minor: 0,
    discount_minor: 0,
    tax_minor: taxMinor,
    service_fee_minor: serviceFeeMinor,
    total_minor: baseSubtotal + taxMinor + serviceFeeMinor,
    expires_at: new Date(Date.now() + env.holdDurationMinutes * 60000).toISOString(),
  };
}

export async function createInventoryHold(input: {
  userId: string;
  roomTypeId: string;
  checkIn: string;
  checkOut: string;
  roomCount: number;
  guests: number;
}) {
  const stayDates = enumerateStayDates(input.checkIn, input.checkOut);
  if (stayDates.length === 0 || stayDates.length > 90) {
    throw new AppError(400, 'INVALID_DATE_RANGE', 'Stay must be between 1 and 90 nights');
  }

  const roomType = await prisma.roomType.findUnique({
    where: { id: input.roomTypeId },
    include: { property: { include: { ratePlans: { where: { isActive: true, isOffer: true } } } } },
  });
  if (!roomType || !roomType.isActive) {
    throw new AppError(404, 'ROOM_TYPE_NOT_FOUND', 'Room type not found');
  }
  if (input.guests > roomType.maxOccupancy * input.roomCount) {
    throw new AppError(400, 'OCCUPANCY_EXCEEDED', 'Guests exceed maximum room occupancy');
  }

  const promoPct = roomType.property.ratePlans[0]?.discountPercent
    ? Number(roomType.property.ratePlans[0].discountPercent)
    : 0;

  const quote = await fetchPythonPriceQuote({
    roomTypeId: roomType.id,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    roomCount: input.roomCount,
    guests: input.guests,
    maxOccupancy: roomType.maxOccupancy,
    baseRateMinor: roomType.baseRateMinor,
    currency: roomType.currency,
    promoDiscountPercent: promoPct,
  });

  const expiresAt = new Date(Date.now() + env.holdDurationMinutes * 60 * 1000);

  try {
    return await prisma.$transaction(
      async (tx) => {
        // Deterministically lock physical rooms in UUID order to prevent deadlocks
        const physicalRooms = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM physical_rooms
          WHERE room_type_id = ${roomType.id}::uuid AND is_out_of_order = false
          ORDER BY id ASC
          FOR UPDATE
        `;

        if (physicalRooms.length < input.roomCount) {
          throw new AppError(409, 'INVENTORY_UNAVAILABLE', 'Insufficient physical rooms available');
        }

        // Find rooms that have zero active holds AND zero active reservations across all stayDates
        const selectedRoomIds: string[] = [];
        for (const pr of physicalRooms) {
          const conflictingHold = await tx.holdAllocation.findFirst({
            where: {
              physicalRoomId: pr.id,
              isActive: true,
              stayDate: { in: stayDates },
              hold: { status: 'ACTIVE', expiresAt: { gt: new Date() } },
            },
          });
          if (conflictingHold) continue;

          const conflictingRes = await tx.nightlyRoomAllocation.findFirst({
            where: {
              physicalRoomId: pr.id,
              isActive: true,
              stayDate: { in: stayDates },
            },
          });
          if (conflictingRes) continue;

          selectedRoomIds.push(pr.id);
          if (selectedRoomIds.length === input.roomCount) break;
        }

        if (selectedRoomIds.length < input.roomCount) {
          reservationConflictsTotal.inc();
          throw new AppError(409, 'INVENTORY_UNAVAILABLE', 'Selected room is no longer available for these dates');
        }

        const hold = await tx.inventoryHold.create({
          data: {
            userId: input.userId,
            roomTypeId: roomType.id,
            checkIn: new Date(`${input.checkIn}T00:00:00.000Z`),
            checkOut: new Date(`${input.checkOut}T00:00:00.000Z`),
            roomCount: input.roomCount,
            guests: input.guests,
            status: 'ACTIVE',
            expiresAt,
          },
        });

        const allocData = selectedRoomIds.flatMap((physicalRoomId) =>
          stayDates.map((stayDate) => ({
            holdId: hold.id,
            physicalRoomId,
            stayDate,
            isActive: true,
          }))
        );
        await tx.holdAllocation.createMany({ data: allocData });

        const quotation = await tx.priceQuotation.create({
          data: {
            holdId: hold.id,
            roomTypeId: roomType.id,
            ruleVersion: String(quote.rule_version),
            baseSubtotalMinor: Number(quote.base_subtotal_minor),
            seasonalDeltaMinor: Number(quote.seasonal_delta_minor),
            weekendDeltaMinor: Number(quote.weekend_delta_minor),
            extraGuestMinor: Number(quote.extra_guest_minor),
            discountMinor: Number(quote.discount_minor),
            taxMinor: Number(quote.tax_minor),
            serviceFeeMinor: Number(quote.service_fee_minor),
            totalMinor: Number(quote.total_minor),
            currency: roomType.currency,
            breakdownJson: quote as Prisma.InputJsonValue,
            expiresAt,
          },
        });

        return { hold, quotation };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }
    );
  } catch (err) {
    if (err instanceof AppError) throw err;
    if ((err as { code?: string }).code === 'P2002') {
      reservationConflictsTotal.inc();
      throw new AppError(409, 'INVENTORY_CONFLICT', 'Concurrent reservation conflict detected; room is held by another traveler');
    }
    throw err;
  }
}

export async function releaseHold(holdId: string, userId: string, isAdmin = false) {
  const hold = await prisma.inventoryHold.findUnique({ where: { id: holdId } });
  if (!hold) throw new AppError(404, 'HOLD_NOT_FOUND', 'Inventory hold not found');
  if (!isAdmin && hold.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not own this inventory hold');
  }
  if (hold.status !== 'ACTIVE') return hold;

  return prisma.$transaction(async (tx) => {
    await tx.holdAllocation.updateMany({ where: { holdId }, data: { isActive: false } });
    return tx.inventoryHold.update({ where: { id: holdId }, data: { status: 'RELEASED' } });
  });
}
