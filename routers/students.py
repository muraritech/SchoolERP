from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, func
from database import get_db
from models import Student, Class, User, ClassName, Section, ClassSection, Attendance, Fees, Exam, Subject, GradeCriteria
from schemas import (
    StudentCreate, StudentResponse, StudentUpdate, 
    StudentSearchFilters, StudentListResponse
)
from auth import get_current_user, require_role
from typing import Optional, List
import csv
import io
from datetime import datetime, date
import time

router = APIRouter(prefix="/api/students", tags=["Student Management"])


def build_student_response(student: Student) -> dict:
    """Build student response with class details."""
    response = {
        "id": student.id,
        "admission_number": student.admission_number,
        "rfid_id": student.rfid_id,
        "first_name": student.first_name,
        "surname": student.surname,
        "date_of_birth": student.date_of_birth,
        "gender": student.gender,
        "blood_group": student.blood_group,
        "caste": student.caste,
        "aadhaar_number": student.aadhaar_number,
        "photo_url": student.photo_url,
        "mobile_number": student.mobile_number,
        "phone_number": student.phone_number,
        "email": student.email,
        "address": student.address,
        "father_guardian_name": student.father_guardian_name,
        "mother_name": student.mother_name,
        "parent_login_username": student.parent_login_username,
        "parent_login_password": None,  # Don't expose password
        "class_id": student.class_id,
        "session_timings": student.session_timings,
        "admission_date": student.admission_date,
        "user_id": student.user_id,
        "parent_id": student.parent_id,
        "roll_number": student.roll_number,
        "is_active": student.is_active,
        "created_at": student.created_at,
        "updated_at": student.updated_at,
        "class_name": student.class_info.class_name if student.class_info else None,
        "section_name": student.class_info.section_name if student.class_info else None,
    }
    return response


