# RCA-03: Payment Mismatch & Late Webhook After Hold Expiration

## Incident Description
A payment webhook arrives after the 10-minute `InventoryHold` has expired, or with an invalid signature / duplicate `eventId`.

## Root Cause & Fix
- Signature verified via `verifySandboxWebhookSignature` (`payment.service.ts`).
- Duplicate `eventId` deduplicated via `payment_webhook_events` unique index.
- Late successful payment after hold expiry marks payment `RECONCILED` and creates a `PENDING` `Refund` instead of confirming an expired hold (`confirmReservationFromPayment` in `reservation.service.ts`).
- Regression test: `tests/integration/incidents.test.ts`.
