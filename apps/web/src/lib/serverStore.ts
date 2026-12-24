import fs from 'fs';
import crypto from 'crypto';
import { get, put } from '@vercel/blob';
import { DEMO_DESTINATIONS, DEMO_PROPERTIES } from './demoStore';
import type { RoleName } from './authServer';

const STATE_PATH = '/tmp/tripsphere-state.json';
const BLOB_KEY = 'tripsphere/authoritative-state.json';

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone?: string;
  roles: RoleName[];
  assignedPropertyIds: string[];
  isActive: boolean;
}

export interface StoredQuotation {
  id: string;
  ruleVersion: string;
  baseSubtotalMinor: number;
  seasonalDeltaMinor: number;
  weekendDeltaMinor: number;
  occupancyDeltaMinor: number;
  extraGuestMinor: number;
  discountMinor: number;
  taxMinor: number;
  serviceFeeMinor: number;
  totalMinor: number;
  currency: string;
}

export interface StoredHold {
  id: string;
  userId: string;
  propertyId: string;
  roomTypeId: string;
  checkIn: string;
  checkOut: string;
  roomCount: number;
  guests: number;
  allocatedRoomIds: string[];
  status: 'ACTIVE' | 'CONVERTED' | 'RELEASED' | 'EXPIRED';
  expiresAt: string;
  quotation: StoredQuotation;
  createdAt: string;
}

export interface StoredReservation {
  id: string;
  bookingReference: string;
  userId: string;
  propertyId: string;
  roomTypeId: string;
  holdId: string;
  checkIn: string;
  checkOut: string;
  roomCount: number;
  guestsCount: number;
  allocatedRoomIds: string[];
  status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'PAYMENT_FAILED' | 'EXPIRED' | 'CANCELLED';
  totalAmountMinor: number;
  currency: string;
  quotation: StoredQuotation;
  guests: Array<{ fullName: string; email: string; phone?: string; isPrimary: boolean }>;
  payment?: {
    id: string;
    provider: 'stripe_test_mode' | 'local_payment_simulator';
    providerIntentId: string;
    status: 'INITIATED' | 'SUCCEEDED' | 'FAILED';
    amountMinor: number;
    failureReason?: string;
  };
  refund?: {
    id: string;
    providerRefundId: string;
    amountMinor: number;
    penaltyMinor: number;
    status: 'SUCCEEDED' | 'PENDING' | 'FAILED';
    reason: string;
    createdAt: string;
  };
  cancellationReason?: string;
  cancelledAt?: string;
  createdAt: string;
  timeline: Array<{ event: string; at: string; detail?: string }>;
}

export interface StoredNotification {
  id: string;
  userId: string;
  subject: string;
  body: string;
  status: 'UNREAD' | 'READ';
  createdAt: string;
}

export interface StoredItinerary {
  id: string;
  userId: string;
  reservationId?: string;
  title: string;
  items: Array<{ id: string; title: string; category: string; location?: string; startsAt: string; notes?: string }>;
}

export interface StoredSupportRecord {
  id: string;
  reservationId: string;
  agentId: string;
  category: string;
  internalNote: string;
  createdAt: string;
}

export interface StoredAuditLog {
  id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
}

export interface ServerState {
  users: StoredUser[];
  holds: Record<string, StoredHold>;
  reservations: Record<string, StoredReservation>;
  notifications: StoredNotification[];
  itineraries: StoredItinerary[];
  supportRecords: StoredSupportRecord[];
  auditLogs: StoredAuditLog[];
  inventoryOverrides: Record<string, { blockedUnits: number; overrideRateMinor?: number }>;
}

function hashPassword(pw: string): string {
  return crypto.createHash('sha256').update(`ts_salt_${pw}`).digest('hex');
}

export function verifyPassword(pw: string, hash: string): boolean {
  return hashPassword(pw) === hash;
}

