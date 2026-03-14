from sqlalchemy import func, and_
from sqlalchemy.orm import Session
from models import Attendance, AttendanceStatusEnum
from schemas import AttendanceDashboard
from datetime import date

class AttendanceService:
    """Service for attendance management."""
    
    @staticmethod
    def get_attendance_dashboard(attendance_date: date, db: Session) -> AttendanceDashboard:
        """
        Get attendance dashboard for a specific date.
        Shows: total present, absent, on leave, and attendance percentage.
        """
        records = db.query(Attendance).filter(
            Attendance.attendance_date == attendance_date
        ).all()
        
        present_count = sum(1 for r in records if r.status == AttendanceStatusEnum.PRESENT)
        absent_count = sum(1 for r in records if r.status == AttendanceStatusEnum.ABSENT)
        leave_count = sum(1 for r in records if r.status == AttendanceStatusEnum.LEAVE)
        
        total_students = len(records)
        attendance_percentage = (present_count / total_students * 100) if total_students > 0 else 0
        
        return AttendanceDashboard(
            attendance_date=attendance_date,
            total_students=total_students,
            present=present_count,
            absent=absent_count,
            leave=leave_count,
            attendance_percentage=round(attendance_percentage, 2)
        )