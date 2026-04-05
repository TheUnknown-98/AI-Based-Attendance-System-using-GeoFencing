"""
FILE: backend/security.py
ORDER: Create this THIRD — imported by main.py

WHY THIS FILE EXISTS:
  Isolates every security concern into one auditable module.
  When you need to tighten or fix security, there is exactly
  ONE place to look — not scattered across main.py.

WHAT IS IN HERE:
  1. Password hashing (bcrypt via passlib)
  2. JWT creation + verification
  3. Precision Geofence (Haversine + multi-tier radii)
  4. GPS Accuracy Gate (rejects impossibly perfect readings)
  5. Browser Fingerprint hashing (server-side, tamper-proof)
  6. IP Geolocation cross-check (detects city-level GPS spoof)
  7. WiFi BSSID allow-list check (classroom-level confidence)
  8. Composite Trust Score that merges all signals into one
     decision: APPROVE / REVIEW / REJECT
"""

import os
import math
import hashlib
import hmac
import httpx
import logging
from datetime import datetime, timedelta
from typing import Optional, Tuple

from dotenv import load_dotenv
from passlib.context import CryptContext
from jose import JWTError, jwt
from fastapi import HTTPException, status, Depends
from fastapi.security import OAuth2PasswordBearer

load_dotenv()
log = logging.getLogger(__name__)

# ─────────────────────────────────────────────────────────────
# 1. PASSWORD HASHING
# ─────────────────────────────────────────────────────────────
# bcrypt is the industry standard for password hashing.
# It is intentionally slow (work factor) — makes brute-force
# attacks impractical even if the database is leaked.
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(plain: str) -> str:
    return pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


# ─────────────────────────────────────────────────────────────
# 2. JWT AUTHENTICATION
# ─────────────────────────────────────────────────────────────
# WHY JWT: Stateless — the server does not need to look up a
# session table on every request. The token itself is
# cryptographically signed; tampering makes it invalid.

JWT_SECRET  = os.getenv("JWT_SECRET_KEY", "CHANGE_ME")
JWT_ALGO    = os.getenv("JWT_ALGORITHM", "HS256")
JWT_HOURS   = int(os.getenv("JWT_EXPIRE_HOURS", "8"))

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def create_access_token(data: dict) -> str:
    payload = data.copy()
    payload["exp"] = datetime.utcnow() + timedelta(hours=JWT_HOURS)
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


def decode_token(token: str) -> dict:
    """
    Raises HTTP 401 if token is expired, tampered, or missing.
    """
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )


def require_teacher(token: str = Depends(oauth2_scheme)) -> dict:
    """
    FastAPI dependency — inject this into any teacher route:
        @app.get("/teacher/dashboard")
        def dashboard(teacher=Depends(require_teacher)):
            ...
    """
    return decode_token(token)


# ─────────────────────────────────────────────────────────────
# 3. PRECISION GEOFENCE — HAVERSINE FORMULA
# ─────────────────────────────────────────────────────────────

COLLEGE_LAT  = float(os.getenv("COLLEGE_LAT", "19.00053"))
COLLEGE_LON  = float(os.getenv("COLLEGE_LON", "73.10497"))
RADIUS_STRICT   = float(os.getenv("GEOFENCE_RADIUS_STRICT",   "5"))
RADIUS_STANDARD = float(os.getenv("GEOFENCE_RADIUS_STANDARD", "50"))
RADIUS_MAX      = float(os.getenv("GEOFENCE_RADIUS_MAX",      "100"))

# GPS accuracy gates (metres)
GPS_ACCURACY_MIN = float(os.getenv("GPS_ACCURACY_GATE_MIN", "2.0"))
GPS_ACCURACY_MAX = float(os.getenv("GPS_ACCURACY_GATE_MAX", "30.0"))


def haversine_metres(lat1: float, lon1: float,
                     lat2: float, lon2: float) -> float:
    """
    Returns the great-circle distance between two GPS coordinates
    in METRES. Uses the Haversine formula — accurate to within
    ~0.3% for the distances we care about (0–500m).

    WHY NOT just subtract degrees: 1 degree of latitude ≈ 111km,
    but 1 degree of longitude varies with latitude (cos factor).
    Haversine accounts for Earth's curvature correctly.
    """
    R = 6_371_000  # Earth radius in metres
    φ1, φ2 = math.radians(lat1), math.radians(lat2)
    dφ = math.radians(lat2 - lat1)
    dλ = math.radians(lon2 - lon1)
    a = (math.sin(dφ / 2) ** 2
         + math.cos(φ1) * math.cos(φ2) * math.sin(dλ / 2) ** 2)
    return R * 2 * math.asin(math.sqrt(a))


