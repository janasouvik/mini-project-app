# System Architecture — Smart Roadside Mechanic Assistance System

## 1. Architectural Overview

The **Smart Roadside Mechanic Assistance System** follows a clean, layered client-server architecture with offline-first local persistence on Android and real-time event streaming over Socket.IO.

```mermaid
flowchart LR
    subgraph Android["Android Mobile Client (React Native + Expo JS)"]
        UI["Feature Screens & RNP UI"]
        NAV["Role-Based Navigation"]
        STATE["Auth / Network / App Context + Zustand"]
        API_CLIENT["Axios Client (JWT + Refresh Interceptor)"]
        SOCK_CLIENT["Socket.IO Client"]
        SQLITE["Expo SQLite (Offline Queue & Cache)"]
        SECURE["Expo SecureStore (Tokens)"]
        EXPO_API["Expo Location / Notifications / Network"]
        KOTLIN["Kotlin Expo Modules (Android Native OS APIs)"]
    end

    subgraph Backend["Node.js + Express.js Backend"]
        ROUTES["Express REST Routes"]
        MW["Auth / RBAC / Rate Limit / Zod Validation"]
        CTRL["Controllers"]
        SVC["Domain Services (Atomic Matching, Sync, Billing)"]
        SOCK_SRV["Socket.IO Server (Authenticated Rooms)"]
        MODELS["Mongoose ODM Models"]
    end

    DB[("MongoDB Atlas\n(2dsphere + Compound Indexes)")]

    UI --> NAV
    UI --> STATE
    STATE --> API_CLIENT
    STATE --> SOCK_CLIENT
    STATE --> SQLITE
    STATE --> SECURE
    STATE --> EXPO_API
    STATE --> KOTLIN

    API_CLIENT -->|HTTPS REST + JWT| ROUTES
    SOCK_CLIENT -->|WSS Socket.IO + JWT| SOCK_SRV
    ROUTES --> MW --> CTRL --> SVC --> MODELS
    SOCK_SRV --> SVC
    MODELS --> DB
```

### Core Architectural Principles
1. **Strict Separation of Concerns**:
   - **Mobile**: UI features (`src/features/*`) never perform raw Axios/SQLite queries directly; they call service hooks/modules (`src/services/*`, `src/database/*`, `src/storage/*`).
   - **Backend**: Routes (`src/routes/*`) handle HTTP mapping and middleware; Validators (`src/validators/*`) enforce Zod schemas; Controllers (`src/controllers/*`) handle request/response translation; Services (`src/services/*`) encapsulate business logic and Mongoose transactions/atomic updates; Models (`src/models/*`) define schemas and indexes.
2. **Offline-First Resilience**:
   - Explicit distinction between `LOCAL_ONLY` / `PENDING_SYNC` records and server-confirmed records.
   - Zero silent data loss when connectivity drops; idempotent synchronization via client-generated UUIDv4 `syncReference` keys.
3. **Security & Zero Trust**:
   - No hardcoded secrets in source or mobile bundle.
   - Short-lived JWT Access Tokens (`15m`) + rotating Refresh Tokens (`7d`) hashed in MongoDB (`refreshTokens`) and stored in `Expo SecureStore` on device.
   - Strict Role-Based Access Control (`customer`, `mechanic`, `admin`) and resource ownership verification on every endpoint.

---

## 2. Technology Stack Summary

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Mobile Core** | React Native + Expo (JavaScript) | Cross-platform UI runtime targeting Android (Expo Development Build) |
| **Navigation** | React Navigation (Native Stack + Bottom Tabs) | Role-isolated navigation trees for Customer, Mechanic, and Admin |
| **State Management** | React Context API (Auth/Network) + Zustand (Active Job/Offline Queue/Discovery) | Lightweight, predictable state without boilerplate |
| **UI System** | React Native Paper (MD3) + Custom Design Tokens | Accessible, high-contrast roadside UI components |
| **Local Storage** | Expo SecureStore + Expo SQLite | Encrypted JWT tokens (`SecureStore`); offline records, emergency cache, sync queue (`SQLite`) |
| **Maps & Location** | `react-native-webview` + Leaflet.js (OpenStreetMap), OSRM routing, `expo-location`, external Google Maps `Linking` | In-app OSM maps (no Google API key), manual pin picker, OSRM routes, external turn-by-turn Google Maps directions |
| **Native Android** | Kotlin + Expo Modules API (`modules/android/kotlin-native-modules`) | Android-only hardware/OS capabilities not exposed cleanly by Expo |
| **Backend API** | Node.js + Express.js (JavaScript) | Modular REST API with centralized error handling and rate limiting |
| **Validation** | Zod | Request body, query, and param validation |
| **Real-Time** | Socket.IO | Authenticated live job status updates, mechanic coordinates, dispatch alerts |
| **Database** | MongoDB Atlas + Mongoose | Document store with `2dsphere` geospatial indexes and atomic operations |