function createInitialState(): ServerState {
  const defaultHash = hashPassword('TripSphere!2026');
  return {
    users: [
      { id: 'u-traveler', email: 'traveler@tripsphere.local', passwordHash: defaultHash, fullName: 'Maya Lin', roles: ['TRAVELER'], assignedPropertyIds: [], isActive: true },
      { id: 'u-manager', email: 'manager@tripsphere.local', passwordHash: defaultHash, fullName: 'Julian Vance', roles: ['PROPERTY_MANAGER'], assignedPropertyIds: DEMO_PROPERTIES.slice(0, 9).map((p) => p.id), isActive: true },
      { id: 'u-support', email: 'support@tripsphere.local', passwordHash: defaultHash, fullName: 'Elena Rostova', roles: ['SUPPORT_AGENT'], assignedPropertyIds: [], isActive: true },
      { id: 'u-admin', email: 'admin@tripsphere.local', passwordHash: defaultHash, fullName: 'Marcus Sterling', roles: ['ADMIN'], assignedPropertyIds: [], isActive: true },
    ],
    holds: {},
    reservations: {
      'res-seed-1': {
        id: 'res-seed-1',
        bookingReference: 'TRP-SEED-2026-0001',
        userId: 'u-traveler',
        propertyId: DEMO_PROPERTIES[0].id,
        roomTypeId: DEMO_PROPERTIES[0].roomTypes[0].id,
        holdId: 'hold-seed-1',
        checkIn: '2027-04-10',
        checkOut: '2027-04-13',
        roomCount: 1,
        guestsCount: 2,
        allocatedRoomIds: [DEMO_PROPERTIES[0].roomTypes[0].physicalRooms[0].id],
        status: 'CONFIRMED',
        totalAmountMinor: 52656,
        currency: 'USD',
        quotation: {
          id: 'qt-seed-1',
          ruleVersion: '2026.1.0',
          baseSubtotalMinor: 43500,
          seasonalDeltaMinor: 0,
          weekendDeltaMinor: 2175,
          occupancyDeltaMinor: 0,
          extraGuestMinor: 0,
          discountMinor: 0,
          taxMinor: 5481,
          serviceFeeMinor: 1500,
          totalMinor: 52656,
          currency: 'USD',
        },
        guests: [{ fullName: 'Maya Lin', email: 'traveler@tripsphere.local', isPrimary: true }],
        payment: {
          id: 'pay-seed-1',
          provider: 'local_payment_simulator',
          providerIntentId: 'sim_seed_0001',
          status: 'SUCCEEDED',
          amountMinor: 52656,
        },
        createdAt: new Date().toISOString(),
        timeline: [
          { event: 'HOLD_CREATED', at: new Date().toISOString(), detail: 'Initial seeded hold' },
          { event: 'PAYMENT_SUCCEEDED', at: new Date().toISOString(), detail: 'Sandbox payment verified' },
          { event: 'CONFIRMED', at: new Date().toISOString(), detail: 'Reservation confirmed' },
        ],
      },
    },
    notifications: [
      { id: 'notif-1', userId: 'u-traveler', subject: 'Welcome to TripSphere', body: 'Your seeded Kyoto stay TRP-SEED-2026-0001 is confirmed.', status: 'UNREAD', createdAt: new Date().toISOString() },
    ],
    itineraries: [
      {
        id: 'itin-1',
        userId: 'u-traveler',
        reservationId: 'res-seed-1',
        title: 'Kyoto Cultural Escape',
        items: [
          { id: 'item-1', title: `Check-in at ${DEMO_PROPERTIES[0].name}`, category: 'STAY', location: 'Kyoto, Japan', startsAt: '2027-04-10T15:00:00Z' },
          { id: 'item-2', title: 'Fushimi Inari Morning Walk', category: 'ACTIVITY', location: 'Fushimi Ward, Kyoto', startsAt: '2027-04-11T08:00:00Z' },
        ],
      },
    ],
    supportRecords: [],
    auditLogs: [
      { id: 'al-1', actorId: 'u-admin', action: 'SYSTEM_INITIALIZED', entityType: 'Platform', entityId: 'tripsphere', createdAt: new Date().toISOString() },
    ],
    inventoryOverrides: {},
  };
}

