# ALIFEO Task 2 — Venue Discovery & Booking Management Platform

A full-stack, role-based event venue discovery and booking-request platform built with **React, TypeScript, Tailwind CSS, Node.js, Express, and MongoDB (Mongoose)**.

---

## 1. Project Overview

ALIFEO enables customers to discover event venues by city or geographic proximity, inspect per-space live availability, and submit booking requests, while venue partners manage their properties, availability calendars, and offline bookings, and administrators oversee verification, moderation, taxonomy, and platform audit trails.

---

## 2. Project Objectives

- Deliver a production-structured, three-panel marketplace and SaaS application with strict server-side role boundaries (`customer`, `partner`, `admin`).
- Enforce accurate per-space availability and atomic concurrency safety so booking requests remain non-confirmed inquiries until explicitly accepted by a verified partner.
- Maintain complete auditability across booking status transitions and administrative actions.

---

## 3. Main Features

- **Role-Based Authentication:** JWT access tokens + HTTP-only rotated refresh cookies with `bcryptjs` password hashing.
- **Geospatial & Multi-Criteria Discovery:** GeoJSON `2dsphere` radius search (`$geoNear`), city filter, event-date availability exclusion, capacity, category, price range, and facility filters.
- **Transactional Booking Engine:** Server-side live availability rechecks, `FULL_DAY` ↔ partial-slot overlap enforcement, MongoDB ACID transactions on booking acceptance and offline blocking, and partial unique database indexes preventing race conditions.
- **Validated Media Uploads:** Multer memory storage with magic-byte signature inspection (JPEG, PNG, WebP), size/count limits, reordering, and cleanup.
- **OpenStreetMap Integration:** Interactive Leaflet discovery map, venue detail location pin, and partner coordinate picker with compliant OSM attribution.

---

## 4. Customer Application Overview

- **Venue Discovery (`/`):** Search by keyword, city, or browser geolocation (`Near me` radius slider), filter by date, guest count, venue type, price range, and facilities, and toggle between List and Map views.
- **Venue Details & Availability (`/venues/:venueId`):** Browse photo galleries, facilities, pricing guidance, map location, individual venue spaces, and a 5-day live availability calendar.
- **Booking Request Submission:** Submit a request for an available space, date, and slot with explicit UI/API confirmation that a `Pending` inquiry is not a confirmed booking.
- **Request Tracking (`/my-requests`):** Filter requests by status (`Pending`, `Accepted`, `Rejected`, `Cancelled`), inspect expandable status history, contact the venue partner, or cancel requests (atomically releasing slots for `Accepted` bookings).

---

## 5. Venue Partner Dashboard Overview

- **Onboarding & Profile (`/partner/onboarding`):** Register hospitality business details, address, and map coordinates (`LocationPickerMap`), and track verification status (`Pending`, `Approved`, `Rejected`, `Paused`).
- **Overview Dashboard (`/partner`):** Real-time statistics for venues, spaces, pending requests, accepted bookings, and active offline blocks.
- **Venues, Spaces & Photos (`/partner/venues`):** Create, edit, publish/unpublish, and safely delete venues; add, edit, and toggle individual spaces; upload, reorder, and delete venue photographs.
- **Availability & Offline Blocks (`/partner/availability`):** Toggle slot availability (`Available` / `Unavailable`), record telephone/walk-in/maintenance offline blocks that immediately block customer availability, and release blocks.
- **Booking Requests (`/partner/bookings`):** Review incoming requests, accept or decline with notes, flag requests for follow-up, cancel accepted bookings, and inspect status history.

---

## 6. Administrator Dashboard Overview

- **Admin Overview (`/admin`):** Platform statistics for partner verifications, venue moderation queues, bookings, and active cities/categories.
- **Partner Management (`/admin/partners`):** Search/filter partners and approve, reject, pause, or edit partner profiles.
- **Venue Review (`/admin/venues`):** Inspect venue photos, descriptions, coordinates, and facilities; approve & publish, reject, pause, or edit venue listings.
- **Booking Oversight (`/admin/bookings`):** Search and filter platform-wide booking requests by venue, city, event date, status, and request number, with status history inspection.
- **Categories & Cities (`/admin/taxonomy`):** Create, enable, and disable venue categories and cities.
- **Settings & Audit Logs (`/admin/settings`):** Configure support details and operational booking rules, and inspect the immutable `AuditLog` trail.

---

## 7. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Phosphor Icons, Leaflet |
| **Backend** | Node.js, Express 4, TypeScript, Zod, Multer, Helmet, Express Rate Limit, Morgan |
| **Database** | MongoDB (Replica Set) + Mongoose 8 |
| **Authentication** | JWT (`jsonwebtoken`), HTTP-only refresh cookies (`cookie-parser`), `bcryptjs` |
| **Testing** | Vitest, Supertest, `mongodb-memory-server` (`MongoMemoryReplSet`) |

---

## 8. Architecture Overview

- **Backend (`server/`):** Layered modular Express architecture (`routes -> Zod validation & RBAC middleware -> service -> Mongoose models`) with centralized error handling (`AppError`), MongoDB transaction helper (`runInTransaction`), and storage adapter (`server/src/config/storage.ts`).
- **Frontend (`client/`):** Typed API client (`client/src/lib/api.ts`) with automatic single-flight refresh token retry on `401`, `AuthContext` & `ToastContext`, role-guarded routes (`ProtectedRoute`), and shared UI/map components.
- **Database Models:** `User`, `VenuePartner`, `Venue`, `VenueSpace`, `VenueAvailability`, `VenueBookingRequest`, `VenueOfflineBlock`, `AuditLog` (immutable via Mongoose pre-hooks), `City`, `VenueCategory`, and `PlatformSetting`.

