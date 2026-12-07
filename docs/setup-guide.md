# Setup Guide — Smart Roadside Mechanic Assistance System

## 1. Prerequisites

- **Node.js**: v20+ (`v26.8.1` verified)
- **npm**: v10+ (`12.2.3` verified)
- **MongoDB Atlas**: Active cluster URI & network IP allowlist configured
- **Android Development Environment** (for Kotlin native modules & Expo Dev Build):
  - JDK 17+
  - Android SDK (`~/Library/Android/sdk`) with `ANDROID_HOME` and `platform-tools` (`adb`) configured
  - Android Emulator or physical Android device with USB Debugging enabled

## 2. Environment Variables (Security Policy)

Never commit `.env` files or embed credentials in source code or documentation. Templates are provided in `backend/.env.example` and `frontend/mobile/.env.example`.

### Backend (`backend/.env`)
```env
NODE_ENV=development
PORT=5001
CORS_ORIGIN=*
MONGODB_URI=
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
ADMIN_SEED_NAME=System Administrator
ADMIN_SEED_EMAIL=admin@gmail.com
ADMIN_SEED_PASSWORD=Admin@1234
```

### Mobile (`frontend/mobile/.env`)
```env
EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_NETWORK_IP:5001/api
EXPO_PUBLIC_SOCKET_URL=http://YOUR_LOCAL_NETWORK_IP:5001
EXPO_PUBLIC_OSM_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
EXPO_PUBLIC_OSRM_URL=https://router.project-osrm.org/route/v1/driving
```
> Use `10.0.2.2` on Android Emulator, or your computer's LAN IP (`http://192.168.x.x:5001`) on a physical Android device. Never use `localhost` on a physical device.
> Port `5001` is configured by default to avoid conflict with macOS AirPlay Receiver on port `5000`.

## 3. Running Backend

```bash
cd backend
npm install
cp .env.example .env   # populate MongoDB URI & JWT secrets
npm run seed:admin     # runs node src/scripts/seedAdmin.js
npm run dev            # starts Express + Socket.IO server
npm test               # runs all integration tests sequentially
```

## 4. Running & Building Mobile App

Because the project includes custom Kotlin Expo Modules (`frontend/mobile/modules/android/kotlin-native-modules`) autolinked via `expo.autolinking.android.nativeModulesDir` in `frontend/mobile/package.json`, run using an **Expo Development Build**:

```bash
cd frontend/mobile
npm install
cp .env.example .env
npx expo prebuild --platform android
ANDROID_HOME="$HOME/Library/Android/sdk" npm run android
```

### Preparing a Release Build
Release build profiles are defined in `frontend/mobile/eas.json`:
- **Internal APK**: `npx eas build --platform android --profile preview`
- **Production AAB**: `npx eas build --platform android --profile production`
- **Local Gradle Release**:
  ```bash
  cd frontend/mobile/android
  ANDROID_HOME="$HOME/Library/Android/sdk" ./gradlew assembleRelease
  ```