declare global {
  var __tripsphereState: ServerState | undefined;
}

export async function loadState(): Promise<ServerState> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const result = await get(BLOB_KEY, { access: 'private' });
      if (result && result.statusCode === 200 && result.stream) {
        const text = await new Response(result.stream).text();
        const parsed = JSON.parse(text) as ServerState;
        expireStaleHoldsInMemory(parsed);
        globalThis.__tripsphereState = parsed;
        return parsed;
      }
    } catch {
      // First boot before blob exists
    }
  }

  if (!globalThis.__tripsphereState) {
    try {
      if (fs.existsSync(STATE_PATH)) {
        globalThis.__tripsphereState = JSON.parse(fs.readFileSync(STATE_PATH, 'utf-8'));
      }
    } catch {
      // ignore
    }
  }

  if (!globalThis.__tripsphereState) {
    globalThis.__tripsphereState = createInitialState();
    await persistState(globalThis.__tripsphereState);
  }

  expireStaleHoldsInMemory(globalThis.__tripsphereState);
  return globalThis.__tripsphereState;
}

export async function persistState(state: ServerState): Promise<void> {
  globalThis.__tripsphereState = state;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    await put(BLOB_KEY, JSON.stringify(state), {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
    });
    return;
  }
  try {
    fs.writeFileSync(STATE_PATH, JSON.stringify(state), 'utf-8');
  } catch {
    // ignore
  }
}

function expireStaleHoldsInMemory(state: ServerState) {
  const now = Date.now();
  for (const h of Object.values(state.holds)) {
    if (h.status === 'ACTIVE' && new Date(h.expiresAt).getTime() <= now) {
      h.status = 'EXPIRED';
    }
  }
}

export function datesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function getAvailablePhysicalRoomIds(state: ServerState, roomTypeId: string, checkIn: string, checkOut: string): string[] {
  const prop = DEMO_PROPERTIES.find((p) => p.roomTypes.some((r) => r.id === roomTypeId));
  const rt = prop?.roomTypes.find((r) => r.id === roomTypeId);
  if (!rt) return [];

  const blockedUnits = state.inventoryOverrides[roomTypeId]?.blockedUnits ?? 0;
  const activePool = rt.physicalRooms.slice(0, Math.max(0, rt.physicalRooms.length - blockedUnits));

  const occupied = new Set<string>();
  for (const h of Object.values(state.holds)) {
    if (h.roomTypeId === roomTypeId && h.status === 'ACTIVE' && datesOverlap(h.checkIn, h.checkOut, checkIn, checkOut)) {
      h.allocatedRoomIds.forEach((id) => occupied.add(id));
    }
  }
  for (const r of Object.values(state.reservations)) {
    if (r.roomTypeId === roomTypeId && (r.status === 'CONFIRMED' || r.status === 'PENDING_PAYMENT') && datesOverlap(r.checkIn, r.checkOut, checkIn, checkOut)) {
      r.allocatedRoomIds.forEach((id) => occupied.add(id));
    }
  }

  return activePool.map((pr) => pr.id).filter((id) => !occupied.has(id));
}

export function validateBookingDates(checkIn: string, checkOut: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) {
    return 'Dates must be in YYYY-MM-DD format.';
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  if (checkIn < todayStr) {
    return 'Check-in date cannot be in the past.';
  }
  if (checkOut <= checkIn) {
    return 'Check-out date must be strictly after check-in date.';
  }
  const nights = Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000);
  if (nights > 90) {
    return 'Maximum stay duration is 90 nights.';
  }
  return null;
}

export { DEMO_DESTINATIONS, DEMO_PROPERTIES, hashPassword };
