# RCA-05: External Hotel Inventory Provider Outage

## Incident Description
The external mock hotel inventory provider returns a timeout (`504`), outage (`503`), or malformed payload (`502`).

## Root Cause & Fix
- `syncMockExternalInventory` (`mockProvider.service.ts`) isolates provider failures behind explicit `AppError` codes (`PROVIDER_TIMEOUT`, `PROVIDER_OUTAGE`, `PROVIDER_INVALID_RESPONSE`) without corrupting local PostgreSQL inventory.
- BullMQ worker logs failures to `job_failure_records` for controlled retry.
- Regression test: `tests/integration/incidents.test.ts`.