@router.get("/", response_model=StudentListResponse, summary="List Students with Filters")
async def list_students(
    # Pagination
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    # Search Filters
    class_name: Optional[str] = Query(None, description="Filter by class name (e.g., '1 CLASS', '2 CLASS')"),
    section: Optional[str] = Query(None, description="Filter by section (e.g., 'A', 'B')"),
    aadhaar_number: Optional[str] = Query(None, description="Filter by Aadhaar number"),
    admission_number: Optional[str] = Query(None, description="Filter by admission number"),
    mobile_number: Optional[str] = Query(None, description="Filter by mobile number"),
    # General search
    search: Optional[str] = Query(None, description="General search across name, admission number, mobile"),
    is_active: Optional[bool] = Query(None, description="Filter by active status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get paginated list of students with search filters.
    
    Filters available:
    - class_name: Filter by class name (exact or partial match)
    - section: Filter by section name (exact or partial match)
    - aadhaar_number: Filter by Aadhaar number (partial match)
    - admission_number: Filter by admission number (partial match)
    - mobile_number: Filter by mobile number (partial match)
    - search: General search across multiple fields
    - is_active: Filter by active/inactive status
    """
    query = db.query(Student).options(joinedload(Student.class_info))
    
    # Apply filters
    if class_name:
        query = query.join(Class).filter(Class.class_name.ilike(f"%{class_name}%"))
    
    if section:
        if not class_name:  # Only join if not already joined
            query = query.join(Class)
        query = query.filter(Class.section_name.ilike(f"%{section}%"))
    
    if aadhaar_number:
        query = query.filter(Student.aadhaar_number.ilike(f"%{aadhaar_number}%"))
    
    if admission_number:
        query = query.filter(Student.admission_number.ilike(f"%{admission_number}%"))
    
    if mobile_number:
        query = query.filter(Student.mobile_number.ilike(f"%{mobile_number}%"))
    
    if search:
        search_filter = or_(
            Student.first_name.ilike(f"%{search}%"),
            Student.surname.ilike(f"%{search}%"),
            Student.admission_number.ilike(f"%{search}%"),
            Student.mobile_number.ilike(f"%{search}%"),
            Student.aadhaar_number.ilike(f"%{search}%"),
            Student.father_guardian_name.ilike(f"%{search}%")
        )
        query = query.filter(search_filter)
    
    if is_active is not None:
        query = query.filter(Student.is_active == is_active)
    
    # Get total count
    total = query.count()
    
    # Apply ordering (required for SQL Server with OFFSET)
    query = query.order_by(Student.id)
    
    # Apply pagination
    offset = (page - 1) * page_size
    students = query.offset(offset).limit(page_size).all()
    
    # Calculate total pages
    total_pages = (total + page_size - 1) // page_size
    
    return StudentListResponse(
        students=[StudentResponse(**build_student_response(s)) for s in students],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages
    )


@router.get("/search-options", summary="Get Search Filter Options")
async def get_search_options(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get available options for search filters.
    Returns distinct values for class names and sections.
    """
    classes = db.query(Class).filter(Class.is_active == True).all()
    
    class_names = list(set([c.class_name for c in classes]))
    sections = list(set([c.section_name for c in classes]))
    
    return {
        "class_names": sorted(class_names),
        "sections": sorted(sections)
    }


@router.get("/classes", summary="Get All Classes")
async def get_classes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get all active classes with their IDs for student enrollment.
    Returns class_id, class_name, and section_name.
    """
    classes = db.query(Class).filter(Class.is_active == True).order_by(Class.class_name, Class.section_name).all()
    
    return [
        {
            "id": c.id,
            "class_name": c.class_name,
            "section_name": c.section_name,
            "display_name": f"{c.class_name} - {c.section_name}"
        }
        for c in classes
    ]


@router.post("/", response_model=StudentResponse, status_code=status.HTTP_201_CREATED, summary="Create Student")
async def create_student(
    student_data: StudentCreate,
    current_user: User = Depends(require_role("admin", "super_admin")),
    db: Session = Depends(get_db)
):
    """Create a new student (Admin/Super Admin only)."""
    # Check if admission number already exists
    existing = db.query(Student).filter(Student.admission_number == student_data.admission_number).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Student with admission number '{student_data.admission_number}' already exists"
        )
    
    # Validate class if provided
    if student_data.class_id:
        class_exists = db.query(Class).filter(Class.id == student_data.class_id).first()
        if not class_exists:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Class with id {student_data.class_id} not found"
            )
    
    new_student = Student(**student_data.model_dump())
    db.add(new_student)
    db.commit()
    db.refresh(new_student)
    
    # Reload with relationships
    student = db.query(Student).options(joinedload(Student.class_info)).filter(Student.id == new_student.id).first()
    return StudentResponse(**build_student_response(student))


@router.get("/{student_id}", response_model=StudentResponse, summary="Get Student Details")
async def get_student(
    student_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get student details by ID."""
    student = db.query(Student).options(joinedload(Student.class_info)).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with id {student_id} not found"
        )
    return StudentResponse(**build_student_response(student))


@router.put("/{student_id}", response_model=StudentResponse, summary="Update Student")
async def update_student(
    student_id: int,
    student_data: StudentUpdate,
    current_user: User = Depends(require_role("admin", "super_admin")),
    db: Session = Depends(get_db)
):
    """Update student details (Admin/Super Admin only)."""
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with id {student_id} not found"
        )
    
    update_data = student_data.model_dump(exclude_unset=True)
    
    # Validate class if being updated
    if "class_id" in update_data and update_data["class_id"]:
        class_exists = db.query(Class).filter(Class.id == update_data["class_id"]).first()
        if not class_exists:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Class with id {update_data['class_id']} not found"
            )
    
    for field, value in update_data.items():
        setattr(student, field, value)
    
    db.commit()
    db.refresh(student)
    
    # Reload with relationships
    student = db.query(Student).options(joinedload(Student.class_info)).filter(Student.id == student_id).first()
    return StudentResponse(**build_student_response(student))


@router.delete("/{student_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete Student")
async def delete_student(
    student_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db)
):
    """Delete a student (Super Admin only). Soft delete by setting is_active to False."""
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with id {student_id} not found"
        )
    
    student.is_active = False
    db.commit()
    return None


