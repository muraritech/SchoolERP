from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, and_, case
from database import get_db
from models import AttendanceLog, AttendanceDevice, Student, Class, User, SMSConfig, SMSLog, SMSTemplate
from schemas import (
    AttendanceLogCreate, AttendanceLogUpdate, AttendanceLogResponse,
    RFIDScanRequest, RFIDScanResponse, DailyAttendanceReport,
    StudentAttendanceSummary
)
from auth import get_current_user, require_role
from typing import List, Optional
from datetime import datetime, date, time, timedelta
import httpx

router = APIRouter(prefix="/api/attendance", tags=["Attendance Management"])


def build_attendance_response(log: AttendanceLog) -> dict:
    """Build attendance log response with related data."""
    return {
        "id": log.id,
        "student_id": log.student_id,
        "student_name": f"{log.student.first_name} {log.student.surname or ''}" if log.student else None,
        "admission_number": log.student.admission_number if log.student else None,
        "class_name": log.student.class_info.class_name if log.student and log.student.class_info else None,
        "section_name": log.student.class_info.section_name if log.student and log.student.class_info else None,
        "device_id": log.device_id,
        "device_name": log.device.device_name if log.device else None,
        "rfid_scanned": log.rfid_scanned,
        "attendance_date": log.attendance_date,
        "check_in_time": log.check_in_time,
        "check_out_time": log.check_out_time,
        "status": log.status,
        "is_manual_entry": log.is_manual_entry,
        "remarks": log.remarks,
        "created_at": log.created_at
    }


@router.post("/scan", response_model=RFIDScanResponse)
async def process_rfid_scan(
    scan_data: RFIDScanRequest,
    db: Session = Depends(get_db)
):
    """
    Process an RFID scan event from a device.
    This endpoint is called when a student swipes their RFID card.
    """
    # Verify device exists and is connected
    device = db.query(AttendanceDevice).filter(AttendanceDevice.id == scan_data.device_id).first()
    if not device:
        return RFIDScanResponse(
            success=False,
            message="Device not found"
        )
    
    if device.status != "connected":
        return RFIDScanResponse(
            success=False,
            message="Device is not connected"
        )
    
    # Find student by RFID
    student = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(Student.rfid_id == scan_data.rfid_id).first()
    
    if not student:
        return RFIDScanResponse(
            success=False,
            message=f"No student found with RFID: {scan_data.rfid_id}"
        )
    
    # Check if already marked attendance for today
    scan_time = scan_data.scan_time or datetime.utcnow()
    today = scan_time.date()
    
    existing_log = db.query(AttendanceLog).filter(
        AttendanceLog.student_id == student.id,
        AttendanceLog.attendance_date == today
    ).first()
    
    if existing_log:
        # Update check-out time if already checked in
        if existing_log.check_in_time and not existing_log.check_out_time:
            existing_log.check_out_time = scan_time
            db.commit()
            return RFIDScanResponse(
                success=True,
                message=f"Check-out recorded for {student.first_name}",
                student_id=student.id,
                student_name=f"{student.first_name} {student.surname or ''}",
                attendance_id=existing_log.id,
                status="checked_out"
            )
        else:
            return RFIDScanResponse(
                success=True,
                message=f"{student.first_name} already marked present today",
                student_id=student.id,
                student_name=f"{student.first_name} {student.surname or ''}",
                attendance_id=existing_log.id,
                status=existing_log.status
            )
    
    # Determine if late (after 9:00 AM school time)
    school_start_time = time(9, 0, 0)  # 9:00 AM
    check_in_time_only = scan_time.time()
    status_val = "late" if check_in_time_only > school_start_time else "present"
    
    # Create new attendance log
    new_log = AttendanceLog(
        student_id=student.id,
        device_id=device.id,
        rfid_scanned=scan_data.rfid_id,
        attendance_date=today,
        check_in_time=scan_time,
        status=status_val,
        is_manual_entry=False
    )
    
    db.add(new_log)
    db.commit()
    db.refresh(new_log)
    
    return RFIDScanResponse(
        success=True,
        message=f"Attendance marked for {student.first_name}" + (" (Late)" if status_val == "late" else ""),
        student_id=student.id,
        student_name=f"{student.first_name} {student.surname or ''}",
        attendance_id=new_log.id,
        status=status_val
    )


