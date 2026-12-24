# TripSphere — System Architecture & Data Flow

## 1. System Architecture

```mermaid
flowchart TB
    Browser["Traveler & Staff Browsers (Next.js App Router)"]
    Proxy["Caddy Reverse Proxy (HTTPS / TLS / Rate Limit)"]
    Web["apps/web — Next.js 15 (React, Tailwind, shadcn/ui)"]
    API["apps/booking-api — Node.js + Express (Auth, RBAC, Booking Engine)"]
    Engine["services/travel-engine — Python FastAPI (Pricing, Search Ranking, Analytics)"]
    Worker["apps/worker — BullMQ Worker (Hold Expiry, Emails, Reconciliation)"]
    PG[("PostgreSQL 16 — Authoritative System of Record")]
    Redis[("Redis 7 — Cache & BullMQ Queues")]
    Stripe["Stripe Sandbox / Mock Webhook"]
    Mailpit["Mailpit SMTP (Local Email Testing)"]
    MockProvider["Mock External Hotel Inventory Provider"]

    Browser --> Proxy
    Proxy --> Web
    Proxy --> API
    Web -->|REST /api/v1| API
    API -->|HTTP Internal| Engine
    API -->|Prisma + Transactions| PG
    API -->|Cache & Enqueue| Redis
    Engine -->|Read-Only Queries| PG
    Engine -->|Search Cache| Redis
    Worker -->|Consume Jobs| Redis
    Worker -->|Transactional Updates| PG
    API -->|Payment Intents & Webhooks| Stripe
    Worker -->|Nodemailer SMTP| Mailpit
    API -->|Sync Adapter| MockProvider
```

## 2. Service Boundaries & Entity Ownership

| Service | Owns / Authoritative For | Read-Only Access | Never Owns |
|---|---|---|---|
| **PostgreSQL** | Authoritative persistence for all 34 entities | — | — |
| **Express (`booking-api`)** | Users, Auth/Sessions, RBAC, Properties, Room Inventory, Holds, Reservations, Payments, Refunds, Itineraries, Notifications, Audit Logs, Support Records | Pricing quotes from FastAPI | Floating-point money |
| **FastAPI (`travel-engine`)** | Pricing calculations (`Decimal`), Search ranking scores, Destination analytics | Properties, RoomTypes, SeasonalRates, Inventory | Reservations, Holds, Payments |
| **BullMQ (`worker`)** | Hold expiration, Email delivery, Payment reconciliation, Provider sync, Job failure records | Reservations, Holds | Direct HTTP client sessions |
| **Next.js (`web`)** | UI rendering, client state, URL query sync, accessible forms | Public/authorized API responses | Business rules or auth enforcement |

## 3. Reservation & Hold State Machine

```mermaid
stateDiagram-v2
    [*] --> ACTIVE_HOLD: Create Inventory Hold (10m TTL)
    ACTIVE_HOLD --> RELEASED_HOLD: User Releases Hold
    ACTIVE_HOLD --> EXPIRED_HOLD: TTL Elapsed (Worker)
    ACTIVE_HOLD --> PENDING_PAYMENT: Create Pending Reservation

    PENDING_PAYMENT --> CONFIRMED: Signed Payment Webhook (succeeded)
    PENDING_PAYMENT --> PAYMENT_FAILED: Payment Webhook (failed)
    PENDING_PAYMENT --> EXPIRED: Hold/Payment Window Expired

    CONFIRMED --> CANCELLED: Authorized Cancellation + Atomic Release
    PAYMENT_FAILED --> PENDING_PAYMENT: Retry Payment (if hold still active)
```

## 4. Booking Checkout Sequence

```mermaid
sequenceDiagram
    actor T as Traveler
    participant W as Next.js Web
    participant A as Express Booking API
    participant P as FastAPI Travel Engine
    participant DB as PostgreSQL
    participant S as Stripe Sandbox

    T->>W: Select room & dates (checkIn, checkOut)
    W->>A: POST /api/v1/holds (roomTypeId, checkIn, checkOut, qty)
    A->>P: POST /pricing/quote (Decimal breakdown)
    P-->>A: Quotation (subtotal, seasonal, tax, total, ruleVersion)
    A->>DB: BEGIN TX -> Lock physical rooms (ORDER BY id) -> Insert Hold + HoldAllocations + PriceQuotation -> COMMIT
    DB-->>A: Hold created (expiresAt = now + 10m)
    A-->>W: 201 Created (holdId, expiresAt, quotation)
    T->>W: Enter guest details & click Pay
    W->>A: POST /api/v1/reservations (holdId, guests, idempotencyKey)
    A->>DB: BEGIN TX -> Verify active hold -> Create PENDING_PAYMENT reservation -> COMMIT
    A->>S: Create PaymentIntent (amountMinor, currency)
    S-->>A: clientSecret / sandboxSessionId
    A-->>W: Reservation + PaymentIntent
    S->>A: POST /api/v1/payments/webhook (Stripe-Signature)
    A->>DB: BEGIN TX -> Verify signature -> Dedup event -> Convert HoldAllocations to NightlyRoomAllocations -> CONFIRMED -> COMMIT
```
