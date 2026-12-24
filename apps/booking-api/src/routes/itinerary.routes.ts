import { Router } from 'express';
import { createItineraryItemSchema, createItinerarySchema } from '@tripsphere/validation';
import { authenticate } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { ok, fail } from '../lib/response';
import { prisma } from '../lib/prisma';

const router = Router();

router.get('/itineraries', authenticate, async (req, res, next) => {
  try {
    const list = await prisma.itinerary.findMany({
      where: { userId: req.user!.id },
      include: { items: { orderBy: { startsAt: 'asc' } } },
      orderBy: { startDate: 'asc' },
    });
    return ok(res, req, list);
  } catch (err) {
    return next(err);
  }
});

router.post('/itineraries', authenticate, validateBody(createItinerarySchema), async (req, res, next) => {
  try {
    const created = await prisma.itinerary.create({
      data: {
        userId: req.user!.id,
        title: req.body.title,
        startDate: new Date(`${req.body.startDate}T00:00:00.000Z`),
        endDate: new Date(`${req.body.endDate}T00:00:00.000Z`),
      },
    });
    return ok(res, req, created, 201);
  } catch (err) {
    return next(err);
  }
});

router.post('/itineraries/:id/items', authenticate, validateBody(createItineraryItemSchema), async (req, res, next) => {
  try {
    const itin = await prisma.itinerary.findUnique({ where: { id: String(req.params.id) } });
    if (!itin || itin.userId !== req.user!.id) {
      return fail(res, req, 404, 'ITINERARY_NOT_FOUND', 'Itinerary not found');
    }
    const item = await prisma.itineraryItem.create({
      data: {
        itineraryId: itin.id,
        title: req.body.title,
        category: req.body.category,
        location: req.body.location,
        startsAt: new Date(req.body.startsAt),
        notes: req.body.notes,
      },
    });
    return ok(res, req, item, 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const items = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    return ok(res, req, items);
  } catch (err) {
    return next(err);
  }
});

router.post('/notifications/:id/read', authenticate, async (req, res, next) => {
  try {
    const updated = await prisma.notification.updateMany({
      where: { id: String(req.params.id), userId: req.user!.id },
      data: { status: 'READ', readAt: new Date() },
    });
    return ok(res, req, { updated: updated.count });
  } catch (err) {
    return next(err);
  }
});

export default router;
