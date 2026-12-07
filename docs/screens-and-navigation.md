# Screens, Navigation & UI/UX Plan

## 1. Navigation Architecture

Root navigator switches strictly based on `AuthContext` state (`isLoading`, `isFirstLaunch`, `user.role`):

```mermaid
flowchart TD
    Root["RootNavigator"] --> Splash["SplashScreen (Session + SQLite Boot)"]
    Splash -->|First Launch| Onboarding["OnboardingScreen"]
    Splash -->|Unauthenticated| Auth["AuthStack"]
    Splash -->|role === 'customer'| Cust["CustomerNavigator"]
    Splash -->|role === 'mechanic'| Mech["MechanicNavigator"]
    Splash -->|role === 'admin'| Admin["AdminNavigator"]
```

### 1.1 Common / Auth Stack (`AuthStack`)
- `SplashScreen` — Hydrates SecureStore tokens, initializes Expo SQLite schema, checks `/api/auth/me` (with offline fallback if cached profile exists)
- `OnboardingScreen` — 3-slide roadside assistance + offline capability intro
- `LoginScreen` — Email/phone + password, role-agnostic login
- `RegisterRoleChoiceScreen` — Choose **Vehicle Owner (Customer)** or **Roadside Mechanic**
- `CustomerRegisterScreen` — Customer registration form
- `MechanicRegisterScreen` — Multi-section mechanic registration + verification document picker
- `ForgotPasswordScreen` — Request reset token
- `ResetPasswordScreen` — Enter token + new password

---

### 1.2 Customer Navigation (`CustomerNavigator`: Bottom Tabs + Shared Stack)

**Bottom Tabs**:
1. **Home** (`CustomerDashboardScreen`) — Greeting, current location status, Quick Emergency SOS CTA, Request Mechanic CTA, active service card, registered vehicles summary, recent history, offline banner when disconnected
2. **Discover** (`NearbyMechanicsScreen`) — Map + list toggle, filters (distance, specialization, availability), verified badges
3. **Requests** (`ServiceHistoryScreen`) — Active & past requests, offline local drafts tab (`LOCAL_ONLY` / `PENDING_SYNC`)
4. **Vehicles** (`VehicleListScreen`) — Registered vehicles CRUD
5. **Profile** (`CustomerProfileScreen`) — Profile edit, notifications link, complaints, help & offline guides, settings, logout

**Customer Stack Screens** (pushed over tabs):
- `AddEditVehicleScreen` (Add & Edit vehicle)
- `LocationPickerScreen` (GPS capture + manual map pin & address input)
- `BreakdownReportScreen` (Select vehicle, category, description, photos, location, contact, emergency toggle; saves locally when offline)
- `MechanicDetailsScreen` (Profile, workshop, specializations, verification badge, reviews, "Request This Mechanic" CTA)
- `ServiceRequestConfirmScreen` (Review details, confirm dispatch)
- `ActiveServiceTrackingScreen` (Live map with customer & mechanic pins, route/distance when available, status stepper `Pending → Accepted → En Route → Arrived → In Progress → Completed`, call mechanic, cancel request)
- `ServiceDetailsScreen` (Full request details, status timeline, work performed)
- `BillDetailsScreen` (Final charges, payment method selection, payment status)
- `SubmitReviewScreen` (1–5 star rating + review for completed service)
- `ComplaintsScreen` & `FileComplaintScreen` (List complaints, submit new, view admin response)
- `NotificationsScreen`
- `HelpAndOfflineGuidesScreen` (Offline emergency repair guides + cached service-centre phone directory with direct `tel:` call)
- `SettingsScreen`

---

### 1.3 Mechanic Navigation (`MechanicNavigator`: Bottom Tabs + Shared Stack)

