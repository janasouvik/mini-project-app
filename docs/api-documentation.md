# REST API & Socket.IO Contracts

Base URL: `/api`
Content-Type: `application/json`

## 1. Standard Response & Error Format

### Success Response
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input parameters",
    "details": [
      { "field": "email", "message": "Valid email is required" }
    ]
  }
}
```

Standard HTTP status codes: `200`, `201`, `400`, `401`, `403`, `404`, `409` (conflict/duplicate acceptance), `422`, `429` (rate limit), `500`.

---

## 2. Health & Reference Endpoints

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & MongoDB readiness probe |
| `GET` | `/api/service-centres/emergency` | Authenticated | Verified mechanic workshops & support contacts for offline SQLite cache |

---

## 3. Authentication (`/api/auth`)

Rate-limited on login/register/forgot-password. Public registration strictly forbids `role: "admin"`.

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a `customer` (validates name, email, phone, password, confirmPassword) |
| `POST` | `/api/auth/login` | Public | Login with email/phone + password; returns `{ user, accessToken, refreshToken }` |
| `POST` | `/api/auth/refresh` | Public (Refresh Token) | Rotates refresh token and issues new `{ accessToken, refreshToken }` |
| `POST` | `/api/auth/logout` | Authenticated | Revokes current refresh token |
| `POST` | `/api/auth/forgot-password` | Public | Generates time-limited password reset token (delivery configured via env) |
| `POST` | `/api/auth/reset-password` | Public | Resets password using valid token + revokes active refresh tokens |
| `GET` | `/api/auth/me` | Authenticated | Returns current user (plus `mechanicProfile` if role is `mechanic`) |
| `POST` | `/api/auth/push-token` | Authenticated | Registers/updates device Expo push token |

---

## 4. Customer (`/api/customers`)

Role: `customer`

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/customers/profile` | Customer | Get logged-in customer profile and summary counts |
| `PATCH` | `/api/customers/profile` | Customer | Update name, phone, profileImage |

---

## 5. Vehicles (`/api/vehicles`)