---

## 3. Kotlin Native Modules vs. Expo Capabilities Analysis

Per project constraints, **Kotlin is used exclusively where Android-native OS APIs are genuinely required**, and **never** to re-implement capabilities Expo already provides reliably.

### Handled Directly by Expo (JavaScript — No Kotlin Required)
| Capability | Expo / RN Package | Rationale |
| :--- | :--- | :--- |
| Foreground GPS & location permissions | `expo-location` | Complete permission prompt, balanced/high accuracy coordinates, reverse geocoding |
| Network reachability & type | `expo-network` | Reliable online/offline state detection and connection type (`WIFI`, `CELLULAR`, `NONE`) |
| Offline relational persistence | `expo-sqlite` | Synchronous/async local SQLite database for offline requests, service records, and sync queue |
| Encrypted credential storage | `expo-secure-store` | Backed by Android Keystore automatically |
| Local & push notifications + channels | `expo-notifications` | Supports Android 8+ notification channels, permissions (Android 13+), and push tokens |
| Camera / Gallery document & vehicle uploads | `expo-image-picker` | Handles Android photo picker and runtime camera permissions |
| Emergency phone calls | `react-native` `Linking` (`tel:`) | Launches Android phone dialer safely without risky call-log permissions |

### Custom Kotlin Native Modules (Expo Modules API)
Located in `frontend/mobile/modules/android/kotlin-native-modules/`:

1. **`RoadsideDiagnosticsModule.kt`** (Android Connectivity, GPS Hardware & Settings Bridge)
   - **Why Kotlin is needed**: `expo-network` tells us whether IP internet is available, and `expo-location` handles permissions, but in roadside dead-zones an Android user needs deeper OS state and one-tap recovery:
     - Query `LocationManager.isLocationEnabled` and `GPS_PROVIDER` / `NETWORK_PROVIDER` hardware readiness distinctly from app permission status.
     - Query `TelephonyManager` / `ConnectivityManager` capabilities to detect whether cellular voice/SMS signal exists even when mobile data is offline or disabled (crucial for Scenario A: advising the user they can still call a saved service centre!).
     - Launch native Android system settings intents (`Settings.ACTION_LOCATION_SOURCE_SETTINGS`, `Settings.ACTION_WIRELESS_SETTINGS`) directly when GPS hardware or mobile data is turned off.
2. **`ActiveJobKeepAliveModule.kt`** (Android Battery Optimization & Foreground Tracking Readiness)
   - **Why Kotlin is needed**: During an active roadside dispatch (`en_route` → `arrived`), Android OEMs aggressively kill JS timers/location updates under Doze mode.
     - Checks `PowerManager.isIgnoringBatteryOptimizations(packageName)` and opens `Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` with user consent.
     - Provides a lightweight Android `Service` / `NotificationCompat` persistent-tracking notification channel bridge using `FOREGROUND_SERVICE_LOCATION` when the mechanic starts active navigation/tracking, emitting location lifecycle callbacks safely to JS.

> **Boundary Rule**: Kotlin modules expose pure hardware/OS primitives only. All business rules, API calls, SQLite writes, and UI decisions remain in JavaScript.

---

## 4. Offline Roadside Assistance Architecture

### Scenario A: Customer Without Internet
1. Whenever online, the customer app caches verified nearby service centres and static emergency repair/safety guides in Expo SQLite (`cached_service_centres`, `emergency_guides`).
2. When `expo-network` (plus Axios network error fallback) detects offline status:
   - A persistent non-blocking **Offline Mode Banner** appears across screens.
   - Customer can view cached service-centre phone numbers and tap **Call Service Centre** (`tel:` intent) if cellular voice is available (verified via `RoadsideDiagnosticsModule`).
   - Customer can read offline emergency safety guides (flat tyre, battery jumpstart safety, overheating, highway hazard steps).
   - Customer can draft a **Breakdown Report** saved in SQLite `local_breakdown_drafts` with state `LOCAL_ONLY` / `PENDING_SYNC`.
   - The UI explicitly labels local drafts as **"Saved Locally — Not Submitted Yet"** and never fakes server confirmation.
   - Upon reconnection, the customer is prompted (or auto-prompted if location/mechanic selection is needed) to confirm and submit the draft to `POST /api/requests`.

### Scenario B: Mechanic / Authorized Staff Offline Service Recording
1. In zero-connectivity zones, a verified mechanic (or admin/staff) can open **Record Offline Service**.
2. Captures customer name, phone (with explicit consent checkbox `customerConsent = true`), vehicle details, location description/last GPS, breakdown category, work performed, service date, charges, and payment status (`pending`, `paid_cash`, `paid_upi`, `waived`).
3. Saves immediately to SQLite `offline_service_records` and enqueues a job in `sync_queue` with a client-generated UUIDv4 `syncReference`.
4. **Sync State Machine**:
   - `LOCAL_ONLY` → `PENDING_SYNC` → `SYNCING` → `SYNCED` | `FAILED` | `CONFLICT`