@router.post("/import-csv", summary="Import Students from CSV")
async def import_students_csv(
    file: UploadFile = File(...),
    current_user: User = Depends(require_role("admin", "super_admin")),
    db: Session = Depends(get_db)
):
    """
    Import students from CSV file matching the required format.
    Auto-creates Class Names, Sections, and Class-Section mappings if they don't exist.
    Expected columns: Admission No, RFID ID, Student Name, Student Surname, etc.
    """
    if not file.filename.endswith('.csv'):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only CSV files are supported"
        )
    
    try:
        contents = await file.read()
        decoded = contents.decode('utf-8')
        reader = csv.DictReader(io.StringIO(decoded))
        
        # Count total rows first
        rows = list(reader)
        total_rows = len(rows)
        
        # Log headers for debugging
        if rows:
            print(f"CSV Headers found: {list(rows[0].keys())}")
        
        imported_count = 0
        skipped_count = 0
        created_classes = []
        created_sections = []
        errors = []
        
        # Cache for class lookups to reduce DB queries
        class_cache = {}  # (class_name, section_name) -> Class.id
        
        for row_num, row in enumerate(rows, start=2):  # Start at 2 (header is row 1)
            try:
                # Map CSV columns to model fields
                admission_no = row.get('Admission No', '').strip()
                if not admission_no:
                    errors.append(f"Row {row_num}: Admission number is required")
                    continue
                
                # Check if student already exists
                existing = db.query(Student).filter(Student.admission_number == admission_no).first()
                if existing:
                    skipped_count += 1
                    continue  # Skip silently for existing students
                
                # Get class and section from CSV
                class_name_str = row.get('* Class Name', '').strip()
                section_name_str = row.get('* Section Name', '').strip()
                class_id = None
                
                if class_name_str and section_name_str:
                    cache_key = (class_name_str, section_name_str)
                    
                    if cache_key in class_cache:
                        class_id = class_cache[cache_key]
                    else:
                        # Step 1: Ensure ClassName exists in master data
                        class_name_record = db.query(ClassName).filter(ClassName.name == class_name_str).first()
                        if not class_name_record:
                            class_name_record = ClassName(name=class_name_str, is_active=True)
                            db.add(class_name_record)
                            db.flush()
                            created_classes.append(class_name_str)
                        
                        # Step 2: Ensure Section exists in master data
                        section_record = db.query(Section).filter(Section.name == section_name_str).first()
                        if not section_record:
                            section_record = Section(name=section_name_str, is_active=True)
                            db.add(section_record)
                            db.flush()
                            created_sections.append(section_name_str)
                        
                        # Step 3: Ensure ClassSection mapping exists
                        class_section_mapping = db.query(ClassSection).filter(
                            ClassSection.class_name_id == class_name_record.id,
                            ClassSection.section_id == section_record.id
                        ).first()
                        if not class_section_mapping:
                            class_section_mapping = ClassSection(
                                class_name_id=class_name_record.id,
                                section_id=section_record.id,
                                is_active=True
                            )
                            db.add(class_section_mapping)
                            db.flush()
                        
                        # Step 4: Ensure Class (enrollment class) exists
                        class_obj = db.query(Class).filter(
                            Class.class_name == class_name_str,
                            Class.section_name == section_name_str
                        ).first()
                        
                        if not class_obj:
                            class_obj = Class(
                                name=f"{class_name_str} - {section_name_str}",
                                class_name=class_name_str, 
                                section_name=section_name_str, 
                                is_active=True
                            )
                            db.add(class_obj)
                            db.flush()
                        
                        class_id = class_obj.id
                        class_cache[cache_key] = class_id
                
                # Parse date of birth
                dob_str = row.get('Date of Birth', '').strip()
                dob = None
                if dob_str:
                    # Try different date formats
                    for fmt in ['%m/%d/%Y', '%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y']:
                        try:
                            dob = datetime.strptime(dob_str, fmt).date()
                            break
                        except ValueError:
                            continue
                
                # Validate and sanitize gender
                gender_raw = row.get('Gender', '').strip()
                gender = None
                if gender_raw:
                    gender_lower = gender_raw.lower()
                    if gender_lower in ['male', 'm']:
                        gender = 'Male'
                    elif gender_lower in ['female', 'f']:
                        gender = 'Female'
                    elif gender_lower == 'other':
                        gender = 'Other'
                    # If invalid gender value, leave as None
                
                # Helper function to truncate strings safely
                def safe_str(value, max_len=None):
                    if not value:
                        return None
                    s = str(value).strip()
                    if not s:
                        return None
                    if max_len:
                        return s[:max_len]
                    return s
                
                # Create student
                student = Student(
                    admission_number=admission_no,
                    roll_number=admission_no,  # Use admission number as roll number
                    rfid_id=safe_str(row.get('Enter RFID / FACE / Finger print ID number'), 50),
                    first_name=safe_str(row.get('Student Name'), 100) or '',
                    surname=safe_str(row.get('Student Surname'), 100),
                    father_guardian_name=safe_str(row.get('Fathers or Guardians Name'), 200),
                    mobile_number=safe_str(row.get('Mobile Number'), 15),
                    session_timings=safe_str(row.get('* Sessions (Student Timings)'), 100),
                    class_id=class_id,
                    photo_url=safe_str(row.get('Photo'), 500),
                    aadhaar_number=safe_str(row.get('Adhar Card Number'), 20),
                    parent_login_username=safe_str(row.get('Login Username For Parent'), 100),
                    parent_login_password=safe_str(row.get('Login Password For Parent'), 255),
                    mother_name=safe_str(row.get('Mothers Name'), 200),
                    blood_group=safe_str(row.get('Blood Group'), 10),
                    caste=safe_str(row.get('Caste'), 50),
                    phone_number=safe_str(row.get('Phone Number'), 15),
                    email=safe_str(row.get('Email id'), 100),
                    address=safe_str(row.get('Address')),  # Text field, no limit
                    date_of_birth=dob,
                    gender=gender,
                    is_active=True
                )
                
                db.add(student)
                imported_count += 1
                
                # Commit in batches of 50 to avoid memory issues
                if imported_count % 50 == 0:
                    db.commit()
                
            except Exception as e:
                errors.append(f"Row {row_num}: {str(e)}")
        
        # Final commit
        db.commit()
        
        # Build summary message
        summary_parts = [f"Successfully imported {imported_count} students"]
        if skipped_count > 0:
            summary_parts.append(f"{skipped_count} already existed (skipped)")
        if created_classes:
            summary_parts.append(f"Created {len(set(created_classes))} new class name(s): {', '.join(set(created_classes))}")
        if created_sections:
            summary_parts.append(f"Created {len(set(created_sections))} new section(s): {', '.join(set(created_sections))}")
        
        return {
            "message": ". ".join(summary_parts),
            "imported_count": imported_count,
            "skipped_count": skipped_count,
            "total_rows": total_rows,
            "created_classes": list(set(created_classes)),
            "created_sections": list(set(created_sections)),
            "errors": errors[:50] if errors else []  # Return first 50 errors
        }
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing CSV: {str(e)}"
        )


