# MongoDB & SQLite Database Design

## 1. MongoDB Atlas Collections & Mongoose Schemas

All timestamps use Mongoose `{ timestamps: true }` (`createdAt`, `updatedAt`) unless noted. GeoJSON coordinates strictly follow `[longitude, latitude]`.

### 1.1 `users`
Stores identity and authentication data for Customers, Mechanics, and Admins.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `name` | `String` | Required, trimmed, 2–100 chars |
| `email` | `String` | Required, lowercase, trimmed, unique |
| `phone` | `String` | Required, trimmed, E.164 or normalized 10–15 digits, unique |
| `passwordHash` | `String` | Required, bcrypt hash (`select: false` by default) |
| `role` | `String` | Enum: `['customer', 'mechanic', 'admin']`, required |
| `profileImage` | `String` | Optional URL/URI |
| `accountStatus` | `String` | Enum: `['active', 'suspended', 'pending_verification', 'deactivated']`, default `'active'` |
| `expoPushTokens` | `[String]` | Registered Expo push tokens for device notifications |
| `resetPasswordTokenHash` | `String` | Optional SHA-256 hash for password reset (`select: false`) |
| `resetPasswordExpiresAt` | `Date` | Optional expiry for reset token (`select: false`) |
| `lastLoginAt` | `Date` | Optional |

**Indexes**:
- `{ email: 1 }` (`unique: true`)
- `{ phone: 1 }` (`unique: true`)
- `{ role: 1, accountStatus: 1 }`

---

### 1.2 `mechanicProfiles`
Extended professional, location, availability, and verification profile for users with `role === 'mechanic'`.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `userId` | `ObjectId` | Ref `'User'`, required, unique |
| `experience` | `Number` | Years of experience, min `0`, max `70`, required |
| `specialization` | `[String]` | Required, non-empty (matches breakdown categories + `'general'`) |
| `serviceTypes` | `[String]` | e.g., `['roadside_repair', 'towing', 'battery_jump', 'tyre_change', 'diagnostics']` |
| `vehicleTypes` | `[String]` | Enum items: `['two_wheeler', 'car', 'suv', 'van', 'truck', 'ev']`, required |
| `workshopName` | `String` | Optional |
| `address` | `String` | Required |
| `serviceArea` | `Object` | `{ city, state, radiusKm (default 15), center: GeoJSON Point }` |
| `currentLocation` | `GeoJSON Point` | `{ type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: [Number] }` (`[lng, lat]`) |
| `availability` | `String` | Enum: `['online', 'offline', 'busy']`, default `'offline'` |
| `verificationStatus` | `String` | Enum: `['pending', 'approved', 'rejected', 'suspended']`, default `'pending'` |
| `verificationDocuments` | `[Object]` | `[{ docType, fileUrl, uploadedAt, notes }]` |
| `verificationRemarks` | `String` | Admin approval/rejection note |
| `verifiedBy` | `ObjectId` | Ref `'User'` (Admin) |
| `verifiedAt` | `Date` | Timestamp of approval/rejection |
| `averageRating` | `Number` | Default `0`, min `0`, max `5` |
| `totalReviews` | `Number` | Default `0`, min `0` |
| `completedJobsCount` | `Number` | Default `0` |

**Indexes**:
- `{ userId: 1 }` (`unique: true`)
- `{ currentLocation: '2dsphere' }`
- `{ 'serviceArea.center': '2dsphere' }`
- `{ verificationStatus: 1, availability: 1 }`
- `{ specialization: 1, vehicleTypes: 1 }`

---

### 1.3 `vehicles`
Customer-owned vehicles used when reporting breakdowns.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `customerId` | `ObjectId` | Ref `'User'`, required |
| `vehicleType` | `String` | Enum: `['two_wheeler', 'car', 'suv', 'van', 'truck', 'ev']`, required |
| `brand` | `String` | Required, trimmed |
| `model` | `String` | Required, trimmed |
| `registrationNumber` | `String` | Required, uppercase, trimmed (normalized without spaces/dashes for uniqueness) |
| `fuelType` | `String` | Enum: `['petrol', 'diesel', 'electric', 'hybrid', 'cng', 'lpg']`, required |
| `manufacturingYear` | `Number` | Required, 1950 to current year + 1 |
| `image` | `String` | Optional URL/URI |
| `isActive` | `Boolean` | Default `true` (soft-delete safeguard if referenced by historical requests) |

**Indexes**:
- `{ customerId: 1, registrationNumber: 1 }` (`unique: true`) — prevents duplicate registration for the same owner
- `{ customerId: 1, isActive: 1 }`

---

