"""
FILE: backend/models.py
ORDER: Create this SECOND — depends only on database.py

WHY THIS FILE EXISTS:
  Defines every database table as a Python class.
  SQLAlchemy maps class → table, attribute → column automatically.

WHAT CHANGED vs original:
  1. Added Teacher model with hashed password — teachers now
     authenticate with JWT instead of knowing a secret URL.

  2. Added DeviceFingerprint model — stores the server-side
     SHA-256 fingerprint computed from browser signals.
     Replaces the old localStorage UUID which any student
     could change in 3 seconds via DevTools.

  3. Added SecurityAuditLog model — every suspicious event
     (GPS spoof signal, fingerprint mismatch, duplicate submit,
     impossible accuracy) is written here so teachers can review.

  4. Added wifi_bssid + wifi_rssi columns to Attendance —
     stores the campus WiFi access point the phone was
     connected to at mark-time. Used by the precision
     geofence layer to confirm physical presence.

  5. Added gps_accuracy + ip_address + suspicious_flags
     columns to Attendance — enables post-hoc fraud analysis.

  6. Student.device_fingerprint_hash replaces device_id
     (localStorage UUID). The hash is computed server-side
     from browser signals and cannot be changed via DevTools.
"""

from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean,
    DateTime, ForeignKey, Text
)
from sqlalchemy.orm import relationship
from .database import Base


class Teacher(Base):
    """
    NEW MODEL — did not exist before.

    Stores teacher accounts with bcrypt-hashed passwords.
    Teachers authenticate via POST /auth/login and receive
    a JWT token valid for JWT_EXPIRE_HOURS hours.
    That token must be sent as Authorization: Bearer <token>
    on every protected route.

    WHY: Previously teacher routes had no authentication.
    Anyone who discovered the URL pattern could view all
    student data, reset device bindings, or delete records.
    """
    __tablename__ = "teachers"

    id              = Column(Integer, primary_key=True, index=True)
    username        = Column(String(120), unique=True, nullable=False, index=True)
    hashed_password = Column(String(256), nullable=False)
    full_name       = Column(String(120), nullable=False)
    is_active       = Column(Boolean, default=True)
    is_hod = Column(Boolean, default=False)
    created_at      = Column(DateTime, default=datetime.utcnow)

    lectures = relationship("Lecture", back_populates="teacher")


class Student(Base):
    __tablename__ = "students"

    id                      = Column(Integer, primary_key=True, index=True)
    enrollment_no           = Column(String(20), unique=True, nullable=False, index=True)
    teacher_id = Column(Integer, ForeignKey('teachers.id'), nullable=True)
    name                    = Column(String(120), nullable=False)
    email                   = Column(String(120), unique=True, nullable=False)

    # CHANGED: was device_id (localStorage UUID).
    # Now stores the SHA-256 hash of browser fingerprint
    # signals computed and verified server-side.
    # Null = no device bound yet (first attendance marks it).
    device_fingerprint_hash = Column(String(64), nullable=True)

    # When was the device last bound / rebound by teacher?
    device_bound_at         = Column(DateTime, nullable=True)

    created_at              = Column(DateTime, default=datetime.utcnow)

    attendances = relationship("Attendance", back_populates="student")
    fingerprints = relationship("DeviceFingerprint", back_populates="student")


class DeviceFingerprint(Base):
    """
    NEW MODEL — did not exist before.

    Stores the full raw signal set that was used to produce
    each binding hash. Kept for audit and to detect when a
    student submits a fingerprint that does not match their
    registered device but is close enough to be suspicious.

    WHY: If we only store the hash, we cannot investigate
    disputes. E.g., "my phone broke and I got a new one" —
    teacher can compare old vs new fingerprint components.
    """
    __tablename__ = "device_fingerprints"

    id             = Column(Integer, primary_key=True, index=True)
    student_id     = Column(Integer, ForeignKey("students.id"), nullable=False)
    fingerprint_hash = Column(String(64), nullable=False)
    user_agent     = Column(Text, nullable=True)
    screen_res     = Column(String(20), nullable=True)   # "1080x2400"
    timezone       = Column(String(60), nullable=True)
    webgl_renderer = Column(String(200), nullable=True)
    language       = Column(String(20), nullable=True)
    created_at     = Column(DateTime, default=datetime.utcnow)
    ip_address     = Column(String(45), nullable=True)   # IPv6 safe

    student = relationship("Student", back_populates="fingerprints")


