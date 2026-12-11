# ALIFEO Task 2 — Architecture & Database Plan

**Phase:** Phase 2 & 3 — Architecture, Database, Booking Engine & Review Plan  
**Status:** Pending ALIFEO Review & Approval  

---

## 1. Proposed Implementation Architecture

Because `c:\Users\karma\Downloads\alifeotask2` is currently empty, this plan proposes initializing a clean, modular **Node.js + TypeScript + MongoDB (Mongoose)** backend service first (Phases 4–5), keeping frontend UI implementation deferred until ALIFEO supplies the approved screens (Phase 6).

> **Approval Gate:** Confirm whether a new application should be initialized directly in `c:\Users\karma\Downloads\alifeotask2` (with Git initialized and feature branching enabled) or whether an existing ALIFEO repository should be imported first.

### 1.1 Recommended Technology Stack

| Layer | Recommended Choice | Rationale |
|---|---|---|
| **Runtime** | Node.js `v24.x` + TypeScript (`strict: true`) | Matches brief's Node.js requirement and host environment (`v24.19.0`); compile-time safety across booking/DTO layers |
| **API Framework** | Express 5 (or Express 4) + modular Router/Controller/Service layers | Standard, lightweight, predictable middleware pipeline for auth, ownership, validation, and rate limiting |
| **Database & ODM** | MongoDB 7+ (Replica Set) + Mongoose 8 | Matches brief's MongoDB/Mongoose convention; replica set enables multi-document ACID transactions for booking acceptance and offline blocks |
| **Validation** | Zod | Strict runtime schema validation for params, query filters, request bodies, coordinates, and state transitions |
| **Authentication** | JWT (short-lived Access Token + HTTP-only Refresh Token) + Argon2id / bcrypt | Stateless API auth with secure session rotation and explicit role claims (`customer`, `partner`, `admin`) |
| **Media Storage** | S3-compatible Object Storage (AWS S3 / Cloudflare R2 / Cloudinary) + Multer memory buffer + `file-type` magic-byte inspection | Prevents local disk bloat, supports reordering via stored keys/orders, enforces MIME/size safety |
| **Maps & Geospatial** | Backend: MongoDB GeoJSON `Point` + `2dsphere` index. Frontend (Phase 6): Leaflet or MapLibre GL JS with OSM-compliant tile provider & attribution | Meets OpenStreetMap compatibility and server-side radius/city search requirements |
| **Security Middleware** | `helmet`, strict CORS, `express-rate-limit`, centralized error handler, PII response serializers | Protects customer/partner private fields and mitigates brute-force or booking-spam abuse |
| **Testing** | Vitest + Supertest + `mongodb-memory-server` (configured as `MongoMemoryReplSet`) | Enables real ACID transaction testing in CI without requiring an external database server |

### 1.2 Proposed Directory Structure (Backend-First)

```text
alifeotask2/
├── src/
│   ├── config/              # Env validation (Zod), DB connection, logger, rate limits, storage client
│   ├── constants/           # Enums: roles, statuses, slot codes, facilities, audit actions
│   ├── middleware/          # authenticate, requireRole, requirePartnerOwnership, validate, rateLimit, errorHandler
│   ├── models/              # Mongoose schemas & indexes (1 model per file)
│   ├── modules/
│   │   ├── auth/            # Register, login, refresh, logout, profile
│   │   ├── meta/            # Public cities, categories, support settings
│   │   ├── venues/          # Customer venue discovery, details, availability queries
│   │   ├── bookings/        # Customer booking request submission, listing, cancellation
│   │   ├── partner/         # Partner onboarding, venue/photo/space/availability CRUD, offline blocks, booking decisions
│   │   └── admin/           # Partner/venue moderation, booking oversight, cities/categories/settings, audit logs
│   ├── utils/               # Geospatial helpers, date/slot helpers, transaction wrapper, serializers
│   ├── app.ts               # Express app wiring
│   └── server.ts            # Process bootstrap & graceful shutdown
├── tests/
│   ├── integration/         # Auth, RBAC, ownership, booking transactions, conflict races, offline blocks
│   └── unit/                # Slot overlap math, coordinate validation, status transitions
├── docs/                    # Architecture, Audit & API Specification
└── docker-compose.yml       # Optional local MongoDB single-node replica set for dev
```

