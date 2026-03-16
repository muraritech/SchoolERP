from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_, func
from typing import List, Optional
from datetime import date, datetime, time, timedelta
from database import get_db
from models import Staff, Department, User, StaffClassSection, StaffSubject, ClassSection, Subject, StaffAttendance
from schemas import (
    StaffCreate,
    StaffResponse,
    StaffUpdate,
    StaffAttendanceManualCreate,
    StaffRFIDScanRequest,
    StaffRFIDScanResponse,
    StaffAttendanceMonthlyResponse,
)
from auth import get_current_user, require_role

router = APIRouter(prefix="/api/staff", tags=["Staff"])


def _sync_mappings(db: Session, staff_id: int, class_section_ids: Optional[List[int]], subject_ids: Optional[List[int]]):
    """Replace staff class-section and subject mappings."""
    if class_section_ids is not None:
        db.query(StaffClassSection).filter(StaffClassSection.staff_id == staff_id).delete()
        for cs_id in set(class_section_ids):
            if db.query(ClassSection).filter(ClassSection.id == cs_id).first():
                db.add(StaffClassSection(staff_id=staff_id, class_section_id=cs_id))
    if subject_ids is not None:
        db.query(StaffSubject).filter(StaffSubject.staff_id == staff_id).delete()
        for sub_id in set(subject_ids):
            if db.query(Subject).filter(Subject.id == sub_id).first():
                db.add(StaffSubject(staff_id=staff_id, subject_id=sub_id))


def _staff_to_response(s: Staff) -> dict:
    """Convert Staff ORM object to response dict with department_name and mappings."""
    cs_list = []
    cs_ids = []
    for sc in (s.class_sections or []):
        cs = sc.class_section
        if cs:
            cs_ids.append(cs.id)
            cs_list.append({
                "id": cs.id,
                "class_name": cs.class_name.name if cs.class_name else "",
                "section_name": cs.section.name if cs.section else "",
            })
    sub_list = []
    sub_ids = []
    for ss in (s.subjects or []):
        subj = ss.subject
        if subj:
            sub_ids.append(subj.id)
            sub_list.append({
                "id": subj.id,
                "name": subj.name,
                "code": subj.code,
            })
    data = {
        "id": s.id,
        "rfid": s.rfid,
        "employee_id": s.employee_id,
        "first_name": s.first_name,
        "last_name": s.last_name,
        "father_name": s.father_name,
        "gender": s.gender,
        "date_of_birth": s.date_of_birth,
        "mobile": s.mobile,
        "email": s.email,
        "aadhar_number": s.aadhar_number,
        "address": s.address,
        "qualification": s.qualification,
        "designation": s.designation,
        "department_id": s.department_id,
        "department_name": s.department.name if s.department else None,
        "date_of_joining": s.date_of_joining,
        "salary": s.salary,
        "photo_data": s.photo_data,
        "is_active": s.is_active,
        "class_sections": cs_list,
        "subjects": sub_list,
        "class_section_ids": cs_ids,
        "subject_ids": sub_ids,
        "created_at": s.created_at,
        "updated_at": s.updated_at,
    }
    return data


