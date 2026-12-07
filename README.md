# Smart Roadside Mechanic Assistance System

A production-oriented Android roadside vehicle breakdown assistance platform connecting vehicle owners with nearby verified mechanics—supporting real-time job tracking, OpenStreetMap in-app maps, external Google Maps turn-by-turn navigation, offline roadside assistance (Expo SQLite + idempotent sync), billing/payment status records, ratings/reviews, complaints, and administrative oversight.

---

## Technology Stack

### Mobile Application (`frontend/mobile`)
- **Framework**: React Native (`0.88.1`), Expo (`~58.1.1`), JavaScript
- **Navigation & State**: React Navigation (Native Stack + Bottom Tabs), React Context API, Zustand
- **UI**: React Native Paper (MD3), `@expo/vector-icons`
- **Maps & Navigation**:
  - **In-app Maps**: OpenStreetMap via `react-native-webview` + Leaflet.js (`OpenStreetMapView`) with configurable OSM tile URL and visible `© OpenStreetMap contributors` attribution (no Google Maps SDK or API key required)
  - **Routing**: Configurable OSRM driving route provider (`routingService.js`)
  - **External Navigation**: Google Maps turn-by-turn directions via `Linking` URL (`navigationService.js`)
- **Storage & Device APIs**: Expo SecureStore, Expo SQLite, Expo Location, Expo Notifications, Expo Network, Expo Image Picker
- **Native Android Modules**: Kotlin via Expo Modules API (`frontend/mobile/modules/android/kotlin-native-modules`)

### Backend (`backend`)
- **Runtime & Framework**: Node.js, Express.js (JavaScript)
- **Database**: MongoDB Atlas + Mongoose (`2dsphere` geospatial + compound/unique indexes)
- **Auth & Security**: JWT (access + rotating refresh tokens), `bcrypt`, `zod`, `helmet`, `cors`, `express-rate-limit`
- **Real-Time**: Socket.IO (JWT-authenticated rooms)
- **Testing**: Node built-in test runner (`node --test`) + `supertest` + `socket.io-client`

---

## Prerequisites & Required Installations

- **Node.js**: v20+ (tested on `v26.8.1`) and **npm** (`12.2.3`)
- **MongoDB Atlas** cluster (or MongoDB URI with network access allowlisted)
- **JDK 17+** (for Android native/Kotlin builds)
- **Android Studio / Android SDK** (`platform-tools` / `adb`, `build-tools`, Android Emulator or physical Android device with USB Debugging enabled)
- **Expo CLI** (bundled locally via `npx expo`) and optionally `eas-cli` for EAS cloud/local builds

---

## Folder Structure

```text
SmartRoadsideMechanic/
├── backend/
│   ├── src/
│   │   ├── config/          # env.js, db.js
│   │   ├── controllers/     # auth, customer, vehicle, mechanic, request, offline, notification, payment, review, complaint, admin
│   │   ├── middleware/      # auth.js, validate.js, errorHandler.js
│   │   ├── models/          # 12 Mongoose schemas & indexes
│   │   ├── routes/          # Express REST route definitions
│   │   ├── scripts/         # seedAdmin.js (CLI admin provisioning)
│   │   ├── services/        # Business logic & Mongoose atomic operations
│   │   ├── sockets/         # socketServer.js (authenticated rooms)
│   │   ├── utils/           # apiResponse.js, jwt.js
│   │   ├── validators/      # Zod schemas
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/               # 9 integration test suites (50 tests)
│   ├── .env.example
│   └── package.json
├── frontend/
│   └── mobile/
│       ├── modules/android/kotlin-native-modules/
│       │   └── android/src/main/java/com/smartroadside/modules/
│       │       ├── RoadsideDiagnosticsModule.kt
│       │       └── ActiveJobKeepAliveModule.kt
│       ├── src/
│       │   ├── components/  # OpenStreetMapView, ScreenContainer, FormField, OfflineBanner, StateViews, StatusBadge
│       │   ├── constants/   # config.js, domain.js, theme.js
│       │   ├── context/     # AuthContext.js, NetworkContext.js
│       │   ├── database/    # sqlite.js (5 offline SQLite tables)
│       │   ├── features/    # auth, customer, mechanic, admin, vehicles, breakdown, mechanic-discovery, requests, tracking, payments, history, reviews, complaints, notifications
│       │   ├── navigation/  # RootNavigator, AuthStack, CustomerNavigator, MechanicNavigator, AdminNavigator
│       │   ├── services/    # apiClient, authService, routingService, navigationService, offlineSyncService, socketService, etc.
│       │   ├── storage/     # secureStorage.js (Expo SecureStore)
│       │   ├── utils/       # geo.js, uuid.js
│       │   └── App.js
│       ├── .env.example
│       ├── app.json
│       ├── eas.json
│       └── package.json
└── docs/
    ├── architecture.md
    ├── database-design.md
    ├── api-documentation.md
    ├── screens-and-navigation.md
    └── setup-guide.md
```

---

## MongoDB Atlas Setup

1. Create a free/shared or dedicated cluster in **MongoDB Atlas**.
2. Under **Database Access**, create a database user with read/write permissions.
3. Under **Network Access**, allow your development machine IP (or `0.0.0.0/0` for development testing).
4. Copy the `mongodb+srv://...` connection string into `backend/.env` as `MONGODB_URI`.

---