---

## 2. Database Architecture

### 2.1 Evaluation of Proposed Entities vs. Platform Requirements

The brief proposes 7 core entities:
1. `VenuePartner`
2. `Venue`
3. `VenueSpace`
4. `VenueAvailability`
5. `VenueBookingRequest`
6. `VenueOfflineBlock`
7. `AuditLog`

**Architectural Evaluation & Additions:**
- **Authentication Identity (`User`):** Separating authentication credentials (`email`, `passwordHash`, `role`, `isActive`) into a dedicated `User` collection prevents duplicating auth logic across Customers, Partners, and Admins. A Partner has a `1:1` `VenuePartner` profile linked via `userId`.
- **Admin-Managed Master Data (`City`, `VenueCategory`, `PlatformSetting`):** Section 4 requires administrators to manage basic venue categories, cities, support details, and operational settings. Storing these in lightweight collections (rather than hardcoding enums) fulfills the Admin Panel requirements cleanly and allows audit-logged updates.

### 2.2 Entity Schemas, Relationships, Validation & Indexes

All schemas use `{ timestamps: true }` (`createdAt`, `updatedAt`). All GeoJSON points follow `[longitude, latitude]` order with range validation (`longitude` in `[-180, 180]`, `latitude` in `[-90, 90]`, non-`[0,0]` check when required).

---

#### Entity 0: `User` (Recommended Auth Identity Collection)
- **Purpose:** Unified authentication and role identity for `customer`, `partner`, and `admin`.
- **Fields:**
  - `_id`: ObjectId
  - `name`: String (required, trimmed, 2–100 chars)
  - `email`: String (required, lowercase, trimmed, valid email)
  - `phone`: String (optional for customer registration, required at booking or partner onboarding; E.164 or validated phone string)
  - `passwordHash`: String (required, `select: false`)
  - `role`: Enum `['customer', 'partner', 'admin']` (required, immutable after creation except via explicit admin action)
  - `status`: Enum `['Active', 'Suspended']` (default `'Active'`)
  - `lastLoginAt`: Date
  - `refreshTokenHash`: String (`select: false`)
- **Indexes:**
  - `{ email: 1 }` (unique)
  - `{ role: 1, status: 1 }`

---

#### Entity 1: `VenuePartner`
- **Purpose:** Business profile, verification state, and location for a venue partner.
- **Relationships:** `userId` → `User._id` (`1:1`). Owns `1:N` `Venue` documents.
- **Fields:**
  - `_id`: ObjectId
  - `userId`: ObjectId (ref `'User'`, required, unique)
  - `businessName`: String (required, 2–150 chars)
  - `contactName`: String (required, 2–100 chars)
  - `contactEmail`: String (required, lowercase)
  - `contactPhone`: String (required, validated)
  - `description`: String (optional, max 2000 chars)
  - `address`: Object (required): `{ line1, line2?, cityId? (ref 'City'), city (String, required), state, postalCode, country }`
  - `location`: GeoJSON Point (required): `{ type: { type: String, enum: ['Point'], required: true }, coordinates: { type: [Number], required: true } }` (`[lng, lat]`)
  - `verificationStatus`: Enum `['Pending', 'Approved', 'Rejected', 'Paused']` (default `'Pending'`)
  - `rejectionReason`: String (max 500 chars; required when status = `'Rejected'`)
  - `pauseReason`: String (max 500 chars)
  - `verifiedAt`: Date
  - `verifiedBy`: ObjectId (ref `'User'`)
- **Validation & Security:**
  - Only `'Approved'` partners may publish venues (`isPublished: true`) or accept booking requests.
  - Partners cannot self-modify `verificationStatus`, `verifiedAt`, or `verifiedBy`.
- **Indexes:**
  - `{ userId: 1 }` (unique)
  - `{ verificationStatus: 1, createdAt: -1 }`
  - `{ 'address.city': 1, verificationStatus: 1 }`
  - `{ location: '2dsphere' }`

