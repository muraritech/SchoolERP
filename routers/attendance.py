from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, and_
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


@router.get("/daily", response_model=List[dict])
async def get_daily_attendance(
    attendance_date: date = Query(default=None, description="Date for attendance (defaults to today)"),
    class_name: Optional[str] = Query(None, description="Filter by class name"),
    section_name: Optional[str] = Query(None, description="Filter by section name"),
    status_filter: Optional[str] = Query(None, description="Filter by status (present, absent, late)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get daily attendance report."""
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
    
    students = students_query.all()
    
    # Get attendance logs for the date
    logs_query = db.query(AttendanceLog).options(
        joinedload(AttendanceLog.student).joinedload(Student.class_info),
        joinedload(AttendanceLog.device)
    ).filter(AttendanceLog.attendance_date == attendance_date)
    
    if status_filter:
        logs_query = logs_query.filter(AttendanceLog.status == status_filter)
    
    attendance_logs = logs_query.all()
    attendance_by_student = {log.student_id: log for log in attendance_logs}
    
    results = []
    for student in students:
        log = attendance_by_student.get(student.id)
        
        if status_filter:
            # Only include if matches filter (for absent, include those without logs)
            if status_filter == "absent" and log:
                continue
            elif status_filter != "absent" and not log:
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
            "status": log.status if log else "absent",
            "device_name": log.device.device_name if log and log.device else None,
            "is_manual_entry": log.is_manual_entry if log else False,
            "attendance_id": log.id if log else None
        })
    
    return results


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
    # Calculate total working days
    total_days = (to_date - from_date).days + 1
    # Exclude weekends (simple implementation)
    working_days = sum(1 for d in range(total_days) 
                      if (from_date + timedelta(days=d)).weekday() < 6)  # Mon-Sat
    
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
        absent_days = working_days - present_days
        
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
