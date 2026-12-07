# Production Deployment & EAS APK Build Guide

This guide covers deploying the Express + Socket.IO backend to **Render** with **MongoDB Atlas** and building a standalone installable Android **APK** (and Play Store **AAB**) via **Expo EAS Build**.

---

## 1. MongoDB Atlas Production Preparation

1. Create or use a dedicated production database name in your Atlas URI (e.g., `/smart_roadside_mechanic_prod?retryWrites=true&w=majority`).
2. Create a least-privilege Atlas database user (`readWrite` on the production database).
3. Under **Network Access**, add Render's outbound IPs (or `0.0.0.0/0` if using dynamic Render free/starter instances) with TLS enabled.
4. Synchronize all schema indexes (`2dsphere`, unique, compound, TTL) once against the production URI:
   ```bash
   cd backend
   MONGODB_URI="<PROD_ATLAS_URI>" npm run db:indexes
   ```

---

## 2. Render Backend Deployment

A Blueprint file [`render.yaml`](../render.yaml) is included at the repository root.

1. Push the repository to GitHub (verify `.env` files are NOT committed).
2. In **Render Dashboard → New → Web Service** (or **New → Blueprint** using `render.yaml`):
   - **Root Directory**: `backend`
   - **Runtime**: Node (`>=20.0.0`)
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Configure **Environment Variables** in Render:
   - `NODE_ENV=production`
   - `PORT=10000` (Render provides `PORT` automatically; `server.js` binds `process.env.PORT`)
   - `MONGODB_URI=<your-production-atlas-uri>`
   - `JWT_ACCESS_SECRET=<64-char-random-hex>`
   - `JWT_REFRESH_SECRET=<different-64-char-random-hex>`
   - `JWT_ACCESS_EXPIRES_IN=15m`
   - `JWT_REFRESH_EXPIRES_IN=7d`
   - `CORS_ORIGIN=*` (or comma-separated web origins; mobile native apps use Bearer JWTs)
   - `ALLOW_PRODUCTION_ADMIN_SEED=false` (leave `false` during normal runtime)
4. After deploy succeeds, verify `GET https://<your-service>.onrender.com/api/health` returns `200 OK` with `"database": { "status": "connected" }`.

---

## 3. Production Admin Seeding (Secure One-Time Provisioning)

Never use `Admin@1234` in production and never commit admin credentials.

1. In Render Shell (or locally pointing at the production `MONGODB_URI`), run once with a strong unique password:
   ```bash
   NODE_ENV=production \
   ALLOW_PRODUCTION_ADMIN_SEED=true \
   MONGODB_URI="<PROD_ATLAS_URI>" \
   JWT_ACCESS_SECRET="<TEMP>" \
   JWT_REFRESH_SECRET="<TEMP>" \
   ADMIN_SEED_EMAIL="<prod-admin-email>" \
   ADMIN_SEED_PHONE="<prod-admin-phone>" \
   ADMIN_SEED_PASSWORD="<strong-unique-password>" \
   npm run seed:admin
   ```
2. The script sets `mustRotatePassword: true` in production—upon first login in the mobile app, the admin is forced to rotate their password (`POST /api/auth/change-password`) before accessing the Admin Dashboard.
3. Ensure `ALLOW_PRODUCTION_ADMIN_SEED=false` remains set in Render environment variables.

---

## 4. Expo EAS APK & Google Play AAB Build

1. Install/login with EAS CLI:
   ```bash
   npx eas-cli login
   cd frontend/mobile
   npx eas-cli build:configure
   ```
2. Set production public environment variables in **Expo EAS Dashboard** (or `eas env:create`) for `preview` and `production` environments—**never** expose backend secrets in Expo env vars:
   - `EXPO_PUBLIC_API_URL=https://<your-deployed-backend>.onrender.com/api`
   - `EXPO_PUBLIC_SOCKET_URL=https://<your-deployed-backend>.onrender.com`
   - `EXPO_PUBLIC_OSM_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png`
   - `EXPO_PUBLIC_OSRM_URL=https://router.project-osrm.org/route/v1/driving`
3. Build an installable **APK**:
   - Preview APK:
     ```bash
     npx eas-cli build --platform android --profile preview
     ```
   - Production APK (`eas.json` `production` profile uses `android.buildType: "apk"`):
     ```bash
     npx eas-cli build --platform android --profile production
     ```
4. Build a **Google Play App Bundle (AAB)** when ready to publish to Play Store:
   ```bash
   npx eas-cli build --platform android --profile production-aab
   ```

---

## 5. End-to-End Production Verification Checklist

Verify across two physical Android devices on separate networks (Wi-Fi + 4G/5G):
- `GET https://<deployed>/api/health` returns `200 OK`
- Customer & Mechanic registration + login; Admin login + initial password rotation
- Vehicle CRUD, Breakdown report, OpenStreetMap rendering + `© OpenStreetMap contributors` attribution
- Nearby mechanic discovery (`2dsphere`), Atomic mechanic accept, Live Socket.IO tracking + OSRM route
- External Google Maps directions (`Get Directions` / `Google Maps`)
- Offline service creation (Airplane mode) -> app restart -> reconnect -> idempotent sync (no duplicates)
- Billing/payment confirmation, post-service review, complaint submission, and Admin verification/resolution.
