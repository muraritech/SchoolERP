from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, and_
from typing import List, Optional
from database import get_db
from models import (
    StudentExamMark, Student, Subject, ExamType, AcademicYear,
    ClassSection, ClassName, Section, SubjectClassSection, Class,
    GradeCriteria, StudentExamAttendance, User
)
from auth import get_current_user, require_role
from pydantic import BaseModel

router = APIRouter(prefix="/api/reports", tags=["Reports"])


# ========== Schemas ==========

class AnnualReportLevelRow(BaseModel):
    level_name: str
    exam_names: List[str]
    average_value: Optional[float] = None
    grade: Optional[str] = None
    grade_point: Optional[int] = None
    weightage_pct: int = 0

class AnnualReportStudent(BaseModel):
    student_id: int
    student_name: str
    admission_number: str
    father_name: str
    photo_thumbnail: Optional[str] = None
    photo_data: Optional[str] = None
    class_name: str
    section_name: str
    levels: List[AnnualReportLevelRow]
    total_average: Optional[float] = None
    total_grade: Optional[str] = None
    total_grade_point: Optional[int] = None
    cg: Optional[str] = None
    cgpa: Optional[float] = None
    attendance_working_days: int = 0
    attendance_present_days: int = 0
    attendance_percentage: float = 0.0
    remarks: str = ""

class AnnualReportResponse(BaseModel):
    academic_year: Optional[str] = None
    class_name: str
    section_name: str
    grade_scale: list
    students: List[AnnualReportStudent]

class ExamTypeSummary(BaseModel):
    id: int
    name: str

class AnnualReportConfigResponse(BaseModel):
    exam_types: List[ExamTypeSummary]
    class_sections: list

class LevelConfig(BaseModel):
    level_name: str
    exam_type_ids: List[int]
    weightage_pct: int

class AnnualReportRequest(BaseModel):
    academic_year_id: int
    class_section_id: int
    student_id: Optional[int] = None
    levels: List[LevelConfig]


# ========== Helper ==========

def get_grade_for_percentage(db: Session, percentage: float):
    grade = db.query(GradeCriteria).filter(
        GradeCriteria.is_active == True,
        GradeCriteria.min_percentage <= percentage,
        GradeCriteria.max_percentage >= percentage
    ).order_by(GradeCriteria.display_order).first()
    if grade:
        return {"grade": grade.grade, "grade_point": grade.grade_point or 0}
    return {"grade": "FAIL", "grade_point": 0}


# ========== Endpoints ==========