For full schemas and endpoint contracts, see:
- [Architecture & Database Plan](docs/ALIFEO_TASK2_ARCHITECTURE_PLAN.md)
- [REST API Specification](docs/ALIFEO_TASK2_API_SPECIFICATION.md)
- [Implementation & Testing Report (PDF)](docs/ALIFEO_TASK2_IMPLEMENTATION_AND_TESTING_REPORT.pdf)
- [QA Testing Checklist](docs/ALIFEO_TASK2_TESTING_CHECKLIST.md)

---

## 9. Folder Structure

```text
alifeo-task-2/
├── client/                     # React + TypeScript + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/         # Layout, map (Leaflet), UI primitives, venue cards & calendar
│   │   ├── context/            # AuthContext, ToastContext
│   │   ├── lib/                # API fetch client, formatting helpers
│   │   ├── pages/              # Customer, Partner (/partner/*), and Admin (/admin/*) views
│   │   └── types/              # Shared TypeScript interfaces
│   ├── .env.example
│   └── vite.config.ts
├── server/                     # Node.js + Express + TypeScript + Mongoose backend
│   ├── src/
│   │   ├── config/             # Env validation, MongoDB connection, rate limits, storage
│   │   ├── constants/          # Status enums and canonical facilities
│   │   ├── middleware/         # JWT auth, role/partner guards, Zod validation, Multer upload
│   │   ├── models/             # 11 Mongoose schemas & indexes
│   │   ├── modules/            # auth, meta, venues, bookings, partner, admin
│   │   ├── seed/               # Non-production development seed data & runner
│   │   └── utils/              # Errors, GeoJSON validation, slot overlap math, transactions
│   ├── tests/                  # Vitest unit and integration tests
│   └── .env.example
├── docs/                       # Audit, Architecture, API spec, Testing checklist & PDF report
├── docker-compose.yml          # MongoDB Replica Set service definition
└── package.json                # Root workspace scripts
```

---

## 10. Installation Instructions

### Prerequisites
- Node.js `20+` (verified on `v24.19.0`)
- npm `10+`
- MongoDB `7+` configured as a **Replica Set** (required for ACID transactions), or use the built-in `dev:memory` local demo mode.

```bash
npm run install:all
```

---

## 11. Environment Variable Configuration

Copy the example templates before running in standard mode:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### `server/.env`
- `NODE_ENV`: `development` | `test` | `production`
- `PORT`: API server port (default `5000`)
- `CLIENT_ORIGIN`: Allowed CORS origin(s) (default `http://localhost:5173`)
- `MONGODB_URI`: MongoDB Replica Set URI (e.g. `mongodb://localhost:27017/alifeo_venues?replicaSet=rs0`)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: Strong random 32+ character secrets (enforced in production)
- `STORAGE_PROVIDER`: `local` (writes validated images to `server/uploads/`) or `s3`
- `SEED_DEMO_PASSWORD`: Password used by the non-production seed script (`npm run seed`)

### `client/.env`
- `VITE_API_BASE_URL`: Leave empty when using Vite's dev proxy, or set to the deployed API origin
- `VITE_OSM_TILE_URL` & `VITE_OSM_ATTRIBUTION`: OpenStreetMap tile URL and attribution string

---

## 12. Database Setup

Start MongoDB in Replica Set mode via Docker Compose and seed development data:

```bash
docker compose up -d
npm run seed
```

> Never run `npm run seed` or enable `USE_IN_MEMORY_DB=true` in production.

---

## 13. Development & Production Run Commands

```bash
# Development (with configured MONGODB_URI)
npm run dev

# Zero-Docker local demo mode (in-memory MongoDB Replica Set + auto-seed)
npm run dev:memory

# Production build (server/dist & client/dist)
npm run build

# Start compiled production backend
npm --prefix server run start
```

---

## 14. Testing Instructions

```bash
# Typecheck server and client
npm run typecheck

# Run unit and integration test suites (Vitest + Supertest + MongoMemoryReplSet)
npm test
```

Latest verified run: `5/5` test files (`10/10` tests) passed, covering slot overlap logic, GeoJSON validation, RBAC, partner isolation, image magic-byte validation, concurrent booking acceptance races, duplicate pending guards, offline blocks, venue deletion protection, and immutable audit logs.

---

## 15. Known Limitations & External Service Requirements

- **Remote Object Storage (`STORAGE_PROVIDER=s3`):** Validated local disk storage (`server/uploads/`) is active by default. Remote S3-compatible storage requires installing `@aws-sdk/client-s3` and configuring `S3_*` credentials in `server/src/config/storage.ts`.
- **Managed MongoDB Replica Set:** Production requires an external MongoDB Replica Set (`MONGODB_URI`) to support multi-document ACID transactions.
- **Commercial Map Tiles:** Default OpenStreetMap tiles are suitable for development/demo; high-volume production deployments should configure a commercial OSM-compatible tile provider URL in `VITE_OSM_TILE_URL`.
- **Interactive Windowed Browser QA:** Automated tests, live HTTP E2E checks, and headless Chrome DOM rendering passed; interactive mouse/touch testing across physical desktop/tablet/mobile viewports should be performed in a standard browser session.
