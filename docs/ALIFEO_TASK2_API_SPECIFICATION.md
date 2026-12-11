# ALIFEO Task 2 — API Specification

**Phase:** Phase 2 & 3 — API Contracts  
**Base URL:** `/api`  
**Status:** Proposed Specification (Pending ALIFEO Review)

---

## 1. Global API Conventions

### 1.1 Standard Response Envelope

**Success Response:**
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}
```
*(The `meta` object is included on paginated list endpoints.)*

**Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "SLOT_UNAVAILABLE",
    "message": "The selected venue space and time slot is no longer available.",
    "details": [
      {
        "field": "slotCode",
        "message": "EVENING on 2026-12-20 is currently OfflineBlocked."
      }
    ]
  }
}
```

### 1.2 Standard HTTP Status Codes
- `200 OK` — Read or update succeeded.
- `201 Created` — Resource created.
- `400 Bad Request` — Malformed JSON, invalid ObjectId, or invalid query/body syntax.
- `401 Unauthorized` — Missing, expired, or invalid access token.
- `403 Forbidden` — Authenticated user lacks required role or does not own the resource.
- `404 Not Found` — Resource does not exist (or hidden for unauthorized public access).
- `409 Conflict` — Slot conflict, duplicate unique key, or invalid status transition.
- `422 Unprocessable Entity` — Semantic validation error (e.g., guest count exceeds space capacity, invalid coordinates).
- `429 Too Many Requests` — Rate limit exceeded.

### 1.3 Authentication Header
- `Authorization: Bearer <accessToken>`
- Refresh tokens are transmitted via `HttpOnly`, `Secure`, `SameSite=Lax` cookie (or request body fallback if mobile client is approved).

---

## 2. Authentication & Public Metadata Endpoints

### 2.1 Register User
- **HTTP Method:** `POST`
- **Endpoint:** `/api/auth/register`
- **Purpose:** Register a Customer or Partner user account. (Admin accounts are provisioned via secure seed/CLI or existing admin, never public registration.)
- **Authentication:** None (Public)
- **Authorization:** Public; `role` restricted to `'customer' | 'partner'` (server rejects `'admin'`).
- **Request Structure:**
  ```json
  {
    "name": "Aarav Sharma",
    "email": "aarav@example.com",
    "phone": "+919876543210",
    "password": "StrongPassword!23",
    "role": "customer"
  }
  ```