## Backend Installation & Configuration

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and set:
- `MONGODB_URI` (your MongoDB Atlas connection string)
- `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (distinct 64+ character random secrets)
- `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` (for development seeding; default template uses `admin@gmail.com` / `Admin@1234`)

> **Note (Port 5001):** Backend defaults to port `5001` to avoid conflict with macOS AirPlay Receiver on port `5000`.

### Seed the Admin Account

```bash
cd backend
npm run seed:admin
```
- Runs `node src/scripts/seedAdmin.js`.
- Hashes password with `bcrypt`, prevents duplicate admins, and never overwrites an existing admin password.
- In `NODE_ENV=production`, development seeding is blocked unless `ALLOW_PRODUCTION_ADMIN_SEED=true` is explicitly set with a non-default password, and `mustRotatePassword` is flagged for rotation on initial login via `POST /api/auth/change-password`.

### Start the Backend

```bash
cd backend
npm run dev      # Development with nodemon
# or
npm start        # Production Node process
```

---

## Frontend Installation & Configuration

```bash
cd frontend/mobile
npm install
cp .env.example .env
```

Configure `frontend/mobile/.env`:
- **Android Emulator**:
  ```env
  EXPO_PUBLIC_API_URL=http://10.0.2.2:5001/api
  EXPO_PUBLIC_SOCKET_URL=http://10.0.2.2:5001
  ```
- **Physical Android Device** (do not use `localhost`—use your computer's LAN IP on the same Wi-Fi network):
  ```env
  EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_NETWORK_IP:5001/api
  EXPO_PUBLIC_SOCKET_URL=http://YOUR_LOCAL_NETWORK_IP:5001
  ```
- Optional map/routing provider overrides:
  ```env
  EXPO_PUBLIC_OSM_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
  EXPO_PUBLIC_OSRM_URL=https://router.project-osrm.org/route/v1/driving
  ```

---

## Running on Android

### 1. Start Expo Metro Server
```bash
cd frontend/mobile
npm start
```

### 2. Run on Android Emulator or Physical Device (Expo Development Build)
Because the app includes custom Kotlin Expo Modules (`RoadsideDiagnosticsModule.kt` and `ActiveJobKeepAliveModule.kt`), build and launch with:
```bash
cd frontend/mobile
npx expo prebuild --platform android
npm run android   # runs expo run:android
```
For a physical device, enable **Developer Options → USB Debugging** and verify `adb devices` lists your phone before running `npm run android`.

---

## Testing Guide

### Backend API & Integration Tests
```bash
cd backend
npm test
```
Runs `NODE_ENV=test node --test --test-concurrency=1 tests/*.test.js` against MongoDB Atlas (`srm_test`), verifying health, auth/RBAC, admin seed rules, vehicle CRUD, service requests, atomic mechanic acceptance, `2dsphere` geospatial discovery, offline idempotent sync, Socket.IO real-time rooms, notifications, payments, reviews, and complaints.

### Testing Offline Functionality
1. Sign in as a **Customer** while online so verified service centres cache in SQLite; enable Airplane Mode / disable Wi-Fi & mobile data.
2. Confirm the red **Offline Mode** banner appears, open **Help & Offline Guides** to verify cached service centres (`tel:` dialer) and emergency instructions work offline, and submit a breakdown report to confirm it is labeled **SAVED LOCALLY (NOT SUBMITTED)**.
3. Sign in as an approved **Mechanic**, disable connectivity, create a record in **Offline → Record Offline**, force-close and reopen the app, confirm the record persists with `PENDING_SYNC`, restore internet, tap **Sync** (or wait for auto-sync), and verify the server creates exactly one record without duplicates on re-sync.

### Testing Map & Navigation Functionality
1. Open **Discover → Map View** (Customer) or **Report Breakdown → Pick on Map** to confirm **OpenStreetMap** tiles render via `react-native-webview` + Leaflet with visible `© OpenStreetMap contributors` attribution and zero Google API keys.
2. Tap map / drag pin to test manual coordinate selection, and inspect active tracking to verify OSRM route rendering (when reachable) and graceful fallback when offline.
3. Tap **Get Directions** (Mechanic `ActiveJobScreen`), **Google Maps** (Customer `ActiveServiceTrackingScreen`), or **Open in Google Maps** (`MechanicDetailsScreen`) to verify external `https://www.google.com/maps/dir/?api=1&...` opens Google Maps or falls back to the Android browser.

---

## Building an Android APK / Release Bundle

1. **EAS Build** (configured in `frontend/mobile/eas.json`):
   ```bash
   cd frontend/mobile
   npx eas build --platform android --profile preview      # Installable APK
   npx eas build --platform android --profile production   # Play Store AAB
   ```
2. **Local Gradle Release Build**:
   ```bash
   cd frontend/mobile/android
   ./gradlew assembleRelease   # APK output under app/build/outputs/apk/release/
   ./gradlew bundleRelease     # AAB output under app/build/outputs/bundle/release/
   ```

---

## Documentation Index

- [System Architecture & Kotlin Native Module Scope](docs/architecture.md)
- [MongoDB & SQLite Database Design](docs/database-design.md)
- [REST API & Socket.IO Contracts](docs/api-documentation.md)
- [Screens, Navigation & UI/UX Plan](docs/screens-and-navigation.md)
- [Environment & Setup Guide](docs/setup-guide.md)
