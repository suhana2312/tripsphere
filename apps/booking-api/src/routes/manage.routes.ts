import { Router } from 'express';
import { updateInventorySchema } from '@tripsphere/validation';
import { authenticate } from '../middleware/auth';
import { requirePropertyAccess, requireRoles } from '../middleware/rbac';
import { validateBody } from '../middleware/validate';
import { ok, fail } from '../lib/response';
import { prisma } from '../lib/prisma';
import { syncMockExternalInventory } from '../services/mockProvider.service';

const router = Router();

// Property Manager endpoints
router.get('/manager/properties', authenticate, requireRoles('PROPERTY_MANAGER', 'ADMIN'), async (req, res, next) => {
  try {
    const isAdmin = req.user!.roles.includes('ADMIN');
    const properties = await prisma.property.findMany({
      where: isAdmin ? undefined : { staffAssignments: { some: { userId: req.user!.id } } },
      include: { destination: true, roomTypes: true },
    });
    return ok(res, req, properties);
  } catch (err) {
    return next(err);
  }
});

router.get('/manager/properties/:propertyId/reservations', authenticate, requireRoles('PROPERTY_MANAGER', 'ADMIN'), requirePropertyAccess, async (req, res, next) => {
  try {
    const reservations = await prisma.reservation.findMany({
      where: { propertyId: String(req.params.propertyId) },
      include: { rooms: { include: { roomType: true } }, payments: true, refunds: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return ok(res, req, reservations);
  } catch (err) {
    return next(err);
  }
});

router.put('/manager/properties/:propertyId/inventory', authenticate, requireRoles('PROPERTY_MANAGER', 'ADMIN'), requirePropertyAccess, validateBody(updateInventorySchema), async (req, res, next) => {
  try {
    const { roomTypeId, inventoryDate, totalUnits, blockedUnits, overrideRateMinor } = req.body;
    const dt = new Date(`${inventoryDate}T00:00:00.000Z`);

    // Prevent reducing inventory below existing confirmed allocations
    const committed = await prisma.nightlyRoomAllocation.count({
      where: { physicalRoom: { roomTypeId }, stayDate: dt, isActive: true },
    });
    if (totalUnits - blockedUnits < committed) {
      return fail(res, req, 409, 'INVENTORY_COMMITTED', `Cannot reduce available units below ${committed} confirmed bookings`);
    }

    const updated = await prisma.roomInventoryByDate.upsert({
      where: { roomTypeId_inventoryDate: { roomTypeId, inventoryDate: dt } },
      update: { totalUnits, blockedUnits, overrideRateMinor },
      create: { roomTypeId, inventoryDate: dt, totalUnits, blockedUnits, overrideRateMinor },
    });
    return ok(res, req, updated);
  } catch (err) {
    return next(err);
  }
});

// Support Agent endpoints
router.get('/support/bookings', authenticate, requireRoles('SUPPORT_AGENT', 'ADMIN'), async (req, res, next) => {
  try {
    const ref = String(req.query.ref || '').trim();
    const bookings = await prisma.reservation.findMany({
      where: ref ? { bookingReference: { contains: ref, mode: 'insensitive' } } : undefined,
      include: { property: true, payments: true, refunds: true, supportRecords: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return ok(res, req, bookings);
  } catch (err) {
    return next(err);
  }
});

router.post('/support/records', authenticate, requireRoles('SUPPORT_AGENT', 'ADMIN'), async (req, res, next) => {
  try {
    const { reservationId, category, internalNote } = req.body;
    const record = await prisma.supportRecord.create({
      data: { reservationId, agentId: req.user!.id, category: category || 'GENERAL', internalNote },
    });
    return ok(res, req, record, 201);
  } catch (err) {
    return next(err);
  }
});

// Admin endpoints
router.get('/admin/overview', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const [users, properties, reservations, failedJobs, auditLogs] = await Promise.all([
      prisma.user.count(),
      prisma.property.count(),
      prisma.reservation.groupBy({ by: ['status'], _count: { id: true } }),
      prisma.jobFailureRecord.findMany({ where: { resolvedAt: null }, orderBy: { createdAt: 'desc' }, take: 20 }),
      prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
    ]);
    return ok(res, req, { users, properties, reservationsByStatus: reservations, failedJobs, auditLogs });
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/provider-sync/:propertyId', authenticate, requireRoles('ADMIN', 'PROPERTY_MANAGER'), async (req, res, next) => {
  try {
    const simulate = req.query.simulate as 'ok' | 'timeout' | 'outage' | 'invalid' | undefined;
    const result = await syncMockExternalInventory(String(req.params.propertyId), simulate);
    return ok(res, req, result);
  } catch (err) {
    return next(err);
  }
});

export default router;