def check_geofence(
    lat: float,
    lon: float,
    gps_accuracy: Optional[float],
    lecture_radius: float,
    wifi_on_campus: bool,
    altitude: Optional[float] = None,
    teacher_altitude: Optional[float] = None,
) -> Tuple[bool, float, list]:
    """
    Returns (is_inside: bool, distance_m: float, flags: list)

    PRECISION LOGIC — why a student next door CANNOT mark:

    The classic 300m radius is replaced with a 3-tier system:

    Tier A (15m) — used when wifi_on_campus=True
      The WiFi BSSID confirms the device is physically
      connected to a campus access point. Combined with GPS,
      15m is tight enough to exclude adjacent buildings
      and the road outside. A student sitting in the corridor
      outside the classroom is ~10–20m away — they MAY still
      pass Tier A, which is why WiFi BSSID is the deciding
      tie-breaker (see Trust Score below).

    Tier B (50m) — used when GPS accuracy ≤ 20m, no WiFi
      Without WiFi confirmation we widen slightly to account
      for GPS drift inside concrete buildings. Still excludes
      the student next door (typically 25–40m away through walls).

    Tier C (lecture_radius, default 50m, max 100m) — fallback
      Poor GPS accuracy (> 20m) or outdoor area. Teacher can
      set this per-lecture in the dashboard.

    GPS ACCURACY GATE:
      If the phone reports accuracy < GPS_ACCURACY_MIN (2m),
      the reading is impossibly precise — real GPS cannot
      achieve < 2m without differential correction hardware.
      This is the signature of Chrome DevTools GPS spoofing.
      We flag it as GPS_ACCURACY_SUSPICIOUS.

      If accuracy > GPS_ACCURACY_MAX (30m), the reading is
      too coarse to trust for a 15m geofence. We fall back
      to Tier C (lecture_radius) and flag GPS_COARSE.
    """
    flags = []
    distance = haversine_metres(lat, lon, COLLEGE_LAT, COLLEGE_LON)

    # ELEVATION CHECK: detect students directly below/above classroom
    if altitude is not None and teacher_altitude is not None:
        elevation_diff = abs(altitude - teacher_altitude)
        if elevation_diff > 4.0:  # more than ~1 floor difference
            flags.append("ELEVATION_MISMATCH")

    # GPS accuracy gate
    if gps_accuracy is not None:
        if gps_accuracy < GPS_ACCURACY_MIN:
            flags.append("GPS_ACCURACY_SUSPICIOUS")
        elif gps_accuracy > GPS_ACCURACY_MAX:
            flags.append("GPS_COARSE")

    # Choose effective radius
    if wifi_on_campus and "GPS_ACCURACY_SUSPICIOUS" not in flags:
        effective_radius = RADIUS_STRICT   # 15m — tightest
    elif gps_accuracy and gps_accuracy <= 20:
        effective_radius = RADIUS_STANDARD # 50m
    else:
        effective_radius = lecture_radius  # teacher-set fallback

    inside = distance <= effective_radius
    if not inside:
        flags.append(f"OUTSIDE_GEOFENCE_{distance:.0f}m")

    return inside, distance, flags


# ─────────────────────────────────────────────────────────────
# 4. BROWSER FINGERPRINT HASHING (server-side)
# ─────────────────────────────────────────────────────────────
# WHY SERVER-SIDE:
#   The old system stored a UUID in localStorage. Any student
#   can open DevTools → Application → Storage → LocalStorage
#   and type any UUID they want in 10 seconds.
#
#   The new system:
#   a) Browser collects hardware signals (User-Agent, screen
#      resolution, timezone, WebGL GPU renderer, language).
#   b) Those signals are sent to the server in plain JSON.
#   c) The server computes the SHA-256 hash — the student
#      never sees the hash, cannot choose it, cannot forge it.
#   d) The hash is stored in the DB as the device identity.
#
#   To change the hash the student would need to change their
#   actual hardware (different GPU → different WebGL string,
#   different screen → different resolution). Changing
#   User-Agent via DevTools WILL change the fingerprint,
#   which triggers a FINGERPRINT_MISMATCH alert.
#
# HMAC vs plain SHA-256:
#   We use HMAC-SHA256 with the JWT_SECRET as the key.
#   This means even if an attacker knows all the browser
#   signals, they cannot compute the expected hash without
#   the secret — preventing pre-computation attacks.

_FP_SECRET = os.getenv("JWT_SECRET_KEY", "CHANGE_ME").encode()


def compute_fingerprint(
    user_agent: str,
    screen_res: str,
    timezone: str,
    webgl_renderer: str,
    language: str,
) -> str:
    """
    Returns a 64-character hex HMAC-SHA256 fingerprint.
    The same device with the same browser will always produce
    the same hash (deterministic).
    """
    raw = "|".join([
        user_agent.strip(),
        screen_res.strip(),
        timezone.strip(),
        webgl_renderer.strip(),
        language.strip(),
    ]).encode("utf-8")
    return hmac.new(_FP_SECRET, raw, hashlib.sha256).hexdigest()