### 1.4 `serviceRequests`
Core roadside assistance workflow entity.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `requestCode` | `String` | Human-readable unique code (e.g. `SR-20261207-4821`), unique |
| `customerId` | `ObjectId` | Ref `'User'`, required |
| `mechanicId` | `ObjectId` | Ref `'User'`, default `null` (populated atomically on accept, or target mechanic if directly requested) |
| `preferredMechanicId` | `ObjectId` | Ref `'User'`, optional (if customer selected a specific mechanic from discovery) |
| `vehicleId` | `ObjectId` | Ref `'Vehicle'`, required |
| `breakdownCategory` | `String` | Enum: `['engine_problem', 'battery_failure', 'flat_tyre', 'brake_problem', 'fuel_issue', 'electrical_problem', 'overheating', 'accident_assistance', 'other']`, required |
| `description` | `String` | Required, 10–1000 chars |
| `customerLocation` | `GeoJSON Point` | `{ type: 'Point', coordinates: [lng, lat] }`, required |
| `addressText` | `String` | Human-readable or manually entered location description, required |
| `locationSource` | `String` | Enum: `['gps', 'manual']`, default `'gps'` |
| `contactPhone` | `String` | Required contact number for this breakdown |
| `additionalInstructions` | `String` | Optional |
| `photos` | `[String]` | Optional array of breakdown photo URLs |
| `status` | `String` | Enum: `['pending', 'accepted', 'rejected', 'en_route', 'arrived', 'in_progress', 'completed', 'cancelled']`, default `'pending'` |
| `rejectedBy` | `[ObjectId]` | Mechanic `userId`s who rejected this broadcast request |
| `cancellationReason` | `String` | Optional |
| `cancelledBy` | `ObjectId` | Ref `'User'` |
| `assignedAt` | `Date` | Optional |
| `acceptedAt` | `Date` | Optional |
| `enRouteAt` | `Date` | Optional |
| `arrivedAt` | `Date` | Optional |
| `startedAt` | `Date` | Optional |
| `completedAt` | `Date` | Optional |
| `cancelledAt` | `Date` | Optional |
| `workPerformed` | `String` | Filled by mechanic before/at completion |
| `servicePhotos` | `[String]` | Optional completion photos |
| `estimatedCost` | `Number` | Optional, min `0` |
| `finalCost` | `Number` | Optional, min `0` |
| `paymentStatus` | `String` | Enum: `['unpaid', 'pending', 'paid', 'waived']`, default `'unpaid'` |
| `isEmergency` | `Boolean` | Default `false` |

**Indexes**:
- `{ requestCode: 1 }` (`unique: true`)
- `{ customerLocation: '2dsphere' }`
- `{ customerId: 1, status: 1, createdAt: -1 }`
- `{ mechanicId: 1, status: 1, createdAt: -1 }`
- `{ status: 1, createdAt: -1 }`

---

### 1.5 `serviceStatusHistory`
Immutable audit log of every status transition on a `serviceRequest`.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `serviceRequestId` | `ObjectId` | Ref `'ServiceRequest'`, required |
| `previousStatus` | `String` | Nullable (null on initial creation) |
| `newStatus` | `String` | Required |
| `changedBy` | `ObjectId` | Ref `'User'`, required |
| `changedByRole` | `String` | Enum: `['customer', 'mechanic', 'admin', 'system']` |
| `note` | `String` | Optional |
| `location` | `GeoJSON Point` | Optional mechanic/actor coordinates at transition time |
| `createdAt` | `Date` | Immutable timestamp |

**Indexes**:
- `{ serviceRequestId: 1, createdAt: 1 }`

---

### 1.6 `offlineServiceRecords`
Stores Scenario B offline services recorded by mechanics or staff and synced idempotently.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `createdBy` | `ObjectId` | Ref `'User'` (Mechanic or Admin), required |
| `customerName` | `String` | Required |
| `customerPhone` | `String` | Required |
| `customerConsent` | `Boolean` | Required, must be `true` |
| `vehicleDetails` | `Object` | `{ vehicleType, brand, model, registrationNumber, fuelType }` |
| `serviceLocation` | `Object` | `{ addressText, coordinates: [lng, lat] (optional) }` |
| `breakdownCategory` | `String` | Same enum as `serviceRequests.breakdownCategory` |
| `workPerformed` | `String` | Required |
| `serviceDate` | `Date` | Required (actual service timestamp on device) |
| `charges` | `Number` | Required, min `0` |
| `paymentStatus` | `String` | Enum: `['unpaid', 'pending', 'paid_cash', 'paid_upi', 'paid_other']`, required |
| `photos` | `[String]` | Optional |
| `syncReference` | `String` | Client-generated UUIDv4, required, **unique** (idempotency key) |
| `clientUpdatedAt` | `Date` | Client timestamp for conflict detection |
| `syncedAt` | `Date` | Server sync timestamp |