---

#### Entity 2: `Venue`
- **Purpose:** Publicly discoverable event venue listing owned by a `VenuePartner`.
- **Relationships:** `partnerId` → `VenuePartner._id` (`N:1`). Has `1:N` `VenueSpace` documents.
- **Fields:**
  - `_id`: ObjectId
  - `partnerId`: ObjectId (ref `'VenuePartner'`, required, immutable)
  - `name`: String (required, 3–150 chars)
  - `slug`: String (required, lowercase, unique)
  - `description`: String (required, 20–5000 chars)
  - `venueType`: ObjectId (ref `'VenueCategory'`, required) — plus denormalized `venueTypeSlug` (String) for fast filtering
  - `eventTypes`: [String] (required, min 1 item, e.g. `['Wedding', 'Corporate', 'Birthday', 'Conference']`)
  - `address`: Object (required): `{ line1, line2?, cityId (ref 'City', required), cityName (String, required), state, postalCode, country }`
  - `location`: GeoJSON Point (required): `{ type: 'Point', coordinates: [lng, lat] }`
  - `capacity`: Object (required): `{ minGuests (Number, >= 1), maxGuests (Number, >= minGuests) }`
  - `pricingGuidance`: Object (required): `{ currency (String, default 'INR' or configurable), startingPrice (Number, >= 0), maxPrice? (Number), pricingModel: Enum ['per_slot', 'per_day', 'per_guest', 'custom'], priceNote? (String, max 300 chars) }`
  - `facilities`: [String] (validated against canonical facility list, e.g. `['parking', 'ac', 'wifi', 'catering', 'av_equipment', 'stage', 'outdoor_lawn', 'wheelchair_accessible', 'power_backup', 'bridal_suite']`)
  - `photos`: Array (max 15 items): `[{ _id, url (String, required), storageKey (String, required), caption? (String, max 200), order (Number, >= 0), uploadedAt (Date) }]`
  - `approvalStatus`: Enum `['Draft', 'PendingReview', 'Approved', 'Rejected', 'Paused']` (default `'PendingReview'` or `'Draft'`)
  - `isPublished`: Boolean (default `false`; can only be `true` when `approvalStatus === 'Approved'` and partner is `'Approved'`)
  - `rejectionReason`: String
  - `reviewedBy`: ObjectId (ref `'User'`)
  - `reviewedAt`: Date
  - `timezone`: String (IANA timezone, e.g. `'Asia/Kolkata'`, default from `PlatformSetting`)
- **Indexes:**
  - `{ location: '2dsphere' }`
  - `{ slug: 1 }` (unique)
  - `{ partnerId: 1, createdAt: -1 }`
  - `{ approvalStatus: 1, isPublished: 1, 'address.cityId': 1 }`
  - `{ venueType: 1, isPublished: 1 }`
  - `{ facilities: 1 }`
  - `{ 'capacity.maxGuests': 1, 'capacity.minGuests': 1 }`
  - `{ 'pricingGuidance.startingPrice': 1 }`
  - Text index: `{ name: 'text', description: 'text', 'address.cityName': 'text' }`

---

#### Entity 3: `VenueSpace`
- **Purpose:** Individual bookable hall/lawn/room inside a `Venue`. Availability is tracked strictly per `VenueSpace`.
- **Relationships:** `venueId` → `Venue._id` (`N:1`); `partnerId` → `VenuePartner._id` (ownership denormalization).
- **Fields:**
  - `_id`: ObjectId
  - `venueId`: ObjectId (ref `'Venue'`, required, immutable)
  - `partnerId`: ObjectId (ref `'VenuePartner'`, required, immutable)
  - `name`: String (required, 2–120 chars)
  - `description`: String (max 2000 chars)
  - `spaceType`: Enum `['Indoor', 'Outdoor', 'Hybrid']` (required)
  - `capacity`: Object (required): `{ minGuests (Number, >= 1), maxGuests (Number, >= minGuests) }`
  - `pricing`: Object (required): `{ basePrice (Number, >= 0), currency (String), pricingModel: Enum ['per_slot', 'per_day', 'per_guest', 'custom'] }`
  - `facilities`: [String]
  - `defaultSlots`: Array (required, min 1): `[{ slotCode: Enum ['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY'], label: String, startTime: String ('HH:mm'), endTime: String ('HH:mm'), priceOverride?: Number, isEnabled: Boolean }]`
  - `isActive`: Boolean (default `true`)