@router.post("/manual", response_model=dict)
async def create_manual_attendance(
    attendance_data: AttendanceLogCreate,
    current_user: User = Depends(require_role(["super_admin", "admin", "teacher"])),
    db: Session = Depends(get_db)
):
    """Create manual attendance entry."""
    # Verify student exists
    student = db.query(Student).filter(Student.id == attendance_data.student_id).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student not found"
        )
    
    # Check for existing entry
    existing = db.query(AttendanceLog).filter(
        AttendanceLog.student_id == attendance_data.student_id,
        AttendanceLog.attendance_date == attendance_data.attendance_date
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Attendance already exists for this date"
        )
    
    log = AttendanceLog(
        student_id=attendance_data.student_id,
        device_id=attendance_data.device_id,
        rfid_scanned=attendance_data.rfid_scanned,
        attendance_date=attendance_data.attendance_date,
        check_in_time=attendance_data.check_in_time or datetime.utcnow(),
        status=attendance_data.status,
        is_manual_entry=True,
        remarks=attendance_data.remarks
    )
    
    db.add(log)
    db.commit()
    db.refresh(log)
    
    return build_attendance_response(log)


@router.get("/daily", response_model=dict)
async def get_daily_attendance(
    attendance_date: date = Query(default=None, description="Date for attendance (defaults to today)"),
    class_name: Optional[str] = Query(None, description="Filter by class name"),
    section_name: Optional[str] = Query(None, description="Filter by section name"),
    status_filter: Optional[str] = Query(None, description="Filter by status (present, absent, late)"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get daily attendance report with pagination."""
    if attendance_date is None:
        attendance_date = date.today()
    
    # Get all students with optional filters
    students_query = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(Student.is_active == True)
    
    if class_name:
        students_query = students_query.join(Class).filter(Class.class_name == class_name)
        if section_name:
            students_query = students_query.filter(Class.section_name == section_name)
    
    # Get total count before pagination
    total_students = students_query.count()
    
    # ===== Compute summary across ALL students (before pagination) =====
    all_student_ids = [r[0] for r in students_query.with_entities(Student.id).all()]
    
    if all_student_ids:
        day_status_counts = db.query(
            AttendanceLog.status,
            func.count(func.distinct(AttendanceLog.student_id))
        ).filter(
            AttendanceLog.attendance_date == attendance_date,
            AttendanceLog.student_id.in_(all_student_ids)
        ).group_by(AttendanceLog.status).all()
    else:
        day_status_counts = []
    
    sc = dict(day_status_counts)
    summary_present = sc.get("present", 0)
    summary_late = sc.get("late", 0)
    summary_absent_marked = sc.get("absent", 0)
    summary_total_marked = summary_present + summary_late + summary_absent_marked
    summary_not_marked = max(0, total_students - summary_total_marked)
    summary_total_absent = summary_absent_marked + summary_not_marked
    summary_percentage = round((summary_present + summary_late) / total_students * 100, 1) if total_students > 0 else 0
    
    # ===== Apply pagination =====
    students_query = students_query.order_by(Student.first_name)
    offset = (page - 1) * page_size
    students = students_query.offset(offset).limit(page_size).all()
    
    # Get attendance logs for the date
    student_ids = [s.id for s in students]
    logs_query = db.query(AttendanceLog).options(
        joinedload(AttendanceLog.device)
    ).filter(
        AttendanceLog.attendance_date == attendance_date,
        AttendanceLog.student_id.in_(student_ids) if student_ids else False
    )
    
    attendance_logs = logs_query.all()
    attendance_by_student = {log.student_id: log for log in attendance_logs}
    
    results = []
    for student in students:
        log = attendance_by_student.get(student.id)
        
        student_status = log.status if log else "absent"
        
        if status_filter:
            if status_filter == "absent" and log and log.status != "absent":
                continue
            elif status_filter != "absent" and not log:
                continue
            elif status_filter != "absent" and log and log.status != status_filter:
                continue
        
        results.append({
            "student_id": student.id,
            "student_name": f"{student.first_name} {student.surname or ''}".strip(),
            "admission_number": student.admission_number,
            "rfid_id": student.rfid_id,
            "class_name": student.class_info.class_name if student.class_info else None,
            "section_name": student.class_info.section_name if student.class_info else None,
            "parent_phone": student.mobile_number,
            "attendance_date": attendance_date,
            "check_in_time": log.check_in_time if log else None,
            "check_out_time": log.check_out_time if log else None,
            "status": student_status,
            "device_name": log.device.device_name if log and log.device else None,
            "is_manual_entry": log.is_manual_entry if log else False,
            "attendance_id": log.id if log else None
        })
    
    total_pages = (total_students + page_size - 1) // page_size
    
    return {
        "data": results,
        "total": total_students,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "summary": {
            "present": summary_present,
            "absent": summary_total_absent,
            "late": summary_late,
            "not_marked": summary_not_marked,
            "percentage": summary_percentage
        }
    }


@router.get("/report", response_model=List[StudentAttendanceSummary])
async def get_attendance_report(
    from_date: date = Query(..., description="Start date"),
    to_date: date = Query(..., description="End date"),
    class_name: Optional[str] = Query(None, description="Filter by class name"),
    section_name: Optional[str] = Query(None, description="Filter by section name"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get attendance report for a date range."""
    # Cap end date at today so future days are not counted as absent
    today = date.today()
    effective_end = min(to_date, today)
    
    # Calculate total working days up to today
    if effective_end >= from_date:
        total_days = (effective_end - from_date).days + 1
        working_days = sum(1 for d in range(total_days) 
                          if (from_date + timedelta(days=d)).weekday() < 6)  # Mon-Sat
    else:
        working_days = 0
    
    # Get students
    students_query = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(Student.is_active == True)
    
    if class_name:
        students_query = students_query.join(Class).filter(Class.class_name == class_name)
        if section_name:
            students_query = students_query.filter(Class.section_name == section_name)
    
    students = students_query.all()
    
    results = []
    for student in students:
        # Get attendance counts
        attendance_counts = db.query(
            AttendanceLog.status,
            func.count(AttendanceLog.id)
        ).filter(
            AttendanceLog.student_id == student.id,
            AttendanceLog.attendance_date >= from_date,
            AttendanceLog.attendance_date <= to_date
        ).group_by(AttendanceLog.status).all()
        
        counts_dict = {status: count for status, count in attendance_counts}
        present_days = counts_dict.get("present", 0) + counts_dict.get("late", 0)
        late_days = counts_dict.get("late", 0)
        explicit_absent = counts_dict.get("absent", 0)
        absent_days = max(working_days - present_days, explicit_absent)
        
        percentage = (present_days / working_days * 100) if working_days > 0 else 0
        
        results.append(StudentAttendanceSummary(
            student_id=student.id,
            student_name=f"{student.first_name} {student.surname or ''}".strip(),
            admission_number=student.admission_number,
            class_name=student.class_info.class_name if student.class_info else None,
            section_name=student.class_info.section_name if student.class_info else None,
            total_days=working_days,
            present_days=present_days,
            absent_days=absent_days,
            late_days=late_days,
            attendance_percentage=round(percentage, 2)
        ))
    
    return results


@router.put("/{attendance_id}", response_model=dict)
async def update_attendance(
    attendance_id: int,
    update_data: AttendanceLogUpdate,
    current_user: User = Depends(require_role(["super_admin", "admin", "teacher"])),
    db: Session = Depends(get_db)
):
    """Update an attendance record."""
    log = db.query(AttendanceLog).filter(AttendanceLog.id == attendance_id).first()
    if not log:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance record not found"
        )
    
    update_dict = update_data.model_dump(exclude_unset=True)
    for field, value in update_dict.items():
        setattr(log, field, value)
    
    log.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(log)
    
    # Reload relationships
    db.refresh(log)
    log = db.query(AttendanceLog).options(
        joinedload(AttendanceLog.student).joinedload(Student.class_info),
        joinedload(AttendanceLog.device)
    ).filter(AttendanceLog.id == attendance_id).first()
    
    return build_attendance_response(log)


@router.delete("/{attendance_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_attendance(
    attendance_id: int,
    current_user: User = Depends(require_role(["super_admin", "admin"])),
    db: Session = Depends(get_db)
):
    """Delete an attendance record."""
    log = db.query(AttendanceLog).filter(AttendanceLog.id == attendance_id).first()
    if not log:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance record not found"
        )
    
    db.delete(log)
    db.commit()


