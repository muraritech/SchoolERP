from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean, ForeignKey, Enum, Date, Time, Text
from sqlalchemy.orm import relationship
import enum
from database import Base

# ==================== ENUMS ====================
class RoleEnum(str, enum.Enum):
    """User role enumeration."""
    SUPER_ADMIN = "super_admin"
    ADMIN = "admin"
    TEACHER = "teacher"
    STUDENT = "student"
    PARENT = "parent"

class AttendanceStatusEnum(str, enum.Enum):
    """Attendance status enumeration."""
    PRESENT = "present"
    ABSENT = "absent"
    LEAVE = "leave"

class GradeEnum(str, enum.Enum):
    """Grade enumeration as per CBSE/ICSE standards."""
    A_PLUS = "A+"
    A = "A"
    B_PLUS = "B+"
    B = "B"
    C_PLUS = "C+"
    C = "C"
    D = "D"
    E = "E"
    F = "F"

class FeeStatusEnum(str, enum.Enum):
    """Fee payment status."""
    PAID = "paid"
    PENDING = "pending"
    PARTIALLY_PAID = "partially_paid"

class GenderEnum(str, enum.Enum):
    """Gender enumeration."""
    MALE = "Male"
    FEMALE = "Female"
    OTHER = "Other"

class BloodGroupEnum(str, enum.Enum):
    """Blood group enumeration."""
    A_POSITIVE = "A+"
    A_NEGATIVE = "A-"
    B_POSITIVE = "B+"
    B_NEGATIVE = "B-"
    AB_POSITIVE = "AB+"
    AB_NEGATIVE = "AB-"
    O_POSITIVE = "O+"
    O_NEGATIVE = "O-"

# ==================== USER MANAGEMENT ====================
class Role(Base):
    """Role model for role-based access control."""
    __tablename__ = "roles"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, index=True, nullable=False)
    description = Column(String(255))
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    users = relationship("User", back_populates="role")

class User(Base):
    """User model for authentication."""
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(100), unique=True, index=True, nullable=False)
    username = Column(String(50), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(100), nullable=False)
    phone = Column(String(15), nullable=True)
    is_active = Column(Boolean, default=True)
    role_id = Column(Integer, ForeignKey("roles.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    role = relationship("Role", back_populates="users")
    teacher = relationship("Teacher", back_populates="user", uselist=False)
    student = relationship("Student", back_populates="user", uselist=False)
    parent = relationship("Parent", back_populates="user", uselist=False)

# ==================== ACADEMIC MASTER DATA ====================
class ClassName(Base):
    """Master data for class names (e.g., Class 1, Class 2)."""
    __tablename__ = "class_names"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, nullable=False, index=True)  # e.g., "Class 1", "Class 2"
    display_order = Column(Integer, default=0)  # For sorting
    description = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    class_sections = relationship("ClassSection", back_populates="class_name", cascade="all, delete-orphan")

class Section(Base):
    """Master data for section names (e.g., Lily, Rose, Daffodil)."""
    __tablename__ = "sections"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, nullable=False, index=True)  # e.g., "Lily", "Rose", "Daffodil"
    display_order = Column(Integer, default=0)  # For sorting
    description = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    class_sections = relationship("ClassSection", back_populates="section", cascade="all, delete-orphan")

class ClassSection(Base):
    """Association table mapping Classes to Sections (e.g., Class 6 -> Lily, Rose, Daffodil)."""
    __tablename__ = "class_sections"
    
    id = Column(Integer, primary_key=True, index=True)
    class_name_id = Column(Integer, ForeignKey("class_names.id"), nullable=False)
    section_id = Column(Integer, ForeignKey("sections.id"), nullable=False)
    capacity = Column(Integer, default=50)  # Max students in this class-section
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    class_name = relationship("ClassName", back_populates="class_sections")
    section = relationship("Section", back_populates="class_sections")