@router.get("/annual-report/config")
async def get_annual_report_config(
    academic_year_id: int = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get available exam types and class sections for annual report configuration."""
    exam_types = db.query(ExamType).filter(
        ExamType.academic_year_id == academic_year_id,
        ExamType.is_active == True
    ).order_by(ExamType.display_order, ExamType.name).all()

    # Get class sections that have marks for this academic year
    cs_ids = db.query(StudentExamMark.class_section_id).filter(
        StudentExamMark.academic_year_id == academic_year_id
    ).distinct().all()
    cs_ids = [c[0] for c in cs_ids if c[0]]

    class_sections = []
    for cs in db.query(ClassSection).options(
        joinedload(ClassSection.class_name), joinedload(ClassSection.section)
    ).filter(ClassSection.id.in_(cs_ids)).all():
        class_sections.append({
            "id": cs.id,
            "class_name": cs.class_name.name if cs.class_name else "",
            "section_name": cs.section.name if cs.section else "",
            "display": f"{cs.class_name.name if cs.class_name else ''} - {cs.section.name if cs.section else ''}"
        })

    return {
        "exam_types": [{"id": e.id, "name": e.name} for e in exam_types],
        "class_sections": class_sections
    }


@router.get("/annual-report/students")
async def get_students_for_report(
    class_section_id: int = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get students for a given class section."""
    cs = db.query(ClassSection).options(
        joinedload(ClassSection.class_name), joinedload(ClassSection.section)
    ).filter(ClassSection.id == class_section_id).first()
    if not cs:
        raise HTTPException(status_code=404, detail="Class section not found")

    cn = cs.class_name.name if cs.class_name else ""
    sn = cs.section.name if cs.section else ""

    students = db.query(Student).join(Class).filter(
        Class.class_name == cn, Class.section_name == sn, Student.is_active == True
    ).order_by(Student.first_name).all()

    return [
        {"id": s.id, "name": f"{s.first_name} {s.surname or ''}".strip(),
         "admission_number": s.admission_number or ""}
        for s in students
    ]


@router.post("/annual-report/generate")
async def generate_annual_report(
    req: AnnualReportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Generate Annual Report for student(s).
    Levels define test groupings with exam_type_ids and weightage percentages.
    For each level, we average marks across the selected exam types,
    then compute weighted total.
    """
    # Validate
    ay = db.query(AcademicYear).filter(AcademicYear.id == req.academic_year_id).first()
    if not ay:
        raise HTTPException(status_code=404, detail="Academic year not found")

    cs = db.query(ClassSection).options(
        joinedload(ClassSection.class_name), joinedload(ClassSection.section)
    ).filter(ClassSection.id == req.class_section_id).first()
    if not cs:
        raise HTTPException(status_code=404, detail="Class section not found")

    cn = cs.class_name.name if cs.class_name else ""
    sn = cs.section.name if cs.section else ""

    # Get students
    student_query = db.query(Student).join(Class).filter(
        Class.class_name == cn, Class.section_name == sn, Student.is_active == True
    )
    if req.student_id:
        student_query = student_query.filter(Student.id == req.student_id)
    students = student_query.order_by(Student.first_name).all()

    if not students:
        raise HTTPException(status_code=404, detail="No students found")

    student_ids = [s.id for s in students]

    # Get all exam type ids across all levels
    all_exam_ids = []
    for level in req.levels:
        all_exam_ids.extend(level.exam_type_ids)
    all_exam_ids = list(set(all_exam_ids))

    # Get exam type names
    exam_types = {e.id: e.name for e in db.query(ExamType).filter(ExamType.id.in_(all_exam_ids)).all()}

    # Get subjects mapped to this class section
    subject_mappings = db.query(SubjectClassSection).options(
        joinedload(SubjectClassSection.subject)
    ).filter(
        SubjectClassSection.class_section_id == req.class_section_id,
        SubjectClassSection.is_active == True
    ).all()
    subject_ids = [m.subject.id for m in subject_mappings if m.subject and m.subject.is_active]

    # Fetch ALL marks for these students, exams, subjects
    all_marks = db.query(StudentExamMark).filter(
        StudentExamMark.student_id.in_(student_ids),
        StudentExamMark.exam_type_id.in_(all_exam_ids),
        StudentExamMark.class_section_id == req.class_section_id,
        StudentExamMark.academic_year_id == req.academic_year_id,
        StudentExamMark.subject_id.in_(subject_ids)
    ).all()

    # Organize: marks_dict[student_id][exam_type_id] = list of (marks_obtained, max_marks, is_absent)
    marks_dict: dict = {}
    for m in all_marks:
        marks_dict.setdefault(m.student_id, {}).setdefault(m.exam_type_id, []).append(
            (m.marks_obtained, m.max_marks or 50, m.is_absent)
        )

    # Fetch attendance for ALL exam types for the year
    all_att = db.query(StudentExamAttendance).filter(
        StudentExamAttendance.student_id.in_(student_ids),
        StudentExamAttendance.class_section_id == req.class_section_id,
        StudentExamAttendance.academic_year_id == req.academic_year_id
    ).all()

    # Deduplicate attendance by student + month + year (take latest entry)
    att_dict: dict = {}
    for a in all_att:
        key = (a.student_id, a.month, a.year)
        att_dict[key] = a  # last wins

    # Aggregate per student
    att_by_student: dict = {}
    for (sid, month, year), a in att_dict.items():
        att_by_student.setdefault(sid, {"working": 0, "present": 0})
        att_by_student[sid]["working"] += a.total_working_days
        att_by_student[sid]["present"] += a.present_days

    # Grade scale
    grade_criteria = db.query(GradeCriteria).filter(
        GradeCriteria.is_active == True
    ).order_by(GradeCriteria.display_order).all()

    grade_scale = [
        {"grade": g.grade, "range": f"{g.min_percentage} - {g.max_percentage}",
         "points": g.grade_point, "min_pct": g.min_percentage, "max_pct": g.max_percentage}
        for g in grade_criteria
    ]

    # Build report per student
    report_students = []
    for student in students:
        sid = student.id
        student_name = f"{student.first_name} {student.surname or ''}".strip()
        student_marks = marks_dict.get(sid, {})

        levels_data = []
        weighted_sum = 0.0
        total_weight = 0

        for level in req.levels:
            exam_names = [exam_types.get(eid, f"Exam {eid}") for eid in level.exam_type_ids]

            # For each exam in this level, compute percentage, then average across exams
            exam_percentages = []
            for eid in level.exam_type_ids:
                marks_list = student_marks.get(eid, [])
                total_obt = 0.0
                total_max = 0.0
                for (obt, mx, absent) in marks_list:
                    if obt is not None and not absent:
                        total_obt += obt
                        total_max += mx
                    else:
                        total_max += mx
                if total_max > 0:
                    exam_percentages.append((total_obt / total_max) * 100)

            if exam_percentages:
                avg_pct = sum(exam_percentages) / len(exam_percentages)
                gi = get_grade_for_percentage(db, avg_pct)
                # Weighted contribution: (avg %) * (weightage / 100)
                weighted_sum += avg_pct * (level.weightage_pct / 100)
                total_weight += level.weightage_pct

                levels_data.append(AnnualReportLevelRow(
                    level_name=level.level_name,
                    exam_names=exam_names,
                    average_value=round(avg_pct, 1),
                    grade=gi["grade"],
                    grade_point=gi["grade_point"],
                    weightage_pct=level.weightage_pct
                ))
            else:
                levels_data.append(AnnualReportLevelRow(
                    level_name=level.level_name,
                    exam_names=exam_names,
                    average_value=None,
                    grade=None,
                    grade_point=None,
                    weightage_pct=level.weightage_pct
                ))

        # Total weighted percentage
        total_pct = weighted_sum if total_weight > 0 else None
        total_gi = get_grade_for_percentage(db, total_pct) if total_pct is not None else {"grade": None, "grade_point": None}

        # CGPA: average of grade points across levels that have values
        gp_list = [l.grade_point for l in levels_data if l.grade_point is not None]
        cgpa = round(sum(gp_list) / len(gp_list), 1) if gp_list else None

        # Attendance
        att = att_by_student.get(sid, {"working": 0, "present": 0})
        att_pct = round((att["present"] / att["working"]) * 100, 1) if att["working"] > 0 else 0.0

        report_students.append(AnnualReportStudent(
            student_id=sid,
            student_name=student_name,
            admission_number=student.admission_number or "",
            father_name=student.father_guardian_name or "",
            photo_thumbnail=student.photo_thumbnail,
            photo_data=student.photo_data,
            class_name=cn,
            section_name=sn,
            levels=levels_data,
            total_average=round(total_pct, 1) if total_pct is not None else None,
            total_grade=total_gi["grade"],
            total_grade_point=total_gi["grade_point"],
            cg=total_gi["grade"],
            cgpa=cgpa,
            attendance_working_days=att["working"],
            attendance_present_days=att["present"],
            attendance_percentage=att_pct,
            remarks=""
        ))

    return AnnualReportResponse(
        academic_year=ay.name,
        class_name=cn,
        section_name=sn,
        grade_scale=grade_scale,
        students=report_students
    )
