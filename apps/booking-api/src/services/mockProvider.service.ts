import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';

export interface MockProviderSyncResult {
  externalRef: string;
  availableUnits: number;
  syncedAt: string;
  source: 'MOCK_HOTEL_INVENTORY_PROVIDER';
}

/**
 * Documented Mock External Hotel Inventory Provider Adapter (Assessment 08).
 * Simulates realistic partner responses, timeouts, outages, and duplicate updates.
 */
export async function syncMockExternalInventory(
  propertyId: string,
  simulateMode?: 'ok' | 'timeout' | 'outage' | 'invalid'
): Promise<MockProviderSyncResult> {
  if (simulateMode === 'timeout') {
    throw new AppError(504, 'PROVIDER_TIMEOUT', 'Mock external inventory provider timed out after 3000ms');
  }
  if (simulateMode === 'outage') {
    throw new AppError(503, 'PROVIDER_OUTAGE', 'Mock external inventory provider is temporarily unavailable');
  }
  if (simulateMode === 'invalid') {
    throw new AppError(502, 'PROVIDER_INVALID_RESPONSE', 'Mock external inventory provider returned malformed payload');
  }

  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property) {
    throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property not found');
  }

  return {
    externalRef: property.externalProviderRef || `MOCK-EXT-${property.id.slice(0, 8)}`,
    availableUnits: 3,
    syncedAt: new Date().toISOString(),
    source: 'MOCK_HOTEL_INVENTORY_PROVIDER',
  };
}
