# TripSphere — Complete Technical Audit (`docs/PROJECT_AUDIT.md`)

**Audited Live Deployment**: `https://tripsphere-web-gamma.vercel.app` & `https://tripsphere-engine.vercel.app`  
**Authoritative Specification**: *Project 11: TripSphere — Learner Project Scope & Assessment Handbook (v1.0)*

---

## Executive Summary of Confirmed Defects

| # | Defect | Severity | Affected Files | Root Cause | Affected PDF Assessment |
|---|---|---|---|---|---|
| **1** | **Checkout Pricing Mismatch** (`$435.00 + $54.81 + $15.00 = $504.81` vs Total `$526.56`, `$21.75` unexplained) | **Critical** | `apps/web/src/app/api/v1/holds/route.ts`, `apps/web/src/app/checkout/[holdId]/page.tsx` | FastAPI correctly added `$21.75` (`weekend_delta_minor` for Friday Feb 12 `1.15x` multiplier), but the Next.js `/api/v1/holds` route dropped `weekend_delta_minor`, `seasonal_delta_minor`, `occupancy_delta_minor`, and `extra_guest_minor`, and checkout UI did not render them. | Assessment 01, 05 |
| **2** | **Reservation Persistence Failure** (Showed seeded `TRP-DEMO-2026-0001` `$525.00` instead of newly created `$526.56` booking) | **Critical** | `apps/web/src/app/api/v1/reservations/route.ts`, `apps/web/src/app/checkout/[holdId]/page.tsx` | `GET /api/v1/reservations` always returned static `DEMO_RESERVATIONS`, and checkout redirected to `/account` instead of a dedicated `/booking/[id]` confirmation page. | Assessment 01, 02, 03, 07 |
| **3** | **Search Parameter Reset** (`2027-03-12`–`2027-03-15`, `Guests: 4`, `Rooms: 2` reset to `2027-02-10`–`2027-02-13`, `Guests: 2`, no room count) | **High** | `apps/web/src/components/SearchBar.tsx`, `apps/web/src/app/search/page.tsx`, `apps/web/src/app/properties/[slug]/page.tsx` | `SearchBar` hardcoded `2027-02-10`/`2027-02-13` and ignored URL params; `search/page.tsx` stripped query params from property links; property details page used hardcoded `useState` defaults and omitted `rooms`. | Assessment 01 |
| **4** | **Date & Input Validation Missing** (Reversed dates `2027-03-15` to `2027-03-12` accepted) | **High** | `SearchBar.tsx`, `search/page.tsx`, `properties/[slug]/page.tsx`, `apps/web/src/app/api/v1/holds/route.ts` | Missing `checkOut > checkIn`, past-date, max-stay, room count, and occupancy validation on frontend forms and Next.js API routes. | Assessment 01, 02, 05 |
| **5** | **Authentication & Authorization Bypass** (Account and all 3 staff portals accessible while signed out; unrestricted role tabs) | **Critical** | `apps/web/src/app/account/page.tsx`, `apps/web/src/app/portals/page.tsx`, `apps/web/src/app/api/v1/**` | No auth/role enforcement on Next.js `/api/v1/*` routes; `/portals` exposed `manager \| support \| admin` tabs without checking user role. | Assessment 04 |
| **6** | **Insecure Hold Reference in URL** (Base64-encoded hold/pricing payload in `/checkout/[holdId]`) | **Critical** | `apps/web/src/app/api/v1/holds/route.ts`, `apps/web/src/app/api/v1/holds/[id]/route.ts` | Hold ID was `Buffer.from(JSON.stringify(holdPayload)).toString('base64url')`, exposing internal pricing/expiry in URL. Must be an opaque server-generated ID (`hold_<uuid>`). | Assessment 04, 07 |
| **7** | **Map View Only Showed Text Cards** | **Medium** | `apps/web/src/app/search/page.tsx` | Map view rendered coordinate cards instead of an interactive Leaflet/OpenStreetMap map with price markers and popups. | Assessment 01, 08 |
| **8** | **Incomplete Portals & Checkout UX** | **High** | `apps/web/src/app/portals/page.tsx`, `account/page.tsx`, `properties/[slug]/page.tsx` | Portals lacked full CRUD/inventory calendar/timeline/audit management; property details lacked fullscreen gallery & date-specific availability. | Assessment 01, 08 |