- **Response Structure (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "id": "6758a1...",
        "name": "Aarav Sharma",
        "email": "aarav@example.com",
        "role": "customer"
      },
      "accessToken": "<jwt>"
    }
  }
  ```
- **Validation Rules:** `name` 2–100 chars; valid unique `email`; password min 8 chars (upper, lower, number); `role` in `['customer', 'partner']`.
- **Error Responses:** `400` invalid input, `403` attempting to register as `admin`, `409` email already exists, `429` rate limit exceeded.

### 2.2 Login / Refresh / Logout / Current User
- **`POST /api/auth/login`**: Public. Validates `email` + `password`, rejects `Suspended` users (`403`), returns `{ user, accessToken }` + refresh cookie. Errors: `401` invalid credentials, `403` suspended, `429` rate limit.
- **`POST /api/auth/refresh`**: Requires valid refresh cookie/token. Rotates refresh token and issues new `accessToken`. Errors: `401` invalid/revoked token.
- **`POST /api/auth/logout`**: Authenticated. Clears stored `refreshTokenHash` and cookie. Returns `200`.
- **`GET /api/auth/me`**: Authenticated (`customer | partner | admin`). Returns authenticated user profile (and linked `partnerProfile` summary if role is `partner`).

### 2.3 Public Metadata Endpoints
- **`GET /api/meta/cities`**: Public. Lists active `City` records (`isActive: true`).
- **`GET /api/meta/categories`**: Public. Lists active `VenueCategory` records (`isActive: true`).
- **`GET /api/meta/support`**: Public. Returns `supportEmail`, `supportPhone`, `supportHours`, `defaultCurrency` from `PlatformSetting`.

---

## 3. Customer Endpoints

### 3.1 Discover Venues (List, Map, Geo & Filter)
- **HTTP Method:** `GET`
- **Endpoint:** `/api/venues`
- **Purpose:** Search and filter approved, published venues by city, nearby coordinates, event date, capacity, venue type, price range, and facilities. Supports both list view (paginated) and map view (bounding/coordinate results).
- **Authentication:** None (Optional; public discovery)
- **Authorization:** Public — server enforces `approvalStatus === 'Approved'` and `isPublished === true`. Never returns partner private contact info.
- **Request Structure (Query Params):**
  - `city` (string, optional): city slug or city name
  - `cityId` (ObjectId, optional)
  - `lat` (number, optional, `-90..90`) & `lng` (number, optional, `-180..180`)
  - `radiusKm` (number, optional, default `25`, range `1..200`; requires `lat` & `lng`)
  - `eventDate` (string `YYYY-MM-DD`, optional, must be `>= today`)
  - `minGuests` (integer, optional, `>= 1`)
  - `venueType` (ObjectId or category slug, optional)
  - `priceMin` (number, optional, `>= 0`) & `priceMax` (number, optional, `>= priceMin`)
  - `facilities` (comma-separated string or repeated query param, optional, e.g. `parking,ac,wifi`)
  - `q` (string, optional, max 100 chars — keyword search)
  - `sort` (enum: `relevance | distance | price_asc | price_desc | capacity_desc`, default `relevance`; `distance` requires `lat` & `lng`)
  - `page` (integer, default `1`, min `1`), `limit` (integer, default `20`, range `1..50`)
- **Response Structure (`200 OK`):**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "6758b2...",
        "name": "The Glasshouse Pavilion",
        "slug": "the-glasshouse-pavilion",
        "venueType": { "id": "6758c1...", "name": "Banquet Hall", "slug": "banquet-hall" },
        "eventTypes": ["Wedding", "Corporate"],
        "address": {
          "line1": "42 Park Avenue",
          "cityName": "Bengaluru",
          "state": "Karnataka",
          "country": "India"
        },
        "location": { "type": "Point", "coordinates": [77.5946, 12.9716] },
        "distanceKm": 3.4,
        "capacity": { "minGuests": 50, "maxGuests": 400 },
        "pricingGuidance": {
          "currency": "INR",
          "startingPrice": 75000,
          "pricingModel": "per_slot"
        },
        "facilities": ["parking", "ac", "catering"],
        "coverPhoto": { "url": "https://cdn.../1.jpg", "caption": "Main Hall" },
        "hasAvailabilityOnDate": true
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
  ```
- **Validation Rules:**
  - If `lat` is provided, `lng` must also be provided (and vice versa).
  - `priceMax >= priceMin`; `eventDate` valid calendar date not in the past.
  - Rejects `radiusKm` > 200 or `limit` > 50.
- **Error Responses:** `400` invalid coordinates/date/query types, `422` `priceMax < priceMin` or past `eventDate`, `429` rate limit.

---

