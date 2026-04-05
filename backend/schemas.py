"""
FILE: backend/schemas.py
ORDER: Create this FOURTH — imported by main.py

WHY THIS FILE EXISTS:
  Pydantic schemas define the shape of every API request and
  response body. FastAPI uses them to:
    a) Automatically validate incoming JSON (wrong type → 422)
    b) Auto-generate the /docs Swagger UI
    c) Serialize ORM objects to JSON responses

  Keeping schemas separate from models.py means your DB schema
  and your API contract can evolve independently.

WHAT CHANGED vs original:
  All schemas are new — the original project did not have
  formal Pydantic schemas (it used raw dict/form parsing).
  Adding them gives you:
    - Automatic input validation
    - Clear API documentation at /docs
    - Type safety throughout the codebase
"""

from __future__ import annotations
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field, field_validator


# ─────────────────────────────────────────────────────────────
# AUTH
# ─────────────────────────────────────────────────────────────

class TeacherLogin(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_hours: int = 24
    teacher_name: str = ""
    is_hod: bool = False

# ─────────────────────────────────────────────────────────────
# STUDENT
# ─────────────────────────────────────────────────────────────

class StudentCreate(BaseModel):
    enrollment_no: str = Field(..., min_length=3, max_length=20)
    name: str          = Field(..., min_length=2, max_length=120)
    email: Optional[EmailStr] = None


class StudentOut(BaseModel):
    id: int
    enrollment_no: str
    name: str
    email: Optional[str] = None
    device_bound_at: Optional[datetime]

    model_config = {"from_attributes": True}


# ─────────────────────────────────────────────────────────────
# DEVICE FINGERPRINT
# ─────────────────────────────────────────────────────────────

class FingerprintPayload(BaseModel):
    """
    Sent by the browser to the server for server-side hashing.
    The student never sees the computed hash — only the server
    stores and compares it.

    WHY each field:
      user_agent     — identifies browser + OS + device model
      screen_res     — physical screen dimensions (hardware)
      timezone       — India/Kolkata for all students (low entropy
                       alone, but adds to combo)
      webgl_renderer — GPU model string; very stable per device,
                       unique between manufacturers
      language       — browser language setting
    """
    user_agent:     str = Field(..., max_length=500)
    screen_res:     str = Field(..., pattern=r"^\d{3,5}x\d{3,5}$")  # "1080x2400"
    timezone:       str = Field(..., max_length=60)
    webgl_renderer: str = Field(..., max_length=300)
    language:       str = Field(..., max_length=20)


# ─────────────────────────────────────────────────────────────
# ATTENDANCE MARK REQUEST
# ─────────────────────────────────────────────────────────────

class AttendanceMarkRequest(BaseModel):
    """
    The main payload sent when a student clicks "Mark Attendance".

    GPS fields: sent by the browser Geolocation API.
    Fingerprint: sent alongside for device binding check.
    WiFi: sent if the browser's Network Information API provides it.
           Support varies — Chrome Android supports it, Safari does not.
    """
    enrollment_no:  str            = Field(..., max_length=20)
    lecture_token:  str            = Field(..., max_length=64)
    fingerprint:    FingerprintPayload

    # GPS
    latitude:       float          = Field(..., ge=-90,  le=90)
    longitude:      float          = Field(..., ge=-180, le=180)
    gps_accuracy:   Optional[float] = Field(None, ge=0)  # metres
    altitude:       Optional[float] = Field(None)        # metres above sea level

    # WiFi (optional — not all browsers provide this)
    wifi_bssid:     Optional[str]  = Field(None, max_length=20)
    wifi_rssi:      Optional[int]  = Field(None, ge=-120, le=0)

    @field_validator("wifi_bssid")
    @classmethod
    def normalise_bssid(cls, v):
        return v.strip().lower() if v else None


class AttendanceMarkResponse(BaseModel):
    success:     bool
    message:     str
    distance_m:  Optional[float] = None
    trust:       Optional[str]   = None   # APPROVE / REVIEW / REJECT
    flags:       Optional[List[str]] = None


# ─────────────────────────────────────────────────────────────
# LECTURE
# ─────────────────────────────────────────────────────────────

class LectureCreate(BaseModel):
    subject: str         = Field(..., min_length=2, max_length=60)
    geofence_radius: float = Field(15.0, ge=5, le=100)
    duration_minutes: int  = Field(30, ge=5, le=120)
    scheduled_for: Optional[str] = None


class LectureOut(BaseModel):
    id:              int
    subject:         str
    token:           str
    created_at:      datetime
    expires_at:      datetime
    is_active:       bool
    geofence_radius: float

    model_config = {"from_attributes": True}


# ─────────────────────────────────────────────────────────────
# DASHBOARD / ANALYTICS
# ─────────────────────────────────────────────────────────────

class StudentAttendanceSummary(BaseModel):
    student_id:     int
    enrollment_no:  str
    name:           str
    total_classes:  int
    attended:       int
    percentage:     float
    risk_status:    str  # "Safe" | "Detention Risk"
    flagged_count:  int  # number of suspicious attendance records


class DashboardStats(BaseModel):
    total_students:   int
    active_lectures:  int
    total_subjects:   int
    ai_risk_count:    int
    flagged_today:    int   # NEW: suspicious attempts today


# ── LEAVE REQUESTS ──────────────────────────────────────────
class LeaveRequestCreate(BaseModel):
    enrollment_no: str      = Field(..., max_length=20)
    lecture_token: str      = Field(..., max_length=64)
    leave_type:    str      = Field(..., pattern="^(SICK|URGENT|WEDDING|OTHER)$")
    reason:        Optional[str] = Field(None, max_length=500)

class LeaveRequestOut(BaseModel):
    id:           int
    student_name: str
    enrollment_no: str
    leave_type:   str
    reason:       Optional[str]
    status:       str
    auto_present: int
    created_at:   datetime
    reviewed_at:  Optional[datetime] = None
    lecture_subject: Optional[str] = None

    class Config:
        from_attributes = True

class LeaveReviewAction(BaseModel):
    action: str = Field(..., pattern="^(APPROVE|REJECT)$")
