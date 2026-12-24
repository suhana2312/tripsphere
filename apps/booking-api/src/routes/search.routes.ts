import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { ok, fail } from '../lib/response';

const router = Router();

router.get('/destinations', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const destinations = await prisma.destination.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { country: { contains: q, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: [{ isPopular: 'desc' }, { name: 'asc' }],
    });
    return ok(res, req, destinations);
  } catch (err) {
    return next(err);
  }
});

router.get('/properties', async (req, res, next) => {
  try {
    const destination = String(req.query.destination || '').trim();
    const category = req.query.category ? String(req.query.category).toUpperCase() : undefined;
    const minRating = req.query.minRating ? Number(req.query.minRating) : undefined;
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 12)));
    const skip = (page - 1) * limit;

    const where = {
      isActive: true,
      ...(destination
        ? {
            OR: [
              { name: { contains: destination, mode: 'insensitive' as const } },
              { destination: { name: { contains: destination, mode: 'insensitive' as const } } },
              { destination: { slug: { contains: destination, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
      ...(category ? { category: category as never } : {}),
      ...(minRating ? { demoRating: { gte: minRating } } : {}),
    };

    const [total, properties] = await Promise.all([
      prisma.property.count({ where }),
      prisma.property.findMany({
        where,
        skip,
        take: limit,
        include: {
          destination: true,
          cancellationPolicy: true,
          images: { orderBy: { sortOrder: 'asc' }, take: 2 },
          amenities: { include: { amenity: true } },
          roomTypes: { where: { isActive: true }, orderBy: { baseRateMinor: 'asc' } },
          ratePlans: { where: { isActive: true, isOffer: true } },
        },
        orderBy: [{ isFeatured: 'desc' }, { demoRating: 'desc' }],
      }),
    ]);

    return ok(res, req, properties, 200, { page, limit, total });
  } catch (err) {
    return next(err);
  }
});

router.get('/properties/:idOrSlug', async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    const property = await prisma.property.findFirst({
      where: isUuid ? { id: idOrSlug } : { slug: idOrSlug },
      include: {
        destination: true,
        cancellationPolicy: true,
        images: { orderBy: { sortOrder: 'asc' } },
        amenities: { include: { amenity: true } },
        roomTypes: {
          where: { isActive: true },
          include: { physicalRooms: { where: { isOutOfOrder: false } } },
          orderBy: { baseRateMinor: 'asc' },
        },
        ratePlans: { where: { isActive: true } },
      },
    });
    if (!property) return fail(res, req, 404, 'PROPERTY_NOT_FOUND', 'Property not found');
    return ok(res, req, property);
  } catch (err) {
    return next(err);
  }
});

export default router;
