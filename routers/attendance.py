from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import Attendance, User
from schemas import AttendanceCreate, AttendanceResponse, AttendanceUpdate, AttendanceDashboard
from auth import get_current_user, require_role
from services.attendance_service import AttendanceService
from datetime import date

router = APIRouter(prefix="/api/attendance", tags=["Attendance Management"])

@router.post("/", response_model=AttendanceResponse, summary="Mark Attendance")
async def mark_attendance(
    attendance_data: AttendanceCreate,
    current_user: User = Depends(require_role("teacher", "admin", "super_admin")),
    db: Session = Depends(get_db)
):
    """Mark student attendance (Teacher/Admin/Super Admin only)."""
    new_attendance = Attendance(**attendance_data.model_dump())
    db.add(new_attendance)
    db.commit()
    db.refresh(new_attendance)
    return new_attendance

@router.get("/", response_model=list[AttendanceResponse], summary="List Attendance")
async def list_attendance(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get list of all attendance records."""
    attendance = db.query(Attendance).all()
    return attendance

@router.get("/dashboard/daily", response_model=AttendanceDashboard, summary="Attendance Dashboard")
async def get_attendance_dashboard(
    attendance_date: date,
    current_user: User = Depends(require_role("super_admin", "admin", "teacher")),
    db: Session = Depends(get_db)
):
    """
    Get attendance dashboard for a specific date.
    Shows: present, absent, on leave, and attendance percentage.
    """
    return AttendanceService.get_attendance_dashboard(attendance_date, db)

@router.get("/{attendance_id}", response_model=AttendanceResponse, summary="Get Attendance Record")
async def get_attendance(
    attendance_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get attendance record by ID."""
    attendance = db.query(Attendance).filter(Attendance.id == attendance_id).first()
    if not attendance:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance record not found"
        )
    return attendance

@router.put("/{attendance_id}", response_model=AttendanceResponse, summary="Update Attendance")
async def update_attendance(
    attendance_id: int,
    attendance_data: AttendanceUpdate,
    current_user: User = Depends(require_role("teacher", "admin", "super_admin")),
    db: Session = Depends(get_db)
):
    """Update attendance record (Teacher/Admin/Super Admin only)."""
    attendance = db.query(Attendance).filter(Attendance.id == attendance_id).first()
    if not attendance:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance record not found"
        )
    
    update_data = attendance_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(attendance, field, value)
    
    db.commit()
    db.refresh(attendance)
    return attendance