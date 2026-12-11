# ALIFEO Task 2 — Functional & QA Testing Checklist

**Project:** ALIFEO Venue Discovery & Booking Management Platform  
**Prepared by:** Aryaman Chhaperwal  
**Audit Date:** 2026-12-11  
**Verification Environment:** Node.js `v24.19.0`, Vitest `v2.1.9` + Supertest + `MongoMemoryReplSet`, Live Dev Servers (`http://localhost:5173` / `http://localhost:5000`), Headless Chrome (`--dump-dom`).

---

## Verification Scope Legend
- **PASS (Automated / Live API / Headless DOM):** Directly verified by automated Vitest unit/integration tests, live HTTP API E2E checks against the running dev server, and/or headless Chrome DOM rendering.
- **NOT TESTED (Interactive / External):** Feature is implemented in code, but interactive mouse/touch visual interaction (e.g., dragging Leaflet map pins on mobile viewports, browser geolocation prompt UI) or external cloud services (`STORAGE_PROVIDER=s3`, external Docker/Atlas `mongod`) were not interactively executed in a windowed browser or against external credentials.

---

## 1. Build, Typecheck & Automated Test Suite

| Test ID | Check | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| BLD-01 | `npm run typecheck` (`server` + `client`) | Exit code `0` with zero TypeScript errors | Exited `0` across both `server` (`tsc --noEmit`) and `client` (`tsc --noEmit`) | PASS |
| BLD-02 | `npm run build` (`server` + `client`) | Exit code `0`; `server/dist` and `client/dist` generated | `tsc -p tsconfig.json` and `vite build` (`dist/assets/*`, 4615 modules) exited `0` | PASS |
| BLD-03 | `npm test` (Vitest suite) | All unit and integration suites pass | `5/5` test files, `10/10` tests passed in `14.74s` | PASS |
| BLD-04 | Live `dev:memory` boot & auto-seed | API (`:5000`) & Vite (`:5173`) start and seed demo DB | Started `MongoMemoryReplSet`, seeded 4 users, 4 cities, 4 categories, 6 venues | PASS |

---

## 2. Customer Application

| Test ID | Module | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| CUST-01 | Homepage & Navigation | Load `/` in Vite dev server and headless Chrome | Page renders ALIFEO branding, search bar, and 5 approved seeded venues | Headless Chrome DOM (`76,819` bytes) rendered `"The Glasshouse Pavilion"` and `"Search venue name"` | PASS |
| CUST-02 | Venue Discovery & City Filter | `GET /api/venues` and `?city=bengaluru&minGuests=100&facilities=parking,ac` | Returns approved published venues matching city, capacity, and facilities | Returned `5` total public venues; `1` matching Bengaluru + capacity + facilities filter | PASS |
| CUST-03 | Geolocation Nearby Search | `GET /api/venues?lat=12.9716&lng=77.5946&radiusKm=15&sort=distance` | Returns venues sorted by spherical distance with `distanceKm` | Returned `2` nearby venues with computed `distanceKm=4.4` (also verified in Vitest) | PASS |
| CUST-04 | Event Date Availability Filter | Filter `GET /api/venues?eventDate=YYYY-MM-DD` when all slots on a date are `Booked` | Booked-out venue excluded; reappears when booking is cancelled | Verified in `auditExpansion.test.ts`: count `0` while `FULL_DAY` accepted, `1` after cancel | PASS |
| CUST-05 | Venue Detail & Photo Gallery | Load `/venues/the-glasshouse-pavilion` via API and headless Chrome | Returns venue description, facilities, pricing, map coords, and spaces | Live API returned `2` spaces; headless Chrome DOM (`96,995` bytes) rendered `"Grand Atrium Hall"` | PASS |
| CUST-06 | Availability Calendar & Slots | `GET /api/venues/:id/availability?startDate=YYYY-MM-DD` | Returns per-space slots (`MORNING`, `AFTERNOON`, `EVENING`, `FULL_DAY`) | Live API returned 4 slots; verified `FULL_DAY` conflict propagation in `slotsAndGeo.test.ts` | PASS |
| CUST-07 | Booking Request Submission | Customer submits `POST /api/venue-booking-requests` | Creates `Pending` request (`isConfirmedBooking: false`); slot stays open | Live API & Vitest returned `201`, `status: Pending`, `confirmed: False` | PASS |
| CUST-08 | Customer Booking History & Cancel | `GET /api/customer/venue-booking-requests` & `PATCH .../cancel` | Lists own requests; cancelling `Accepted` booking frees slot | Live API returned `3` customer requests; Vitest confirmed `Accepted` cancel frees slot | PASS |
| CUST-09 | Form Validation & Stale Handling | Submit booking for already-blocked/unavailable slot or duplicate `Pending` | Server returns `409 Conflict` with clear message | Verified `409` on duplicate `Pending` (incl. `Promise.all` race) and stale blocked slot | PASS |
| CUST-10 | Interactive Map & Geolocation UI | Click List/Map toggle, map pins, and browser geolocation prompt in windowed browser | Leaflet tiles and interactive markers respond smoothly across desktop/mobile | Leaflet `VenueMap` implemented with OSM tiles/attribution; interactive clicks not executed in windowed browser | NOT TESTED |

---

## 3. Venue Partner Dashboard

