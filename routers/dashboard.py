from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, case
from typing import Optional
from datetime import date, datetime, timedelta
from database import get_db
from models import (
    Student, Class, User, Role, AcademicYear, ClassSection, ClassName, Section,
    AttendanceLog, Subject, ExamType, StudentExamMark, SubjectClassSection
)
from auth import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/stats", summary="Get Dashboard Statistics")
async def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get comprehensive dashboard statistics including:
    - Student counts (total, active, by gender)
    - Class/section counts
    - Attendance stats for today
    - Academic year info
    - Recent activity
    """
    today = date.today()

    # ==================== STUDENT STATS ====================
    total_students = db.query(func.count(Student.id)).filter(Student.is_active == True).scalar() or 0
    
    male_students = db.query(func.count(Student.id)).filter(
        Student.is_active == True,
        Student.gender.ilike("male")
    ).scalar() or 0
    
    female_students = db.query(func.count(Student.id)).filter(
        Student.is_active == True,
        Student.gender.ilike("female")
    ).scalar() or 0

    new_admissions_this_month = db.query(func.count(Student.id)).filter(
        Student.is_active == True,
        func.month(Student.created_at) == today.month,
        func.year(Student.created_at) == today.year
    ).scalar() or 0

    # ==================== STAFF STATS ====================
    # Teachers (role_id for teacher)
    teacher_role = db.query(Role).filter(Role.name == "teacher").first()
    total_teachers = 0
    if teacher_role:
        total_teachers = db.query(func.count(User.id)).filter(
            User.role_id == teacher_role.id,
            User.is_active == True
        ).scalar() or 0

    total_users = db.query(func.count(User.id)).filter(User.is_active == True).scalar() or 0

    # ==================== CLASS STATS ====================
    total_classes = db.query(func.count(ClassName.id)).filter(ClassName.is_active == True).scalar() or 0
    total_sections = db.query(func.count(Section.id)).filter(Section.is_active == True).scalar() or 0
    total_class_sections = db.query(func.count(ClassSection.id)).filter(ClassSection.is_active == True).scalar() or 0
    total_subjects = db.query(func.count(Subject.id)).filter(Subject.is_active == True).scalar() or 0

    # ==================== ATTENDANCE TODAY ====================
    attendance_today = db.query(AttendanceLog).filter(
        AttendanceLog.attendance_date == today
    ).all()

    present_today = sum(1 for a in attendance_today if a.status == "present")
    absent_today = sum(1 for a in attendance_today if a.status == "absent")
    late_today = sum(1 for a in attendance_today if a.status == "late")
    
    # Students not yet marked
    marked_student_ids = {a.student_id for a in attendance_today}
    not_marked_today = total_students - len(marked_student_ids)

    attendance_percentage = round(
        (present_today / total_students * 100) if total_students > 0 else 0, 1
    )

    # ==================== ATTENDANCE TREND (Last 7 days) ====================
    seven_days_ago = today - timedelta(days=6)
    weekly_attendance = db.query(
        AttendanceLog.attendance_date,
        func.count(case((AttendanceLog.status == "present", 1))).label("present"),
        func.count(case((AttendanceLog.status == "absent", 1))).label("absent"),
        func.count(case((AttendanceLog.status == "late", 1))).label("late"),
        func.count(AttendanceLog.id).label("total")
    ).filter(
        AttendanceLog.attendance_date >= seven_days_ago,
        AttendanceLog.attendance_date <= today
    ).group_by(AttendanceLog.attendance_date).order_by(AttendanceLog.attendance_date).all()

    attendance_trend = []
    for record in weekly_attendance:
        attendance_trend.append({
            "date": record.attendance_date.isoformat(),
            "day": record.attendance_date.strftime("%a"),
            "present": record.present,
            "absent": record.absent,
            "late": record.late,
            "total": record.total
        })

    # ==================== ACADEMIC YEAR ====================
    current_academic_year = db.query(AcademicYear).filter(AcademicYear.is_current == True).first()
    academic_year_info = None
    if current_academic_year:
        academic_year_info = {
            "id": current_academic_year.id,
            "name": current_academic_year.name,
            "start_date": current_academic_year.start_date.isoformat() if current_academic_year.start_date else None,
            "end_date": current_academic_year.end_date.isoformat() if current_academic_year.end_date else None
        }

    # ==================== EXAM STATS ====================
    total_exams = db.query(func.count(ExamType.id)).filter(ExamType.is_active == True).scalar() or 0

    # ==================== CLASS-WISE STUDENT DISTRIBUTION ====================
    class_distribution = db.query(
        Class.class_name,
        func.count(Student.id).label("count")
    ).join(Student, Student.class_id == Class.id).filter(
        Student.is_active == True
    ).group_by(Class.class_name).order_by(Class.class_name).all()

    class_wise_students = [
        {"class_name": row.class_name, "count": row.count}
        for row in class_distribution
    ]

    # ==================== GENDER DISTRIBUTION ====================
    gender_distribution = [
        {"label": "Male", "value": male_students, "color": "#4F46E5"},
        {"label": "Female", "value": female_students, "color": "#EC4899"},
        {"label": "Other", "value": max(0, total_students - male_students - female_students), "color": "#F59E0B"}
    ]

    # ==================== RECENT STUDENTS ====================
    recent_students = db.query(Student).filter(Student.is_active == True).order_by(
        Student.created_at.desc()
    ).limit(5).all()

    recent_student_list = [
        {
            "id": s.id,
            "name": f"{s.first_name} {s.surname or ''}".strip(),
            "admission_number": s.admission_number,
            "created_at": s.created_at.isoformat() if s.created_at else None
        }
        for s in recent_students
    ]

    return {
        "students": {
            "total": total_students,
            "male": male_students,
            "female": female_students,
            "new_this_month": new_admissions_this_month
        },
        "staff": {
            "teachers": total_teachers,
            "total_users": total_users
        },
        "academics": {
            "classes": total_classes,
            "sections": total_sections,
            "class_sections": total_class_sections,
            "subjects": total_subjects,
            "exams": total_exams,
            "academic_year": academic_year_info
        },
        "attendance": {
            "today": {
                "present": present_today,
                "absent": absent_today,
                "late": late_today,
                "not_marked": not_marked_today,
                "total_students": total_students,
                "percentage": attendance_percentage
            },
            "trend": attendance_trend
        },
        "fees": {
            "collected_today": 0,
            "collected_this_year": 0,
            "pending_this_year": 0,
            "total_expected": 0
        },
        "charts": {
            "class_wise_students": class_wise_students,
            "gender_distribution": gender_distribution
        },
        "recent_students": recent_student_list,
        "generated_at": datetime.utcnow().isoformat()
    }
