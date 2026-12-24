import { describe, it, expect } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import { app } from '../src/app';
import { verifySandboxWebhookSignature } from '../src/services/payment.service';
import { assertValidTransition } from '../src/services/reservation.service';

describe('Assessment 04 — Booking Security & State Machine', () => {
  it('rejects unauthenticated access to protected reservation endpoints', async () => {
    const res = await request(app).get('/api/v1/reservations');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects expired or tampered JWT tokens', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_INVALID');
  });

  it('validates HMAC webhook signatures strictly', () => {
    const payload = JSON.stringify({ eventId: 'evt_1', eventType: 'payment_intent.succeeded' });
    const validSig = crypto
      .createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET || 'whsec_sandbox_test_secret')
      .update(payload)
      .digest('hex');

    expect(verifySandboxWebhookSignature(payload, validSig)).toBe(true);
    expect(verifySandboxWebhookSignature(payload, 'tampered_signature')).toBe(false);
    expect(verifySandboxWebhookSignature(payload, undefined)).toBe(false);
  });

  it('prevents invalid reservation state transitions', () => {
    expect(() => assertValidTransition('CANCELLED', 'CONFIRMED')).toThrow();
    expect(() => assertValidTransition('EXPIRED', 'CONFIRMED')).toThrow();
    expect(() => assertValidTransition('PENDING_PAYMENT', 'CONFIRMED')).not.toThrow();
  });
});