# ─────────────────────────────────────────────────────────────
# 5. IP GEOLOCATION CROSS-CHECK
# ─────────────────────────────────────────────────────────────
# WHY: Chrome DevTools → Sensors → Location lets a student set
# any GPS coordinates they want. But their real IP address
# still geolocates to their actual city.
#
# If GPS says "Navi Mumbai" but the IP geolocates to "Pune"
# (50+ km away), that is a strong spoof signal.
#
# We use ip-api.com (free, no API key, 45 req/min).
# We fail open (return True) if the API is unreachable —
# so a down API does not block legitimate attendance.

IP_MISMATCH_KM = 50.0  # flag if IP and GPS are this far apart


async def check_ip_geolocation(
    client_ip: str,
    gps_lat: float,
    gps_lon: float,
) -> Tuple[bool, list]:
    """
    Returns (looks_ok: bool, flags: list)
    """
    # Private/loopback IPs (development, LAN) — skip check
    if client_ip in ("127.0.0.1", "::1") or client_ip.startswith("192.168."):
        return True, []

    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            r = await client.get(f"http://ip-api.com/json/{client_ip}")
            data = r.json()

        if data.get("status") != "success":
            return True, []

        ip_lat = float(data["lat"])
        ip_lon = float(data["lon"])
        dist_km = haversine_metres(ip_lat, ip_lon, gps_lat, gps_lon) / 1000

        if dist_km > IP_MISMATCH_KM:
            return False, [f"IP_GPS_MISMATCH_{dist_km:.0f}km"]

        return True, []

    except Exception as e:
        log.warning("IP geolocation check failed: %s", e)
        return True, []   # fail open


# ─────────────────────────────────────────────────────────────
# 6. WIFI BSSID CAMPUS ALLOW-LIST
# ─────────────────────────────────────────────────────────────
# WHY: A WiFi BSSID is the MAC address of a specific access
# point. It cannot be faked unless the student sets up a
# rogue AP with the same MAC — far beyond typical student effort.
#
# If the student's device is connected to a BSSID that we
# know belongs to Kalsekar Polytechnic, we have very high
# confidence they are physically on campus.
#
# HOW TO GET YOUR BSSIDs:
#   On college WiFi, run:
#     Windows:  netsh wlan show interfaces
#     Linux:    iwconfig wlan0
#     Android:  WiFi details in Settings (or WiFi Analyzer app)
#   Add every campus AP's BSSID to this set.
#
# FORMAT: lowercase, colon-separated, e.g. "aa:bb:cc:dd:ee:ff"

CAMPUS_WIFI_BSSIDS: set = {
    # ← ADD YOUR COLLEGE WiFi BSSID ADDRESSES HERE
    # Example entries (replace with real values):
    "00:11:22:33:44:55",   # Main building AP-1
    "00:11:22:33:44:56",   # Main building AP-2
    "aa:bb:cc:dd:ee:ff",   # Classroom wing AP-1
    # ... add all campus access points
}


def is_campus_wifi(bssid: Optional[str]) -> bool:
    """
    Returns True if the provided BSSID is in the campus allow-list.
    Case-insensitive comparison.
    """
    if not bssid:
        return False
    return bssid.strip().lower() in CAMPUS_WIFI_BSSIDS


# ─────────────────────────────────────────────────────────────
# 7. COMPOSITE TRUST SCORE
# ─────────────────────────────────────────────────────────────
# Merges all signals into one decision.
# Returns: "APPROVE" | "REVIEW" | "REJECT"
#
# WHY A SCORE RATHER THAN HARD BLOCK:
#   Some flags (GPS_COARSE) are common on cheap Android phones
#   with weak GPS chips — they are not proof of fraud.
#   Hard-blocking them would lock out legitimate students.
#   Instead, we score and only REJECT on high-certainty fraud.

REJECT_FLAGS = {
    "OUTSIDE_GEOFENCE",      # prefix match — any distance variant
    "GPS_ACCURACY_SUSPICIOUS",
    "IP_GPS_MISMATCH",
    "FINGERPRINT_MISMATCH",
    "PROXY_ATTEMPT",
    "SESSION_EXPIRED",
}

REVIEW_FLAGS = {
    "GPS_COARSE",
    "IP_GEOLOCATION_FAIL",
    "ELEVATION_MISMATCH",
}


def compute_trust_decision(flags: list) -> str:
    """
    APPROVE  → record attendance, no action needed
    REVIEW   → record attendance but mark is_approved=False,
               teacher sees it highlighted for manual review
    REJECT   → do not record, return 403 to student
    """
    flag_set = set(flags)

    # Check for any reject-level flag (prefix match for geofence)
    for flag in flags:
        for reject_prefix in REJECT_FLAGS:
            if flag.startswith(reject_prefix):
                return "REJECT"

    # Check for review-level flags
    if flag_set & REVIEW_FLAGS:
        return "REVIEW"

    return "APPROVE"