### 3.2 Get Venue Details
- **HTTP Method:** `GET`
- **Endpoint:** `/api/venues/:venueId`
- **Purpose:** Retrieve full public venue details, photos, map coordinates, facilities, pricing guidance, and active bookable `VenueSpace`s.
- **Authentication:** None (Optional)
- **Authorization:** Public — returns `404` if venue does not exist, is not `'Approved'`, or `isPublished === false`.
- **Request Structure:** Path param `venueId` (ObjectId or `slug`).
- **Response Structure (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "6758b2...",
      "name": "The Glasshouse Pavilion",
      "slug": "the-glasshouse-pavilion",
      "description": "Sunlit architectural event venue...",
      "venueType": { "id": "6758c1...", "name": "Banquet Hall", "slug": "banquet-hall" },
      "eventTypes": ["Wedding", "Corporate", "Reception"],
      "address": { "line1": "42 Park Avenue", "cityName": "Bengaluru", "state": "Karnataka", "postalCode": "560001", "country": "India" },
      "location": { "type": "Point", "coordinates": [77.5946, 12.9716] },
      "capacity": { "minGuests": 50, "maxGuests": 400 },
      "pricingGuidance": { "currency": "INR", "startingPrice": 75000, "maxPrice": 200000, "pricingModel": "per_slot", "priceNote": "Includes basic lighting" },
      "facilities": ["parking", "ac", "wifi", "catering", "av_equipment"],
      "photos": [
        { "id": "p1", "url": "https://cdn.../1.jpg", "caption": "Grand Hall", "order": 0 }
      ],
      "spaces": [
        {
          "id": "6758d1...",
          "name": "Grand Ballroom",
          "spaceType": "Indoor",
          "capacity": { "minGuests": 100, "maxGuests": 400 },
          "pricing": { "basePrice": 120000, "currency": "INR", "pricingModel": "per_slot" },
          "facilities": ["ac", "stage", "av_equipment"],
          "defaultSlots": [
            { "slotCode": "MORNING", "label": "Morning (08:00 - 13:00)", "startTime": "08:00", "endTime": "13:00", "isEnabled": true },
            { "slotCode": "EVENING", "label": "Evening (17:00 - 23:00)", "startTime": "17:00", "endTime": "23:00", "isEnabled": true },
            { "slotCode": "FULL_DAY", "label": "Full Day", "startTime": "08:00", "endTime": "23:00", "isEnabled": true }
          ]
        }
      ],
      "timezone": "Asia/Kolkata"
    }
  }
  ```
- **Validation Rules:** Valid `venueId` (ObjectId or slug format).
- **Error Responses:** `400` malformed ID, `404` venue not found or unpublished.

---

### 3.3 Check Venue Availability
- **HTTP Method:** `GET`
- **Endpoint:** `/api/venues/:venueId/availability`
- **Purpose:** Return live date-wise and slot-wise availability per individual `VenueSpace` for a date or date range (max 31 days).
- **Authentication:** None (Optional)
- **Authorization:** Public for approved & published venues only. Never exposes private booking IDs or offline block notes/customer details—only sanitized availability states (`Available | Unavailable`).
- **Request Structure (Query Params):**
  - `startDate` (`YYYY-MM-DD`, required)
  - `endDate` (`YYYY-MM-DD`, optional, defaults to `startDate`; max `31` days range)
  - `spaceId` (ObjectId, optional — filter to one space)
- **Response Structure (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "venueId": "6758b2...",
      "timezone": "Asia/Kolkata",
      "startDate": "2026-12-20",
      "endDate": "2026-12-20",
      "spaces": [
        {
          "spaceId": "6758d1...",
          "spaceName": "Grand Ballroom",
          "dates": [
            {
              "date": "2026-12-20",
              "slots": [
                { "slotCode": "MORNING", "startTime": "08:00", "endTime": "13:00", "available": true, "status": "Available" },
                { "slotCode": "EVENING", "startTime": "17:00", "endTime": "23:00", "available": false, "status": "Unavailable" },
                { "slotCode": "FULL_DAY", "startTime": "08:00", "endTime": "23:00", "available": false, "status": "Unavailable" }
              ]
            }
          ]
        }
      ]
    }
  }
  ```
  *(Note: When `EVENING` is booked or offline-blocked, server overlap logic automatically computes `FULL_DAY.available = false` as well.)*
- **Validation Rules:** `startDate` & `endDate` valid `YYYY-MM-DD`; `endDate >= startDate`; span `<= 31` days; `startDate >= today` (venue timezone).
- **Error Responses:** `400` invalid date/range, `404` venue/space not found, `422` range > 31 days or past date.

---