@router.post("/mark-bulk-absent", response_model=dict)
async def mark_bulk_absent(
    attendance_date: date = Query(default=None, description="Date to mark absent"),
    class_name: Optional[str] = Query(None, description="Class name"),
    section_name: Optional[str] = Query(None, description="Section name"),
    send_sms: bool = Query(default=False, description="Send SMS to parents of absent students"),
    current_user: User = Depends(require_role(["super_admin", "admin", "teacher"])),
    db: Session = Depends(get_db)
):
    """
    Mark all students without attendance as absent for a given date.
    Optionally send SMS notifications to parents.
    """
    if attendance_date is None:
        attendance_date = date.today()
    
    # Get all active students
    students_query = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(Student.is_active == True)
    
    if class_name:
        students_query = students_query.join(Class).filter(Class.class_name == class_name)
        if section_name:
            students_query = students_query.filter(Class.section_name == section_name)
    
    students = students_query.all()
    
    # Get students who already have attendance
    existing_logs = db.query(AttendanceLog.student_id).filter(
        AttendanceLog.attendance_date == attendance_date
    ).all()
    existing_student_ids = {log[0] for log in existing_logs}
    
    # Mark absent for students without attendance
    absent_count = 0
    sms_count = 0
    absent_students = []
    
    for student in students:
        if student.id not in existing_student_ids:
            absent_log = AttendanceLog(
                student_id=student.id,
                attendance_date=attendance_date,
                status="absent",
                is_manual_entry=True,
                remarks="Auto-marked absent"
            )
            db.add(absent_log)
            absent_count += 1
            absent_students.append(student)
    
    db.commit()
    
    # Send SMS if requested
    if send_sms and absent_students:
        sms_count = await send_absence_sms(absent_students, attendance_date, db)
    
    return {
        "message": f"Marked {absent_count} students as absent",
        "absent_count": absent_count,
        "sms_sent": sms_count,
        "date": attendance_date
    }