- **Indexes:**
  - `{ venueId: 1, isActive: 1 }`
  - `{ partnerId: 1 }`

---

#### Entity 4: `VenueAvailability`
- **Purpose:** Source of truth for date-wise, slot-wise inventory state per `VenueSpace`. Only created/updated when a partner configures date-specific overrides, blocks slots, or when a booking is confirmed/released.
- **Relationships:** `spaceId` → `VenueSpace._id`, `venueId` → `Venue._id`, `partnerId` → `VenuePartner._id`.
- **Fields:**
  - `_id`: ObjectId
  - `venueId`: ObjectId (ref `'Venue'`, required)
  - `spaceId`: ObjectId (ref `'VenueSpace'`, required)
  - `partnerId`: ObjectId (ref `'VenuePartner'`, required)
  - `date`: String (required, strict `'YYYY-MM-DD'` format representing calendar date in venue timezone)
  - `slots`: Array of slot states:
    - `slotCode`: Enum `['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY']`
    - `startTime`: String (`'HH:mm'`)
    - `endTime`: String (`'HH:mm'`)
    - `status`: Enum `['Available', 'Unavailable', 'Booked', 'OfflineBlocked']`
    - `bookingRequestId`: ObjectId (ref `'VenueBookingRequest'`, nullable)
    - `offlineBlockId`: ObjectId (ref `'VenueOfflineBlock'`, nullable)
    - `note`: String (max 300 chars)
    - `updatedAt`: Date
- **How Default Availability Works:**
  - If no `VenueAvailability` document exists for `(spaceId, date)`, the space's `defaultSlots` (where `isEnabled: true`) are treated as `Available` (provided `date >= today` in venue timezone).
  - When a partner marks a slot `Unavailable`, creates a `VenueOfflineBlock`, or accepts a `VenueBookingRequest`, a `VenueAvailability` document for `(spaceId, date)` is atomically upserted inside a MongoDB transaction.
- **Indexes:**
  - `{ spaceId: 1, date: 1 }` (unique — guarantees single inventory record per space per date)
  - `{ venueId: 1, date: 1 }`
  - `{ partnerId: 1, date: 1 }`

---

#### Entity 5: `VenueBookingRequest`
- **Purpose:** Customer inquiry/request to book a specific `VenueSpace` on an `eventDate` and `slotCode`. Explicitly distinct from a confirmed booking until status becomes `'Accepted'`.
- **Relationships:** `customerId` → `User._id`, `venueId` → `Venue._id`, `spaceId` → `VenueSpace._id`, `partnerId` → `VenuePartner._id`.
- **Fields:**
  - `_id`: ObjectId
  - `requestNumber`: String (required, unique, e.g. `ALF-20261210-4821`)
  - `customerId`: ObjectId (ref `'User'`, required, immutable)
  - `partnerId`: ObjectId (ref `'VenuePartner'`, required, immutable)
  - `venueId`: ObjectId (ref `'Venue'`, required, immutable)
  - `spaceId`: ObjectId (ref `'VenueSpace'`, required, immutable)
  - `eventDate`: String (required, `'YYYY-MM-DD'`)
  - `slotCode`: Enum `['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY']` (required)
  - `slotTimeRange`: Object: `{ startTime: String, endTime: String }` (snapshot at submission)
  - `eventType`: String (required)
  - `estimatedGuestCount`: Number (required, min 1)
  - `customerContact`: Object (required, PII-protected): `{ name (String, required), email (String, required), phone (String, required) }`
  - `customerMessage`: String (optional, max 2000 chars)
  - `status`: Enum `['Pending', 'Accepted', 'Rejected', 'Cancelled']` (default `'Pending'`)
  - `followUpRequired`: Boolean (default `false`)
  - `followUpNote`: String (max 1000 chars — visible to partner/admin only)
  - `partnerResponseNote`: String (max 1000 chars — visible to customer)
  - `rejectionReason`: String (max 500 chars)
  - `cancellationReason`: String (max 500 chars)
  - `statusHistory`: Array (required):
    - `fromStatus`: String (nullable for initial creation)
    - `toStatus`: Enum `['Pending', 'Accepted', 'Rejected', 'Cancelled']`
    - `changedBy`: ObjectId (ref `'User'`, required)
    - `changedByRole`: Enum `['customer', 'partner', 'admin', 'system']`
    - `reason`: String
    - `timestamp`: Date (required)