**Indexes**:
- `{ syncReference: 1 }` (`unique: true`)
- `{ createdBy: 1, serviceDate: -1 }`
- `{ paymentStatus: 1, createdAt: -1 }`

---

### 1.7 `payments`
Tracks recorded billing & payment status per service request (no fake gateway claims).

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `serviceRequestId` | `ObjectId` | Ref `'ServiceRequest'`, required, unique |
| `customerId` | `ObjectId` | Ref `'User'`, required |
| `mechanicId` | `ObjectId` | Ref `'User'`, required |
| `amount` | `Number` | Required, min `0` |
| `currency` | `String` | Default `'INR'` |
| `paymentMethod` | `String` | Enum: `['cash', 'upi', 'card_offline', 'bank_transfer', 'other']`, required |
| `paymentStatus` | `String` | Enum: `['pending', 'recorded_paid', 'confirmed_paid', 'disputed', 'waived']`, default `'pending'` |
| `transactionReference` | `String` | Optional UPI/receipt reference entered by mechanic/customer |
| `notes` | `String` | Optional |
| `recordedBy` | `ObjectId` | Ref `'User'` |
| `paidAt` | `Date` | Set only when marked paid |

**Indexes**:
- `{ serviceRequestId: 1 }` (`unique: true`)
- `{ customerId: 1, createdAt: -1 }`
- `{ mechanicId: 1, paymentStatus: 1, createdAt: -1 }`

---

### 1.8 `reviews`
Customer ratings & reviews strictly tied to completed service requests.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `customerId` | `ObjectId` | Ref `'User'`, required |
| `mechanicId` | `ObjectId` | Ref `'User'`, required |
| `serviceRequestId` | `ObjectId` | Ref `'ServiceRequest'`, required, **unique** |
| `rating` | `Number` | Integer `1` to `5`, required |
| `comment` | `String` | Optional, max 1000 chars |

**Indexes**:
- `{ serviceRequestId: 1 }` (`unique: true`) — guarantees 1 review per completed service
- `{ mechanicId: 1, createdAt: -1 }`

---

### 1.9 `complaints`
Customer complaints against a service request or platform experience.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `customerId` | `ObjectId` | Ref `'User'`, required |
| `serviceRequestId` | `ObjectId` | Ref `'ServiceRequest'`, optional |
| `mechanicId` | `ObjectId` | Ref `'User'`, optional |
| `subject` | `String` | Required, 5–150 chars |
| `description` | `String` | Required, 10–2000 chars |
| `status` | `String` | Enum: `['open', 'under_review', 'resolved', 'closed']`, default `'open'` |
| `adminResponse` | `String` | Optional administrative action note |
| `handledBy` | `ObjectId` | Ref `'User'` (Admin) |
| `resolvedAt` | `Date` | Optional |

**Indexes**:
- `{ customerId: 1, createdAt: -1 }`
- `{ status: 1, createdAt: -1 }`
- `{ serviceRequestId: 1 }`

---

### 1.10 `notifications`
Persisted notification inbox so critical updates never depend solely on push delivery.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `userId` | `ObjectId` | Ref `'User'`, required |
| `type` | `String` | e.g., `'NEW_REQUEST'`, `'REQUEST_ACCEPTED'`, `'STATUS_UPDATE'`, `'VERIFICATION_UPDATE'`, `'COMPLAINT_UPDATE'` |
| `title` | `String` | Required |
| `body` | `String` | Required |
| `relatedEntityType` | `String` | Enum: `['service_request', 'complaint', 'mechanic_profile', 'payment', 'system']` |
| `relatedEntityId` | `ObjectId` | Optional |
| `isRead` | `Boolean` | Default `false` |
| `readAt` | `Date` | Optional |

**Indexes**:
- `{ userId: 1, isRead: 1, createdAt: -1 }`

---

### 1.11 `adminActivityLogs`
Immutable audit trail of every administrative action.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `adminId` | `ObjectId` | Ref `'User'`, required |
| `action` | `String` | e.g., `'APPROVE_MECHANIC'`, `'REJECT_MECHANIC'`, `'SUSPEND_USER'`, `'RESOLVE_COMPLAINT'` |
| `targetType` | `String` | Enum: `['user', 'mechanic_profile', 'service_request', 'offline_service', 'complaint']`, required |
| `targetId` | `ObjectId` | Required |
| `details` | `Mixed` | Structured snapshot/reason |
| `ipAddress` | `String` | Request IP |
| `createdAt` | `Date` | Immutable timestamp |

