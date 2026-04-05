"""
FILE: backend/main.py
"""

import os
import csv
import secrets
import logging
from datetime import datetime, timedelta
from io import StringIO
from typing import Optional

from dotenv import load_dotenv
from fastapi import (
    FastAPI, Depends, HTTPException, Request, status
)
from fastapi.responses import HTMLResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from sqlalchemy.orm import Session
from sqlalchemy import func

load_dotenv()

from .database import engine, get_db, Base
from . import models
from . import schemas
from . import security as sec

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("kalsekar")

# ─────────────────────────────────────────────────────────────
# APP SETUP
# ─────────────────────────────────────────────────────────────

limiter = Limiter(key_func=get_remote_address)

app = FastAPI(
    title="Kalsekar AI Attendance System",
    description="Precision geofence + hardware binding + AI analytics",
    version="2.0.0",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    db = next(get_db())
    _seed_teacher(db)
    db.close()
    log.info("Kalsekar Attendance System started ✓")


def _seed_teacher(db: Session):
    username = os.getenv("INITIAL_TEACHER_USERNAME", "teacher@kalsekar.edu")
    exists = db.query(models.Teacher).filter_by(username=username).first()
    if not exists:
        plain = os.getenv("INITIAL_TEACHER_PASSWORD", "ChangeMe123!")
        db.add(models.Teacher(
            username=username,
            hashed_password=sec.hash_password(plain),
            full_name="Admin Teacher",
        ))
        db.commit()
        log.info("Seeded initial teacher account: %s", username)


# ─────────────────────────────────────────────────────────────
# AUTH ROUTES
# ─────────────────────────────────────────────────────────────

@app.post("/auth/login", response_model=schemas.TokenResponse)
@limiter.limit("10/minute")
def teacher_login(
    request: Request,
    form: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    teacher = db.query(models.Teacher).filter_by(username=form.username).first()
    if not teacher or not sec.verify_password(form.password, teacher.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not teacher.is_active:
        raise HTTPException(status_code=403, detail="Account disabled")

    token = sec.create_access_token({"sub": teacher.username, "id": teacher.id})
    return {
        "access_token": token,
        "token_type": "bearer",
        "teacher_name": teacher.full_name,
        "is_hod": teacher.is_hod,
        "expires_in_hours": 24,
    }


# ─────────────────────────────────────────────────────────────
# STUDENT PORTAL ROUTES
# ─────────────────────────────────────────────────────────────

@app.post("/attend", response_model=schemas.AttendanceMarkResponse)
@limiter.limit("5/minute")
async def mark_attendance(
    request: Request,
    payload: schemas.AttendanceMarkRequest,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host
    all_flags: list = []

    # STEP 1: Lecture validation
    lecture = db.query(models.Lecture).filter_by(
        token=payload.lecture_token, is_active=True
    ).first()

    if not lecture:
        _audit(db, "SESSION_EXPIRED", None, None, client_ip, detail="Invalid token")
        raise HTTPException(404, "Lecture session not found or expired.")

    if datetime.utcnow() > lecture.expires_at:
        lecture.is_active = False
        db.commit()
        _audit(db, "SESSION_EXPIRED", None, lecture.id, client_ip)
        raise HTTPException(410, "This lecture session has expired.")

    # STEP 2: Student lookup
    student = db.query(models.Student).filter_by(
        enrollment_no=payload.enrollment_no
    ).first()

    if not student:
        raise HTTPException(404, "Enrollment number not found.")

    # STEP 3: Anti-duplicate
    already = db.query(models.Attendance).filter_by(
        student_id=student.id, lecture_id=lecture.id
    ).first()

    if already:
        _audit(db, "DUPLICATE_ATTEMPT", student.id, lecture.id, client_ip)
        raise HTTPException(409, "Attendance already marked for this lecture.")

    # STEP 4: Device fingerprint
    fp = payload.fingerprint
    computed_hash = sec.compute_fingerprint(
        fp.user_agent, fp.screen_res, fp.timezone,
        fp.webgl_renderer, fp.language,
    )

    if student.device_fingerprint_hash is None:
        student.device_fingerprint_hash = computed_hash
        student.device_bound_at = datetime.utcnow()
        db.add(models.DeviceFingerprint(
            student_id=student.id,
            fingerprint_hash=computed_hash,
            user_agent=fp.user_agent,
            screen_res=fp.screen_res,
            timezone=fp.timezone,
            webgl_renderer=fp.webgl_renderer,
            language=fp.language,
            ip_address=client_ip,
        ))
        db.flush()
        log.info("Device bound for student %s", student.enrollment_no)
    elif student.device_fingerprint_hash != computed_hash:
        all_flags.append("FINGERPRINT_MISMATCH")
        _audit(db, "FINGERPRINT_MISMATCH", student.id, lecture.id, client_ip,
               fingerprint=computed_hash,
               detail=f"Expected {student.device_fingerprint_hash[:8]}… got {computed_hash[:8]}…")

    # STEP 5: Anti-proxy
    other_student = db.query(models.Student).filter(
        models.Student.device_fingerprint_hash == computed_hash,
        models.Student.id != student.id,
    ).first()

    if other_student:
        all_flags.append("PROXY_ATTEMPT")
        _audit(db, "PROXY_ATTEMPT", student.id, lecture.id, client_ip,
               fingerprint=computed_hash,
               detail=f"Fingerprint also bound to student {other_student.enrollment_no}")

    # STEP 6-8: Geofence
    wifi_on_campus = sec.is_campus_wifi(payload.wifi_bssid)
    inside, dist_m, geo_flags = sec.check_geofence(
        lat=payload.latitude,
        lon=payload.longitude,
        gps_accuracy=payload.gps_accuracy,
        lecture_radius=lecture.geofence_radius,
        wifi_on_campus=wifi_on_campus,
        altitude=payload.altitude,
        teacher_altitude=lecture.altitude,
    )
    all_flags.extend(geo_flags)

    # STEP 9: IP geolocation
    ip_ok, ip_flags = await sec.check_ip_geolocation(
        client_ip, payload.latitude, payload.longitude
    )
    all_flags.extend(ip_flags)

    # STEP 10: Trust decision
    decision = sec.compute_trust_decision(all_flags)

    if decision == "REJECT":
        for flag in all_flags:
            _audit(db, flag, student.id, lecture.id, client_ip,
                   fingerprint=computed_hash,
                   detail=f"Distance={dist_m:.1f}m, GPS_acc={payload.gps_accuracy}m")
        db.commit()
        raise HTTPException(
            status_code=403,
            detail=f"Attendance rejected: {', '.join(all_flags)}. "
                   f"You are {dist_m:.0f}m away from the classroom (outside allowed range)."
        )

    # STEP 11: Record attendance
    attendance = models.Attendance(
        student_id=student.id,
        lecture_id=lecture.id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        gps_accuracy=payload.gps_accuracy,
        ip_address=client_ip,
        wifi_bssid=payload.wifi_bssid,
        wifi_rssi=payload.wifi_rssi,
        suspicious_flags=",".join(all_flags) if all_flags else None,
        is_approved=(decision == "APPROVE"),
    )
    db.add(attendance)
    db.commit()

    for flag in all_flags:
        _audit(db, flag, student.id, lecture.id, client_ip,
               fingerprint=computed_hash,
               detail=f"Recorded with REVIEW status, dist={dist_m:.1f}m")
    db.commit()

    msg = "Attendance marked successfully."
    if decision == "REVIEW":
        msg += " (Flagged for teacher review)"

    return schemas.AttendanceMarkResponse(
        success=True,
        message=msg,
        distance_m=round(dist_m, 1),
        trust=decision,
        flags=all_flags or None,
    )


# ─────────────────────────────────────────────────────────────
# TEACHER ROUTES
# ─────────────────────────────────────────────────────────────

@app.post("/teacher/lecture", response_model=schemas.LectureOut)
@limiter.limit("30/minute")
def create_lecture(
    request: Request,
    body: schemas.LectureCreate,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    token = secrets.token_urlsafe(32)
    expires = datetime.utcnow() + timedelta(minutes=body.duration_minutes)
    lecture = models.Lecture(
        subject=body.subject,
        teacher_id=teacher["id"],
        token=token,
        expires_at=expires,
        geofence_radius=body.geofence_radius,
    )
    db.add(lecture)
    db.commit()
    db.refresh(lecture)
    return lecture


@app.get("/teacher/lectures/active")
@limiter.limit("60/minute")
def get_active_lectures(
    request: Request,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    now = datetime.utcnow()
    lectures = db.query(models.Lecture).filter(
        models.Lecture.is_active == True,
        models.Lecture.expires_at > now,
        models.Lecture.teacher_id == teacher["id"],
    ).order_by(models.Lecture.created_at.desc()).all()
    active = [
        {
            "id": l.id,
            "subject": l.subject,
            "token": l.token,
            "created_at": l.created_at.isoformat(),
            "expires_at": l.expires_at.isoformat(),
            "geofence_radius": l.geofence_radius,
        }
        for l in lectures
    ]

    upcoming = db.query(models.Lecture).filter(
        models.Lecture.teacher_id == teacher["id"],
        models.Lecture.is_active == False,
        models.Lecture.scheduled_for != None,
        models.Lecture.scheduled_for > now,
    ).order_by(models.Lecture.scheduled_for.asc()).all()

    return {
        "active": active,
        "upcoming": [
            {
                "id": l.id,
                "subject": l.subject,
                "token": l.token,
                "scheduled_for": l.scheduled_for.isoformat() if l.scheduled_for else None,
                "geofence_radius": l.geofence_radius,
            }
            for l in upcoming
        ]
    }
@app.get("/teacher/lectures/recent")
@limiter.limit("60/minute")
def get_recent_lectures(
    request: Request,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    lectures = db.query(models.Lecture).filter(
        models.Lecture.teacher_id == teacher["id"],
    ).order_by(models.Lecture.created_at.desc()).limit(5).all()
    return [
        {
            "id": l.id,
            "subject": l.subject,
            "created_at": l.created_at.isoformat(),
            "expires_at": l.expires_at.isoformat(),
            "is_active": l.is_active,
            "geofence_radius": l.geofence_radius,
        }
        for l in lectures
    ]

@app.post("/teacher/lectures/{lecture_id}/end")
@limiter.limit("30/minute")
def end_lecture(
    request: Request,
    lecture_id: int,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    lecture = db.query(models.Lecture).filter_by(
        id=lecture_id,
        teacher_id=teacher["id"],
    ).first()
    if not lecture:
        raise HTTPException(404, "Lecture not found.")
    lecture.is_active = False
    db.commit()
    return {"message": f"Session for {lecture.subject} ended successfully."}


@app.get("/teacher/dashboard", response_model=schemas.DashboardStats)
@limiter.limit("60/minute")
def dashboard_stats(
    request: Request,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    now = datetime.utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    total_students  = db.query(func.count(models.Student.id)).scalar()
    active_lectures = db.query(func.count(models.Lecture.id)).filter(
        models.Lecture.is_active == True,
        models.Lecture.expires_at > now,
    ).scalar()
    total_subjects  = db.query(func.count(func.distinct(models.Lecture.subject))).scalar()
    risk_count      = _count_at_risk_students(db)
    flagged_today   = db.query(func.count(models.SecurityAuditLog.id)).filter(
        models.SecurityAuditLog.created_at >= today_start
    ).scalar()

    return schemas.DashboardStats(
        total_students=total_students,
        active_lectures=active_lectures,
        total_subjects=total_subjects,
        ai_risk_count=risk_count,
        flagged_today=flagged_today,
    )


@app.get("/teacher/students", response_model=list[schemas.StudentAttendanceSummary])
@limiter.limit("30/minute")
def list_students(
    request: Request,
    subject: str = None,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    query = db.query(models.Student).filter_by(teacher_id=teacher["id"])
    students = query.all()

    result = []
    for s in students:
        att_query = db.query(models.Attendance).filter_by(student_id=s.id)
        if subject:
            att_query = att_query.join(models.Lecture).filter(models.Lecture.subject == subject)
        attendances = att_query.all()

        total = len(attendances)
        attended = sum(1 for a in attendances if a.is_approved)
        percentage = round((attended / total * 100), 1) if total > 0 else 0
        flagged = sum(1 for a in attendances if a.suspicious_flags)
        risk = 'Safe' if percentage >= 75 or total == 0 else 'At Risk'

        result.append({
            "student_id": s.id,
            "name": s.name,
            "enrollment_no": s.enrollment_no,
            "total_classes": total,
            "attended": attended,
            "percentage": percentage,
            "flagged_count": flagged,
            "risk_status": risk,
            "device_bound": s.device_fingerprint_hash is not None,
        })

    return result


@app.post("/teacher/students", response_model=schemas.StudentOut)
@limiter.limit("30/minute")
def add_student(
    request: Request,
    body: schemas.StudentCreate,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    existing = db.query(models.Student).filter_by(enrollment_no=body.enrollment_no).first()
    if existing:
        raise HTTPException(400, "Enrollment number already exists.")
    student = models.Student(
        name=body.name,
        enrollment_no=body.enrollment_no,
        teacher_id=teacher["id"],
    )
    db.add(student)
    db.commit()
    db.refresh(student)
    return student
@app.delete("/teacher/students/{student_id}")
@limiter.limit("20/minute")
def delete_student(
    request: Request,
    student_id: int,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    student = db.query(models.Student).filter_by(id=student_id, teacher_id=teacher["id"]).first()
    if not student:
        raise HTTPException(404, "Student not found or access denied.")
    db.query(models.Attendance).filter_by(student_id=student_id).delete()
    db.query(models.DeviceFingerprint).filter_by(student_id=student_id).delete()
    db.query(models.SecurityAuditLog).filter_by(student_id=student_id).delete()
    db.delete(student)
    db.commit()
    return {"message": f"{student.name} removed successfully."}

@app.post("/teacher/students/{student_id}/reset-device")
@limiter.limit("20/minute")
def reset_device(
    request: Request,
    student_id: int,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    s = db.query(models.Student).filter_by(id=student_id).first()
    if not s:
        raise HTTPException(404, "Student not found.")
    s.device_fingerprint_hash = None
    s.device_bound_at = None
    db.commit()
    _audit(db, "DEVICE_RESET", student_id, None, None,
           detail=f"Reset by teacher {teacher['sub']}")
    db.commit()
    return {"message": f"Device unbound for {s.name}."}


@app.get("/teacher/audit-log")
@limiter.limit("30/minute")
def get_audit_log(
    request: Request,
    limit: int = 100,
    event_type: Optional[str] = None,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    q = db.query(models.SecurityAuditLog).order_by(
        models.SecurityAuditLog.created_at.desc()
    )
    if event_type:
        q = q.filter(models.SecurityAuditLog.event_type == event_type)
    records = q.limit(limit).all()
    return [
        {
            "id": r.id,
            "event_type": r.event_type,
            "student_id": r.student_id,
            "lecture_id": r.lecture_id,
            "ip_address": r.ip_address,
            "detail": r.detail,
            "created_at": r.created_at.isoformat(),
        }
        for r in records
    ]


@app.get("/teacher/export/{subject}")
@limiter.limit("10/minute")
def export_attendance_csv(
    request: Request,
    subject: str,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    lectures = db.query(models.Lecture).filter_by(subject=subject).all()
    lecture_ids = [l.id for l in lectures]

    records = (
        db.query(models.Attendance, models.Student, models.Lecture)
        .join(models.Student, models.Attendance.student_id == models.Student.id)
        .join(models.Lecture, models.Attendance.lecture_id == models.Lecture.id)
        .filter(models.Attendance.lecture_id.in_(lecture_ids))
        .order_by(models.Attendance.marked_at)
        .all()
    )

    output = StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Enrollment No", "Student Name", "Subject",
        "Date", "Time", "GPS Accuracy (m)", "Approved", "Flags"
    ])
    for att, stu, lec in records:
        writer.writerow([
            stu.enrollment_no, stu.name, lec.subject,
            att.marked_at.strftime("%Y-%m-%d"),
            att.marked_at.strftime("%H:%M:%S"),
            att.gps_accuracy or "",
            "Yes" if att.is_approved else "REVIEW",
            att.suspicious_flags or "",
        ])

    output.seek(0)
    filename = f"{subject}_attendance_{datetime.utcnow().strftime('%Y%m%d')}.csv"
    return StreamingResponse(
        output, media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


# ─────────────────────────────────────────────────────────────
# STUDENT PORTAL HTML
# ─────────────────────────────────────────────────────────────

@app.get("/portal/{token}", response_class=HTMLResponse)
def student_portal(token: str, db: Session = Depends(get_db)):
    lecture = db.query(models.Lecture).filter_by(
        token=token, is_active=True
    ).first()
    if not lecture or datetime.utcnow() > lecture.expires_at:
        return HTMLResponse("<h2>This session has expired or does not exist.</h2>", 410)

    remaining = int((lecture.expires_at - datetime.utcnow()).total_seconds())
    return HTMLResponse(content=_student_portal_html(
        token=token,
        subject=lecture.subject,
        remaining_seconds=remaining,
    ))


def _student_portal_html(token: str, subject: str, remaining_seconds: int) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{subject} — Kalsekar Attendance</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700&display=swap" rel="stylesheet">
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    min-height: 100vh;
    background: linear-gradient(135deg, #0f2027, #203a43, #2c5364);
    display: flex; align-items: center; justify-content: center;
    font-family: 'Inter', sans-serif; color: #fff; padding: 20px;
  }}
  .card {{
    background: rgba(255,255,255,0.08);
    backdrop-filter: blur(12px);
    border: 1px solid rgba(255,255,255,0.15);
    border-radius: 20px;
    padding: 36px 32px;
    width: 100%; max-width: 420px;
    box-shadow: 0 25px 50px rgba(0,0,0,0.4);
    animation: fadeIn 0.5s ease;
  }}
  @keyframes fadeIn {{ from {{ opacity:0; transform:translateY(20px) }} to {{ opacity:1; transform:none }} }}
  h1 {{ font-size: 1.4rem; font-weight: 700; margin-bottom: 4px; }}
  .subject {{ color: #7dd3fc; font-size: 1rem; margin-bottom: 24px; }}
  .timer {{ background: rgba(255,255,255,0.06); border-radius: 10px; padding: 10px 16px;
             font-size: 0.85rem; color: #94a3b8; margin-bottom: 20px; }}
  .timer span {{ color: #f87171; font-weight: 700; }}
  input {{
    width: 100%; padding: 14px 16px; background: rgba(255,255,255,0.07);
    border: 1px solid rgba(255,255,255,0.15); border-radius: 10px;
    color: #fff; font-size: 1rem; margin-bottom: 14px; outline: none;
    transition: border 0.2s;
  }}
  input:focus {{ border-color: #38bdf8; }}
  input::placeholder {{ color: rgba(255,255,255,0.35); }}
  button {{
    width: 100%; padding: 15px; background: linear-gradient(135deg, #0ea5e9, #2563eb);
    border: none; border-radius: 10px; color: #fff; font-size: 1rem;
    font-weight: 600; cursor: pointer; transition: opacity 0.2s, transform 0.1s;
  }}
  button:hover {{ opacity: 0.9; transform: translateY(-1px); }}
  button:disabled {{ opacity: 0.5; cursor: not-allowed; transform: none; }}
  .status {{ margin-top: 18px; padding: 14px; border-radius: 10px;
              font-size: 0.9rem; text-align: center; display: none; }}
  .status.success {{ background: rgba(34,197,94,0.2); border: 1px solid #22c55e; color: #86efac; }}
  .status.error   {{ background: rgba(239,68,68,0.2);  border: 1px solid #ef4444; color: #fca5a5; }}
  .status.info    {{ background: rgba(59,130,246,0.2); border: 1px solid #3b82f6; color: #93c5fd; }}
  .signal {{ display: flex; gap: 8px; align-items: center; font-size: 0.8rem;
              color: #94a3b8; margin-bottom: 16px; }}
  .dot {{ width: 8px; height: 8px; border-radius: 50%; background: #f59e0b; }}
  .dot.green {{ background: #22c55e; }} .dot.red {{ background: #ef4444; }}
</style>
</head>
<body>
<div class="card">
  <h1>Mark Attendance</h1>
  <div class="subject">{subject}</div>
  <div class="timer">Session expires in: <span id="countdown">–</span></div>
  <div class="signal">
    <div class="dot" id="gps-dot"></div>
    <span id="gps-status">Acquiring GPS…</span>
  </div>
  <input type="text" id="enrollment" placeholder="Enrollment Number (e.g. KP2024001)" />
  <button id="btn" onclick="submitAttendance()" disabled>Acquiring Location…</button>
  <div class="status" id="status-box"></div>

  <div style="margin-top:24px; border-top:1px solid rgba(255,255,255,0.1); padding-top:20px;">
    <div style="font-size:0.85rem; color:#94a3b8; margin-bottom:12px; text-align:center;">
      Unable to attend? Apply for leave below.
    </div>
    <select id="leave-type" style="width:100%; padding:12px 16px; background:rgba(255,255,255,0.07);
      border:1px solid rgba(255,255,255,0.15); border-radius:10px; color:#fff;
      font-size:0.95rem; margin-bottom:10px; outline:none;">
      <option value="" style="background:#1e293b">Select Leave Type</option>
      <option value="SICK" style="background:#1e293b">Sick Leave (auto-marked present if approved)</option>
      <option value="URGENT" style="background:#1e293b">Urgent Leave</option>
      <option value="WEDDING" style="background:#1e293b">Wedding / Family Event</option>
      <option value="OTHER" style="background:#1e293b">Other</option>
    </select>
    <input type="text" id="leave-reason" placeholder="Reason (optional)" style="margin-bottom:10px;" />
    <button onclick="submitLeave()" style="background:linear-gradient(135deg,#7c3aed,#4f46e5);">
      Apply for Leave
    </button>
    <div class="status" id="leave-status-box"></div>
  </div>
</div>
<script>
let gpsData = null;
const LECTURE_TOKEN = "{token}";
const REMAINING_SECS = {remaining_seconds};

(function countdown() {{
  let secs = REMAINING_SECS;
  const el = document.getElementById('countdown');
  const tick = () => {{
    if (secs <= 0) {{ el.textContent = 'EXPIRED'; return; }}
    const m = String(Math.floor(secs/60)).padStart(2,'0');
    const s = String(secs % 60).padStart(2,'0');
    el.textContent = m + ':' + s;
    secs--;
    setTimeout(tick, 1000);
  }};
  tick();
}})();

async function getWebGLRenderer() {{
  try {{
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return 'no-webgl';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'webgl-no-ext';
  }} catch(e) {{ return 'webgl-error'; }}
}}

async function getFingerprintSignals() {{
  return {{
    user_agent:     navigator.userAgent,
    screen_res:     screen.width + 'x' + screen.height,
    timezone:       Intl.DateTimeFormat().resolvedOptions().timeZone,
    webgl_renderer: await getWebGLRenderer(),
    language:       navigator.language || 'en',
  }};
}}

function getWifiInfo() {{
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return {{ wifi_bssid: null, wifi_rssi: null }};
  return {{ wifi_bssid: conn.bssid || null, wifi_rssi: conn.rssi || null }};
}}

navigator.geolocation.watchPosition(
  (pos) => {{
    gpsData = {{
      latitude:     pos.coords.latitude,
      longitude:    pos.coords.longitude,
      gps_accuracy: pos.coords.accuracy,
      altitude:     pos.coords.altitude,
    }};
    const acc = pos.coords.accuracy;
    document.getElementById('gps-dot').className = 'dot green';
    document.getElementById('gps-status').textContent = `GPS locked · ±${{acc.toFixed(0)}}m accuracy`;
    document.getElementById('btn').disabled = false;
    document.getElementById('btn').textContent = 'Mark Attendance';
  }},
  (err) => {{
    document.getElementById('gps-dot').className = 'dot red';
    document.getElementById('gps-status').textContent = 'GPS unavailable: ' + err.message;
  }},
  {{ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }}
);

async function submitAttendance() {{
  const enrollment = document.getElementById('enrollment').value.trim();
  const btn = document.getElementById('btn');
  if (!enrollment) {{ showStatus('Please enter your enrollment number.', 'error'); return; }}
  if (!gpsData)    {{ showStatus('GPS not ready. Please wait.', 'error'); return; }}
  btn.disabled = true;
  btn.textContent = 'Submitting…';
  showStatus('Verifying location and device…', 'info');
  try {{
    const fingerprint = await getFingerprintSignals();
    const wifi = getWifiInfo();
    const body = {{
      enrollment_no: enrollment,
      lecture_token: LECTURE_TOKEN,
      fingerprint:   fingerprint,
      ...gpsData,
      ...wifi,
    }};
    const res = await fetch('/attend', {{
      method: 'POST',
      headers: {{ 'Content-Type': 'application/json' }},
      body: JSON.stringify(body),
    }});
    const data = await res.json();
    if (res.ok) {{
      showStatus('✅ ' + data.message + (data.distance_m ? ` (You are ${{data.distance_m}}m from campus)` : ''), 'success');
      btn.textContent = 'Attendance Marked ✓';
    }} else {{
      showStatus('❌ ' + (data.detail || 'Error marking attendance.'), 'error');
      btn.disabled = false;
      btn.textContent = 'Retry';
    }}
  }} catch(e) {{
    showStatus('Network error. Please check your connection and retry.', 'error');
    btn.disabled = false;
    btn.textContent = 'Retry';
  }}
}}

function showStatus(msg, type) {{
  const box = document.getElementById('status-box');
  box.textContent = msg;
  box.className = 'status ' + type;
  box.style.display = 'block';
}}

function showLeaveStatus(msg, type) {{
  const box = document.getElementById('leave-status-box');
  box.textContent = msg;
  box.className = 'status ' + type;
  box.style.display = 'block';
}}

async function submitLeave() {{
  const enrollment = document.getElementById('enrollment').value.trim();
  const leaveType  = document.getElementById('leave-type').value;
  const reason     = document.getElementById('leave-reason').value.trim();

  if (!enrollment) {{ showLeaveStatus('Please enter your enrollment number.', 'error'); return; }}
  if (!leaveType)  {{ showLeaveStatus('Please select a leave type.', 'error'); return; }}

  showLeaveStatus('Submitting leave request...', 'info');

  try {{
    const res = await fetch('/leave/apply', {{
      method: 'POST',
      headers: {{ 'Content-Type': 'application/json' }},
      body: JSON.stringify({{
        enrollment_no: enrollment,
        lecture_token: LECTURE_TOKEN,
        leave_type:    leaveType,
        reason:        reason || null,
      }}),
    }});
    const data = await res.json();
    if (res.ok) {{
      showLeaveStatus('Leave request submitted successfully. Your teacher will review it shortly.', 'success');
      document.getElementById('leave-type').value = '';
      document.getElementById('leave-reason').value = '';
    }} else {{
      showLeaveStatus(data.detail || 'Failed to submit leave request.', 'error');
    }}
  }} catch(e) {{
    showLeaveStatus('Network error. Please try again.', 'error');
  }}
}}
</script>
</body>
</html>"""


# ─────────────────────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────────────────────

def _audit(
    db: Session,
    event_type: str,
    student_id: Optional[int],
    lecture_id: Optional[int],
    ip_address: Optional[str],
    fingerprint: Optional[str] = None,
    detail: Optional[str] = None,
):
    try:
        db.add(models.SecurityAuditLog(
            event_type=event_type,
            student_id=student_id,
            lecture_id=lecture_id,
            ip_address=ip_address,
            fingerprint=fingerprint,
            detail=detail,
        ))
    except Exception as e:
        log.error("Audit log write failed: %s", e)


def _count_at_risk_students(db: Session) -> int:
    students = db.query(models.Student).all()
    total_lectures = db.query(func.count(models.Lecture.id)).scalar() or 1
    at_risk = 0
    for s in students:
        attended = db.query(func.count(models.Attendance.id)).filter_by(
            student_id=s.id
        ).scalar()
        if (attended / total_lectures * 100) < 75:
            at_risk += 1
    return at_risk

# ── HOD Routes ─────────────────────────────────────────────────────────────

def require_hod(teacher=Depends(sec.require_teacher), db: Session = Depends(get_db)):
    t = db.query(models.Teacher).filter_by(id=teacher["id"]).first()
    if not t or not t.is_hod:
        raise HTTPException(403, "HOD access required.")
    return teacher

@app.get("/hod/overview")
@limiter.limit("60/minute")
def hod_overview(
    request: Request,
    hod=Depends(require_hod),
    db: Session = Depends(get_db),
):
    teachers = db.query(models.Teacher).filter_by(is_hod=False, is_active=True).all()
    result = []
    for t in teachers:
        students = db.query(models.Student).filter_by(teacher_id=t.id).all()
        sessions = db.query(models.Lecture).filter_by(teacher_id=t.id).count()
        active = db.query(models.Lecture).filter_by(teacher_id=t.id, is_active=True).filter(
            models.Lecture.expires_at > datetime.utcnow()
        ).count()
        result.append({
            "id": t.id,
            "name": t.full_name,
            "username": t.username,
            "student_count": len(students),
            "total_sessions": sessions,
            "active_sessions": active,
        })
    return result

@app.get("/hod/students")
@limiter.limit("60/minute")
def hod_students(
    request: Request,
    teacher_id: int = None,
    hod=Depends(require_hod),
    db: Session = Depends(get_db),
):
    query = db.query(models.Student)
    if teacher_id:
        query = query.filter_by(teacher_id=teacher_id)
    students = query.all()
    result = []
    for s in students:
        attendances = db.query(models.Attendance).filter_by(student_id=s.id).all()
        total = len(attendances)
        attended = sum(1 for a in attendances if a.is_approved)
        percentage = round((attended / total * 100), 1) if total > 0 else 0
        teacher = db.query(models.Teacher).filter_by(id=s.teacher_id).first()
        result.append({
            "student_id": s.id,
            "name": s.name,
            "enrollment_no": s.enrollment_no,
            "teacher_name": teacher.full_name if teacher else "—",
            "total_classes": total,
            "attended": attended,
            "percentage": percentage,
            "risk_status": 'Safe' if percentage >= 75 or total == 0 else 'At Risk',
        })
    return result

@app.get("/hod/sessions")
@limiter.limit("60/minute")
def hod_sessions(
    request: Request,
    hod=Depends(require_hod),
    db: Session = Depends(get_db),
):
    sessions = db.query(models.Lecture).order_by(models.Lecture.created_at.desc()).limit(50).all()
    result = []
    for s in sessions:
        teacher = db.query(models.Teacher).filter_by(id=s.teacher_id).first()
        att_count = db.query(models.Attendance).filter_by(lecture_id=s.id, status='APPROVED').count()
        result.append({
            "id": s.id,
            "subject": s.subject,
            "teacher_name": teacher.full_name if teacher else "—",
            "created_at": s.created_at.isoformat(),
            "expires_at": s.expires_at.isoformat(),
            "is_active": s.is_active,
            "geofence_radius": s.geofence_radius,
            "attendance_count": att_count,
        })
    return result

# ─────────────────────────────────────────────────────────────
# LEAVE MANAGEMENT ROUTES
# ─────────────────────────────────────────────────────────────

@app.post("/leave/apply")
@limiter.limit("10/minute")
async def apply_leave(
    request: Request,
    body: schemas.LeaveRequestCreate,
    db: Session = Depends(get_db),
):
    # Validate student
    student = db.query(models.Student).filter_by(
        enrollment_no=body.enrollment_no
    ).first()
    if not student:
        raise HTTPException(404, "Enrollment number not found.")

    # Validate lecture
    lecture = db.query(models.Lecture).filter_by(
        token=body.lecture_token
    ).first()
    if not lecture:
        raise HTTPException(404, "Lecture session not found.")

    # Check for duplicate leave request
    existing = db.query(models.LeaveRequest).filter_by(
        student_id=student.id,
        lecture_id=lecture.id
    ).first()
    if existing:
        raise HTTPException(409, "Leave request already submitted for this lecture.")

    # Check if attendance already marked
    already_attended = db.query(models.Attendance).filter_by(
        student_id=student.id,
        lecture_id=lecture.id
    ).first()
    if already_attended:
        raise HTTPException(409, "Attendance already marked for this lecture.")

    leave = models.LeaveRequest(
        student_id=student.id,
        lecture_id=lecture.id,
        leave_type=body.leave_type,
        reason=body.reason,
    )
    db.add(leave)
    db.commit()
    db.refresh(leave)

    return {"success": True, "message": "Leave request submitted successfully.", "id": leave.id}


@app.get("/teacher/leave-requests", response_model=list[schemas.LeaveRequestOut])
@limiter.limit("30/minute")
def get_leave_requests(
    request: Request,
    status: str = None,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    query = db.query(models.LeaveRequest).join(models.Student).filter(
        models.Student.teacher_id == teacher["id"]
    )
    if status:
        query = query.filter(models.LeaveRequest.status == status)
    leaves = query.order_by(models.LeaveRequest.created_at.desc()).all()

    result = []
    for l in leaves:
        result.append({
            "id": l.id,
            "student_name": l.student.name,
            "enrollment_no": l.student.enrollment_no,
            "leave_type": l.leave_type,
            "reason": l.reason,
            "status": l.status,
            "auto_present": l.auto_present,
            "created_at": l.created_at,
            "reviewed_at": l.reviewed_at,
            "lecture_subject": l.lecture.subject if l.lecture else None,
        })
    return result


@app.post("/teacher/leave-requests/{leave_id}/review")
@limiter.limit("30/minute")
def review_leave(
    request: Request,
    leave_id: int,
    body: schemas.LeaveReviewAction,
    teacher=Depends(sec.require_teacher),
    db: Session = Depends(get_db),
):
    leave = db.query(models.LeaveRequest).filter_by(id=leave_id).first()
    if not leave:
        raise HTTPException(404, "Leave request not found.")

    # Ensure teacher owns this student
    student = db.query(models.Student).filter_by(id=leave.student_id).first()
    if student.teacher_id != teacher["id"]:
        raise HTTPException(403, "Not authorized to review this request.")

    leave.status = body.action  # APPROVE or REJECT
    leave.reviewed_at = datetime.utcnow()
    leave.reviewed_by = teacher["id"]

    # Auto-mark present only for SICK leaves
    if body.action == "APPROVE" and leave.leave_type == "SICK":
        attendance = models.Attendance(
            student_id=leave.student_id,
            lecture_id=leave.lecture_id,
            latitude=0.0,
            longitude=0.0,
            gps_accuracy=None,
            ip_address="LEAVE_APPROVED",
            suspicious_flags="LEAVE_APPROVED",
            is_approved=True,
        )
        db.add(attendance)
        leave.auto_present = 1

    db.commit()

    msg = "Leave approved." if body.action == "APPROVE" else "Leave rejected."
    if leave.auto_present:
        msg += " Student marked present automatically."
    return {"success": True, "message": msg}
