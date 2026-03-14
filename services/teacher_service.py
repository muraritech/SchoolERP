from sqlalchemy.orm import Session
from models import Teacher, User, Role, TeacherSubject, Subject
from schemas import TeacherCreate, TeacherUpdate
from auth import AuthService
from fastapi import HTTPException, status

class TeacherService:
    """Service for teacher management."""
    
    @staticmethod
    def create_teacher(teacher_data: TeacherCreate, db: Session) -> Teacher:
        """Create new teacher with user account."""
        # Get teacher role
        role = db.query(Role).filter(Role.name == "teacher").first()
        if not role:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Teacher role not found"
            )
        
        # Create user
        new_user = User(
            email=teacher_data.email,
            username=teacher_data.username,
            full_name=teacher_data.full_name,
            phone=teacher_data.phone,
            role_id=role.id,
            hashed_password=AuthService.hash_password("TempPassword@123")
        )
        
        db.add(new_user)
        db.flush()
        
        # Create teacher record
        new_teacher = Teacher(
            user_id=new_user.id,
            employee_id=teacher_data.employee_id,
            qualification=teacher_data.qualification,
            experience_years=teacher_data.experience_years,
            specialization=teacher_data.specialization
        )
        
        db.add(new_teacher)
        db.commit()
        db.refresh(new_teacher)
        return new_teacher
    
    @staticmethod
    def assign_subjects(teacher_id: int, subject_ids: list, db: Session) -> list:
        """Assign subjects to teacher."""
        teacher = db.query(Teacher).filter(Teacher.id == teacher_id).first()
        if not teacher:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Teacher not found"
            )
        
        # Remove existing subject mappings
        db.query(TeacherSubject).filter(TeacherSubject.teacher_id == teacher_id).delete()
        
        # Add new subject mappings
        for subject_id in subject_ids:
            subject = db.query(Subject).filter(Subject.id == subject_id).first()
            if not subject:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Subject {subject_id} not found"
                )
            
            teacher_subject = TeacherSubject(
                teacher_id=teacher_id,
                subject_id=subject_id
            )
            db.add(teacher_subject)
        
        db.commit()
        
        # Return updated mappings
        return db.query(TeacherSubject).filter(
            TeacherSubject.teacher_id == teacher_id
        ).all()