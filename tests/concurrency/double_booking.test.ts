import { describe, it, expect } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { createInventoryHold } from '../../apps/booking-api/src/services/hold.service';

const RUN_DB_TESTS = process.env.RUN_POSTGRES_TESTS === 'true';

describe.skipIf(!RUN_DB_TESTS)('Assessment 07 — PostgreSQL Concurrency & Double-Booking Prevention', () => {
  it('allows only one traveler when two concurrent requests compete for the final room', async () => {
    const prisma = new PrismaClient();
    const users = await prisma.user.findMany({ take: 2 });
    const roomType = await prisma.roomType.findFirst({
      include: { physicalRooms: { where: { isOutOfOrder: false } } },
    });
    expect(users.length).toBeGreaterThanOrEqual(1);
    expect(roomType).toBeTruthy();

    const roomCount = roomType!.physicalRooms.length;
    const checkIn = '2027-03-10';
    const checkOut = '2027-03-12';

    const results = await Promise.allSettled([
      createInventoryHold({ userId: users[0].id, roomTypeId: roomType!.id, checkIn, checkOut, roomCount, guests: 2 }),
      createInventoryHold({ userId: users[0].id, roomTypeId: roomType!.id, checkIn, checkOut, roomCount, guests: 2 }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    await prisma.$disconnect();
  });
});