**Bottom Tabs**:
1. **Dashboard** (`MechanicDashboardScreen`) — Online/Offline availability toggle (locked if not `approved`), verification status banner, active job card, stats (incoming, completed, recorded earnings, rating)
2. **Requests** (`IncomingRequestsScreen`) — Pending nearby & direct requests with distance, vehicle, breakdown category, Accept / Reject actions
3. **Active Job** (`ActiveJobScreen`) — Current active job tracker, status progression buttons, customer contact, navigation launcher, work performed & charges submission
4. **Offline** (`OfflineRecordsListScreen`) — Scenario B offline service records list, sync status badges (`LOCAL_ONLY`, `PENDING_SYNC`, `SYNCED`, `FAILED`, `CONFLICT`), manual sync/retry trigger
5. **Profile** (`MechanicProfileScreen`) — Specialization, service area, workshop, verification status, reviews, settings, logout

**Mechanic Stack Screens**:
- `VerificationStatusScreen` (Pending/Approved/Rejected details & document status)
- `AvailabilityManagementScreen` (Service area radius, current GPS update)
- `RequestDetailsScreen` (Breakdown details, photos, distance before/after accept)
- `JobMapNavigationScreen` (Customer location pin, route guidance, launch external Maps navigation)
- `CompleteJobScreen` (Work performed notes, service photos, final charges, payment status record)
- `RecordOfflineServiceScreen` (Scenario B form with customer consent checkbox, vehicle details, work, charges, payment status)
- `CompletedJobsScreen` & `EarningsRecordsScreen`
- `MechanicReviewsScreen`
- `NotificationsScreen`
- `SettingsScreen`

---

### 1.4 Admin Navigation (`AdminNavigator`: Bottom Tabs + Stack)

**Bottom Tabs**:
1. **Overview** (`AdminDashboardScreen`) — Live counters (customers, mechanics, verified, pending verifications, requests by status, offline records, open complaints)
2. **Mechanics** (`AdminMechanicsScreen`) — Filter by `pending`, `approved`, `rejected`, `suspended`
3. **Requests** (`AdminRequestsScreen`) — Live & historical service requests + offline records tab
4. **Complaints** (`AdminComplaintsScreen`) — Filter by `open`, `under_review`, `resolved`, `closed`
5. **More** (`AdminMoreMenuScreen`) — Customer management, activity logs, offline service management, settings, logout

**Admin Stack Screens**:
- `AdminCustomerListScreen` & `AdminCustomerDetailScreen` (Profile, vehicles, request history, suspend/activate)
- `AdminMechanicVerificationScreen` (Inspect documents, approve/reject/suspend with remarks)
- `AdminRequestDetailScreen`
- `AdminOfflineServicesScreen` (View & create authorized offline service records)
- `AdminComplaintDetailScreen` (Investigate, update status, write admin response, close)
- `AdminActivityLogsScreen`
- `AdminSettingsScreen`

---

## 2. UI/UX Design System

- **Color Palette (High-Contrast Roadside Clarity)**:
  - Primary: `#1D4ED8` (Roadside Cobalt Blue — trust, clarity)
  - Emergency / Alert Accent: `#DC2626` (Emergency Red — SOS & critical offline/error alerts)
  - Amber Warning / Pending: `#D97706` (Pending verification, offline sync pending)
  - Success / Verified: `#15803D` (Verified mechanic, completed, synced)
  - Background: `#F8FAFC` (Clean slate off-white), Surface: `#FFFFFF`
  - Text Primary: `#0F172A`, Text Secondary: `#475569`, Border: `#E2E8F0`
- **Typography & Spacing**:
  - System Sans (`Roboto` on Android), clear 4pt/8pt spacing grid (`8`, `12`, `16`, `24`).
  - Minimum `48dp` touch targets for roadside usability under stress.
- **Required UI States on Every Screen**:
  - `LoadingState` (spinner/skeleton, never blank freeze)
  - `EmptyState` (actionable message + icon)
  - `ErrorState` (clear message + Retry button)
  - `OfflineBanner` (explicit distinction between server-confirmed data and locally queued data)
  - `ConfirmDialog` (destructive deletes, job cancellation, admin approval/suspension)