async def send_absence_sms(students: List[Student], attendance_date: date, db: Session) -> int:
    """Send SMS to parents of absent students."""
    # Get default SMS config
    config = db.query(SMSConfig).filter(
        SMSConfig.is_active == True,
        SMSConfig.is_default == True
    ).first()
    
    if not config:
        return 0
    
    # Get absence template
    template = db.query(SMSTemplate).filter(
        SMSTemplate.template_type == "attendance_absent",
        SMSTemplate.is_active == True
    ).first()
    
    if not template:
        default_message = "Dear Parent, your ward {student_name} was absent from school on {date}. Please contact the school for more details."
    else:
        default_message = template.message_template
    
    sms_count = 0
    for student in students:
        phone = student.mobile_number
        if not phone:
            continue
        
        # Format message
        message = default_message.format(
            student_name=f"{student.first_name} {student.surname or ''}".strip(),
            date=attendance_date.strftime("%d-%m-%Y"),
            admission_number=student.admission_number
        )
        
        # Create SMS log entry
        sms_log = SMSLog(
            config_id=config.id,
            student_id=student.id,
            phone_number=phone,
            message=message,
            message_type="attendance_absent",
            status="pending"
        )
        db.add(sms_log)
        
        # Try to send SMS (implement actual SMS sending logic based on provider)
        try:
            success = await send_sms_via_provider(config, phone, message)
            if success:
                sms_log.status = "sent"
                sms_log.sent_at = datetime.utcnow()
                sms_count += 1
            else:
                sms_log.status = "failed"
        except Exception as e:
            sms_log.status = "failed"
            sms_log.provider_response = str(e)
    
    db.commit()
    return sms_count


async def send_sms_via_provider(config: SMSConfig, phone: str, message: str) -> bool:
    """
    Send SMS via configured provider.
    This is a generic implementation - customize based on your SMS provider.
    """
    try:
        # Example for generic HTTP API
        if config.base_url:
            async with httpx.AsyncClient() as client:
                # Generic API format - customize per provider
                params = {
                    "apikey": config.api_key,
                    "sender": config.sender_id,
                    "numbers": phone,
                    "message": message
                }
                response = await client.get(config.base_url, params=params, timeout=30.0)
                return response.status_code == 200
        return False
    except Exception:
        return False