@router.get("/export/csv", summary="Export Students to CSV")
async def export_students_csv(
    class_name: Optional[str] = Query(None, description="Filter by class name"),
    section: Optional[str] = Query(None, description="Filter by section"),
    is_active: Optional[bool] = Query(None, description="Filter by active status"),
    current_user: User = Depends(require_role("admin", "super_admin")),
    db: Session = Depends(get_db)
):
    """Export students to CSV format (Admin/Super Admin only)."""
    from fastapi.responses import StreamingResponse
    
    query = db.query(Student).options(joinedload(Student.class_info))
    
    if class_name:
        query = query.join(Class).filter(Class.class_name.ilike(f"%{class_name}%"))
    
    if section:
        if not class_name:
            query = query.join(Class)
        query = query.filter(Class.section_name.ilike(f"%{section}%"))
    
    if is_active is not None:
        query = query.filter(Student.is_active == is_active)
    
    students = query.all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write header
    headers = [
        "Admission No", "RFID ID", "Student Name", "Student Surname",
        "Fathers or Guardians Name", "Mobile Number", "Sessions",
        "Class Name", "Section Name", "Adhar Card Number", "Mothers Name",
        "Blood Group", "Caste", "Phone Number", "Email", "Address",
        "Date of Birth", "Gender", "Active"
    ]
    writer.writerow(headers)
    
    # Write data
    for s in students:
        writer.writerow([
            s.admission_number,
            s.rfid_id or '',
            s.first_name,
            s.surname or '',
            s.father_guardian_name or '',
            s.mobile_number or '',
            s.session_timings or '',
            s.class_info.class_name if s.class_info else '',
            s.class_info.section_name if s.class_info else '',
            s.aadhaar_number or '',
            s.mother_name or '',
            s.blood_group or '',
            s.caste or '',
            s.phone_number or '',
            s.email or '',
            s.address or '',
            s.date_of_birth.strftime('%m/%d/%Y') if s.date_of_birth else '',
            s.gender or '',
            'Yes' if s.is_active else 'No'
        ])
    
    output.seek(0)
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename=students_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        }
    )