- **Indexes:**
  - `{ requestNumber: 1 }` (unique)
  - `{ customerId: 1, createdAt: -1 }`
  - `{ partnerId: 1, status: 1, eventDate: 1 }`
  - `{ spaceId: 1, eventDate: 1, slotCode: 1, status: 1 }`
  - `{ venueId: 1, status: 1, eventDate: 1 }`
  - **Concurrency Guard Index:** Partial unique index `{ spaceId: 1, eventDate: 1, slotCode: 1 }` with `partialFilterExpression: { status: 'Accepted' }` — provides a hard database-level invariant preventing two `Accepted` bookings for the exact same `(spaceId, eventDate, slotCode)` even outside transactions (while transactions also enforce `FULL_DAY` vs partial-slot overlap!).

---

#### Entity 6: `VenueOfflineBlock`
- **Purpose:** Records offline/telephone bookings or maintenance holds created by a partner, immediately blocking inventory.
- **Relationships:** `venueId` → `Venue._id`, `spaceId` → `VenueSpace._id`, `partnerId` → `VenuePartner._id`, `createdBy` → `User._id`.
- **Fields:**
  - `_id`: ObjectId
  - `partnerId`: ObjectId (ref `'VenuePartner'`, required)
  - `venueId`: ObjectId (ref `'Venue'`, required)
  - `spaceId`: ObjectId (ref `'VenueSpace'`, required)
  - `date`: String (required, `'YYYY-MM-DD'`)
  - `slotCodes`: [Enum `['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY']`] (required, min 1)
  - `blockType`: Enum `['TelephoneBooking', 'WalkInBooking', 'Maintenance', 'PrivateHold']` (required)
  - `referenceName`: String (optional, max 120 chars — private to partner/admin)
  - `referencePhone`: String (optional — private to partner/admin)
  - `notes`: String (optional, max 1000 chars)
  - `status`: Enum `['Active', 'Released']` (default `'Active'`)
  - `createdBy`: ObjectId (ref `'User'`, required)
  - `releasedAt`: Date
  - `releasedBy`: ObjectId (ref `'User'`)
- **Indexes:**
  - `{ spaceId: 1, date: 1, status: 1 }`
  - `{ partnerId: 1, date: -1 }`

---

#### Entity 7: `AuditLog`
- **Purpose:** Immutable audit trail of administrative and sensitive operational actions.
- **Fields:**
  - `_id`: ObjectId
  - `actorId`: ObjectId (ref `'User'`, required)
  - `actorRole`: Enum `['admin', 'partner', 'system']` (required)
  - `action`: String (required, e.g. `PARTNER_APPROVED`, `PARTNER_REJECTED`, `PARTNER_PAUSED`, `PARTNER_EDITED`, `VENUE_APPROVED`, `VENUE_REJECTED`, `VENUE_PAUSED`, `VENUE_EDITED`, `CATEGORY_CREATED`, `CATEGORY_UPDATED`, `CITY_CREATED`, `CITY_UPDATED`, `SETTINGS_UPDATED`)
  - `targetEntityType`: Enum `['VenuePartner', 'Venue', 'VenueBookingRequest', 'VenueCategory', 'City', 'PlatformSetting']`
  - `targetEntityId`: ObjectId (required)
  - `reason`: String (max 500 chars)
  - `beforeSnapshot`: Mixed (sanitized — no passwords/tokens)
  - `afterSnapshot`: Mixed (sanitized)
  - `ipAddress`: String
  - `userAgent`: String
  - `createdAt`: Date (default `Date.now`, immutable)