@router.get("/live", response_model=List[dict])
async def get_live_attendance(
    limit: int = Query(default=20, description="Number of recent entries"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get live/recent attendance entries for today."""
    today = date.today()
    
    logs = db.query(AttendanceLog).options(
        joinedload(AttendanceLog.student).joinedload(Student.class_info),
        joinedload(AttendanceLog.device)
    ).filter(
        AttendanceLog.attendance_date == today
    ).order_by(AttendanceLog.created_at.desc()).limit(limit).all()
    
    return [build_attendance_response(log) for log in logs]


@router.get("/summary/weekly", response_model=dict)
async def get_weekly_attendance_summary(
    week_start_date: date = Query(..., description="Monday of the week"),
    class_name: Optional[str] = Query(None, description="Filter by class name"),
    section_name: Optional[str] = Query(None, description="Filter by section name"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get weekly attendance summary (Monday to Saturday) with pagination."""
    week_end_date = week_start_date + timedelta(days=5)  # Saturday
    
    # Cap end date at today so future days are not counted as absent
    today = date.today()
    effective_end = min(week_end_date, today)
    
    # Get students
    students_query = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(Student.is_active == True)
    
    if class_name:
        students_query = students_query.join(Class).filter(Class.class_name == class_name)
        if section_name:
            students_query = students_query.filter(Class.section_name == section_name)
    
    # Get total count
    total_students = students_query.count()
    
    # Calculate working days only up to today (Mon-Sat)
    if effective_end >= week_start_date:
        working_days = sum(1 for d in range((effective_end - week_start_date).days + 1)
                          if (week_start_date + timedelta(days=d)).weekday() < 6)
    else:
        working_days = 0
    
    # ===== Compute summary across ALL students (before pagination) =====
    all_student_ids = [r[0] for r in students_query.with_entities(Student.id).all()]
    
    if all_student_ids:
        agg = db.query(
            func.sum(case((AttendanceLog.status == "present", 1), else_=0)).label('present'),
            func.sum(case((AttendanceLog.status == "late", 1), else_=0)).label('late'),
            func.sum(case((AttendanceLog.status == "absent", 1), else_=0)).label('absent'),
            func.count(AttendanceLog.id).label('total_records')
        ).filter(
            AttendanceLog.student_id.in_(all_student_ids),
            AttendanceLog.attendance_date >= week_start_date,
            AttendanceLog.attendance_date <= effective_end
        ).first()
        s_present = int(agg.present or 0)
        s_late = int(agg.late or 0)
        s_absent_logged = int(agg.absent or 0)
        s_total_records = int(agg.total_records or 0)
    else:
        s_present = s_late = s_absent_logged = s_total_records = 0
    
    # Compute average daily student counts for the summary cards
    if working_days > 0:
        avg_present = round((s_present + s_late) / working_days)
        avg_late = round(s_late / working_days)
        avg_absent = total_students - avg_present
        s_percentage = round((s_present + s_late) / (working_days * total_students) * 100, 1) if total_students > 0 else 0
    else:
        avg_present = avg_late = avg_absent = 0
        s_percentage = 0
    
    # ===== Apply pagination =====
    students_query = students_query.order_by(Student.first_name)
    offset = (page - 1) * page_size
    students = students_query.offset(offset).limit(page_size).all()
    
    results = []
    for student in students:
        # Get attendance counts
        attendance_counts = db.query(
            AttendanceLog.status,
            func.count(AttendanceLog.id)
        ).filter(
            AttendanceLog.student_id == student.id,
            AttendanceLog.attendance_date >= week_start_date,
            AttendanceLog.attendance_date <= effective_end
        ).group_by(AttendanceLog.status).all()
        
        counts_dict = {status: count for status, count in attendance_counts}
        present_days = counts_dict.get("present", 0) + counts_dict.get("late", 0)
        late_days = counts_dict.get("late", 0)
        total_logged = sum(counts_dict.values())
        not_marked_days = max(0, working_days - total_logged)
        absent_days = counts_dict.get("absent", 0) + not_marked_days
        
        percentage = (present_days / working_days * 100) if working_days > 0 else 0
        
        results.append({
            "student_id": student.id,
            "student_name": f"{student.first_name} {student.surname or ''}".strip(),
            "admission_number": student.admission_number,
            "class_name": student.class_info.class_name if student.class_info else None,
            "section_name": student.class_info.section_name if student.class_info else None,
            "total_days": working_days,
            "present_days": present_days,
            "absent_days": absent_days,
            "late_days": late_days,
            "attendance_percentage": round(percentage, 2),
            "week_start": week_start_date,
            "week_end": week_end_date
        })
    
    total_pages = (total_students + page_size - 1) // page_size
    
    return {
        "data": results,
        "total": total_students,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "summary": {
            "total_students": total_students,
            "working_days": working_days,
            "present": avg_present,
            "absent": avg_absent,
            "late": avg_late,
            "percentage": s_percentage
        }
    }


@router.get("/summary/monthly", response_model=dict)
async def get_monthly_attendance_summary(
    year: int = Query(..., description="Year"),
    month: int = Query(..., description="Month (1-12)"),
    class_name: Optional[str] = Query(None, description="Filter by class name"),
    section_name: Optional[str] = Query(None, description="Filter by section name"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get monthly attendance summary with pagination."""
    from calendar import monthrange
    
    month_start = date(year, month, 1)
    _, last_day = monthrange(year, month)
    month_end = date(year, month, last_day)
    
    # Cap end date at today so future days are not counted as absent
    today = date.today()
    effective_end = min(month_end, today)
    
    # Calculate working days only up to today (exclude Sundays)
    if effective_end >= month_start:
        days_elapsed = (effective_end - month_start).days + 1
        working_days = sum(1 for d in range(days_elapsed) if (month_start + timedelta(days=d)).weekday() < 6)
    else:
        working_days = 0
    
    # Get students
    students_query = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(Student.is_active == True)
    
    if class_name:
        students_query = students_query.join(Class).filter(Class.class_name == class_name)
        if section_name:
            students_query = students_query.filter(Class.section_name == section_name)
    
    # Get total count
    total_students = students_query.count()
    
    # ===== Compute summary across ALL students (before pagination) =====
    all_student_ids = [r[0] for r in students_query.with_entities(Student.id).all()]
    
    if all_student_ids:
        agg = db.query(
            func.sum(case((AttendanceLog.status == "present", 1), else_=0)).label('present'),
            func.sum(case((AttendanceLog.status == "late", 1), else_=0)).label('late'),
            func.sum(case((AttendanceLog.status == "absent", 1), else_=0)).label('absent'),
            func.count(AttendanceLog.id).label('total_records')
        ).filter(
            AttendanceLog.student_id.in_(all_student_ids),
            AttendanceLog.attendance_date >= month_start,
            AttendanceLog.attendance_date <= effective_end
        ).first()
        s_present = int(agg.present or 0)
        s_late = int(agg.late or 0)
        s_absent_logged = int(agg.absent or 0)
        s_total_records = int(agg.total_records or 0)
    else:
        s_present = s_late = s_absent_logged = s_total_records = 0
    
    # Compute average daily student counts for the summary cards
    if working_days > 0:
        avg_present = round((s_present + s_late) / working_days)
        avg_late = round(s_late / working_days)
        avg_absent = total_students - avg_present
        s_percentage = round((s_present + s_late) / (working_days * total_students) * 100, 1) if total_students > 0 else 0
    else:
        avg_present = avg_late = avg_absent = 0
        s_percentage = 0
    
    # ===== Apply pagination =====
    students_query = students_query.order_by(Student.first_name)
    offset = (page - 1) * page_size
    students = students_query.offset(offset).limit(page_size).all()
    
    results = []
    for student in students:
        attendance_counts = db.query(
            AttendanceLog.status,
            func.count(AttendanceLog.id)
        ).filter(
            AttendanceLog.student_id == student.id,
            AttendanceLog.attendance_date >= month_start,
            AttendanceLog.attendance_date <= effective_end
        ).group_by(AttendanceLog.status).all()
        
        counts_dict = {status: count for status, count in attendance_counts}
        present_days = counts_dict.get("present", 0) + counts_dict.get("late", 0)
        late_days = counts_dict.get("late", 0)
        total_logged = sum(counts_dict.values())
        not_marked_days = max(0, working_days - total_logged)
        absent_days = counts_dict.get("absent", 0) + not_marked_days
        
        percentage = (present_days / working_days * 100) if working_days > 0 else 0
        
        results.append({
            "student_id": student.id,
            "student_name": f"{student.first_name} {student.surname or ''}".strip(),
            "admission_number": student.admission_number,
            "class_name": student.class_info.class_name if student.class_info else None,
            "section_name": student.class_info.section_name if student.class_info else None,
            "total_days": working_days,
            "present_days": present_days,
            "absent_days": absent_days,
            "late_days": late_days,
            "attendance_percentage": round(percentage, 2),
            "month": month,
            "year": year,
            "month_name": month_start.strftime("%B")
        })
    
    total_pages = (total_students + page_size - 1) // page_size
    
    return {
        "data": results,
        "total": total_students,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "summary": {
            "total_students": total_students,
            "working_days": working_days,
            "present": avg_present,
            "absent": avg_absent,
            "late": avg_late,
            "percentage": s_percentage
        }
    }


@router.get("/summary/yearly", response_model=dict)
async def get_yearly_attendance_summary(
    year: int = Query(..., description="Academic year"),
    class_name: Optional[str] = Query(None, description="Filter by class name"),
    section_name: Optional[str] = Query(None, description="Filter by section name"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get yearly attendance summary with pagination."""
    from calendar import monthrange
    
    year_start = date(year, 1, 1)
    year_end = date(year, 12, 31)
    
    # Cap end date at today so future days are not counted as absent
    today = date.today()
    effective_end = min(year_end, today)
    
    # Calculate working days only up to today (exclude Sundays)
    if effective_end >= year_start:
        working_days = sum(1 for d in range((effective_end - year_start).days + 1) 
                           if (year_start + timedelta(days=d)).weekday() < 6)
    else:
        working_days = 0
    
    # Get students
    students_query = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(Student.is_active == True)
    
    if class_name:
        students_query = students_query.join(Class).filter(Class.class_name == class_name)
        if section_name:
            students_query = students_query.filter(Class.section_name == section_name)
    
    # Get total count
    total_students = students_query.count()
    
    # ===== Compute summary across ALL students (before pagination) =====
    all_student_ids = [r[0] for r in students_query.with_entities(Student.id).all()]
    
    if all_student_ids:
        agg = db.query(
            func.sum(case((AttendanceLog.status == "present", 1), else_=0)).label('present'),
            func.sum(case((AttendanceLog.status == "late", 1), else_=0)).label('late'),
            func.sum(case((AttendanceLog.status == "absent", 1), else_=0)).label('absent'),
            func.count(AttendanceLog.id).label('total_records')
        ).filter(
            AttendanceLog.student_id.in_(all_student_ids),
            AttendanceLog.attendance_date >= year_start,
            AttendanceLog.attendance_date <= effective_end
        ).first()
        s_present = int(agg.present or 0)
        s_late = int(agg.late or 0)
        s_absent_logged = int(agg.absent or 0)
        s_total_records = int(agg.total_records or 0)
    else:
        s_present = s_late = s_absent_logged = s_total_records = 0
    
    # Compute average daily student counts for the summary cards
    if working_days > 0:
        avg_present = round((s_present + s_late) / working_days)
        avg_late = round(s_late / working_days)
        avg_absent = total_students - avg_present
        s_percentage = round((s_present + s_late) / (working_days * total_students) * 100, 1) if total_students > 0 else 0
    else:
        avg_present = avg_late = avg_absent = 0
        s_percentage = 0
    
    # ===== Apply pagination =====
    students_query = students_query.order_by(Student.first_name)
    offset = (page - 1) * page_size
    students = students_query.offset(offset).limit(page_size).all()
    
    results = []
    for student in students:
        attendance_counts = db.query(
            AttendanceLog.status,
            func.count(AttendanceLog.id)
        ).filter(
            AttendanceLog.student_id == student.id,
            AttendanceLog.attendance_date >= year_start,
            AttendanceLog.attendance_date <= effective_end
        ).group_by(AttendanceLog.status).all()
        
        counts_dict = {status: count for status, count in attendance_counts}
        present_days = counts_dict.get("present", 0) + counts_dict.get("late", 0)
        late_days = counts_dict.get("late", 0)
        total_logged = sum(counts_dict.values())
        not_marked_days = max(0, working_days - total_logged)
        absent_days = counts_dict.get("absent", 0) + not_marked_days
        
        percentage = (present_days / working_days * 100) if working_days > 0 else 0
        
        results.append({
            "student_id": student.id,
            "student_name": f"{student.first_name} {student.surname or ''}".strip(),
            "admission_number": student.admission_number,
            "class_name": student.class_info.class_name if student.class_info else None,
            "section_name": student.class_info.section_name if student.class_info else None,
            "total_days": working_days,
            "present_days": present_days,
            "absent_days": absent_days,
            "late_days": late_days,
            "attendance_percentage": round(percentage, 2),
            "year": year
        })
    
    total_pages = (total_students + page_size - 1) // page_size
    
    return {
        "data": results,
        "total": total_students,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "summary": {
            "total_students": total_students,
            "working_days": working_days,
            "present": avg_present,
            "absent": avg_absent,
            "late": avg_late,
            "percentage": s_percentage
        }
    }


@router.get("/summary/overall", response_model=dict)
async def get_overall_attendance_summary(
    class_name: Optional[str] = Query(None, description="Filter by class name"),
    section_name: Optional[str] = Query(None, description="Filter by section name"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get overall attendance percentage for all students with pagination."""
    # Get students
    students_query = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(Student.is_active == True)
    
    if class_name:
        students_query = students_query.join(Class).filter(Class.class_name == class_name)
        if section_name:
            students_query = students_query.filter(Class.section_name == section_name)
    
    # Get total count
    total_students = students_query.count()
    
    # ===== Compute summary across ALL students (before pagination) =====
    all_student_ids = [r[0] for r in students_query.with_entities(Student.id).all()]
    
    if all_student_ids:
        agg = db.query(
            func.sum(case((AttendanceLog.status.in_(["present", "late"]), 1), else_=0)).label('present'),
            func.sum(case((AttendanceLog.status == "late", 1), else_=0)).label('late'),
            func.sum(case((AttendanceLog.status == "absent", 1), else_=0)).label('absent'),
            func.count(AttendanceLog.id).label('total_records'),
            func.count(func.distinct(AttendanceLog.attendance_date)).label('total_days')
        ).filter(
            AttendanceLog.student_id.in_(all_student_ids)
        ).first()
        s_present = int(agg.present or 0)
        s_late = int(agg.late or 0)
        s_absent_logged = int(agg.absent or 0)
        s_total_records = int(agg.total_records or 0)
        s_total_days = int(agg.total_days or 0)
    else:
        s_present = s_late = s_absent_logged = s_total_records = s_total_days = 0
    
    # Compute average daily student counts for the summary cards
    if s_total_days > 0 and total_students > 0:
        avg_present = round(s_present / s_total_days)
        avg_late = round(s_late / s_total_days)
        avg_absent = total_students - avg_present
        s_percentage = round(s_present / s_total_records * 100, 1) if s_total_records > 0 else 0
    else:
        avg_present = avg_late = avg_absent = 0
        s_percentage = 0
    
    # ===== Apply pagination =====
    students_query = students_query.order_by(Student.first_name)
    offset = (page - 1) * page_size
    students = students_query.offset(offset).limit(page_size).all()
    
    results = []
    for student in students:
        # Get attendance stats in a single query
        stats = db.query(
            func.count(AttendanceLog.id).label('total'),
            func.sum(case((AttendanceLog.status.in_(["present", "late"]), 1), else_=0)).label('present'),
            func.sum(case((AttendanceLog.status == "late", 1), else_=0)).label('late'),
            func.sum(case((AttendanceLog.status == "absent", 1), else_=0)).label('absent'),
            func.min(AttendanceLog.attendance_date).label('first_date'),
            func.max(AttendanceLog.attendance_date).label('last_date')
        ).filter(
            AttendanceLog.student_id == student.id
        ).first()
        
        total_logs = stats.total or 0
        present_logs = int(stats.present or 0)
        late_logs = int(stats.late or 0)
        absent_logged = int(stats.absent or 0)
        first_attendance = stats.first_date
        last_attendance = stats.last_date
        
        # Calculate working days between first and last attendance
        if first_attendance and last_attendance:
            today = date.today()
            effective_last = min(last_attendance, today)
            working_days = sum(1 for d in range((effective_last - first_attendance).days + 1)
                              if (first_attendance + timedelta(days=d)).weekday() < 6)
        else:
            working_days = 0
        
        not_marked_days = max(0, working_days - total_logs)
        absent_days = absent_logged + not_marked_days
        percentage = (present_logs / working_days * 100) if working_days > 0 else 0
        
        results.append({
            "student_id": student.id,
            "student_name": f"{student.first_name} {student.surname or ''}".strip(),
            "admission_number": student.admission_number,
            "class_name": student.class_info.class_name if student.class_info else None,
            "section_name": student.class_info.section_name if student.class_info else None,
            "total_days": working_days,
            "present_days": present_logs,
            "absent_days": absent_days,
            "late_days": late_logs,
            "attendance_percentage": round(percentage, 2),
            "first_attendance": first_attendance,
            "last_attendance": last_attendance
        })
    
    total_pages = (total_students + page_size - 1) // page_size
    
    return {
        "data": results,
        "total": total_students,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "summary": {
            "total_students": total_students,
            "present": avg_present,
            "absent": avg_absent,
            "late": avg_late,
            "percentage": s_percentage
        }
    }


@router.get("/student/{student_id}/history", response_model=dict)
async def get_student_attendance_history(
    student_id: int,
    year: int = Query(None, description="Filter by year"),
    month: int = Query(None, description="Filter by month"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get detailed attendance history for a specific student."""
    student = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(Student.id == student_id).first()
    
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Build date filters
    logs_query = db.query(AttendanceLog).filter(
        AttendanceLog.student_id == student_id
    )
    
    if year:
        if month:
            from calendar import monthrange
            start_date = date(year, month, 1)
            _, last_day = monthrange(year, month)
            end_date = date(year, month, last_day)
        else:
            start_date = date(year, 1, 1)
            end_date = date(year, 12, 31)
        
        logs_query = logs_query.filter(
            AttendanceLog.attendance_date >= start_date,
            AttendanceLog.attendance_date <= end_date
        )
    
    logs = logs_query.order_by(AttendanceLog.attendance_date.desc()).all()
    
    # Calculate summary
    total_present = sum(1 for log in logs if log.status in ["present", "late"])
    total_late = sum(1 for log in logs if log.status == "late")
    total_absent = sum(1 for log in logs if log.status == "absent")
    total_days = len(logs)
    
    percentage = (total_present / total_days * 100) if total_days > 0 else 0
    
    return {
        "student": {
            "id": student.id,
            "name": f"{student.first_name} {student.surname or ''}".strip(),
            "admission_number": student.admission_number,
            "class_name": student.class_info.class_name if student.class_info else None,
            "section_name": student.class_info.section_name if student.class_info else None,
            "rfid_id": student.rfid_id,
            "mobile_number": student.mobile_number
        },
        "summary": {
            "total_days": total_days,
            "present_days": total_present,
            "absent_days": total_absent,
            "late_days": total_late,
            "attendance_percentage": round(percentage, 2)
        },
        "history": [
            {
                "date": log.attendance_date,
                "status": log.status,
                "check_in_time": log.check_in_time,
                "check_out_time": log.check_out_time,
                "is_manual": log.is_manual_entry,
                "remarks": log.remarks
            }
            for log in logs
        ]
    }