@router.post("/", response_model=StaffResponse, summary="Add Staff Member")
async def create_staff(
    data: StaffCreate,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    # Validate department if provided
    if data.department_id:
        dept = db.query(Department).filter(Department.id == data.department_id).first()
        if not dept:
            raise HTTPException(status_code=400, detail="Department not found")

    # Check RFID uniqueness
    if data.rfid:
        existing = db.query(Staff).filter(Staff.rfid == data.rfid).first()
        if existing:
            raise HTTPException(status_code=400, detail="RFID already assigned to another staff member")

    # Check employee_id uniqueness
    if data.employee_id:
        existing = db.query(Staff).filter(Staff.employee_id == data.employee_id).first()
        if existing:
            raise HTTPException(status_code=400, detail="Employee ID already exists")

    staff_data = data.model_dump(exclude={"class_section_ids", "subject_ids"})
    staff = Staff(**staff_data)
    db.add(staff)
    db.flush()  # get staff.id

    _sync_mappings(db, staff.id, data.class_section_ids, data.subject_ids)
    db.commit()
    db.refresh(staff)
    return _staff_to_response(staff)


@router.get("/", response_model=List[StaffResponse], summary="List Staff")
async def list_staff(
    department_id: Optional[int] = Query(None, description="Filter by department"),
    search: Optional[str] = Query(None, description="Search by name, RFID, mobile"),
    include_inactive: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Staff)

    if not include_inactive:
        query = query.filter(Staff.is_active == True)

    if department_id:
        query = query.filter(Staff.department_id == department_id)

    if search:
        search_term = f"%{search}%"
        query = query.filter(
            (Staff.first_name.ilike(search_term))
            | (Staff.last_name.ilike(search_term))
            | (Staff.rfid.ilike(search_term))
            | (Staff.mobile.ilike(search_term))
            | (Staff.employee_id.ilike(search_term))
        )

    staff_list = query.order_by(Staff.first_name, Staff.id).all()
    return [_staff_to_response(s) for s in staff_list]


@router.get("/attendance/daily", response_model=dict, summary="Daily Staff Attendance")
async def get_daily_staff_attendance(
    attendance_date: date = Query(default=None, description="Date for attendance (defaults to today)"),
    status_filter: Optional[str] = Query(None, description="Filter by status (present, absent, late, half_day, leave)"),
    search: Optional[str] = Query(None, description="Search by name, RFID, employee ID"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get daily staff attendance with student-like status semantics."""
    if attendance_date is None:
        attendance_date = date.today()

    staff_query = db.query(Staff).filter(Staff.is_active == True)

    if search:
        search_term = f"%{search}%"
        staff_query = staff_query.filter(
            or_(
                Staff.first_name.ilike(search_term),
                Staff.last_name.ilike(search_term),
                Staff.rfid.ilike(search_term),
                Staff.employee_id.ilike(search_term),
                Staff.mobile.ilike(search_term),
            )
        )

    staff_members = staff_query.order_by(Staff.first_name, Staff.id).all()
    staff_ids = [s.id for s in staff_members]

    attendance_logs = db.query(StaffAttendance).filter(
        and_(
            StaffAttendance.attendance_date == attendance_date,
            StaffAttendance.staff_id.in_(staff_ids) if staff_ids else False,
        )
    ).all()
    logs_by_staff = {log.staff_id: log for log in attendance_logs}

    status_counts = db.query(
        StaffAttendance.status,
        func.count(func.distinct(StaffAttendance.staff_id))
    ).filter(
        StaffAttendance.attendance_date == attendance_date,
        StaffAttendance.staff_id.in_(staff_ids) if staff_ids else False,
    ).group_by(StaffAttendance.status).all()

    sc = dict(status_counts)
    total_staff = len(staff_members)
    summary_present = sc.get("present", 0)
    summary_late = sc.get("late", 0)
    summary_absent_marked = sc.get("absent", 0)
    summary_total_marked = summary_present + summary_late + summary_absent_marked
    summary_not_marked = max(0, total_staff - summary_total_marked)
    summary_total_absent = summary_absent_marked + summary_not_marked
    summary_percentage = round((summary_present + summary_late) / total_staff * 100, 1) if total_staff > 0 else 0

    filtered_results = []
    for member in staff_members:
        log = logs_by_staff.get(member.id)
        computed_status = log.status if log else "absent"

        if status_filter:
            if status_filter == "absent":
                if log and log.status != "absent":
                    continue
            elif status_filter == "present":
                if not log or log.status not in ["present", "late"]:
                    continue
            else:
                if not log or log.status != status_filter:
                    continue

        filtered_results.append({
            "staff_id": member.id,
            "staff_name": f"{member.first_name} {member.last_name or ''}".strip(),
            "employee_id": member.employee_id,
            "rfid": member.rfid,
            "department_name": member.department.name if member.department else None,
            "attendance_date": attendance_date,
            "check_in_time": log.check_in_time if log else None,
            "check_out_time": log.check_out_time if log else None,
            "status": computed_status,
            "is_manual_entry": log.is_manual_entry if log else False,
            "remarks": log.remarks if log else None,
            "attendance_id": log.id if log else None,
        })

    filtered_total = len(filtered_results)
    offset = (page - 1) * page_size
    paginated_results = filtered_results[offset:offset + page_size]
    total_pages = (filtered_total + page_size - 1) // page_size if filtered_total > 0 else 1

    return {
        "data": paginated_results,
        "total": filtered_total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "summary": {
            "present": summary_present,
            "absent": summary_total_absent,
            "late": summary_late,
            "not_marked": summary_not_marked,
            "percentage": summary_percentage,
        },
    }

@router.get("/attendance/monthly", response_model=StaffAttendanceMonthlyResponse, summary="Monthly Staff Attendance")
async def get_monthly_staff_attendance(
    month: Optional[str] = Query(None, description="Month in YYYY-MM format (defaults to current month)"),
    status_filter: Optional[str] = Query(None, description="Include staff having at least one day with this status"),
    search: Optional[str] = Query(None, description="Search by name, RFID, employee ID"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get monthly staff attendance grid for fallback/manual review scenarios."""
    today = date.today()
    if month:
        try:
            month_dt = datetime.strptime(month, "%Y-%m")
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid month format. Use YYYY-MM")
    else:
        month_dt = datetime(today.year, today.month, 1)

    month_start = date(month_dt.year, month_dt.month, 1)
    if month_dt.month == 12:
        next_month = date(month_dt.year + 1, 1, 1)
    else:
        next_month = date(month_dt.year, month_dt.month + 1, 1)
    month_end = next_month - timedelta(days=1)
    days_in_month = (month_end - month_start).days + 1

    staff_query = db.query(Staff).filter(Staff.is_active == True)

    if search:
        search_term = f"%{search}%"
        staff_query = staff_query.filter(
            or_(
                Staff.first_name.ilike(search_term),
                Staff.last_name.ilike(search_term),
                Staff.rfid.ilike(search_term),
                Staff.employee_id.ilike(search_term),
                Staff.mobile.ilike(search_term),
            )
        )

    staff_members = staff_query.order_by(Staff.first_name, Staff.id).all()
    staff_ids = [s.id for s in staff_members]

    if not staff_ids:
        return StaffAttendanceMonthlyResponse(
            data=[],
            total=0,
            page=page,
            page_size=page_size,
            total_pages=1,
            summary={
                "present_days": 0,
                "absent_days": 0,
                "late_days": 0,
                "half_day_days": 0,
                "leave_days": 0,
                "not_marked_days": 0,
                "average_attendance": 0,
                "days_in_month": days_in_month,
                "month": month_start.strftime("%Y-%m"),
            },
        )

    logs = db.query(StaffAttendance).filter(
        StaffAttendance.staff_id.in_(staff_ids),
        StaffAttendance.attendance_date >= month_start,
        StaffAttendance.attendance_date <= month_end,
    ).all()

    logs_by_staff_date = {(log.staff_id, log.attendance_date): log for log in logs}

    rows = []
    total_present = total_absent = total_late = total_half_day = total_leave = total_not_marked = 0

    for member in staff_members:
        days = []
        present = absent = late = half_day = leave = not_marked = 0
        salary = float(member.salary or 0)

        for i in range(days_in_month):
            current_date = month_start + timedelta(days=i)
            log = logs_by_staff_date.get((member.id, current_date))
            if log:
                status_val = log.status
                check_in_time = log.check_in_time
                check_out_time = log.check_out_time
                is_manual = bool(log.is_manual_entry)
                remarks = log.remarks
            else:
                status_val = "absent"
                check_in_time = None
                check_out_time = None
                is_manual = False
                remarks = None
                not_marked += 1

            if status_val == "present":
                present += 1
            elif status_val == "late":
                late += 1
            elif status_val == "half_day":
                half_day += 1
            elif status_val == "leave":
                leave += 1
            else:
                absent += 1

            days.append({
                "date": current_date,
                "status": status_val,
                "check_in_time": check_in_time,
                "check_out_time": check_out_time,
                "is_manual_entry": is_manual,
                "remarks": remarks,
                "attendance_id": log.id if log else None,
            })

        attendance_percentage = round((present + late + (half_day * 0.5)) / days_in_month * 100, 1) if days_in_month > 0 else 0

        if status_filter:
            if not any(day["status"] == status_filter for day in days):
                continue

        rows.append({
            "staff_id": member.id,
            "staff_name": f"{member.first_name} {member.last_name or ''}".strip(),
            "employee_id": member.employee_id,
            "department_name": member.department.name if member.department else None,
            "days": days,
            "totals": {
                "present_days": present,
                "absent_days": absent,
                "late_days": late,
                "half_day_days": half_day,
                "leave_days": leave,
                "not_marked_days": not_marked,
                "attendance_percentage": attendance_percentage,
                "salary": salary,
                "deduction": max(absent - 1, 0) * (salary / days_in_month if days_in_month else 0),
                "net_salary": salary - max(absent - 1, 0) * (salary / days_in_month if days_in_month else 0),
            },
        })

        total_present += present
        total_absent += absent
        total_late += late
        total_half_day += half_day
        total_leave += leave
        total_not_marked += not_marked

    filtered_total = len(rows)
    offset = (page - 1) * page_size
    paginated = rows[offset: offset + page_size]
    total_pages = (filtered_total + page_size - 1) // page_size if filtered_total > 0 else 1

    average_attendance = 0
    if filtered_total > 0:
        average_attendance = round(sum(r["totals"]["attendance_percentage"] for r in rows) / filtered_total, 1)

    return {
        "data": paginated,
        "total": filtered_total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "summary": {
            "present_days": total_present,
            "absent_days": total_absent,
            "late_days": total_late,
            "half_day_days": total_half_day,
            "leave_days": total_leave,
            "not_marked_days": total_not_marked,
            "average_attendance": average_attendance,
            "days_in_month": days_in_month,
            "month": month_start.strftime("%Y-%m"),
        },
    }


@router.post("/attendance/manual", response_model=dict, summary="Create/Update Staff Attendance")
async def create_or_update_staff_attendance(
    data: StaffAttendanceManualCreate,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    """Create or update manual attendance for a staff member."""
    staff = db.query(Staff).filter(Staff.id == data.staff_id, Staff.is_active == True).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")

    valid_statuses = {"present", "absent", "late", "half_day", "leave"}
    if data.status not in valid_statuses:
        raise HTTPException(status_code=400, detail="Invalid status")

    def _parse_hhmm(value: Optional[str], field_name: str):
        if not value:
            return None
        try:
            hh, mm = map(int, value.split(":"))
            return datetime(data.attendance_date.year, data.attendance_date.month, data.attendance_date.day, hh, mm)
        except Exception:
            raise HTTPException(status_code=400, detail=f"Invalid {field_name} format. Use HH:MM")

    check_in_dt = _parse_hhmm(data.check_in_time, "check_in_time")
    check_out_dt = _parse_hhmm(data.check_out_time, "check_out_time")

    existing = db.query(StaffAttendance).filter(
        StaffAttendance.staff_id == data.staff_id,
        StaffAttendance.attendance_date == data.attendance_date,
    ).first()

    if existing and not data.update_existing:
        raise HTTPException(status_code=409, detail="Attendance already exists for this staff member on this date")

    if existing:
        existing.status = data.status
        existing.check_in_time = check_in_dt if check_in_dt is not None else existing.check_in_time
        existing.check_out_time = check_out_dt if check_out_dt is not None else existing.check_out_time
        existing.remarks = data.remarks
        existing.is_manual_entry = True
        existing.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(existing)
        return {
            "message": "Staff attendance updated successfully",
            "attendance_id": existing.id,
            "staff_id": data.staff_id,
            "status": existing.status,
        }

    new_log = StaffAttendance(
        staff_id=data.staff_id,
        attendance_date=data.attendance_date,
        check_in_time=check_in_dt,
        check_out_time=check_out_dt,
        status=data.status,
        is_manual_entry=True,
        remarks=data.remarks,
    )
    db.add(new_log)
    db.commit()
    db.refresh(new_log)

    return {
        "message": "Staff attendance created successfully",
        "attendance_id": new_log.id,
        "staff_id": data.staff_id,
        "status": new_log.status,
    }


@router.post("/attendance/scan", response_model=StaffRFIDScanResponse, summary="Process Staff RFID Scan")
async def process_staff_rfid_scan(
    scan_data: StaffRFIDScanRequest,
    db: Session = Depends(get_db),
):
    """Process staff RFID scan for check-in/check-out with late detection."""
    staff = db.query(Staff).filter(Staff.rfid == scan_data.rfid_id, Staff.is_active == True).first()
    if not staff:
        return StaffRFIDScanResponse(success=False, message=f"No active staff found with RFID: {scan_data.rfid_id}")

    scan_time = scan_data.scan_time or datetime.utcnow()
    today = scan_time.date()

    existing_log = db.query(StaffAttendance).filter(
        StaffAttendance.staff_id == staff.id,
        StaffAttendance.attendance_date == today,
    ).first()

    if existing_log:
        if existing_log.check_in_time and not existing_log.check_out_time:
            existing_log.check_out_time = scan_time
            db.commit()
            db.refresh(existing_log)
            return StaffRFIDScanResponse(
                success=True,
                message=f"Check-out recorded for {staff.first_name}",
                staff_id=staff.id,
                staff_name=f"{staff.first_name} {staff.last_name or ''}".strip(),
                attendance_id=existing_log.id,
                status="checked_out",
            )

        return StaffRFIDScanResponse(
            success=True,
            message=f"{staff.first_name} already marked today",
            staff_id=staff.id,
            staff_name=f"{staff.first_name} {staff.last_name or ''}".strip(),
            attendance_id=existing_log.id,
            status=existing_log.status,
        )

    # Late if check-in happens after 09:00
    staff_start_time = time(9, 0, 0)
    status_val = "late" if scan_time.time() > staff_start_time else "present"

    new_log = StaffAttendance(
        staff_id=staff.id,
        attendance_date=today,
        check_in_time=scan_time,
        status=status_val,
        is_manual_entry=False,
    )
    db.add(new_log)
    db.commit()
    db.refresh(new_log)

    return StaffRFIDScanResponse(
        success=True,
        message=f"Attendance marked for {staff.first_name}" + (" (Late)" if status_val == "late" else ""),
        staff_id=staff.id,
        staff_name=f"{staff.first_name} {staff.last_name or ''}".strip(),
        attendance_id=new_log.id,
        status=status_val,
    )


@router.get("/{staff_id}", response_model=StaffResponse, summary="Get Staff Member")
async def get_staff(
    staff_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    staff = db.query(Staff).filter(Staff.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    return _staff_to_response(staff)


@router.put("/{staff_id}", response_model=StaffResponse, summary="Update Staff Member")
async def update_staff(
    staff_id: int,
    data: StaffUpdate,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    staff = db.query(Staff).filter(Staff.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")

    update_data = data.model_dump(exclude_unset=True)

    # Validate department if being updated
    if "department_id" in update_data and update_data["department_id"]:
        dept = db.query(Department).filter(Department.id == update_data["department_id"]).first()
        if not dept:
            raise HTTPException(status_code=400, detail="Department not found")

    # Check RFID uniqueness
    if "rfid" in update_data and update_data["rfid"]:
        existing = db.query(Staff).filter(
            Staff.rfid == update_data["rfid"], Staff.id != staff_id
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="RFID already assigned to another staff member")

    # Check employee_id uniqueness
    if "employee_id" in update_data and update_data["employee_id"]:
        existing = db.query(Staff).filter(
            Staff.employee_id == update_data["employee_id"], Staff.id != staff_id
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="Employee ID already exists")

    # Extract mapping fields before setattr loop
    cs_ids = update_data.pop("class_section_ids", None)
    sub_ids = update_data.pop("subject_ids", None)

    for key, val in update_data.items():
        setattr(staff, key, val)

    _sync_mappings(db, staff_id, cs_ids, sub_ids)
    db.commit()
    db.refresh(staff)
    return _staff_to_response(staff)


@router.delete("/{staff_id}", status_code=204, summary="Delete Staff Member (soft)")
async def delete_staff(
    staff_id: int,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    staff = db.query(Staff).filter(Staff.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    staff.is_active = False
    db.commit()
    return None


@router.delete("/{staff_id}/permanent", status_code=204, summary="Permanently Delete Staff")
async def permanent_delete_staff(
    staff_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    staff = db.query(Staff).filter(Staff.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    db.delete(staff)
    db.commit()
    return None