5. **Idempotency & Conflict Handling**:
   - Backend `POST /api/offline-services/sync` upserts/checks unique index on `syncReference`. Re-sending a record returns the existing server record with `duplicatePrevented: true` rather than creating duplicates.
   - Exponential backoff retry (`5s`, `15s`, `45s`, `2m`) with manual "Retry All" trigger and per-record error/conflict inspection UI.

---

## 5. Security & Real-Time Architecture

### Authentication & Authorization
- **Passwords**: Hashed with `bcrypt` (salt rounds = 12).
- **Access Token**: Short-lived JWT (`15m`) containing `{ sub: userId, role, accountStatus }`.
- **Refresh Token**: Cryptographically random/JWT token (`7d`), stored SHA-256 hashed in MongoDB `refreshTokens` with rotation on every `/api/auth/refresh` call and revocation on logout or reuse detection.
- **Admin Provisioning**: Public `/api/auth/register` strictly rejects `role: "admin"`. Admin accounts are provisioned exclusively via a secure backend CLI script (`backend/src/scripts/seedAdmin.js`) using environment variables, with production guardrails and `mustRotatePassword` rotation support (`POST /api/auth/change-password`).
- **Mechanic Verification Gate**: Newly registered mechanics start with `verificationStatus: "pending"`. Only mechanics with `verificationStatus: "approved"` and `accountStatus: "active"` appear in customer discovery or can accept requests.
- **Rate Limiting**: Strict rate limits on `/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password`, and general API thresholds.

### Real-Time Socket.IO Flow
- Client connects with `auth: { token: accessToken }`.
- Server middleware verifies JWT and joins authorized rooms only:
  - `user:<userId>` (personal notifications, request updates)
  - `request:<requestId>` (joined only by the owning customer, assigned mechanic, or admin)
  - `mechanics:available` (verified, online mechanics for area-filtered alerts — payloads scoped to city/distance without leaking full customer PII prior to acceptance)
  - `admin:monitor` (admin-only live dashboard feed)
- Critical state transitions are **always persisted to MongoDB first** (with `serviceStatusHistory` entry and `notifications` document) before emitting Socket.IO or Expo Push events.

---

## 6. Proposed Implementation Phases

| Phase | Scope | Key Verification Gate |
| :--- | :--- | :--- |
| **Phase 1: Analysis & Architecture** | Directory skeleton, architecture, DB schemas, API contracts, screen plan, Kotlin scope | Complete `docs/` reviewed and aligned |
| **Phase 2: Environment Setup** | Backend Express skeleton, MongoDB Atlas connection, Expo app init, `.env.example`, `/api/health` | Backend connects to Atlas; Expo app boots and hits `/api/health` |
| **Phase 3: Authentication & RBAC** | Customer/Mechanic registration, Admin seed, JWT + refresh rotation, forgot/reset password, Auth screens, Role navigators | Auth integration tests pass; role routing & SecureStore verified |
| **Phase 4: Customer Module** | Customer dashboard, profile, Vehicle CRUD, Breakdown reporting, Service Request creation | Vehicle & request API tests pass; UI connected to real APIs |
| **Phase 5: Mechanic Module** | Mechanic profile, availability toggle, atomic request accept/reject, job status state machine | Concurrent accept race test confirms only 1 mechanic wins |
| **Phase 6: Location & Maps** | `expo-location`, `2dsphere` nearby query, distance calculation, map view, manual pin, active route tracking, `RoadsideDiagnosticsModule.kt` | Nearby query accuracy & GPS-denied fallback verified |
| **Phase 7: Offline Support** | Expo SQLite schema, Scenario A (cached centres, guides, drafts), Scenario B (offline service record + sync queue + retry + idempotency) | Airplane mode create -> restart -> reconnect -> idempotent sync verified |
| **Phase 8: Real-Time & Notifications** | Authenticated Socket.IO rooms, live mechanic tracking, `expo-notifications` Android channels, `ActiveJobKeepAliveModule.kt` | Real-time status & coordinate delivery verified end-to-end |
| **Phase 9: Admin Module** | Admin dashboard metrics, customer status management, mechanic document verification, request/offline/complaint monitoring, audit logs | Admin RBAC enforcement & audit logging tests pass |
| **Phase 10: Billing, Reviews & QA** | Payment records, bill summary, post-completion ratings/reviews, complaint workflow, full Jest/Supertest + manual Android E2E suite | All test suites pass without mocks hiding broken paths |
| **Phase 11: Finalization** | Bug fixes, Android permissions & offline edge-case audit, performance tuning, release build prep, final docs | Clean build & verified phase checklist |