class Subject(Base):
    """Subject model for teaching subjects."""
    __tablename__ = "subjects"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    code = Column(String(20), unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    teacher_subjects = relationship("TeacherSubject", back_populates="subject", cascade="all, delete-orphan")
    exams = relationship("Exam", back_populates="subject", cascade="all, delete-orphan")
    class_section_subjects = relationship("SubjectClassSection", back_populates="subject", cascade="all, delete-orphan")


class SubjectClassSection(Base):
    """Association table mapping Subjects to ClassSections."""
    __tablename__ = "subject_class_sections"
    
    id = Column(Integer, primary_key=True, index=True)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)
    class_section_id = Column(Integer, ForeignKey("class_sections.id"), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    subject = relationship("Subject", back_populates="class_section_subjects")
    class_section = relationship("ClassSection")

class Teacher(Base):
    """Teacher model with subject mapping."""
    __tablename__ = "teachers"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    employee_id = Column(String(20), unique=True, nullable=False, index=True)
    qualification = Column(String(100), nullable=False)
    experience_years = Column(Integer, default=0)
    specialization = Column(String(100), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    user = relationship("User", back_populates="teacher")
    subjects = relationship("TeacherSubject", back_populates="teacher", cascade="all, delete-orphan")
    classes = relationship("Class", back_populates="teacher")

class TeacherSubject(Base):
    """Association table for Teacher-Subject many-to-many relationship."""
    __tablename__ = "teacher_subjects"
    
    id = Column(Integer, primary_key=True, index=True)
    teacher_id = Column(Integer, ForeignKey("teachers.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)
    assigned_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    teacher = relationship("Teacher", back_populates="subjects")
    subject = relationship("Subject", back_populates="teacher_subjects")

class Class(Base):
    """Class model for organizing students."""
    __tablename__ = "classes"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)  # Combined name e.g., "1 CLASS - A"
    class_name = Column(String(50), nullable=False, index=True)  # e.g., "1 CLASS", "2 CLASS"
    section_name = Column(String(20), nullable=False, index=True)  # e.g., "A", "B", "BB"
    teacher_id = Column(Integer, ForeignKey("teachers.id"), nullable=True)
    capacity = Column(Integer, default=50)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    teacher = relationship("Teacher", back_populates="classes")
    students = relationship("Student", back_populates="class_info")

# ==================== STUDENT & PARENT ====================
class Parent(Base):
    """Parent/Guardian model."""
    __tablename__ = "parents"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    guardian_relationship = Column(String(50), nullable=False)  # Father, Mother, Guardian
    occupation = Column(String(100), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    user = relationship("User", back_populates="parent")
    students = relationship("Student", back_populates="parent")

class Student(Base):
    """Student model with comprehensive details as per CSV structure."""
    __tablename__ = "students"
    
    id = Column(Integer, primary_key=True, index=True)
    
    # Basic Identification
    admission_number = Column(String(50), unique=True, nullable=False, index=True)  # Admission No
    rfid_id = Column(String(50), nullable=True, index=True)  # RFID / FACE / Finger print ID
    
    # Personal Details
    first_name = Column(String(100), nullable=False)  # Student Name
    surname = Column(String(100), nullable=True)  # Student Surname
    date_of_birth = Column(Date, nullable=True)  # Date of Birth
    gender = Column(String(20), nullable=True)  # Gender
    blood_group = Column(String(10), nullable=True)  # Blood Group
    caste = Column(String(50), nullable=True)  # Caste
    aadhaar_number = Column(String(20), nullable=True, index=True)  # Adhar Card Number
    photo_url = Column(String(500), nullable=True)  # Photo
    
    # Contact Information
    mobile_number = Column(String(15), nullable=True, index=True)  # Mobile Number
    phone_number = Column(String(15), nullable=True)  # Alternative Phone Number
    email = Column(String(100), nullable=True)  # Email id
    address = Column(Text, nullable=True)  # Address
    
    # Parent/Guardian Details
    father_guardian_name = Column(String(200), nullable=True)  # Fathers or Guardians Name
    mother_name = Column(String(200), nullable=True)  # Mothers Name
    parent_login_username = Column(String(100), nullable=True)  # Login Username For Parent
    parent_login_password = Column(String(255), nullable=True)  # Login Password For Parent (hashed)
    
    # Academic Details
    class_id = Column(Integer, ForeignKey("classes.id"), nullable=True)
    session_timings = Column(String(100), nullable=True)  # Sessions (Student Timings)
    admission_date = Column(Date, nullable=True)  # Can be derived from admission number
    
    # Legacy relationships (kept for backward compatibility but nullable)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=True)
    parent_id = Column(Integer, ForeignKey("parents.id"), nullable=True)
    roll_number = Column(String(20), nullable=True, index=True)  # Legacy field
    
    # Status
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    user = relationship("User", back_populates="student")
    class_info = relationship("Class", back_populates="students")
    parent = relationship("Parent", back_populates="students")
    fees = relationship("Fees", back_populates="student", cascade="all, delete-orphan")
    attendance = relationship("Attendance", back_populates="student", cascade="all, delete-orphan")
    exams = relationship("Exam", back_populates="student", cascade="all, delete-orphan")

# ==================== FEES MANAGEMENT ====================
class Fees(Base):
    """Fees model for fee tracking."""
    __tablename__ = "fees"
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    amount = Column(Float, nullable=False)
    status = Column(Enum(FeeStatusEnum), default=FeeStatusEnum.PENDING)
    month = Column(String(20), nullable=False)  # e.g., "January-2024"
    due_date = Column(Date, nullable=False)
    payment_date = Column(Date, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    student = relationship("Student", back_populates="fees")

# ==================== ATTENDANCE MANAGEMENT ====================
class Attendance(Base):
    """Attendance model for daily tracking."""
    __tablename__ = "attendance"
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    class_id = Column(Integer, ForeignKey("classes.id"), nullable=False)
    attendance_date = Column(Date, nullable=False, index=True)
    status = Column(Enum(AttendanceStatusEnum), nullable=False)
    remarks = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    student = relationship("Student", back_populates="attendance")
    class_info = relationship("Class")

# ==================== EXAM & MARKS ====================
class Exam(Base):
    """Exam model for exam records."""
    __tablename__ = "exams"
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)
    exam_name = Column(String(100), nullable=False)  # e.g., "Mid Term", "Final Term"
    exam_date = Column(Date, nullable=False)
    marks_obtained = Column(Float, nullable=False)
    total_marks = Column(Float, default=100)
    grade = Column(Enum(GradeEnum), nullable=True)
    comments = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    student = relationship("Student", back_populates="exams")
    subject = relationship("Subject", back_populates="exams")


# ==================== GRADE CRITERIA ====================
class GradeCriteria(Base):
    """Grade criteria model for dynamic grade calculation."""
    __tablename__ = "grade_criteria"
    
    id = Column(Integer, primary_key=True, index=True)
    min_percentage = Column(Float, nullable=False)  # From percentage
    max_percentage = Column(Float, nullable=False)  # To percentage
    grade = Column(String(20), nullable=False)  # Grade name (A1, A2, B1, etc.)
    teacher_remarks = Column(String(100), nullable=True)  # e.g., "Excellent work"
    grade_point = Column(Integer, nullable=True)  # e.g., 10, 9, 8
    general_remarks = Column(String(255), nullable=True)  # Longer remarks
    is_active = Column(Boolean, default=True)
    display_order = Column(Integer, default=0)  # For sorting
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


# ==================== ACADEMIC YEAR ====================
class AcademicYear(Base):
    """Academic year model for managing school years."""
    __tablename__ = "academic_years"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(20), unique=True, nullable=False, index=True)  # e.g., "2025-2026"
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    is_current = Column(Boolean, default=False)  # Mark current academic year
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    exam_types = relationship("ExamType", back_populates="academic_year", cascade="all, delete-orphan")


# ==================== EXAM TYPE ====================
class ExamType(Base):
    """Exam type model for managing examination types (e.g., TEST-V, FORMATIVE ASSESSMENT - II)."""
    __tablename__ = "exam_types"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, index=True)  # e.g., "TEST-V", "FORMATIVE ASSESSMENT - II"
    academic_year_id = Column(Integer, ForeignKey("academic_years.id"), nullable=True)
    description = Column(String(255), nullable=True)
    display_order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    academic_year = relationship("AcademicYear", back_populates="exam_types")
    examination_schedules = relationship("ExaminationSchedule", back_populates="exam_type", cascade="all, delete-orphan")


# ==================== EXAMINATION SCHEDULE ====================
class ExaminationSchedule(Base):
    """Examination schedule model linking exam types to class sections with date ranges."""
    __tablename__ = "examination_schedules"
    
    id = Column(Integer, primary_key=True, index=True)
    exam_type_id = Column(Integer, ForeignKey("exam_types.id"), nullable=False)
    academic_year_id = Column(Integer, ForeignKey("academic_years.id"), nullable=True)
    from_date = Column(Date, nullable=False)
    to_date = Column(Date, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    exam_type = relationship("ExamType", back_populates="examination_schedules")
    academic_year = relationship("AcademicYear")
    class_sections = relationship("ExaminationScheduleClassSection", back_populates="examination_schedule", cascade="all, delete-orphan")


class ExaminationScheduleClassSection(Base):
    """Association table mapping Examination Schedules to ClassSections."""
    __tablename__ = "examination_schedule_class_sections"
    
    id = Column(Integer, primary_key=True, index=True)
    examination_schedule_id = Column(Integer, ForeignKey("examination_schedules.id"), nullable=False)
    class_section_id = Column(Integer, ForeignKey("class_sections.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    examination_schedule = relationship("ExaminationSchedule", back_populates="class_sections")
    class_section = relationship("ClassSection")


# ==================== STUDENT EXAM MARKS ====================
class StudentExamMark(Base):
    """Student exam marks for storing individual subject marks per exam."""
    __tablename__ = "student_exam_marks"
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)
    exam_type_id = Column(Integer, ForeignKey("exam_types.id"), nullable=False)
    academic_year_id = Column(Integer, ForeignKey("academic_years.id"), nullable=True)
    class_section_id = Column(Integer, ForeignKey("class_sections.id"), nullable=True)
    marks_obtained = Column(Float, nullable=True)  # Null if absent
    max_marks = Column(Float, default=50)
    min_marks = Column(Float, default=18)
    is_absent = Column(Boolean, default=False)  # For "AB" entries
    remarks = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    student = relationship("Student")
    subject = relationship("Subject")
    exam_type = relationship("ExamType")
    academic_year = relationship("AcademicYear")
    class_section = relationship("ClassSection")