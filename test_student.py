#!/usr/bin/env python3
"""
Test student creation directly
"""

from sqlalchemy.orm import Session
from database import SessionLocal
from models import Student, Class
from routers.students import build_student_response

db: Session = SessionLocal()

try:
    # Create a test student
    new_student = Student(
        admission_number=f"TEST{__import__('random').randint(1000, 9999)}",
        first_name="Test Student",
        is_active=True
    )
    db.add(new_student)
    db.commit()
    db.refresh(new_student)
    print(f"[OK] Student created: ID={new_student.id}, Admission={new_student.admission_number}")
    
    # Try to build response
    response = build_student_response(new_student, include_photo=True)
    print("[OK] Response built successfully")
    print(f"    class_name: {response['class_name']}")
    print(f"    section_name: {response['section_name']}")
    
except Exception as e:
    print(f"[ERROR] {type(e).__name__}: {e}")
    import traceback
    traceback.print_exc()
finally:
    db.close()