**Indexes**:
- `{ adminId: 1, createdAt: -1 }`
- `{ targetType: 1, targetId: 1, createdAt: -1 }`

---

### 1.12 `refreshTokens`
Server-side session management supporting token rotation and revocation.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `userId` | `ObjectId` | Ref `'User'`, required |
| `tokenHash` | `String` | SHA-256 hash of refresh token, required, unique |
| `deviceInfo` | `String` | Optional device model/OS string |
| `expiresAt` | `Date` | Required (TTL index supported) |
| `revokedAt` | `Date` | Nullable |
| `replacedByTokenHash` | `String` | Nullable (detects reuse of rotated token) |

**Indexes**:
- `{ tokenHash: 1 }` (`unique: true`)
- `{ userId: 1, revokedAt: 1 }`
- `{ expiresAt: 1 }` (`expireAfterSeconds: 0` TTL index)

---

## 2. Mobile Local Database Design (Expo SQLite)

Used exclusively for offline resilience (Scenario A & Scenario B). Sensitive auth tokens stay in **Expo SecureStore**, never in SQLite.

### 2.1 `cached_service_centres`
Pre-fetched verified mechanic workshops & emergency roadside contacts for offline lookup.
- `id TEXT PRIMARY KEY`
- `name TEXT NOT NULL`
- `workshop_name TEXT`
- `phone TEXT NOT NULL`
- `address TEXT`
- `service_area TEXT`
- `specialization TEXT` (JSON array)
- `latitude REAL`
- `longitude REAL`
- `cached_at TEXT NOT NULL`

### 2.2 `emergency_guides`
Bundled + updatable offline safety & first-aid vehicle guides (flat tyre, battery, overheating, brake failure, accident safety).
- `id TEXT PRIMARY KEY`
- `category TEXT NOT NULL`
- `title TEXT NOT NULL`
- `steps_json TEXT NOT NULL`
- `safety_warning TEXT`

### 2.3 `local_breakdown_drafts` (Scenario A)
Customer-created offline breakdown reports saved locally until connectivity returns.
- `local_id TEXT PRIMARY KEY` (UUIDv4)
- `user_id TEXT NOT NULL`
- `vehicle_id TEXT`
- `vehicle_label TEXT`
- `breakdown_category TEXT NOT NULL`
- `description TEXT NOT NULL`
- `address_text TEXT`
- `latitude REAL`
- `longitude REAL`
- `contact_phone TEXT NOT NULL`
- `additional_instructions TEXT`
- `sync_status TEXT NOT NULL` (`LOCAL_ONLY | PENDING_SYNC | SYNCING | SYNCED | FAILED`)
- `last_error TEXT`
- `created_at TEXT NOT NULL`
- `updated_at TEXT NOT NULL`

### 2.4 `offline_service_records` (Scenario B)
Mechanic/staff offline service logs.
- `local_id TEXT PRIMARY KEY`
- `sync_reference TEXT UNIQUE NOT NULL` (UUIDv4)
- `created_by TEXT NOT NULL`
- `customer_name TEXT NOT NULL`
- `customer_phone TEXT NOT NULL`
- `customer_consent INTEGER NOT NULL` (`1` = true)
- `vehicle_details_json TEXT NOT NULL`
- `service_location_json TEXT NOT NULL`
- `breakdown_category TEXT NOT NULL`
- `work_performed TEXT NOT NULL`
- `service_date TEXT NOT NULL`
- `charges REAL NOT NULL`
- `payment_status TEXT NOT NULL`
- `photos_json TEXT`
- `sync_status TEXT NOT NULL` (`LOCAL_ONLY | PENDING_SYNC | SYNCING | SYNCED | FAILED | CONFLICT`)
- `server_id TEXT`
- `retry_count INTEGER DEFAULT 0`
- `last_error TEXT`
- `created_at TEXT NOT NULL`
- `updated_at TEXT NOT NULL`

### 2.5 `sync_queue`
Ordered retry queue driving deterministic background/foreground synchronization.
- `id TEXT PRIMARY KEY`
- `entity_type TEXT NOT NULL` (`'breakdown_draft' | 'offline_service_record'`)
- `local_id TEXT NOT NULL`
- `sync_reference TEXT NOT NULL`
- `status TEXT NOT NULL` (`PENDING_SYNC | SYNCING | SYNCED | FAILED | CONFLICT`)
- `retry_count INTEGER DEFAULT 0`
- `next_retry_at TEXT`
- `last_error TEXT`
- `created_at TEXT NOT NULL`
- `updated_at TEXT NOT NULL`