Role: `customer` (ownership enforced: `vehicle.customerId === req.user.id`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/vehicles` | Customer | Add a vehicle (rejects duplicate `registrationNumber` per owner with `409`) |
| `GET` | `/api/vehicles` | Customer | List active vehicles owned by customer |
| `GET` | `/api/vehicles/:id` | Customer | Get single vehicle details |
| `PATCH` | `/api/vehicles/:id` | Customer | Update vehicle fields |
| `DELETE` | `/api/vehicles/:id` | Customer | Soft-delete/archive vehicle (`isActive: false` if referenced by past requests, or delete) |

---

## 6. Mechanics (`/api/mechanics`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/mechanics/register` | Public | Register mechanic user + `mechanicProfiles` (`verificationStatus: 'pending'`) |
| `GET` | `/api/mechanics/profile` | Mechanic | Get own user + `mechanicProfile` + verification status |
| `PATCH` | `/api/mechanics/profile` | Mechanic | Update experience, specialization, serviceTypes, vehicleTypes, workshopName, serviceArea, address, profileImage |
| `GET` | `/api/mechanics/nearby` | Customer | Geospatial `$geoNear` discovery (`lat`, `lng`, `radiusKm`, `category`, `vehicleType`, `onlyOnline`). Strictly filters `verificationStatus: 'approved'` & `accountStatus: 'active'` |
| `GET` | `/api/mechanics/:id` | Authenticated | View public verified mechanic profile & recent reviews |
| `PATCH` | `/api/mechanics/availability` | Mechanic | Toggle `online` / `offline` and update `currentLocation` `[lng, lat]`. Rejects unapproved mechanics (`403`) |
| `GET` | `/api/mechanics/requests` | Mechanic | List incoming nearby pending requests + mechanic's assigned active/completed jobs |

---

## 7. Service Requests (`/api/requests`)

Valid status transitions:
- `pending` → `accepted` | `rejected` | `cancelled`
- `accepted` → `en_route` | `cancelled`
- `en_route` → `arrived`
- `arrived` → `in_progress`
- `in_progress` → `completed`

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/requests` | Customer | Create breakdown request (`vehicleId`, `breakdownCategory`, `description`, `coordinates` / `addressText`, `contactPhone`, `preferredMechanicId`, `isEmergency`). Validates vehicle ownership |
| `GET` | `/api/requests` | Customer / Mechanic | List own requests (filterable by `status`, paginated) |
| `GET` | `/api/requests/:id` | Customer / Assigned Mechanic / Admin | Get full request details, status history, vehicle, payment, and review |
| `PATCH` | `/api/requests/:id/accept` | Approved Mechanic | **Atomic assignment**: `findOneAndUpdate({ _id, status: 'pending', mechanicId: null }, { $set: { mechanicId, status: 'accepted', acceptedAt } })`. Returns `409 Conflict` if already claimed |
| `PATCH` | `/api/requests/:id/reject` | Approved Mechanic | Records mechanic in `rejectedBy` (if broadcast) or marks `rejected` if directly assigned to this mechanic |
| `PATCH` | `/api/requests/:id/status` | Assigned Mechanic | Advance status (`en_route`, `arrived`, `in_progress`, `completed`). Requires `workPerformed` and `finalCost` when transitioning to `completed`; auto-creates initial `Payment` record |
| `PATCH` | `/api/requests/:id/cancel` | Customer | Cancel request when `status` is `pending` or `accepted` (before `en_route`/`in_progress`), recording reason |

---

## 8. Offline Services (`/api/offline-services`)

Roles: `mechanic` (approved), `admin`

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/offline-services` | Mechanic / Admin | Create a single offline service record (requires `customerConsent: true` and `syncReference`) |
| `GET` | `/api/offline-services` | Mechanic / Admin | List offline service records (mechanics see own; admin sees all) |
| `POST` | `/api/offline-services/sync` | Mechanic / Admin | Batch idempotent sync (`records: [...]`). Uses `syncReference` unique key: inserts new, returns `duplicatePrevented` for already-synced matching payloads, flags `CONFLICT` if server timestamp/payload diverges |

---

## 9. Payments (`/api/payments`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/payments` | Customer / Assigned Mechanic | Record payment method (`cash`, `upi`, `card_offline`, `bank_transfer`, `other`) and optional `transactionReference` for a completed request |
| `GET` | `/api/payments/:id` | Customer / Assigned Mechanic / Admin | View payment/bill details (ownership verified) |
| `PATCH` | `/api/payments/:id/status` | Assigned Mechanic / Admin | Update status (`pending`, `recorded_paid`, `confirmed_paid`, `disputed`, `waived`). Never claims external gateway settlement unless configured |

---

## 10. Reviews (`/api/reviews` & `/api/mechanics/:id/reviews`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/reviews` | Customer | Create review (`serviceRequestId`, `rating` 1–5, `comment`). Allowed ONLY if `request.customerId === req.user.id`, `request.status === 'completed'`, and not yet reviewed. Recalculates mechanic `averageRating` & `totalReviews` |
| `GET` | `/api/mechanics/:id/reviews` | Authenticated | Paginated reviews for a mechanic |

---

## 11. Complaints (`/api/complaints`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/complaints` | Customer | File complaint (`serviceRequestId`, `subject`, `description`). Verifies request ownership if `serviceRequestId` supplied |
| `GET` | `/api/complaints` | Customer | List customer's own complaints |
| `GET` | `/api/complaints/:id` | Customer (Owner) / Admin | View single complaint details and admin response |

---

## 12. Notifications (`/api/notifications`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Authenticated | Paginated notification inbox for current user + unread count |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Mark single notification read |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Mark all user notifications read |

---

## 13. Admin (`/api/admin`)

Role: `admin` strictly enforced on all routes. Every mutating action writes to `adminActivityLogs`.

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/dashboard` | Live aggregated counts: customers, mechanics, verified, pending verifications, total/active/completed/cancelled requests, offline records, open complaints |
| `GET` | `/api/admin/customers` | Paginated customer list with search & `accountStatus` filter |
| `GET` | `/api/admin/customers/:id` | Customer detail + vehicles + request history |
| `PATCH` | `/api/admin/customers/:id/status` | Activate / suspend customer account |
| `GET` | `/api/admin/mechanics` | Paginated mechanics filterable by `verificationStatus`, `availability` |
| `PATCH` | `/api/admin/mechanics/:id/verification` | Approve, reject, or suspend mechanic (`verificationStatus`, `verificationRemarks`) |
| `GET` | `/api/admin/requests` | Monitor all service requests (filter by `status`, date range) |
| `GET` | `/api/admin/offline-services` | Monitor all synced offline service records |
| `POST` | `/api/admin/offline-services` | Create authorized admin offline service record |
| `GET` | `/api/admin/payments` | Monitor payment records and statuses across requests |
| `GET` | `/api/admin/complaints` | List all complaints filterable by `status` |
| `PATCH` | `/api/admin/complaints/:id` | Update complaint `status` (`under_review`, `resolved`, `closed`) and `adminResponse` |
| `GET` | `/api/admin/activity-logs` | Paginated `adminActivityLogs` |

---

## 14. Socket.IO Real-Time Event Contracts

**Handshake Auth**: `io(BASE_URL, { auth: { token: accessToken } })`

### Client → Server Events
| Event | Allowed Role | Payload | Action |
| :--- | :--- | :--- | :--- |
| `request:join` | Customer / Assigned Mechanic / Admin | `{ requestId }` | Verifies authorization before joining `request:<requestId>` |
| `request:leave` | Any | `{ requestId }` | Leaves `request:<requestId>` |
| `mechanic:location_update` | Mechanic | `{ requestId, latitude, longitude, heading, speed }` | Updates `mechanicProfiles.currentLocation` (throttled) and broadcasts to authorized `request:<requestId>` room |

### Server → Client Events
| Event | Target Room | Payload |
| :--- | :--- | :--- |
| `request:new` | `mechanics:available` / target `user:<mechanicId>` | `{ requestId, requestCode, breakdownCategory, distanceKm, addressText, vehicleSummary, isEmergency }` (no unnecessary customer PII) |
| `request:accepted` | `user:<customerId>`, `request:<requestId>` | `{ requestId, mechanic: { id, name, phone, workshopName, averageRating, location } }` |
| `request:taken` | `mechanics:available` | `{ requestId }` (removes from other mechanics' incoming queues) |
| `request:status_updated` | `request:<requestId>`, `user:<customerId>` | `{ requestId, status, updatedAt, note }` |
| `tracking:mechanic_location` | `request:<requestId>` | `{ requestId, coordinates: [lng, lat], updatedAt }` |
| `notification:new` | `user:<userId>` | Persisted notification object |
| `admin:event` | `admin:monitor` | `{ type, entityId, summary, timestamp }` |