class Lecture(Base):
    __tablename__ = "lectures"

    id          = Column(Integer, primary_key=True, index=True)
    subject     = Column(String(60), nullable=False)
    teacher_id  = Column(Integer, ForeignKey("teachers.id"), nullable=False)
    token       = Column(String(64), unique=True, nullable=False, index=True)
    created_at  = Column(DateTime, default=datetime.utcnow)
    expires_at  = Column(DateTime, nullable=False)
    is_active   = Column(Boolean, default=True)
    scheduled_for = Column(DateTime, nullable=True)

    # PRECISION GEOFENCE: teacher can tighten/loosen radius
    # per lecture. Default is GEOFENCE_RADIUS_STRICT from .env.
    # A practical exam in the college yard might use 80m.
    geofence_radius = Column(Float, default=15.0)
    altitude        = Column(Float, nullable=True)  # teacher classroom altitude

    teacher     = relationship("Teacher", back_populates="lectures")
    attendances = relationship("Attendance", back_populates="lecture")


class Attendance(Base):
    __tablename__ = "attendances"

    id            = Column(Integer, primary_key=True, index=True)
    student_id    = Column(Integer, ForeignKey("students.id"), nullable=False)
    lecture_id    = Column(Integer, ForeignKey("lectures.id"), nullable=False)
    marked_at     = Column(DateTime, default=datetime.utcnow)

    # GPS signals — stored for forensics
    latitude      = Column(Float, nullable=False)
    longitude     = Column(Float, nullable=False)

    # NEW: The phone's self-reported GPS accuracy in metres.
    # Spoofed GPS often reports 0.1–1.0m (impossibly perfect).
    # Real indoor GPS: 5–25m. Real outdoor: 3–10m.
    gps_accuracy  = Column(Float, nullable=True)

    # NEW: IP address of the submitting device.
    # Cross-checked against GPS coordinates server-side.
    # If GPS says Mumbai but IP geolocates to Delhi → flag.
    ip_address    = Column(String(45), nullable=True)

    # NEW: WiFi BSSID (MAC address of access point) and signal
    # strength. If phone is on a known campus AP → strong
    # confidence of physical presence. Null if WiFi API
    # is unavailable (browser support varies).
    wifi_bssid    = Column(String(20), nullable=True)
    wifi_rssi     = Column(Integer, nullable=True)   # dBm, e.g. -65

    # NEW: Comma-separated list of triggered fraud signals.
    # E.g. "GPS_ACCURACY_SUSPICIOUS,IP_MISMATCH"
    # Kept even for approved records so teachers can filter.
    suspicious_flags = Column(String(300), nullable=True)

    # Was the record auto-approved or held for review?
    is_approved   = Column(Boolean, default=True)

    student  = relationship("Student", back_populates="attendances")
    lecture  = relationship("Lecture", back_populates="attendances")


class SecurityAuditLog(Base):
    """
    NEW MODEL — did not exist before.

    Immutable append-only log of every security event.
    Never deleted — teachers and admin can filter and export.

    Event types (event_type column):
      FINGERPRINT_MISMATCH   — device does not match registered hash
      GPS_ACCURACY_SUSPICIOUS — accuracy is too perfect (spoof signal)
      IP_GPS_MISMATCH        — IP geolocation far from GPS coordinates
      DUPLICATE_ATTEMPT      — student tried to mark twice
      OUTSIDE_GEOFENCE       — student too far from college
      SESSION_EXPIRED        — tried to use an expired lecture link
      RATE_LIMIT_HIT         — too many requests from same IP
      PROXY_ATTEMPT          — device already bound to another student
    """
    __tablename__ = "security_audit_log"

    id           = Column(Integer, primary_key=True, index=True)
    event_type   = Column(String(40), nullable=False, index=True)
    student_id   = Column(Integer, ForeignKey("students.id"), nullable=True)
    lecture_id   = Column(Integer, ForeignKey("lectures.id"), nullable=True)
    ip_address   = Column(String(45), nullable=True)
    fingerprint  = Column(String(64), nullable=True)
    detail       = Column(Text, nullable=True)   # human-readable description
    created_at   = Column(DateTime, default=datetime.utcnow, index=True)


class LeaveRequest(Base):
    __tablename__ = "leave_requests"

    id          = Column(Integer, primary_key=True, index=True)
    student_id  = Column(Integer, ForeignKey("students.id"), nullable=False)
    lecture_id  = Column(Integer, ForeignKey("lectures.id"), nullable=True)
    leave_type  = Column(String(20), nullable=False)  # SICK, URGENT, WEDDING, OTHER
    reason      = Column(Text, nullable=True)
    status      = Column(String(10), default="PENDING")  # PENDING, APPROVED, REJECTED
    auto_present = Column(Integer, default=0)  # 1 if marked present automatically
    created_at  = Column(DateTime, default=datetime.utcnow)
    reviewed_at = Column(DateTime, nullable=True)
    reviewed_by = Column(Integer, ForeignKey("teachers.id"), nullable=True)

    student     = relationship("Student", foreign_keys=[student_id])
    lecture     = relationship("Lecture", foreign_keys=[lecture_id])