- **Rules:** Updates and deletes on `AuditLog` are disabled at the model/service layer (`immutable`).
- **Indexes:**
  - `{ targetEntityType: 1, targetEntityId: 1, createdAt: -1 }`
  - `{ actorId: 1, createdAt: -1 }`
  - `{ action: 1, createdAt: -1 }`

---

#### Supporting Admin Master Entities (Section 4)
1. **`City`**: `{ name, state, country, slug (unique), centerLocation (GeoJSON Point), isActive, sortOrder, timestamps }`
2. **`VenueCategory`**: `{ name, slug (unique), description, isActive, sortOrder, timestamps }`
3. **`PlatformSetting`**: Singleton config document `{ key: 'global', supportEmail, supportPhone, supportHours, defaultCurrency, defaultTimezone, maxPendingRequestsPerCustomerPerSlot, bookingRulesNote, updatedBy, timestamps }`

---

## 3. Geospatial Search Architecture

- **Coordinate Storage:** Always GeoJSON `{ type: 'Point', coordinates: [longitude, latitude] }` with a `2dsphere` index on `Venue.location` and `VenuePartner.location`.
- **Coordinate Validation:**
  - Reject non-finite numbers, `longitude < -180 || longitude > 180`, `latitude < -90 || latitude > 90`.
  - Reject `[0, 0]` (Null Island) as a default placeholder.
- **Server-Side Filtering:**
  - **Nearby search (`lat`, `lng`, `radiusKm`):** Uses MongoDB `$geoNear` aggregation stage (when sorting by distance or returning `distanceKm`) or `$nearSphere` / `$geoWithin` (`$centerSphere`) combined with `approvalStatus: 'Approved'`, `isPublished: true`, and optional `cityId`, `eventDate`, `minCapacity`, `venueType`, `priceMin`/`priceMax`, and `facilities` (`$all`).
  - **City search (`city` / `cityId`):** Uses indexed exact/normalized match on `address.cityId` or case-insensitive prefix/slug match on `address.cityName`.
  - **Date availability filter on discovery (`eventDate`):** Excludes venues where *all* active `VenueSpace`s have every enabled slot blocked (`Booked`, `OfflineBlocked`, or `Unavailable`) for that `eventDate`.

---

## 4. Booking Engine & Conflict Policy

### 4.1 Core Principles
1. **Per-Space Inventory:** Availability belongs to `VenueSpace`, never only to `Venue`. A venue with 3 halls can have Hall A booked on `2026-12-20` Evening while Hall B remains available.
2. **Request != Confirmation:** Creating a `VenueBookingRequest` sets `status: 'Pending'` and **does not** lock `VenueAvailability`. Only `'Accepted'` bookings and `'Active'` `VenueOfflineBlock`s lock inventory.
3. **Server-Side Recheck:** Both `POST /api/venue-booking-requests` and `PATCH /api/partner/venue-booking-requests/:requestId` re-read live `VenueAvailability` and `VenueOfflineBlock` records on the server inside a transaction/atomic check.

### 4.2 Slot Overlap Matrix
Standard slots: `MORNING`, `AFTERNOON`, `EVENING`, and `FULL_DAY`.
- `FULL_DAY` overlaps with `MORNING`, `AFTERNOON`, `EVENING`, and `FULL_DAY`.
- Any partial slot (`MORNING`, `AFTERNOON`, `EVENING`) overlaps with itself **and** with `FULL_DAY`.
- Blocking `MORNING` leaves `AFTERNOON` and `EVENING` available, but prevents `FULL_DAY` from being available.

### 4.3 Status Transition Matrix

