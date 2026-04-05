# Kalsekar AI Attendance System

> A full-stack, hardware-independent attendance verification system that actively verifies student presence through four independent security signals rather than merely recording it.

Built for **A.R. Kalsekar Polytechnic, New Panvel, Maharashtra, India**  
Department of Artificial Intelligence and Machine Learning

---

## Overview

Traditional attendance systems — paper registers, QR codes, PINs — record who claims to be present. They do not verify it. A student can share a QR code over WhatsApp, hand their phone to a friend, or spoof their GPS coordinates in seconds.

The Kalsekar AI Attendance System eliminates proxy attendance by processing four independent verification signals for every submission through a trust score engine that produces one of three outcomes: **APPROVE**, **REVIEW**, or **REJECT**.

No dedicated hardware required. No app installation for students. Only a laptop and a smartphone.

---

## Security Architecture

### Four-Signal Verification

| Signal | Method | Flags |
|---|---|---|
| Device Identity | HMAC-SHA256 fingerprint (server-side) | `FINGERPRINT_MISMATCH`, `PROXY_ATTEMPT` |
| Physical Location | Haversine geofence + altitude check | `OUTSIDE_GEOFENCE`, `ELEVATION_MISMATCH`, `GPS_ACCURACY_SUSPICIOUS` |
| Network Origin | IP geolocation cross-verification | `IP_GPS_MISMATCH`, `IP_GEOLOCATION_FAIL` |
| Submission Behavior | Rate limiting + duplicate detection | `RATE_LIMIT_HIT`, `DUPLICATE_ATTEMPT` |

### Device Fingerprinting
Five browser hardware signals (User-Agent, screen resolution, timezone, WebGL GPU renderer, browser language) are collected client-side and hashed **server-side** using HMAC-SHA256. The hash is permanently bound to the student's enrollment record on first submission. Since the hash is never exposed to the client, it cannot be forged or replicated.

### Three-Tier GPS Geofencing
```
WiFi confirmed + no GPS spoof  →  5m  (Strict — classroom level)
GPS accuracy ≤ 20m, no WiFi   →  50m (Standard — indoor drift)
Poor GPS / fallback            →  Teacher-configured 5–100m
```
GPS readings with accuracy below 2m are rejected as physically impossible (Chrome DevTools spoofing signature). Altitude cross-verification detects students on floors directly above or below the classroom — a scenario horizontal geofencing cannot address.

### Trust Score Engine
```
REJECT  →  FINGERPRINT_MISMATCH | GPS_ACCURACY_SUSPICIOUS | OUTSIDE_GEOFENCE
            IP_GPS_MISMATCH | PROXY_ATTEMPT | SESSION_EXPIRED

REVIEW  →  GPS_COARSE | IP_GEOLOCATION_FAIL | ELEVATION_MISMATCH

APPROVE →  No flags
```

---

## Features

**Teacher Dashboard**
- Live session management with countdown timers and one-click end
- QR code generation per lecture with configurable duration (5–120 min) and geofence radius (5–100m)
- Per-student attendance percentage, risk classification (Safe / At Risk), and flagged record count
- Device binding management (reset student device bindings)
- Security audit log with expandable event details
- Dark and light theme support

**Leave Management System**
- Students apply for leave directly from the attendance portal
- Leave types: Sick, Urgent, Wedding, Other
- Sick leave approval automatically marks the student present
- Other leave types recorded without affecting attendance percentage
- Teacher review dashboard with Pending / Approved / Rejected filter tabs

**Student Attendance Portal**
- No app installation required — accessed via QR code scan
- Real-time GPS acquisition with accuracy indicator
- Four-signal collection happens transparently in the browser
- Leave request form embedded in the same portal

**HOD Dashboard**
- Institution-wide attendance oversight
- Accessible only to teachers with HOD privileges

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, React Router DOM 6 |
| HTTP Client | Axios |
| QR Code | qrcode.react |
| Excel Export | SheetJS (xlsx) |
| Backend | FastAPI |
| ORM | SQLAlchemy 2.x |
| Database | SQLite |
| Password Hashing | passlib (bcrypt) |
| JWT | python-jose |
| Rate Limiting | slowapi |
| Async HTTP | httpx |
| Environment | python-dotenv |
| Tunneling (dev) | Ngrok |

---

## Project Structure

```
├── backend/
│   ├── __init__.py
│   ├── database.py        # SQLAlchemy engine and session
│   ├── models.py          # ORM models (7 tables)
│   ├── schemas.py         # Pydantic request/response schemas
│   ├── security.py        # All security logic (HMAC, Haversine, trust score)
│   └── main.py            # FastAPI routes + student portal HTML
├── frontend/
│   ├── src/
│   │   ├── ThemeContext.jsx
│   │   ├── App.jsx
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   └── HodDashboard.jsx
│   │   └── components/
│   │       ├── Overview.jsx
│   │       ├── CreateLecture.jsx
│   │       ├── Students.jsx
│   │       ├── AuditLog.jsx
│   │       └── LeaveRequests.jsx
│   └── vite.config.js
├── .env
├── requirements.txt
├── check.py               # DB migration and file patch scripts
├── start.bat              # One-click startup (Windows)
└── kalsekar.db
```