| Test ID | Module | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| PART-01 | Partner Registration & Onboarding | Register `partner` role, complete `POST /api/partner/onboarding` | Account created (`Pending` verification); blocked from venues pre-onboarding | Verified in `authAndRbac.test.ts` (`403 PARTNER_ONBOARDING_REQUIRED` pre-onboard, `201` on onboard) | PASS |
| PART-02 | Partner Login & Stats | Login as `partner@alifeo.demo`, call `GET /api/partner/stats` | Returns partner profile and accurate venue/request counts | Live API returned `6` venues (`5` published, `1` pending review) | PASS |
| PART-03 | Venue Create, Edit & Delete | Create venue, edit details, delete venue with/without active `Accepted` bookings | Create/edit succeed; delete blocked (`409`) if upcoming `Accepted` booking exists; succeeds otherwise | Verified in `authAndRbac.test.ts` and `auditExpansion.test.ts` | PASS |
| PART-04 | Venue Space Management | `POST` & `PATCH` `/api/partner/venues/:venueId/spaces/:spaceId` | Creates and edits individual space name, capacity, pricing, and active state | Verified in `auditExpansion.test.ts` (`200`, updated name persisted) | PASS |
| PART-05 | Image Upload Validation & Delete | Upload spoofed text file as `.jpg`; upload valid PNG; reorder/delete | Spoofed file rejected (`400`); valid PNG accepted (`201`) via magic-byte inspection | Verified in `authAndRbac.test.ts` (`400` on invalid buffer, `201` on valid PNG header) | PASS |
| PART-06 | Availability & Offline Blocks | Create `TelephoneBooking` offline block and release it | Immediately blocks slot + `FULL_DAY` overlap on customer availability; release reopens | Verified in `bookingAndConcurrency.test.ts` and live API (`morningAvail=False`, `fullDayAvail=False`) | PASS |
| PART-07 | Incoming Booking Decisions | Accept, reject, mark follow-up, and cancel booking requests | Accept locks slot; reject/cancel record `statusHistory` | Verified across `bookingAndConcurrency.test.ts`, `auditExpansion.test.ts`, and live API | PASS |
| PART-08 | Partner Data Isolation | Partner B attempts to modify Partner A's venue | Strictly denied (`403 Forbidden`) | Verified in `authAndRbac.test.ts` (`403`) | PASS |

---

## 4. Administrator Dashboard

| Test ID | Module | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| ADM-01 | Admin Auth & Role Enforcement | Public register as `admin` rejected; non-admin calling `/api/admin/*` denied | Public `admin` registration rejected (`422`); customer/partner receive `403` | Verified in `authAndRbac.test.ts` | PASS |
| ADM-02 | Admin Stats & Moderation Queue | `GET /api/admin/stats`, `partners?verificationStatus=Pending`, `venues?approvalStatus=PendingReview` | Accurate counts and pending queues returned | Live API returned `1` pending partner, `1` pending venue, `2` accepted bookings | PASS |
| ADM-03 | Partner Approve / Pause / Reject | Approve partner; pause partner | Approved partner venues visible; paused partner venues hidden from public discovery | Verified in `adminAndAudit.test.ts` (`1` venue before pause, `0` after pause) | PASS |
| ADM-04 | Venue Moderation & Listing Edit | Approve/publish venue, pause/reject venue, edit venue pricing/description | Status updates cleanly and respects public visibility | Verified in `adminAndAudit.test.ts` | PASS |
| ADM-05 | Booking Search & Filters | `GET /api/admin/venue-booking-requests` with `venueId`, `cityId`, `eventDate`, `status` | Returns filtered platform bookings | Verified in `auditExpansion.test.ts` and live API | PASS |
| ADM-06 | Cities, Categories & Settings | Create/update cities, categories, and `PlatformSetting` | Persisted and reflected in `/api/meta/*` | Verified in `adminAndAudit.test.ts` and `auditExpansion.test.ts` | PASS |
| ADM-07 | Immutable Audit Trail | Admin actions create `AuditLog`; `AuditLogModel.updateMany` attempted | Audit entries saved; update/delete attempts throw immutability error | Verified in `adminAndAudit.test.ts` (`>=5` logs, `updateMany` rejected) | PASS |

---

## 5. Critical Booking Logic & Concurrency Summary

| Test ID | Rule Verified | Actual Result | Status |
|---|---|---|---|
| BOOK-01 | `Pending` request does NOT block availability | Confirmed via `bookingAndConcurrency.test.ts` and live API | PASS |
| BOOK-02 | Concurrent `Accept` race (`Promise.all`) | Exactly 1 succeeds (`200`), competitor receives `409` or system auto-reject | PASS |
| BOOK-03 | Concurrent same-customer duplicate `Pending` (`Promise.all`) | Partial unique index guarantees `201` + `409 DUPLICATE_PENDING_REQUEST` | PASS |
| BOOK-04 | `FULL_DAY` vs partial slot overlap (`MORNING`/`EVENING`) | Confirmed in unit tests, integration tests, and live API (`fullDayAvail=False`) | PASS |
| BOOK-05 | Offline block cannot overwrite `Accepted` booking | Returns `409 Conflict` (`SLOT_ALREADY_BOOKED`) | PASS |
| BOOK-06 | `statusHistory` with actor role, reason & timestamp | Verified on create, accept, reject, and cancel | PASS |

---

## 6. External / Manual Limitations Noted

- **Remote S3 Object Storage (`STORAGE_PROVIDER=s3`):** Local validated disk storage (`server/uploads/`) is active and tested. S3 remote adapter requires configuring `S3_*` environment variables and installing `@aws-sdk/client-s3`.
- **Docker / External MongoDB Daemon:** Docker Desktop daemon was not running and `mongod` was not installed natively on the host `PATH`; all database and transaction tests ran against real MongoDB WiredTiger replica sets via `mongodb-memory-server` (`MongoMemoryReplSet`).
- **Interactive Windowed Browser / Mobile Touch Checks:** Headless Chrome verified DOM rendering on `/`, `/venues/the-glasshouse-pavilion`, `/login`, and `/register`. Visual inspection across physical desktop/tablet/mobile viewports and interactive Leaflet pin dragging should be performed manually after running `npm run dev:memory`.
