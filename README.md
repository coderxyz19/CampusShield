# CampusShield – Smart Campus Emergency Panic Button System

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-v20%2B-green.svg)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-v19-blue.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-v5%2B-blue.svg)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-v4-38bdf8.svg)](https://tailwindcss.com)
[![ESP32](https://img.shields.io/badge/Hardware-ESP32%20IoT-red.svg)](https://espressif.com)

**CampusShield** is a complete, production-ready, real-time campus emergency response platform designed for colleges, universities, and educational institutions. When a student or staff member faces an emergency—such as **harassment, bullying, ragging, physical threats, assault, or medical crises**—pressing a physical panic button immediately dispatches high-priority alerts to campus security, broadcasts proximity warnings to nearby users, activates an audible acoustic siren, triggers automatic camera recording, and identifies the exact location on an interactive campus map.

---

## 🌟 Key System Capabilities

1. **Multi-Mode Role Architecture (Admin / Security / Student)**:
   - Dedicated environment configuration (`VITE_APP_MODE=admin | security | student | all`).
   - Mode-specific landing routes (`/admin`, `/security`, `/student`, and `/` Mode Selector Hub).
   - Tailored navigations:
     - **Admin**: Station fleet registry, user roster, audit trail, encrypted vault, CSV reports.
     - **Security**: Tactical live incident radar, audio siren horn controls, radio dispatch, drill simulator.
     - **Student**: Mobile-first SOS button, safety guidelines, campus directory, danger radius alerts.
   - Strict `RoleGuard` role protection with 1-click credential switching for unauthorized users.
   - Separate build targets (`dist/admin`, `dist/security`, `dist/student`) and distinct concurrent dev ports (3001, 3002, 3003).

2. **Hardware Panic Button Stations (ESP32 / ESP32-CAM)**:
   - Physical panic button actuator with hardware ISR debounce.
   - 105dB piezo buzzer audio alarm & emergency flashing strobe LED.
   - Telemetry heartbeats (battery percentage, Wi-Fi RSSI dBm, IP address).
   - Local flash memory (SPIFFS) offline buffering for network resiliency during Wi-Fi dropouts.
   - Built-in Virtual Hardware Simulator for end-to-end testing without physical hardware.

3. **Real-time Emergency Notifications**:
   - Sub-second WebSocket broadcasts using Socket.IO.
   - High-urgency audio-visual alert banner with alternating European siren sound synthesizer (Web Audio API).
   - Proximity and zone-targeted alerts (`Central Campus`, `Hostel Zone`, `Academic Zone`).
   - Browser Web Push and desktop notifications with multi-pulse vibration patterns.

4. **Interactive Campus Map (Leaflet + OpenStreetMap)**:
   - Real-time station marker telemetry:
     - 🚨 **Red Pulsing Radar Markers**: Active emergency in progress.
     - 🛡️ **Green Markers**: Operational panic stations with battery and signal health.
     - ⚪ **Grey Markers**: Offline nodes detected by the background watchdog.
     - 🔷 **Blue Checkpoints**: Security Operations Center (SOC) HQ and patrol posts.
   - Interactive popups with 1-click test triggers and administrative coordinate registration.

5. **Encrypted Recordings Vault**:
   - Role-based restricted access (Admin only).
   - Immutable compliance audit logging (tracks viewer identity, timestamp, and downloads).
   - AES-256 evidence archive storage with configurable 30-day retention policies.

---

## 🏗️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Leaflet, Web Audio API |
| **Backend** | Node.js, Express.js, Socket.IO, Multer, bcryptjs, JSON Web Tokens (JWT) |
| **Database** | Dual Driver Support: Native SQLite (Zero Setup) + PostgreSQL (Enterprise Production) |
| **Hardware** | ESP32-WROOM-32, ESP32-CAM (OV2640), Piezo Buzzer, Strobe LED, SPIFFS Flash |
| **Protocols** | HTTP/REST, WebSockets (Socket.IO), Web Push / FCM Notification Structures |

---

## 👥 Pre-seeded Demo Accounts

| Role | Email | Password | Name & Department |
|---|---|---|---|
| **Administrator** | `admin@campus.edu` | `Admin@123` | Dr. Robert Hayes (Chief Security Officer) |
| **Campus Security** | `security@campus.edu` | `Security@123` | Officer Marcus Vance (Quick Reaction Unit) |
| **Patrol Officer** | `patrol@campus.edu` | `Security@123` | Officer Sarah Jenkins (Hostel Patrol) |
| **Student** | `student@campus.edu` | `Campus@123` | Priya Patel (IT Year 3, Hostel Zone) |
| **Faculty** | `faculty@campus.edu` | `Campus@123` | Prof. Ananya Sharma (Computer Science) |

> 💡 **Quick Switcher**: The navigation bar includes 1-click demo role switcher pills (`Admin`, `Security`, `Student`) so you can test all views instantly without re-typing credentials!

---

## 🚀 Quick Start & Installation

### Prerequisites
- **Node.js**: v20 or newer (`node -v`)
- **npm**: v9 or newer (`npm -v`)

### Step 1: Install Dependencies

```bash
# 1. Install Backend Dependencies
cd backend
npm install

# 2. Install Frontend Dependencies
cd ../frontend
npm install
```

### Step 2: Database Initialization

CampusShield uses a **dual-driver database layer**:
- **Default (Zero Setup)**: Uses Node.js native `DatabaseSync` (`node:sqlite`). It automatically creates `campus_shield.db` and seeds users, panic buttons (`PB001` - `PB006`), contacts, and SOPs on first launch.
- **PostgreSQL Production**: If you have PostgreSQL running, configure your `.env` file:

```bash
# In backend/.env:
DB_TYPE=postgres
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/campus_shield
```
To run the full PostgreSQL DDL schema:
```bash
psql -U postgres -d campus_shield -f backend/src/database/schema.sql
```

### Step 3: Run the Application

#### Shared Backend Server (Port 5000)
Open a terminal and start the shared backend API & WebSocket server:
```bash
cd backend
npm start
```
*Backend runs on `http://localhost:5000` and serves all client modes concurrently.*

#### Frontend Modes (Run Dedicated or Concurrently)

You can launch any mode independently or run all of them side-by-side without port conflicts:

| Target Mode | Command | Port | Primary Landing Route | Allowed Roles |
|---|---|---|---|---|
| **Admin App** | `npm run dev:admin` | `http://localhost:3001` | `/admin` | `admin` |
| **Security App** | `npm run dev:security` | `http://localhost:3002` | `/security` | `security`, `admin` |
| **Student App** | `npm run dev:student` | `http://localhost:3003` | `/student` | `student`, `faculty`, `security`, `admin` |
| **Unified Mode** | `npm run dev` | `http://localhost:3000` | `/` (Interactive Hub) | Any (Dynamic role switching) |

> 🚀 **Simultaneous Testing**: Open three terminal tabs for `dev:admin`, `dev:security`, and `dev:student`. All three connect to the single shared backend on port 5000. When an SOS is triggered from the Student App (`:3003`), it instantly rings the Security SOC horn (`:3002`) and displays live in the Admin console (`:3001`)!

---

## 📦 Production Multi-Mode Builds

Each mode can be built independently into its own isolated production deployment artifact:

```bash
# Build all modes into their respective dist folders
npm run build:all

# Or build individual standalone targets:
npm run build:admin     # Output -> frontend/dist/admin
npm run build:security  # Output -> frontend/dist/security
npm run build:student   # Output -> frontend/dist/student
```

### Environment Variable Control (`VITE_APP_MODE`)
Modes are configured via Vite environment files in `frontend/`:
- `.env.admin`: `VITE_APP_MODE=admin`, `PORT=3001`
- `.env.security`: `VITE_APP_MODE=security`, `PORT=3002`
- `.env.student`: `VITE_APP_MODE=student`, `PORT=3003`
- `.env.all`: `VITE_APP_MODE=all`, `PORT=3000`

### 🛡️ Mode Role Guard (`RoleGuard.tsx`)
- When a user navigates to a mode without proper authorization (e.g., a student trying to access `/admin`), CampusShield blocks access with a polite warning.
- Includes a 1-click **"Switch to Authorized Account"** action for instant testing without navigating away.

---

## 🎮 Testing the Demo Mode (Virtual Panic Station)

You do **not** need physical ESP32 hardware to test the system:

1. Click the glowing red **"Hardware Simulator"** button in the navbar or bottom-right corner.
2. A realistic 3D industrial panic station box will open with:
   - 🔴 **Large Physical Mushroom Button**: Click it to trigger an immediate emergency!
   - 🔊 **Acoustic Siren**: Blasts the authentic 105dB emergency horn (synthesized via Web Audio API).
   - 🚨 **LED Strobe**: Flashes high-visibility emergency strobe indicators.
   - 📺 **OLED 0.96" Display**: Displays live IP, Wi-Fi RSSI, Device ID, and operational state.
   - 📷 **Live Sensor HUD**: Shows camera crosshair, REC active indicator, and microphone VU meter (or toggle your real webcam!).
   - 📶 **Offline Outage Mode**: Click "Go Offline" to simulate network dropouts—triggers are stored in local flash memory and automatically synced when reconnected!

---

## 📡 REST API Documentation

### Authentication (`/api/auth`)
- `POST /api/auth/register` – Register new student, faculty, or security staff.
- `POST /api/auth/login` – Authenticate with email and password, returns JWT token.
- `GET /api/auth/me` – Retrieve current authenticated user profile.
- `PATCH /api/auth/me/zone` – Update user's registered campus zone and push notification token.

### Panic Button Devices (`/api/devices`)
- `GET /api/devices` – List all registered panic button devices with telemetry and status.
- `GET /api/devices/:id` – Retrieve specific device metadata.
- `POST /api/devices` – Register new panic button device (Admin only).
- `PUT /api/devices/:id` – Update location name, building, floor, or GPS coordinates.
- `DELETE /api/devices/:id` – Decommission device (Admin only).
- `POST /api/devices/:id/trigger` – Authenticated hardware endpoint for physical ESP32 button press.
- `POST /api/devices/:id/heartbeat` – Device ping with battery level, signal strength, and firmware version.
- `POST /api/devices/:id/buzzer` – Remote buzzer mute / test command.

### Incidents & Emergencies (`/api/incidents`)
- `GET /api/incidents` – Query incidents with status, zone, and date filters.
- `GET /api/incidents/active` – Retrieve live active emergencies.
- `GET /api/incidents/:id` – Full incident details with responder timeline and recordings.
- `POST /api/incidents/test` – Trigger a simulated emergency drill.
- `POST /api/incidents/report` – Mobile SOS incident reporting (harassment, ragging, medical, assault).
- `POST /api/incidents/:id/acknowledge` – Acknowledge alert (Security or Student Responder).
- `PATCH /api/incidents/:id/status` – Transition status (`ACTIVE` &rarr; `ACKNOWLEDGED` &rarr; `RESPONDING` &rarr; `RESOLVED` / `FALSE_ALARM`).
- `GET /api/incidents/stats` – System metrics (total emergencies, operational devices, average response time).
- `GET /api/incidents/export/csv` – Download CSV incident audit report.

### Recordings Vault (`/api/recordings`)
- `GET /api/recordings` – Admin-only list of encrypted incident recordings.
- `GET /api/recordings/:id/stream` – Authorized video stream with compliance audit logging.
- `GET /api/recordings/:id/download` – Secure evidence download with compliance audit logging.
- `GET /api/recordings/audit-logs` – Footage access history.

---

## 🔌 ESP32 Hardware Integration

The production firmware is located in `hardware-esp32/campus_shield_esp32.ino`.

### Hardware Pin Mapping:
- **Button (NO contact)**: `GPIO 13` (Internal pullup, Falling-edge ISR).
- **Piezo Horn (PWM Driver)**: `GPIO 14` (LEDC PWM Channel 0, 2400Hz).
- **Strobe LED (Flashing Beacon)**: `GPIO 15` (Digital Output).
- **Battery ADC Divider**: `GPIO 34` (Analog Voltage Read).
- **Camera Module**: Standard ESP32-CAM OV2640 Pinout.

See [`hardware-esp32/hardware_schematic.md`](hardware-esp32/hardware_schematic.md) for full schematics, wiring instructions, and Bill of Materials ($24.50 total unit cost).

---

## 📱 Progressive Web App (PWA) Support

CampusShield supports full, independent PWA installation for each role mode:

| Mode | App Name | Manifest | Custom Icons | Start URL | Scope |
|---|---|---|---|---|---|
| **Admin** | CampusShield Admin Portal | `manifest-admin.webmanifest` | `admin-icon-192.png`, `admin-icon-512.png` | `/admin` | `/admin` |
| **Security** | CampusShield Security SOC | `manifest-security.webmanifest` | `security-icon-192.png`, `security-icon-512.png` | `/security` | `/security` |
| **Student** | CampusShield Student SOS | `manifest-student.webmanifest` | `student-icon-192.png`, `student-icon-512.png` | `/student` | `/student` |

- **Service Worker (`sw.js`)**: Provides offline caching, network-first SPA fallback, offline simulated emergency dispatch, and native Web Push notifications with urgent siren vibration patterns (`[300, 100, 300, 100, 300]`).
- **Independent Installability**: Because each mode has a distinct PWA `id`, `start_url`, and `name`, each mode can be installed as an independent standalone desktop or mobile application on the same device.

---

## 🤖 Ionic Capacitor & Android APK Export

CampusShield is integrated with **Ionic Capacitor** and Android Gradle **Product Flavors**, enabling compilation into three distinct native Android APKs from the same codebase:

| Target App | Application ID | Output APK Binary | Sync Command | Build APK Command |
|---|---|---|---|---|
| **Admin App** | `com.app.admin` | `frontend/android/app/build/outputs/apk/admin/debug/app-admin-debug.apk` | `npm run cap:sync:admin` | `npm run build:apk:admin` |
| **Security App** | `com.app.security` | `frontend/android/app/build/outputs/apk/security/debug/app-security-debug.apk` | `npm run cap:sync:security` | `npm run build:apk:security` |
| **Student App** | `com.app.student` | `frontend/android/app/build/outputs/apk/student/debug/app-student-debug.apk` | `npm run cap:sync:student` | `npm run build:apk:student` |

### One-Command Full Sync & Build:
```bash
# Sync all three flavors with their respective web bundles:
npm run cap:sync:all

# Compile all three APKs simultaneously:
npm run build:apk:all
```

### Android Studio Integration:
To open the project in Android Studio:
```bash
npm run cap:open
# Or open the `frontend/android` folder directly in Android Studio.
```
In Android Studio's **Build Variants** panel (`View > Tool Windows > Build Variants`), you can select `adminDebug`, `securityDebug`, or `studentDebug` from the dropdown and hit **Run** (`Shift + F10`) or **Build > Build Bundle(s) / APK(s) > Build APK(s)**!

### Pre-configured Native Permissions:
- `android.permission.INTERNET`
- `android.permission.ACCESS_NETWORK_STATE`
- `android.permission.CAMERA`
- `android.permission.RECORD_AUDIO`
- `android.permission.MODIFY_AUDIO_SETTINGS`
- `android.permission.VIBRATE`
- `android.permission.WAKE_LOCK`
- `android.permission.POST_NOTIFICATIONS`
- `android.permission.ACCESS_FINE_LOCATION`
- `android.permission.ACCESS_COARSE_LOCATION`

---

## 💻 Standalone Desktop Executables (Electron)

CampusShield includes an Electron desktop wrapper to package and run three standalone desktop applications (`.exe`):

| Desktop App | App ID | Standalone Executable Location | Dev Runner | Packaging Script |
|---|---|---|---|---|
| **Admin Portal** | `com.campusshield.admin` | `dist-desktop/admin/win-unpacked/CampusShield Admin Portal.exe` | `npm run desktop:dev:admin` | `npm run build:desktop:admin` |
| **Security SOC** | `com.campusshield.security` | `dist-desktop/security/win-unpacked/CampusShield Security SOC.exe` | `npm run desktop:dev:security` | `npm run build:desktop:security` |
| **Student SOS** | `com.campusshield.student` | `dist-desktop/student/win-unpacked/CampusShield Student SOS.exe` | `npm run desktop:dev:student` | `npm run build:desktop:student` |

### One-Command Full Desktop Build:
```bash
# Compile standalone Windows executables for all three modes:
npm run build:desktop:all
```

---

## 🔒 Security & Privacy Architecture

- **Role-Based Access Control (RBAC)**: Enforced via signed JWT tokens and server middleware.
- **Password Protection**: Passwords hashed with `bcryptjs` using 10 salt rounds.
- **Zero Public Video Exposure**: Footage URLs are never publicly accessible; all streams require verified Admin JWT tokens and log entries in the audit trail.
- **Watchdog Heartbeat Monitor**: Automatically flags nodes as `OFFLINE` if 3 consecutive heartbeats are missed and alerts campus administrators.
- **Duplicate Suppression**: Prevents spamming alerts if a button is repeatedly pressed during an active emergency while maintaining continuous alarm deterrence.

---

## 📄 License
This project is licensed under the MIT License.
Designed for educational safety and smart campus emergency readiness.