### 3.4 Submit Booking Request
- **HTTP Method:** `POST`
- **Endpoint:** `/api/venue-booking-requests`
- **Purpose:** Submit a customer booking request for a specific `VenueSpace`, `eventDate`, and `slotCode`. Explicitly creates a **`Pending`** request (not a confirmed booking) after server-side revalidation of live availability.
- **Authentication:** Required (`Bearer <accessToken>`)
- **Authorization:** Role `'customer'` required (`requireRole('customer')`). `customerId` is taken strictly from `req.user.id`.
- **Request Structure (Body):**
  ```json
  {
    "venueId": "6758b2...",
    "spaceId": "6758d1...",
    "eventDate": "2026-12-20",
    "slotCode": "MORNING",
    "eventType": "Corporate",
    "estimatedGuestCount": 180,
    "customerContact": {
      "name": "Aarav Sharma",
      "email": "aarav@example.com",
      "phone": "+919876543210"
    },
    "customerMessage": "We need AV setup and morning tea catering."
  }
  ```
- **Response Structure (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "6759a0...",
      "requestNumber": "ALF-20261210-1042",
      "status": "Pending",
      "isConfirmedBooking": false,
      "nextStepMessage": "Your booking request has been sent to the venue partner for review. It is not confirmed until the partner accepts it.",
      "venueId": "6758b2...",
      "spaceId": "6758d1...",
      "eventDate": "2026-12-20",
      "slotCode": "MORNING",
      "slotTimeRange": { "startTime": "08:00", "endTime": "13:00" },
      "eventType": "Corporate",
      "estimatedGuestCount": 180,
      "createdAt": "2026-12-10T13:15:00.000Z"
    }
  }
  ```
- **Validation Rules:**
  - `venueId` must be `Approved` & `isPublished === true`; `spaceId` must belong to `venueId` and have `isActive === true`.
  - `slotCode` must be enabled in `VenueSpace.defaultSlots`.
  - `eventDate >= today` (in venue timezone) and within max advance horizon.
  - `estimatedGuestCount` between `space.capacity.minGuests` and `space.capacity.maxGuests`.
  - `eventType` non-empty string (optionally validated against venue's `eventTypes`).
  - `customerContact.name`, valid `email`, valid `phone`.
  - Server rechecks live `VenueAvailability` & `VenueOfflineBlock` (including `FULL_DAY` overlap) and checks customer has no existing `Pending` duplicate for `(customerId, spaceId, eventDate, slotCode)`.
- **Error Responses:**
  - `400` malformed body/ObjectId
  - `401` unauthenticated
  - `403` non-customer role
  - `404` venue/space not found or unpublished
  - `409` `SLOT_UNAVAILABLE` (slot was booked, offline-blocked, or marked unavailable) or `DUPLICATE_PENDING_REQUEST`
  - `422` guest count out of space capacity range, past date, or disabled slot
  - `429` booking submission rate limit exceeded

---

### 3.5 List Customer's Booking Requests
- **HTTP Method:** `GET`
- **Endpoint:** `/api/customer/venue-booking-requests`
- **Purpose:** View the authenticated customer's booking request history, statuses (`Pending`, `Accepted`, `Rejected`, `Cancelled`), next steps, and venue contact details (when applicable).
- **Authentication:** Required
- **Authorization:** Role `'customer'`. Query strictly scoped to `{ customerId: req.user.id }`.
- **Request Structure (Query Params):** `status` (optional: `Pending | Accepted | Rejected | Cancelled`), `page` (default `1`), `limit` (default `20`).
- **Response Structure (`200 OK`):** Paginated list of customer's requests including venue summary (`name`, `address`, `coverPhoto`), space name, `status`, `isConfirmedBooking` (`status === 'Accepted'`), `nextStepGuidance`, `partnerResponseNote`, `statusHistory`, and venue contact info (only revealed per policy when request exists/accepted, or platform support info).
- **Validation Rules:** Valid `status` enum, `page >= 1`, `limit` `1..50`.
- **Error Responses:** `400`, `401`, `403`.

### 3.6 Cancel Customer Booking Request
- **HTTP Method:** `PATCH`
- **Endpoint:** `/api/customer/venue-booking-requests/:requestId/cancel`
- **Purpose:** Allow customer to cancel their own `Pending` (or `Accepted`, if allowed by policy) booking request.
- **Authentication:** Required (`customer`)
- **Authorization:** Server verifies `request.customerId.equals(req.user.id)`.
- **Request Structure (Body):** `{ "reason": "Event date postponed" }` (optional, max 500 chars).
- **Response Structure (`200 OK`):** Updated request with `status: "Cancelled"` and updated `statusHistory`. If cancelling an `Accepted` booking, atomically releases slot in `VenueAvailability` within a transaction.
- **Error Responses:** `401`, `403`, `404`, `409` (`INVALID_STATUS_TRANSITION` if already `Rejected` or `Cancelled`).

---

## 4. Venue Partner Endpoints

> **Ownership & Verification Rule:** All `/api/partner/*` routes require `role === 'partner'`. Every venue, space, availability, offline-block, or booking-request route verifies server-side that `resource.partnerId.equals(req.partner._id)`. Creating/publishing venues or accepting bookings additionally requires `partner.verificationStatus === 'Approved'` (except onboarding/profile routes).

### 4.1 Partner Onboarding & Profile
- **`POST /api/partner/onboarding`**: Authenticated (`partner`). Creates `VenuePartner` profile (`businessName`, `contactName`, `contactEmail`, `contactPhone`, `address`, `location` GeoJSON Point). Initial `verificationStatus: 'Pending'`. Returns `201`. Error `409` if partner profile already exists.
- **`GET /api/partner/profile`**: Authenticated (`partner`). Returns own `VenuePartner` profile and `verificationStatus`.
- **`PATCH /api/partner/profile`**: Authenticated (`partner`). Updates editable business/contact/address/location fields (`verificationStatus` is stripped/forbidden from partner edits).

---

### 4.2 Create Venue
- **HTTP Method:** `POST`
- **Endpoint:** `/api/partner/venues`
- **Purpose:** Create a new venue listing (and optionally initial spaces) under the authenticated partner's account.
- **Authentication:** Required
- **Authorization:** Role `'partner'`; partner profile must exist and have `verificationStatus === 'Approved'` (or allow `'Draft'` creation while `'Pending'` — confirm policy; proposed: require `'Approved'` partner to submit `'PendingReview'`/`publish`, allow `'Draft'` creation after onboarding).
- **Request Structure (Body):**
  ```json
  {
    "name": "The Glasshouse Pavilion",
    "description": "Sunlit architectural event venue with lush garden...",
    "venueType": "6758c1...",
    "eventTypes": ["Wedding", "Corporate"],
    "address": {
      "line1": "42 Park Avenue",
      "cityId": "6758e1...",
      "state": "Karnataka",
      "postalCode": "560001",
      "country": "India"
    },
    "location": {
      "type": "Point",
      "coordinates": [77.5946, 12.9716]
    },
    "capacity": { "minGuests": 50, "maxGuests": 400 },
    "pricingGuidance": {
      "currency": "INR",
      "startingPrice": 75000,
      "maxPrice": 200000,
      "pricingModel": "per_slot",
      "priceNote": "Includes basic lighting"
    },
    "facilities": ["parking", "ac", "wifi", "catering"],
    "submitForReview": true
  }
  ```
- **Response Structure (`201 Created`):** Created `Venue` object with `approvalStatus: "PendingReview"` (or `"Draft"`), `isPublished: false`.
- **Validation Rules:** Strict GeoJSON `[lng, lat]` validation; `cityId` & `venueType` must exist and be active; `maxGuests >= minGuests`; `facilities` must be valid canonical slugs; `partnerId` forced from `req.partner._id`.
- **Error Responses:** `400`, `401`, `403` (not partner / partner not onboarded or suspended), `422` validation errors.

---

### 4.3 Update Venue
- **HTTP Method:** `PATCH`
- **Endpoint:** `/api/partner/venues/:venueId`
- **Purpose:** Update venue description, facilities, capacity, event types, pricing, address, or map location.
- **Authentication:** Required
- **Authorization:** Role `'partner'` + ownership check (`venue.partnerId.equals(req.partner._id)`). Partners cannot modify `approvalStatus` directly to `'Approved'`.
- **Request Structure (Body):** Partial update of allowed `Venue` fields (`name`, `description`, `venueType`, `eventTypes`, `address`, `location`, `capacity`, `pricingGuidance`, `facilities`, `isPublished` — `isPublished: true` only allowed if `approvalStatus === 'Approved'` and partner is `'Approved'`).
- **Response Structure (`200 OK`):** Updated `Venue` document.
- **Validation Rules:** Same field/coordinate/capacity rules as `POST`.
- **Error Responses:** `400`, `401`, `403` (not owner or attempting to publish unapproved venue), `404`, `422`.

### 4.3b Delete Venue
- **HTTP Method:** `DELETE`
- **Endpoint:** `/api/partner/venues/:venueId`
- **Purpose:** Permanently remove a partner's venue listing, its spaces, availability records, offline blocks, and uploaded photos when no upcoming `Accepted` bookings exist.
- **Authentication:** Required
- **Authorization:** Role `'partner'` + ownership check (`venue.partnerId.equals(req.partner._id)`).
- **Response Structure (`200 OK`):** `{ "success": true, "data": { "deleted": true, "venueId": "..." } }`
- **Error Responses:** `400`, `401`, `403`, `404`, `409` (`VENUE_HAS_ACTIVE_BOOKINGS` if upcoming `Accepted` bookings exist).

---

### 4.4 Venue Photos & Spaces & Availability Management
- **`POST /api/partner/venues/:venueId/photos`**: Multipart upload (`image/jpeg`, `image/png`, `image/webp`, max 5 MB, max 15 photos total). Ownership checked. Returns updated `photos` array (`201`).
- **`PATCH /api/partner/venues/:venueId/photos/reorder`**: Body `{ "photoIds": ["p2", "p1", "p3"] }`. Reorders existing photos.
- **`DELETE /api/partner/venues/:venueId/photos/:photoId`**: Removes photo from venue and deletes object from storage.
- **`POST /api/partner/venues/:venueId/spaces`**: Creates a `VenueSpace` (`name`, `spaceType`, `capacity`, `pricing`, `facilities`, `defaultSlots`).
- **`PATCH /api/partner/venues/:venueId/spaces/:spaceId`**: Updates space details/slots (ownership checked).
- **`PUT /api/partner/venues/:venueId/availability`**: Body `{ "spaceId": "...", "date": "2026-12-25", "slots": [{ "slotCode": "MORNING", "status": "Unavailable", "note": "Holiday" }] }`. Allows partner to mark dates/slots `'Available'` or `'Unavailable'`. Rejects (`409`) overwriting slots that are `'Booked'` or `'OfflineBlocked'` (must release offline block or cancel booking first).

---

### 4.5 Create Offline Booking Block
- **HTTP Method:** `POST`
- **Endpoint:** `/api/partner/venues/:venueId/offline-blocks`
- **Purpose:** Record an offline or telephone booking (or maintenance hold) for a `VenueSpace`, immediately blocking availability in `VenueAvailability`.
- **Authentication:** Required
- **Authorization:** Role `'partner'` + ownership check (`venue.partnerId.equals(req.partner._id)` and `space.venueId.equals(venue._id)`).
- **Request Structure (Body):**
  ```json
  {
    "spaceId": "6758d1...",
    "date": "2026-12-22",
    "slotCodes": ["EVENING"],
    "blockType": "TelephoneBooking",
    "referenceName": "Meera Nair",
    "referencePhone": "+919988776655",
    "notes": "Booked via phone call, advance paid in cash."
  }
  ```
- **Response Structure (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "6759f1...",
      "venueId": "6758b2...",
      "spaceId": "6758d1...",
      "date": "2026-12-22",
      "slotCodes": ["EVENING"],
      "blockType": "TelephoneBooking",
      "status": "Active",
      "createdAt": "2026-12-10T13:20:00.000Z"
    }
  }
  ```
- **Validation Rules:**
  - `date` valid `YYYY-MM-DD`, `>= today`.
  - `slotCodes` non-empty array of valid enabled slots for that space.
  - Executed inside a **MongoDB transaction**: checks if any requested slot (or overlapping `FULL_DAY`/partial slot) is already `'Booked'` (`Accepted` online booking) or already `'OfflineBlocked'`. If so, aborts and returns `409 Conflict`. Otherwise creates `VenueOfflineBlock` and updates `VenueAvailability` slot status to `'OfflineBlocked'`.
- **Error Responses:** `400`, `401`, `403`, `404`, `409` (`SLOT_ALREADY_BOOKED` / `SLOT_ALREADY_BLOCKED`), `422`.

- **Related Partner Offline Block Endpoints:**
  - **`GET /api/partner/venues/:venueId/offline-blocks`**: List active/released offline blocks for own venue.
  - **`PATCH /api/partner/venues/:venueId/offline-blocks/:blockId/release`**: Atomically sets `status: 'Released'` and restores `VenueAvailability` slot(s) to `'Available'`.

---

### 4.6 List & Manage Partner Booking Requests
- **`GET /api/partner/venue-booking-requests`**: Authenticated (`partner`). Lists incoming booking requests strictly for `partnerId === req.partner._id`, filterable by `venueId`, `spaceId`, `status`, `followUpRequired`, `eventDateFrom`/`eventDateTo`.
- **HTTP Method:** `PATCH`
- **Endpoint:** `/api/partner/venue-booking-requests/:requestId`
- **Purpose:** Accept a `Pending` request (atomically locking inventory), Reject a `Pending` request, or update follow-up flags/notes.
- **Authentication:** Required
- **Authorization:** Role `'partner'` + ownership check (`request.partnerId.equals(req.partner._id)`). Partner `verificationStatus` must be `'Approved'` to accept bookings.
- **Request Structure (Body):**
  ```json
  {
    "action": "accept",
    "partnerResponseNote": "Confirmed! Please complete 25% deposit within 48 hours.",
    "followUpRequired": false
  }
  ```
  *(Supported `action` values: `'accept' | 'reject' | 'follow_up' | 'cancel'`.)*
  - If `action === 'reject'`: `reason` (string, required, 3–500 chars).
  - If `action === 'follow_up'`: `followUpRequired` (boolean, required), `followUpNote` (string, optional).
- **Response Structure (`200 OK`):** Updated `VenueBookingRequest` with appended `statusHistory` entry.
- **Validation & Transaction Rules:**
  - For `action === 'accept'`: runs inside a **MongoDB ACID transaction**:
    1. Re-fetches request and verifies `status === 'Pending'`.
    2. Checks `VenueAvailability` and `VenueOfflineBlock` for `(spaceId, eventDate, slotCode)` and overlapping slots (`FULL_DAY` ↔ partial slots).
    3. If unavailable, aborts transaction and returns `409 Conflict` (`SLOT_UNAVAILABLE`).
    4. Atomically upserts/updates `VenueAvailability` marking the slot `'Booked'` with `bookingRequestId`.
    5. Updates request to `'Accepted'` and appends `statusHistory`.
    6. (Subject to ALIFEO policy confirmation) Auto-rejects overlapping `'Pending'` requests with `reason: "Slot was confirmed for another booking"`.
- **Error Responses:** `400`, `401`, `403`, `404`, `409` (`SLOT_UNAVAILABLE` or `INVALID_STATUS_TRANSITION`), `422`.

---

## 5. Administrator Endpoints

> **Admin Authorization & Auditing Rule:** Every `/api/admin/*` endpoint enforces `authenticate` + `requireRole('admin')`. Every state-changing admin action writes an immutable `AuditLog` record containing `actorId`, `action`, `targetEntityType`, `targetEntityId`, `beforeSnapshot`, `afterSnapshot`, `reason`, `ipAddress`, and `createdAt`.

### 5.1 Partner Oversight
- **`GET /api/admin/partners`**: Filter by `verificationStatus`, `city`, `q`, paginated.
- **`PATCH /api/admin/partners/:partnerId`**: Approve, reject, pause, or edit partner profile (`action`: `'approve' | 'reject' | 'pause' | 'edit'`, optional field edits, `reason` required for reject/pause). Writes `AuditLog`.

---

### 5.2 List Venues (Admin)
- **HTTP Method:** `GET`
- **Endpoint:** `/api/admin/venues`
- **Purpose:** View and filter all venue listings across all partners and approval states for moderation.
- **Authentication:** Required
- **Authorization:** Role `'admin'` explicitly required.
- **Request Structure (Query Params):** `approvalStatus` (`Draft | PendingReview | Approved | Rejected | Paused`), `cityId`, `partnerId`, `venueType`, `isPublished`, `q`, `page`, `limit`.
- **Response Structure (`200 OK`):** Paginated list of full venue documents including partner summary (`businessName`, `verificationStatus`), photos, facilities, location, pricing, and review metadata.
- **Validation Rules:** Valid enums, valid ObjectIds, `limit <= 100`.
- **Error Responses:** `400`, `401`, `403`.

### 5.3 Moderate / Edit Venue (Admin)
- **HTTP Method:** `PATCH`
- **Endpoint:** `/api/admin/venues/:venueId`
- **Purpose:** Approve, reject, pause, or edit venue listing details (photos, description, facilities, location, pricing).
- **Authentication:** Required (`admin`)
- **Authorization:** Role `'admin'`.
- **Request Structure (Body):** `{ "action": "approve" | "reject" | "pause" | "edit", "reason": "...", "updates": { ... } }`.
- **Response Structure (`200 OK`):** Updated `Venue` + created `auditLogId`.
- **Error Responses:** `400`, `401`, `403`, `404`, `422`.

---

### 5.4 List Booking Requests (Admin)
- **HTTP Method:** `GET`
- **Endpoint:** `/api/admin/venue-booking-requests`
- **Purpose:** Search and oversee booking requests across the platform by venue, city, date, and status.
- **Authentication:** Required
- **Authorization:** Role `'admin'` explicitly required.
- **Request Structure (Query Params):**
  - `venueId` (ObjectId, optional)
  - `partnerId` (ObjectId, optional)
  - `city` / `cityId` (optional)
  - `eventDate` (`YYYY-MM-DD`, optional) or `eventDateFrom` & `eventDateTo`
  - `status` (`Pending | Accepted | Rejected | Cancelled`, optional)
  - `requestNumber` (string, optional)
  - `page` (default `1`), `limit` (default `20`, max `100`)
- **Response Structure (`200 OK`):** Paginated list of booking requests with venue, space, partner, customer summary, status, and `statusHistory`.
- **Validation Rules:** Valid ObjectIds, date strings, and status enums.
- **Error Responses:** `400`, `401`, `403`.

---

### 5.5 Categories, Cities, Settings & Audit Logs (Admin)
- **`GET /api/admin/categories`**, **`POST /api/admin/categories`**, **`PATCH /api/admin/categories/:categoryId`**: Manage `VenueCategory` records (`name`, `slug`, `description`, `isActive`, `sortOrder`). Writes `AuditLog`.
- **`GET /api/admin/cities`**, **`POST /api/admin/cities`**, **`PATCH /api/admin/cities/:cityId`**: Manage `City` records (`name`, `state`, `country`, `centerLocation`, `isActive`, `sortOrder`). Writes `AuditLog`.
- **`GET /api/admin/settings`**, **`PATCH /api/admin/settings`**: Manage `PlatformSetting` (`supportEmail`, `supportPhone`, `supportHours`, `defaultCurrency`, `defaultTimezone`, operational rules). Writes `AuditLog`.
- **`GET /api/admin/audit-logs`**: Read-only paginated audit trail filterable by `targetEntityType`, `targetEntityId`, `actorId`, `action`, `fromDate`, `toDate`.
