from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import and_
from typing import List, Optional
from database import get_db
from models import (
    StudentExamMark, Student, Subject, ExamType, AcademicYear, 
    ClassSection, ClassName, Section, SubjectClassSection, Class,
    ExaminationSchedule, ExaminationScheduleClassSection, ExaminationScheduleSubject
)
from schemas import (
    MarksEntryRequest, MarksEntryGridResponse, SubjectColumnInfo, 
    StudentWithMarks, StudentMarkEntry, SubjectMarkEntry
)
from auth import get_current_user, require_role, User

router = APIRouter(prefix="/api/marks-entry", tags=["Marks Entry"])


@router.get("/grid", response_model=MarksEntryGridResponse, summary="Get Marks Entry Grid")
async def get_marks_entry_grid(
    exam_type_id: int,
    class_section_id: int,
    academic_year_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get the marks entry grid for a specific exam, class section, and academic year.
    Returns subjects mapped to the class section and students with their marks.
    """
    # Get exam type
    exam_type = db.query(ExamType).filter(ExamType.id == exam_type_id).first()
    if not exam_type:
        raise HTTPException(status_code=404, detail="Exam type not found")
    
    # Get class section
    class_section = db.query(ClassSection).options(
        joinedload(ClassSection.class_name),
        joinedload(ClassSection.section)
    ).filter(ClassSection.id == class_section_id).first()
    if not class_section:
        raise HTTPException(status_code=404, detail="Class section not found")
    
    # Get academic year info
    academic_year = None
    academic_year_name = None
    if academic_year_id:
        academic_year = db.query(AcademicYear).filter(AcademicYear.id == academic_year_id).first()
        if academic_year:
            academic_year_name = academic_year.name
    
    # Get subjects - first check if there's an examination schedule with subjects defined
    subjects = []
    
    # Find examination schedule for this exam type and class section
    exam_schedule_query = db.query(ExaminationSchedule).join(
        ExaminationScheduleClassSection,
        ExaminationSchedule.id == ExaminationScheduleClassSection.examination_schedule_id
    ).filter(
        ExaminationSchedule.exam_type_id == exam_type_id,
        ExaminationScheduleClassSection.class_section_id == class_section_id,
        ExaminationSchedule.is_active == True
    )
    if academic_year_id:
        exam_schedule_query = exam_schedule_query.filter(
            ExaminationSchedule.academic_year_id == academic_year_id
        )
    exam_schedule = exam_schedule_query.order_by(
        ExaminationSchedule.from_date.desc(),
        ExaminationSchedule.created_at.desc()
    ).first()
    
    if exam_schedule:
        # Get subjects from examination schedule, ordered by display_order
        schedule_subjects = db.query(ExaminationScheduleSubject).options(
            joinedload(ExaminationScheduleSubject.subject)
        ).filter(
            ExaminationScheduleSubject.examination_schedule_id == exam_schedule.id
        ).order_by(ExaminationScheduleSubject.display_order).all()
        
        for ess in schedule_subjects:
            if ess.subject and ess.subject.is_active:
                subjects.append(SubjectColumnInfo(
                    subject_id=ess.subject.id,
                    subject_name=ess.subject.name,
                    max_marks=ess.max_marks,
                    min_marks=18
                ))
    
    # If no subjects from schedule, fall back to class section subject mappings
    if not subjects:
        subject_mappings = db.query(SubjectClassSection).options(
            joinedload(SubjectClassSection.subject)
        ).filter(
            SubjectClassSection.class_section_id == class_section_id,
            SubjectClassSection.is_active == True
        ).all()
        
        for mapping in subject_mappings:
            if mapping.subject and mapping.subject.is_active:
                subjects.append(SubjectColumnInfo(
                    subject_id=mapping.subject.id,
                    subject_name=mapping.subject.name,
                    max_marks=50,
                    min_marks=18
                ))
    
    # Get students in this class section
    # Match by class_name and section_name from Class table
    class_name = class_section.class_name.name if class_section.class_name else ""
    section_name = class_section.section.name if class_section.section else ""
    
    students_query = db.query(Student).join(Class).filter(
        Class.class_name == class_name,
        Class.section_name == section_name,
        Student.is_active == True
    ).order_by(Student.first_name).all()
    
    # Get existing marks for these students
    student_ids = [s.id for s in students_query]
    subject_ids = [s.subject_id for s in subjects]
    
    existing_marks = {}
    if student_ids and subject_ids:
        marks_query = db.query(StudentExamMark).filter(
            StudentExamMark.student_id.in_(student_ids),
            StudentExamMark.subject_id.in_(subject_ids),
            StudentExamMark.exam_type_id == exam_type_id,
            StudentExamMark.class_section_id == class_section_id
        )
        if academic_year_id:
            marks_query = marks_query.filter(StudentExamMark.academic_year_id == academic_year_id)
        
        for mark in marks_query.all():
            key = (mark.student_id, mark.subject_id)
            existing_marks[key] = mark
    
    # Build students with marks
    students_with_marks = []
    for student in students_query:
        student_name = f"{student.first_name} {student.surname or ''}".strip()
        marks_dict = {}
        
        for subj in subjects:
            key = (student.id, subj.subject_id)
            if key in existing_marks:
                mark = existing_marks[key]
                if mark.is_absent:
                    marks_dict[str(subj.subject_id)] = "AB"
                else:
                    marks_dict[str(subj.subject_id)] = mark.marks_obtained
            else:
                marks_dict[str(subj.subject_id)] = None
        
        students_with_marks.append(StudentWithMarks(
            student_id=student.id,
            student_name=student_name,
            admission_number=student.admission_number or "",
            marks=marks_dict
        ))
    
    return MarksEntryGridResponse(
        exam_type_id=exam_type_id,
        exam_type_name=exam_type.name,
        academic_year_id=academic_year_id,
        academic_year_name=academic_year_name,
        class_section_id=class_section_id,
        class_name=class_name,
        section_name=section_name,
        subjects=subjects,
        students=students_with_marks
    )


@router.post("/update", summary="Update Marks")
async def update_marks(
    data: MarksEntryRequest,
    current_user: User = Depends(require_role("super_admin", "admin", "teacher")),
    db: Session = Depends(get_db)
):
    """
    Bulk update marks for students. Creates new records or updates existing ones.
    """
    # Validate exam type
    exam_type = db.query(ExamType).filter(ExamType.id == data.exam_type_id).first()
    if not exam_type:
        raise HTTPException(status_code=404, detail="Exam type not found")
    
    # Validate class section
    class_section = db.query(ClassSection).filter(ClassSection.id == data.class_section_id).first()
    if not class_section:
        raise HTTPException(status_code=404, detail="Class section not found")
    
    updated_count = 0
    created_count = 0
    
    for subject_entry in data.subjects:
        subject = db.query(Subject).filter(Subject.id == subject_entry.subject_id).first()
        if not subject:
            continue
        
        for mark_entry in subject_entry.marks:
            # Find existing mark record
            existing_mark = db.query(StudentExamMark).filter(
                StudentExamMark.student_id == mark_entry.student_id,
                StudentExamMark.subject_id == subject_entry.subject_id,
                StudentExamMark.exam_type_id == data.exam_type_id,
                StudentExamMark.class_section_id == data.class_section_id
            )
            if data.academic_year_id:
                existing_mark = existing_mark.filter(
                    StudentExamMark.academic_year_id == data.academic_year_id
                )
            existing_mark = existing_mark.first()
            
            if existing_mark:
                # Update existing
                existing_mark.marks_obtained = mark_entry.marks_obtained
                existing_mark.is_absent = mark_entry.is_absent
                existing_mark.max_marks = subject_entry.max_marks
                existing_mark.min_marks = subject_entry.min_marks
                updated_count += 1
            else:
                # Create new
                new_mark = StudentExamMark(
                    student_id=mark_entry.student_id,
                    subject_id=subject_entry.subject_id,
                    exam_type_id=data.exam_type_id,
                    academic_year_id=data.academic_year_id,
                    class_section_id=data.class_section_id,
                    marks_obtained=mark_entry.marks_obtained,
                    max_marks=subject_entry.max_marks,
                    min_marks=subject_entry.min_marks,
                    is_absent=mark_entry.is_absent
                )
                db.add(new_mark)
                created_count += 1
    
    db.commit()
    
    return {
        "message": "Marks updated successfully",
        "created": created_count,
        "updated": updated_count
    }


@router.get("/class-sections-by-class", summary="Get Class Sections by Class Name")
async def get_class_sections_by_class(
    class_name_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all sections for a specific class name."""
    sections = db.query(ClassSection).options(
        joinedload(ClassSection.section)
    ).filter(
        ClassSection.class_name_id == class_name_id,
        ClassSection.is_active == True
    ).all()
    
    return [
        {
            "id": cs.id,
            "section_name": cs.section.name if cs.section else ""
        }
        for cs in sections
    ]


@router.get("/exams-by-academic-year", summary="Get Exams by Academic Year")
async def get_exams_by_academic_year(
    academic_year_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all exam types for a specific academic year."""
    exam_types = db.query(ExamType).filter(
        ExamType.academic_year_id == academic_year_id,
        ExamType.is_active == True
    ).order_by(ExamType.display_order).all()
    
    # Also include exams without academic year (general exams)
    general_exams = db.query(ExamType).filter(
        ExamType.academic_year_id == None,
        ExamType.is_active == True
    ).order_by(ExamType.display_order).all()
    
    all_exams = exam_types + general_exams
    
    return [
        {
            "id": et.id,
            "name": et.name,
            "academic_year_id": et.academic_year_id
        }
        for et in all_exams
    ]
