import { describe, it, expect } from 'vitest';
import { syncMockExternalInventory } from '../../apps/booking-api/src/services/mockProvider.service';
import { verifySandboxWebhookSignature } from '../../apps/booking-api/src/services/payment.service';
import { assertValidTransition } from '../../apps/booking-api/src/services/reservation.service';

describe('Assessment 15 — Incident Simulation Regression Suite', () => {
  it('Incident 3: rejects payment webhook with mismatched signature', () => {
    expect(verifySandboxWebhookSignature('{"eventId":"evt_bad"}', 'bad_sig')).toBe(false);
  });

  it('Incident 4: prevents duplicate cancellation / invalid state transition', () => {
    expect(() => assertValidTransition('CANCELLED', 'CANCELLED')).toThrow();
  });

  it('Incident 5: surfaces safe 503/504 errors during external provider outage or timeout', async () => {
    await expect(syncMockExternalInventory('00000000-0000-0000-0000-000000000001', 'timeout')).rejects.toThrow();
    await expect(syncMockExternalInventory('00000000-0000-0000-0000-000000000001', 'outage')).rejects.toThrow();
  });
});
