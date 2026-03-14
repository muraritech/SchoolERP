from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, case, literal
from typing import Optional
from datetime import date, datetime, timedelta
from database import get_db
from models import (
    Student, Class, User, Role, AcademicYear, ClassSection, ClassName, Section,
    AttendanceLog, Subject, ExamType, StudentExamMark, SubjectClassSection,
    FeePayment, FeeStructure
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

    # ==================== COMBINED STUDENT STATS (single query) ====================
    student_stats = db.query(
        func.count(Student.id).label("total"),
        func.sum(case((Student.gender.ilike("male"), 1), else_=0)).label("male"),
        func.sum(case((Student.gender.ilike("female"), 1), else_=0)).label("female"),
        func.sum(case(
            (and_(
                func.month(Student.created_at) == today.month,
                func.year(Student.created_at) == today.year
            ), 1),
            else_=0
        )).label("new_this_month"),
    ).filter(Student.is_active == True).first()

    total_students = student_stats.total or 0
    male_students = student_stats.male or 0
    female_students = student_stats.female or 0
    new_admissions_this_month = student_stats.new_this_month or 0

    # ==================== COMBINED ACADEMIC STATS (single query) ====================
    academic_stats = db.query(
        func.sum(case((literal(1) == 1, 1), else_=0)).label("dummy")  # placeholder
    ).first()

    # These are cheap count queries - run them together conceptually
    total_classes = db.query(func.count(ClassName.id)).filter(ClassName.is_active == True).scalar() or 0
    total_sections = db.query(func.count(Section.id)).filter(Section.is_active == True).scalar() or 0
    total_class_sections = db.query(func.count(ClassSection.id)).filter(ClassSection.is_active == True).scalar() or 0
    total_subjects = db.query(func.count(Subject.id)).filter(Subject.is_active == True).scalar() or 0
    total_exams = db.query(func.count(ExamType.id)).filter(ExamType.is_active == True).scalar() or 0

    # ==================== STAFF STATS (single query) ====================
    teacher_role = db.query(Role.id).filter(Role.name == "teacher").first()
    staff_stats = db.query(
        func.count(User.id).label("total_users"),
        func.sum(case(
            (and_(User.role_id == teacher_role[0], User.is_active == True), 1) if teacher_role else (literal(False), 1),
            else_=0
        )).label("teachers"),
    ).filter(User.is_active == True).first()

    total_users = staff_stats.total_users or 0
    total_teachers = staff_stats.teachers or 0

    # ==================== ATTENDANCE TODAY (aggregate - NO .all()) ====================
    attendance_agg = db.query(
        func.sum(case((AttendanceLog.status == "present", 1), else_=0)).label("present"),
        func.sum(case((AttendanceLog.status == "absent", 1), else_=0)).label("absent"),
        func.sum(case((AttendanceLog.status == "late", 1), else_=0)).label("late"),
        func.count(func.distinct(AttendanceLog.student_id)).label("marked_count"),
    ).filter(
        AttendanceLog.attendance_date == today
    ).first()

    present_today = attendance_agg.present or 0
    absent_today = attendance_agg.absent or 0
    late_today = attendance_agg.late or 0
    marked_count = attendance_agg.marked_count or 0
    not_marked_today = max(0, total_students - marked_count)

    attendance_percentage = round(
        (present_today / total_students * 100) if total_students > 0 else 0, 1
    )

    # ==================== ATTENDANCE TREND (Last 7 days - single aggregate query) ====================
    seven_days_ago = today - timedelta(days=6)
    weekly_attendance = db.query(
        AttendanceLog.attendance_date,
        func.sum(case((AttendanceLog.status == "present", 1), else_=0)).label("present"),
        func.sum(case((AttendanceLog.status == "absent", 1), else_=0)).label("absent"),
        func.sum(case((AttendanceLog.status == "late", 1), else_=0)).label("late"),
        func.count(AttendanceLog.id).label("total")
    ).filter(
        AttendanceLog.attendance_date >= seven_days_ago,
        AttendanceLog.attendance_date <= today
    ).group_by(AttendanceLog.attendance_date).order_by(AttendanceLog.attendance_date).all()

    attendance_trend = [
        {
            "date": record.attendance_date.isoformat(),
            "day": record.attendance_date.strftime("%a"),
            "present": record.present,
            "absent": record.absent,
            "late": record.late,
            "total": record.total
        }
        for record in weekly_attendance
    ]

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
    recent_students = db.query(
        Student.id, Student.first_name, Student.surname,
        Student.admission_number, Student.created_at
    ).filter(Student.is_active == True).order_by(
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

    # ==================== FEE STATS ====================
    fee_collected_today = 0
    fee_collected_year = 0
    fee_total_expected = 0
    try:
        # Collected today
        fee_collected_today = db.query(func.coalesce(func.sum(FeePayment.amount_paid), 0)).filter(
            FeePayment.status == "completed",
            FeePayment.payment_date >= datetime.combine(today, datetime.min.time()),
            FeePayment.payment_date < datetime.combine(today + timedelta(days=1), datetime.min.time()),
        ).scalar() or 0

        # Collected this academic year
        if current_academic_year:
            fee_collected_year = db.query(func.coalesce(func.sum(FeePayment.amount_paid), 0)).filter(
                FeePayment.status == "completed",
                FeePayment.academic_year_id == current_academic_year.id,
            ).scalar() or 0

            # Total expected
            structures = db.query(FeeStructure).filter(
                FeeStructure.academic_year_id == current_academic_year.id,
                FeeStructure.is_active == True,
            ).all()
            for s in structures:
                cn = db.query(ClassName.name).filter(ClassName.id == s.class_name_id).scalar()
                if cn:
                    sc = db.query(func.count(Student.id)).join(
                        Class, Student.class_id == Class.id
                    ).filter(
                        Student.is_active == True,
                        Class.class_name.ilike(f"%{cn}%")
                    ).scalar() or 0
                    fee_total_expected += s.amount * sc
    except Exception:
        pass  # Fail silently for dashboard

    fee_pending = max(0, fee_total_expected - fee_collected_year)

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
            "collected_today": float(fee_collected_today),
            "collected_this_year": float(fee_collected_year),
            "pending_this_year": float(fee_pending),
            "total_expected": float(fee_total_expected)
        },
        "charts": {
            "class_wise_students": class_wise_students,
            "gender_distribution": gender_distribution
        },
        "recent_students": recent_student_list,
        "generated_at": datetime.utcnow().isoformat()
    }