@router.get("/{student_id}/performance-report", summary="Get Student Performance Report")
async def get_student_performance_report(
    student_id: int,
    from_date: Optional[str] = Query(None, description="Start date for attendance (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, description="End date for attendance (YYYY-MM-DD)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get comprehensive performance report for a student including:
    - Student details
    - Attendance summary
    - Fee information
    - Exam results with grades
    """
    # Get student with class info
    student = db.query(Student).options(joinedload(Student.class_info)).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Parse dates
    start_date = None
    end_date = None
    if from_date:
        try:
            start_date = datetime.strptime(from_date, "%Y-%m-%d").date()
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid from_date format. Use YYYY-MM-DD")
    if to_date:
        try:
            end_date = datetime.strptime(to_date, "%Y-%m-%d").date()
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid to_date format. Use YYYY-MM-DD")
    
    # Default to current academic year if no dates provided
    if not start_date:
        # Start from April 1st of current academic year
        today = date.today()
        if today.month >= 4:
            start_date = date(today.year, 4, 1)
        else:
            start_date = date(today.year - 1, 4, 1)
    if not end_date:
        end_date = date.today()
    
    # Get attendance data
    attendance_query = db.query(Attendance).filter(Attendance.student_id == student_id)
    if start_date:
        attendance_query = attendance_query.filter(Attendance.attendance_date >= start_date)
    if end_date:
        attendance_query = attendance_query.filter(Attendance.attendance_date <= end_date)
    
    attendance_records = attendance_query.all()
    total_days = len(attendance_records)
    days_present = len([a for a in attendance_records if a.status.value == 'present'])
    days_absent = len([a for a in attendance_records if a.status.value == 'absent'])
    days_leave = len([a for a in attendance_records if a.status.value == 'leave'])
    attendance_percentage = round((days_present / total_days * 100), 2) if total_days > 0 else 0
    
    # Get fee information
    fees = db.query(Fees).filter(Fees.student_id == student_id).all()
    total_fee_amount = sum(f.amount for f in fees)
    total_paid = sum(f.amount for f in fees if f.status.value == 'paid')
    total_pending = sum(f.amount for f in fees if f.status.value in ['pending', 'overdue'])
    total_partial = sum(f.amount for f in fees if f.status.value == 'partial')
    
    # Get exam results with subject names
    exams = db.query(Exam).options(joinedload(Exam.subject)).filter(Exam.student_id == student_id).all()
    
    # Group exams by exam name
    exam_results = {}
    for exam in exams:
        exam_name = exam.exam_name
        if exam_name not in exam_results:
            exam_results[exam_name] = {
                "exam_name": exam_name,
                "exam_date": str(exam.exam_date) if exam.exam_date else None,
                "subjects": [],
                "total_marks_obtained": 0,
                "total_max_marks": 0
            }
        
        exam_results[exam_name]["subjects"].append({
            "subject_name": exam.subject.name if exam.subject else "Unknown",
            "marks_obtained": exam.marks_obtained,
            "total_marks": exam.total_marks,
            "grade": exam.grade.value if exam.grade else None,
            "percentage": round((exam.marks_obtained / exam.total_marks * 100), 2) if exam.total_marks > 0 else 0
        })
        exam_results[exam_name]["total_marks_obtained"] += exam.marks_obtained
        exam_results[exam_name]["total_max_marks"] += exam.total_marks
    
    # Get grade criteria from database
    grade_criteria = db.query(GradeCriteria).filter(
        GradeCriteria.is_active == True
    ).order_by(GradeCriteria.min_percentage.desc()).all()
    
    # Build grade scale from database
    grade_scale = {}
    for gc in grade_criteria:
        if gc.min_percentage == gc.max_percentage:
            grade_scale[gc.grade] = f"{int(gc.min_percentage)}%"
        else:
            grade_scale[gc.grade] = f"{int(gc.min_percentage)}-{gc.max_percentage}%"
    
    # Fallback if no criteria in database
    if not grade_criteria:
        grade_scale = {
            "A1": "91-100%",
            "A2": "81-90%",
            "B1": "71-80%",
            "B2": "61-70%",
            "C1": "51-60%",
            "C2": "41-50%",
            "D": "33-40%",
            "E": "Below 33%"
        }
    
    # Calculate overall grade for each exam using database criteria
    def calculate_grade(percentage):
        for criteria in grade_criteria:
            if criteria.min_percentage <= percentage <= criteria.max_percentage:
                return criteria.grade
        # Fallback if no criteria found
        if percentage >= 91:
            return "A1"
        elif percentage >= 81:
            return "A2"
        elif percentage >= 71:
            return "B1"
        elif percentage >= 61:
            return "B2"
        elif percentage >= 51:
            return "C1"
        elif percentage >= 41:
            return "C2"
        elif percentage >= 35:
            return "D"
        else:
            return "FAIL"
    
    for exam_name, data in exam_results.items():
        if data["total_max_marks"] > 0:
            overall_percentage = round((data["total_marks_obtained"] / data["total_max_marks"] * 100), 2)
            data["overall_percentage"] = overall_percentage
            data["overall_grade"] = calculate_grade(overall_percentage)
        else:
            data["overall_percentage"] = 0
            data["overall_grade"] = "N/A"
    
    return {
        "student": {
            "id": student.id,
            "admission_number": student.admission_number,
            "full_name": f"{student.first_name} {student.surname or ''}".strip(),
            "first_name": student.first_name,
            "surname": student.surname,
            "date_of_birth": str(student.date_of_birth) if student.date_of_birth else None,
            "gender": student.gender,
            "class_name": student.class_info.class_name if student.class_info else None,
            "section_name": student.class_info.section_name if student.class_info else None,
            "father_guardian_name": student.father_guardian_name,
            "mother_name": student.mother_name,
            "mobile_number": student.mobile_number,
            "address": student.address,
            "admission_date": str(student.admission_date) if student.admission_date else None,
            "photo_url": student.photo_url
        },
        "attendance": {
            "from_date": str(start_date),
            "to_date": str(end_date),
            "total_working_days": total_days,
            "days_present": days_present,
            "days_absent": days_absent,
            "days_leave": days_leave,
            "attendance_percentage": attendance_percentage
        },
        "fees": {
            "total_fee_amount": total_fee_amount,
            "total_paid": total_paid,
            "total_pending": total_pending,
            "total_partial": total_partial,
            "fee_records": [
                {
                    "month": f.month,
                    "amount": f.amount,
                    "status": f.status.value,
                    "due_date": str(f.due_date) if f.due_date else None,
                    "payment_date": str(f.payment_date) if f.payment_date else None
                }
                for f in fees
            ]
        },
        "exams": list(exam_results.values()),
        "grade_scale": grade_scale
    }