---

## Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+
- Ngrok (for mobile/external access)

### Installation

**1. Clone the repository**
```bash
git clone https://github.com/YOUR_USERNAME/kalsekar-ai-attendance.git
cd kalsekar-ai-attendance
```

**2. Set up the backend**
```bash
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

pip install -r requirements.txt
```

**3. Configure environment variables**

Create a `.env` file in the project root:
```env
JWT_SECRET_KEY=your_secret_key_here
JWT_ALGORITHM=HS256
JWT_EXPIRE_HOURS=24
COLLEGE_LAT=19.00053
COLLEGE_LON=73.10497
GEOFENCE_RADIUS_STRICT=5
GEOFENCE_RADIUS_STANDARD=50
GEOFENCE_RADIUS_MAX=100
GPS_ACCURACY_GATE_MIN=2.0
GPS_ACCURACY_GATE_MAX=30.0
FINGERPRINT_SECRET=your_fingerprint_secret_here
```

**4. Set up the frontend**
```bash
cd frontend
npm install
```

**5. Start the system**

Windows — double-click `start.bat`

Or manually:
```bash
# Terminal 1 — Backend
venv\Scripts\activate
uvicorn backend.main:app --host 0.0.0.0 --port 8000

# Terminal 2 — Frontend
cd frontend
npm run dev

# Terminal 3 — Tunnel (for mobile access)
ngrok start --all
```

---

## Default Credentials

| Role | Email | Password |
|---|---|---|
| Teacher | teacher@kalsekar.edu | Test1234! |
| HOD | hod@kalsekar.edu | Test1234! |

> Change these credentials before any production deployment.

---

## How It Works

1. Teacher creates a lecture session from the dashboard, setting subject, duration, and geofence radius
2. System generates a unique token, QR code, and student portal URL
3. Teacher displays the QR code on the projector or shares the link
4. Student scans the QR code — portal opens in their phone browser
5. Student enters their enrollment number and clicks Mark Attendance
6. Browser collects GPS coordinates, device fingerprint signals, and WiFi info
7. Server validates all four signals, computes trust score, and returns APPROVE / REVIEW / REJECT
8. Result is recorded in the database with full audit trail
9. Teacher views live attendance on the dashboard

---

## Database Schema

```
teachers          → id, email, name, is_hod, is_active, password_hash
students          → id, enrollment_no, teacher_id, name, email,
                    device_fingerprint_hash, device_bound_at
lectures          → id, subject, teacher_id, token, expires_at,
                    is_active, geofence_radius, altitude, scheduled_for
attendances       → id, student_id, lecture_id, latitude, longitude,
                    gps_accuracy, altitude, ip_address, suspicious_flags, is_approved
device_fingerprints → id, student_id, fingerprint_hash, user_agent,
                      screen_res, timezone, webgl_renderer, language, ip_address
security_audit_log  → id, event_type, student_id, lecture_id,
                      ip_address, fingerprint, detail, created_at
leave_requests      → id, student_id, lecture_id, leave_type, reason,
                      status, auto_present, created_at, reviewed_at, reviewed_by
```

---

## Research Paper

This system is accompanied by a peer-reviewed research paper:

**"AI-Powered Secure Attendance System Using Multi-Factor Verification, HMAC Device Fingerprinting, and GPS Geofencing"**

Authors: Danish Idrisi, Kaustubh Patil, Sabir Shaikh, Kundan Bhagat  
Institution: A.R. Kalsekar Polytechnic, New Panvel, Maharashtra, India  
Published: IJIRT (International Journal of Innovative Research and Technology)

---

## Future Work

- Student self-portal for personal attendance tracking
- Attendance correction workflow for teachers
- Session history with per-session attendance list
- PostgreSQL migration for multi-institution deployment
- Firebase push notifications for session alerts
- Facial recognition as a fifth verification signal
- React Native mobile application

---

## Authors

| Name | Role |
|---|---|
| Danish Idrisi | Developer |
| Kaustubh Patil | Developer |
| Sabir Shaikh | Developer |
| Kundan Bhagat | Developer |

Department of Artificial Intelligence and Machine Learning  
A.R. Kalsekar Polytechnic, New Panvel, Maharashtra, India  
Academic Year 2024–25

---

## License

This project was developed as an academic research project. All rights reserved by the authors and A.R. Kalsekar Polytechnic.
