import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(150),
  phone: z.string().max(40).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const createHoldSchema = z
  .object({
    roomTypeId: z.string().uuid(),
    checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    roomCount: z.number().int().min(1).max(10).default(1),
    guests: z.number().int().min(1).max(20).default(2),
  })
  .refine((d) => d.checkOut > d.checkIn, {
    message: 'checkOut must be strictly after checkIn',
    path: ['checkOut'],
  });

export const createReservationSchema = z.object({
  holdId: z.string().uuid(),
  guests: z
    .array(
      z.object({
        fullName: z.string().min(2).max(150),
        email: z.string().email(),
        phone: z.string().max(40).optional(),
        isPrimary: z.boolean().default(false),
      })
    )
    .min(1),
});

export const cancelReservationSchema = z.object({
  reason: z.string().min(3).max(500),
});

export const updateInventorySchema = z.object({
  roomTypeId: z.string().uuid(),
  inventoryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalUnits: z.number().int().min(0).max(500),
  blockedUnits: z.number().int().min(0).max(500).default(0),
  overrideRateMinor: z.number().int().positive().nullable().optional(),
});

export const createItinerarySchema = z.object({
  title: z.string().min(2).max(150),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const createItineraryItemSchema = z.object({
  title: z.string().min(2).max(180),
  category: z.enum(['STAY', 'FLIGHT', 'ACTIVITY', 'DINING', 'TRANSFER']),
  location: z.string().max(200).optional(),
  startsAt: z.string().datetime(),
  notes: z.string().max(1000).optional(),
});
