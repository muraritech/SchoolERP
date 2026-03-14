from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import Teacher, User
from schemas import TeacherCreate, TeacherResponse, TeacherUpdate, TeacherSubjectAssign, TeacherSubjectResponse
from auth import get_current_user, require_role
from services.teacher_service import TeacherService

router = APIRouter(prefix="/api/teachers", tags=["Teachers"])

@router.post("/", response_model=TeacherResponse, summary="Create Teacher")
async def create_teacher(
    teacher_data: TeacherCreate,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db)
):
    """Create new teacher with user account (Admin/Super Admin only)."""
    teacher = TeacherService.create_teacher(teacher_data, db)
    return TeacherResponse.from_orm(teacher)

@router.get("/", response_model=list[TeacherResponse], summary="List Teachers")
async def list_teachers(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get list of all active teachers."""
    teachers = db.query(Teacher).filter(Teacher.is_active == True).all()
    return [TeacherResponse.from_orm(t) for t in teachers]

@router.get("/{teacher_id}", response_model=TeacherResponse, summary="Get Teacher")
async def get_teacher(
    teacher_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get teacher by ID."""
    teacher = db.query(Teacher).filter(Teacher.id == teacher_id).first()
    if not teacher:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Teacher not found"
        )
    return TeacherResponse.from_orm(teacher)

@router.put("/{teacher_id}", response_model=TeacherResponse, summary="Update Teacher")
async def update_teacher(
    teacher_id: int,
    teacher_data: TeacherUpdate,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db)
):
    """Update teacher information (Admin/Super Admin only)."""
    teacher = db.query(Teacher).filter(Teacher.id == teacher_id).first()
    if not teacher:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Teacher not found"
        )
    
    update_data = teacher_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(teacher, field, value)
    
    db.commit()
    db.refresh(teacher)
    return TeacherResponse.from_orm(teacher)

@router.post("/{teacher_id}/subjects", response_model=list[TeacherSubjectResponse], summary="Assign Subjects to Teacher")
async def assign_subjects_to_teacher(
    teacher_id: int,
    subject_assign: TeacherSubjectAssign,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db)
):
    """Assign teaching subjects to teacher (Admin/Super Admin only)."""
    teacher_subjects = TeacherService.assign_subjects(
        teacher_id=teacher_id,
        subject_ids=subject_assign.subject_ids,
        db=db
    )
    
    results = []
    for ts in teacher_subjects:
        results.append(TeacherSubjectResponse(
            teacher_id=ts.teacher_id,
            subject_id=ts.subject_id,
            subject_name=ts.subject.name,
            assigned_at=ts.assigned_at
        ))
    return results