| Current Status | Target Status | Allowed Actor | Side Effect |
|---|---|---|---|
| *(new)* | `Pending` | Customer | Verifies slot is currently open (not `Booked` / `OfflineBlocked` / `Unavailable`); creates request with `statusHistory` entry. |
| `Pending` | `Accepted` | Owning Partner | **MongoDB ACID Transaction:** Re-checks slot & overlap conflicts; marks `VenueAvailability` slot(s) as `Booked` (`bookingRequestId`); updates request to `Accepted`. |
| `Pending` | `Rejected` | Owning Partner | Records reason and updates `statusHistory`. No inventory lock. |
| `Pending` | `Cancelled` | Owning Customer (or Admin) | Records reason and updates `statusHistory`. |
| `Accepted` | `Cancelled` | Owning Customer or Owning Partner (per policy) | **MongoDB ACID Transaction:** Releases `Booked` slot in `VenueAvailability` back to `Available` (if `bookingRequestId` matches); updates request to `Cancelled`. |
| `Rejected` / `Cancelled` | *(any)* | None | Terminal states — returns `409 Conflict` (`INVALID_STATUS_TRANSITION`). |

### 4.4 Concurrency & Stale Availability Handling
- **Two Partners/Requests Racing on Accept:** MongoDB transaction + unique `{ spaceId, date }` on `VenueAvailability` + partial unique index on `VenueBookingRequest` (`status === 'Accepted'`) ensures at most ONE request can ever win. The loser receives `409 Conflict` (`SLOT_UNAVAILABLE`: *"This space and time slot is no longer available because it was just booked or blocked."*).
- **Offline Block vs. Existing Accepted Booking:** Creating a `VenueOfflineBlock` runs inside a transaction. If any overlapping slot is already `Booked` (by an `Accepted` `VenueBookingRequest`), the API rejects the offline block with `409 Conflict` so a partner cannot silently double-book over a confirmed customer.
- **Stale Frontend Availability:** If a customer submits a `Pending` request for a slot that became `Booked` or `OfflineBlocked` after their page loaded, `POST /api/venue-booking-requests` returns `409 Conflict` with the current unavailable reason so the UI can refresh availability.

