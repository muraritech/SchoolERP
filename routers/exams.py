from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import Exam, User, GradeEnum
from schemas import ExamCreate, ExamResponse, ExamUpdate
from auth import get_current_user, require_role

router = APIRouter(prefix="/api/exams", tags=["Exam Management"])

def calculate_grade(marks: float, total_marks: float = 100) -> str:
    """Calculate grade based on marks obtained."""
    percentage = (marks / total_marks) * 100
    
    if percentage >= 90:
        return GradeEnum.A_PLUS
    elif percentage >= 80:
        return GradeEnum.A
    elif percentage >= 70:
        return GradeEnum.B_PLUS
    elif percentage >= 60:
        return GradeEnum.B
    elif percentage >= 50:
        return GradeEnum.C_PLUS
    elif percentage >= 40:
        return GradeEnum.C
    elif percentage >= 30:
        return GradeEnum.D
    elif percentage >= 20:
        return GradeEnum.E
    else:
        return GradeEnum.F

@router.post("/", response_model=ExamResponse, summary="Enter Exam Marks")
async def create_exam(
    exam_data: ExamCreate,
    current_user: User = Depends(require_role("teacher", "admin", "super_admin")),
    db: Session = Depends(get_db)
):
    """
    Enter exam marks for a student (Teacher/Admin/Super Admin only).
    Grade is automatically calculated based on marks.
    """
    grade = calculate_grade(exam_data.marks_obtained, exam_data.total_marks)
    
    new_exam = Exam(
        **exam_data.model_dump(),
        grade=grade
    )
    db.add(new_exam)
    db.commit()
    db.refresh(new_exam)
    return new_exam

@router.get("/", response_model=list[ExamResponse], summary="List Exams")
async def list_exams(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get list of all exam records."""
    exams = db.query(Exam).all()
    return exams

@router.get("/{exam_id}", response_model=ExamResponse, summary="Get Exam Record")
async def get_exam(
    exam_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get exam record by ID."""
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Exam record not found"
        )
    return exam

@router.put("/{exam_id}", response_model=ExamResponse, summary="Update Exam Marks")
async def update_exam(
    exam_id: int,
    exam_data: ExamUpdate,
    current_user: User = Depends(require_role("teacher", "admin", "super_admin")),
    db: Session = Depends(get_db)
):
    """Update exam marks (Teacher/Admin/Super Admin only)."""
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Exam record not found"
        )
    
    update_data = exam_data.model_dump(exclude_unset=True)
    
    # Recalculate grade if marks are updated
    if "marks_obtained" in update_data:
        marks = update_data["marks_obtained"]
        total_marks = exam.total_marks
        update_data["grade"] = calculate_grade(marks, total_marks)
    
    for field, value in update_data.items():
        setattr(exam, field, value)
    
    db.commit()
    db.refresh(exam)
    return exam