### 4.5 Booking Policy Items Requiring ALIFEO Confirmation
1. **Multiple Pending Requests on Same Slot:** Proposed default: **Allow** multiple customers to submit `Pending` inquiries for the same unconfirmed slot (standard marketplace inquiry flow), while blocking a *single customer* from submitting duplicate `Pending` requests for the exact same `(spaceId, eventDate, slotCode)`. Confirm if preferred over a strict 1-pending-per-slot lock.
2. **Competing Pending Requests on Acceptance:** When Partner accepts Request A for `(spaceId, date, slot)`: should competing `Pending` requests for overlapping slots be **auto-rejected** with `"Another booking was confirmed for this slot"`, or kept `Pending` for manual partner follow-up? (Recommended: **Auto-reject overlapping `Pending` requests** inside the same acceptance transaction so customers aren't left hanging on dead requests.)
3. **Post-Acceptance Cancellation Policy:** Confirm whether Customers may self-cancel an `Accepted` booking directly via API, or only `Pending` requests (requiring Partner/Admin mediation for `Accepted` cancellations).
4. **Minimum Lead Time & Max Advance Horizon:** Confirm minimum advance days/hours before `eventDate` (e.g., `>= today` or `>= 24 hours`) and maximum horizon (e.g., 18 months).

---

## 5. Authorization & Security Strategy

### 5.1 Role-Based Access Control (RBAC)
- **Public / Unauthenticated:** `GET /api/venues`, `GET /api/venues/:venueId`, `GET /api/venues/:venueId/availability`, `GET /api/meta/*`, auth login/register.
- **Customer (`role: 'customer'`):** Submit booking requests, list/view/cancel *only* their own `VenueBookingRequest`s (`customerId === req.user.id`).
- **Partner (`role: 'partner'`):** Manage own `VenuePartner` profile, create/edit own venues, photos, spaces, availability, offline blocks, and booking requests. **Every partner endpoint enforces `resource.partnerId.equals(req.partner._id)` server-side** (returning `403` or `404` on mismatch—never trusting `partnerId` from request body).
- **Admin (`role: 'admin'`):** Explicit `requireRole('admin')` middleware on `/api/admin/*`. Every mutation writes an immutable `AuditLog` record.

### 5.2 Data Protection & PII Hygiene
- Public venue responses never expose `VenuePartner.contactEmail`, `contactPhone`, `VenueOfflineBlock.referenceName/referencePhone`, or customer details.
- Customer `customerContact` (`email`, `phone`) on `VenueBookingRequest` is visible only to the owning customer, the target venue's owning partner (for active/submitted requests to coordinate the event), and admins.
- Upload restrictions: max 5 MB/file, magic-byte check allowing only JPEG/PNG/WebP, randomized UUID storage keys, max 15 photos per venue.
- Rate limiting:
  - Auth endpoints (`/api/auth/login`, `/api/auth/register`): e.g. 10 req / 15 min per IP.
  - Booking submission (`POST /api/venue-booking-requests`): e.g. 15 req / hour per user/IP.
  - General read APIs: e.g. 120 req / min per IP.

---

## 6. Testing Plan (Phase 5)

Automated integration & unit test suite using **Vitest + Supertest + `mongodb-memory-server` (ReplicaSet)**:
1. **Authentication & RBAC:** Registration, login, token refresh, suspended user rejection, cross-role denial (`customer` hitting `/api/partner/*` or `/api/admin/*`, `partner` hitting `/api/admin/*`).
2. **Venue Ownership Isolation:** Partner A attempting to update Partner B's venue, space, availability, offline block, or accept/reject Partner B's booking request → strictly rejected (`403`).
3. **Geospatial & Discovery Filtering:** City filter, `$geoNear` radius filter, guest capacity, venue type, price range, facilities (`$all`), and date availability filtering; unpublished/unapproved venues excluded from public discovery.
4. **Availability & Offline Blocks:** Default slot generation, marking dates/slots unavailable, creating offline blocks, verifying immediate block on customer availability queries, and preventing offline blocks over already `Accepted` bookings.
5. **Booking Engine & Concurrency:**
   - Submitting valid `Pending` request (`Pending` does not block inventory).
   - Rejecting booking submission against stale/blocked/unavailable slots (`409`).
   - Concurrent `Accept` requests for the same `(spaceId, eventDate, slotCode)` using `Promise.all` → exactly 1 succeeds (`200`), the other fails cleanly (`409`).
   - `FULL_DAY` vs `MORNING`/`EVENING` overlap conflict prevention.
   - Status transition guards (`Rejected` → `Accepted` denied, `Cancelled` → `Accepted` denied) and `statusHistory` audit verification.
6. **Admin & Audit Trail:** Approving/rejecting/pausing partners and venues, verifying `AuditLog` entries contain actor, action, before/after snapshots, and timestamp.

---

## 7. Decisions Requiring ALIFEO's Approval

Before writing application code (Phase 4), please review and confirm:

1. **Workspace Initialization:** Confirm initializing a new Node.js + TypeScript + Express + Mongoose backend in `c:\Users\karma\Downloads\alifeotask2` (with Git initialized on a feature branch), or provide the existing repository URL to clone.
2. **MongoDB Environment:** Confirm whether local development/testing should use Docker MongoDB (single-node replica set) or an ALIFEO-provided MongoDB Atlas connection string.
3. **Media Storage Provider:** Confirm target provider (AWS S3, Cloudflare R2, or Cloudinary) and whether a local/mock adapter is acceptable for automated tests and local dev until credentials are provisioned.
4. **Map Tile Provider (for Phase 6):** Confirm preferred OpenStreetMap-compatible tile provider (e.g., MapTiler, Carto, Stadia Maps) and geocoding preference.
5. **Unified `User` Collection + Master Data Collections:** Approve adding `User`, `City`, `VenueCategory`, and `PlatformSetting` alongside the 7 core entities.
6. **Booking Conflict Policies:**
   - Allow multiple `Pending` inquiries per slot (block duplicate `Pending` per same customer)?
   - Auto-reject competing `Pending` requests when one request is `Accepted`?
   - Allow customers to self-cancel `Accepted` bookings via API, or only `Pending` requests?
   - Preferred default currency (e.g., `INR`, `USD`, `AED`) and minimum lead time?
7. **Approved Frontend Stack (Phase 6):** Confirm preferred frontend stack (e.g., Next.js / React + TypeScript + Tailwind CSS) so API pagination/response envelopes align cleanly when designs arrive.
