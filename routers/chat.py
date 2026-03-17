"""
Chat Assistant Router - MCP-inspired tool-based chat interface.

Provides a natural language interface to query:
1. Student details (by admission number or name)
2. Attendance history for a student
3. Assessment/marks details for a student

Uses a tool-calling pattern inspired by the Model Context Protocol (MCP),
where user messages are parsed for intent, matched to internal tools,
and executed against the database.
"""

import re
from datetime import date, timedelta
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, case, or_

from database import get_db
from auth import get_current_user
from models import (
    User, Student, Class, AttendanceLog, StudentExamMark,
    ExamType, Subject, AcademicYear, GradeCriteria,
    FeeStructure, FeePayment, ClassName,
    Staff, Department, StaffClassSection, StaffSubject,
    ClassSection, Section, StaffAttendance,
)

router = APIRouter(prefix="/api/chat", tags=["Chat Assistant"])


# ==================== SCHEMAS ====================

class ChatMessage(BaseModel):
    message: str


class ToolCall(BaseModel):
    tool: str
    params: Dict[str, Any]


class ChatResponse(BaseModel):
    reply: str
    tool_used: Optional[str] = None
    data: Optional[Any] = None
    suggestions: Optional[List[str]] = None


# ==================== INTENT DETECTION ====================

def detect_intent(message: str) -> ToolCall:
    """
    Parse the user's natural language message and determine which
    internal tool to call. Returns a ToolCall with the tool name
    and extracted parameters.
    """
    msg = message.strip().lower()

    # --- Greetings / Small Talk ---
    greeting_patterns = [
        r'^(hi|hello|hey|hola|howdy|good\s*(morning|afternoon|evening|night)|what\'?s\s*up|sup|yo)\b',
        r'^(how\s+are\s+you|how\s+do\s+you\s+do|nice\s+to\s+meet)',
        r'^(thanks?|thank\s*you|thx|ty)\b',
        r'^(bye|goodbye|see\s+you|later|good\s*bye|cya)\b',
        r'^(ok|okay|cool|great|awesome|nice|👍|😊)$',
    ]
    for pattern in greeting_patterns:
        if re.search(pattern, msg):
            greeting_type = 'farewell' if re.search(r'^(bye|goodbye|see\s+you|later|good\s*bye|cya)', msg) else \
                            'thanks' if re.search(r'^(thanks?|thank\s*you|thx|ty)', msg) else 'greeting'
            return ToolCall(tool="small_talk", params={"type": greeting_type, "original": message.strip()})

    # --- Staff Details ---
    staff_patterns = [
        r'(?:staff|teacher|employee)\s+(?:details?|info|information|profile)\s+(?:of|for|about)\s+(.+)',
        r'(?:details?|info|profile)\s+(?:of|for)\s+(?:staff|teacher|employee)\s+(.+)',
        r'(?:show|get|fetch|find)\s+(?:staff|teacher|employee)\s+(?:details?\s+)?(?:of|for)?\s*(.+)',
        r'(?:who\s+is)\s+(?:staff|teacher|employee)\s+(.+)',
        r'(?:what|which)\s+(?:subjects?|classes?)\s+(?:does|do|is)\s+(.+?)\s+(?:teach|handle|take)',
        r'(?:subjects?|classes?)\s+(?:of|for|taught\s+by)\s+(?:staff|teacher)?\s*(.+)',
        r'(.+?)\s+(?:teaches?|handles?)\s+(?:which|what)\s+(?:subjects?|classes?)',
    ]
    for pattern in staff_patterns:
        m = re.search(pattern, msg)
        if m and any(kw in msg for kw in ['staff', 'teacher', 'employee', 'teach', 'subject', 'class']):
            identifier = m.group(1).strip().strip('"\'\n')
            identifier = re.sub(r'^(of|for|staff|teacher|employee)\s+', '', identifier).strip()
            if identifier and len(identifier) > 1:
                return ToolCall(tool="staff_details", params={"identifier": identifier})

    # --- Staff Attendance ---
    staff_att_patterns = [
        r'(?:staff|teacher|employee)\s+attendance\s+(?:of|for)\s+(.+?)(?:\s+(?:for|last|past)\s+(\d+)\s+days?)?$',
        r'attendance\s+(?:of|for)\s+(?:staff|teacher|employee)\s+(.+?)(?:\s+(?:for|last|past)\s+(\d+)\s+days?)?$',
        r'(?:show|get|fetch)\s+(?:staff|teacher)\s+attendance\s+(?:of|for)?\s*(.+?)(?:\s+(?:for|last|past)\s+(\d+)\s+days?)?$',
    ]
    for pattern in staff_att_patterns:
        m = re.search(pattern, msg)
        if m and any(kw in msg for kw in ['staff', 'teacher', 'employee']) and 'attendance' in msg:
            identifier = m.group(1).strip().strip('"\'\n')
            days = int(m.group(2)) if m.group(2) else 30
            identifier = re.sub(r'^(of|for|staff|teacher|employee)\s+', '', identifier).strip()
            if identifier and len(identifier) > 1:
                return ToolCall(tool="staff_attendance", params={"identifier": identifier, "days": days})

    # --- Fee Details ---
    fee_patterns = [
        r'(?:fee|fees|payment|due|paid)\s+(?:of|for|details?\s+(?:of|for)?|summary\s+(?:of|for)?|status\s+(?:of|for)?)\s+(.+)',
        r'(?:show|get|fetch|find|check)\s+(?:fee|fees|payment|due)\s+(?:of|for)\s+(.+)',
        r'(.+?)\s+(?:fee|fees|fee\s*details|fee\s*summary|fee\s*status|payment\s*(?:details|history|status))',
        r'(?:how\s+much)\s+(?:fee|does)\s+(.+?)\s+(?:owe|due|paid|pay)',
        r'(?:fee|payment)\s+(?:history|details|summary|status)\s+(.+)',
        r'(?:pending|due|outstanding)\s+(?:fee|fees|amount)\s+(?:of|for)\s+(.+)',
    ]
    for pattern in fee_patterns:
        m = re.search(pattern, msg)
        if m and any(kw in msg for kw in ['fee', 'payment', 'due', 'paid', 'pending', 'outstanding']):
            identifier = m.group(1).strip().strip('"\'\n')
            identifier = re.sub(r'^(of|for|student)\s+', '', identifier).strip()
            if identifier:
                return ToolCall(tool="fee_details", params={"identifier": identifier})

    # --- Attendance History ---
    # Patterns: "attendance of 1234", "attendance for john", "attendance history 30 days"
    attendance_patterns = [
        r'attendance\s+(?:of|for|history\s+(?:of|for)?)\s+(.+?)(?:\s+(?:for|last|past)\s+(\d+)\s+days?)?$',
        r'attendance\s+(.+?)(?:\s+(?:for|last|past)\s+(\d+)\s+days?)?$',
        r'(?:show|get|fetch|find)\s+attendance\s+(?:of|for)\s+(.+?)(?:\s+(?:for|last|past)\s+(\d+)\s+days?)?$',
        r'(.+?)\s+attendance(?:\s+(?:for|last|past)\s+(\d+)\s+days?)?$',
    ]
    for pattern in attendance_patterns:
        m = re.search(pattern, msg)
        if m and any(kw in msg for kw in ['attendance', 'absent', 'present']):
            identifier = m.group(1).strip().strip('"\'')
            days = int(m.group(2)) if m.group(2) else 30
            # Clean up common filler words
            identifier = re.sub(r'^(of|for|student|history)\s+', '', identifier).strip()
            if identifier:
                return ToolCall(tool="attendance_history", params={"identifier": identifier, "days": days})

    # --- Marks / Assessment ---
    marks_patterns = [
        r'(?:marks|results?|assessment|exam|score|grade)s?\s+(?:of|for|details?\s+(?:of|for)?)\s+(.+)',
        r'(?:show|get|fetch|find)\s+(?:marks|results?|assessment|exam|score|grade)s?\s+(?:of|for)\s+(.+)',
        r'(.+?)\s+(?:marks|results?|assessment|exam|score|grade)s?',
        r'(?:how\s+(?:did|has|is))\s+(.+?)\s+(?:perform|score|do|did)',
    ]
    for pattern in marks_patterns:
        m = re.search(pattern, msg)
        if m and any(kw in msg for kw in ['mark', 'result', 'assess', 'exam', 'score', 'grade', 'perform']):
            identifier = m.group(1).strip().strip('"\'')
            identifier = re.sub(r'^(of|for|student)\s+', '', identifier).strip()
            if identifier:
                return ToolCall(tool="marks_details", params={"identifier": identifier})

    # --- Student Details ---
    student_patterns = [
        r'(?:student|details?|info|information|profile)\s+(?:of|for|about)\s+(.+)',
        r'(?:show|get|fetch|find|search|look\s*up|who\s+is)\s+(?:student\s+)?(.+)',
        r'(?:tell\s+me\s+about)\s+(.+)',
        r'(?:student)\s+(.+)',
    ]
    for pattern in student_patterns:
        m = re.search(pattern, msg)
        if m:
            identifier = m.group(1).strip().strip('"\'')
            identifier = re.sub(r'^(student|details?|of|for)\s+', '', identifier).strip()
            if identifier and identifier not in ('help', 'support', 'ticket', 'assist'):
                return ToolCall(tool="student_details", params={"identifier": identifier})

    # --- Explicit Help ---
    if re.search(r'^(help|commands?|menu|options?|what\s+can\s+you\s+do|how\s+to|assist)$', msg):
        return ToolCall(tool="help_menu", params={})

    # --- Technical Help / Raise Ticket ---
    if re.search(r'(raise|create|submit|open|new)\s*(a\s+)?(ticket|issue|bug|complaint|support)', msg) or \
       re.search(r'(technical|tech)\s*(help|support|issue|problem)', msg) or \
       re.search(r'report\s*(a\s+)?(bug|issue|problem|error)', msg) or \
       re.search(r'helpdesk|help\s*desk|service\s*now', msg):
        return ToolCall(tool="raise_ticket", params={})

    # --- Student Help ---
    if re.search(r'(student|find|search)\s*(details?\s*)?(help|info)', msg) or \
       re.search(r'how\s+to\s+(find|search|get)\s+(student|details|info)', msg):
        return ToolCall(tool="student_help", params={})

    # --- Staff Help ---
    if re.search(r'(staff|teacher|employee)\s*(details?\s*)?(help|info)', msg) or \
       re.search(r'how\s+to\s+(find|search|get)\s+(staff|teacher)', msg):
        return ToolCall(tool="staff_help", params={})

    # If message looks like an admission number or short name, default to student lookup
    if re.match(r'^[A-Za-z0-9/\-]+$', msg.strip()) and len(msg.strip()) <= 30:
        return ToolCall(tool="student_details", params={"identifier": msg.strip()})

    # --- Help / Unknown ---
    return ToolCall(tool="help_menu", params={})


# ==================== TOOLS ====================

def find_student(db: Session, identifier: str) -> Optional[Student]:
    """Find a student by admission number, name, or RFID."""
    # Try exact admission number match first
    student = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(
        Student.admission_number == identifier,
        Student.is_active == True
    ).first()
    if student:
        return student

    # Try case-insensitive admission number
    student = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(
        func.lower(Student.admission_number) == identifier.lower(),
        Student.is_active == True
    ).first()
    if student:
        return student

    # Try name search (first name or surname contains the query)
    students = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(
        Student.is_active == True,
        or_(
            func.lower(Student.first_name).contains(identifier.lower()),
            func.lower(Student.surname).contains(identifier.lower()),
            func.lower(Student.first_name + " " + func.coalesce(Student.surname, "")).contains(identifier.lower())
        )
    ).all()

    if len(students) == 1:
        return students[0]
    elif len(students) > 1:
        # Return the first match but note there are multiple
        return students[0]  # Caller can check for multiples separately

    return None


def find_students_multiple(db: Session, identifier: str) -> List[Student]:
    """Find all students matching a name/admission number."""
    # Exact admission number
    student = db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(
        func.lower(Student.admission_number) == identifier.lower(),
        Student.is_active == True
    ).first()
    if student:
        return [student]

    # Name search
    return db.query(Student).options(
        joinedload(Student.class_info)
    ).filter(
        Student.is_active == True,
        or_(
            func.lower(Student.first_name).contains(identifier.lower()),
            func.lower(Student.surname).contains(identifier.lower()),
            func.lower(Student.first_name + " " + func.coalesce(Student.surname, "")).contains(identifier.lower())
        )
    ).limit(10).all()


def tool_student_details(db: Session, identifier: str) -> ChatResponse:
    """Tool: Get student details by admission number or name."""
    students = find_students_multiple(db, identifier)

    if not students:
        return ChatResponse(
            reply=f"❌ No student found matching **\"{identifier}\"**. Please check the admission number or name and try again.",
            tool_used="student_details",
            suggestions=[
                "Try: student details of <admission_number>",
                "Try: find <student name>",
            ]
        )

    if len(students) > 1:
        # Multiple matches — list them
        lines = [f"🔍 Found **{len(students)} students** matching \"{identifier}\":\n"]
        student_data = []
        for i, s in enumerate(students, 1):
            cls = f"{s.class_info.class_name} - {s.class_info.section_name}" if s.class_info else "N/A"
            name = f"{s.first_name} {s.surname or ''}".strip()
            lines.append(f"**{i}.** {name} | Adm: `{s.admission_number}` | Class: {cls}")
            student_data.append({
                "id": s.id,
                "name": name,
                "admission_number": s.admission_number,
                "class": cls,
            })
        lines.append("\n💡 Please specify the exact admission number for detailed info.")
        return ChatResponse(
            reply="\n".join(lines),
            tool_used="student_details",
            data=student_data,
            suggestions=[f"student details of {s.admission_number}" for s in students[:3]]
        )

    # Single student found
    s = students[0]
    cls = f"{s.class_info.class_name} - {s.class_info.section_name}" if s.class_info else "N/A"
    name = f"{s.first_name} {s.surname or ''}".strip()

    details = {
        "id": s.id,
        "name": name,
        "admission_number": s.admission_number,
        "class": cls,
        "gender": s.gender,
        "date_of_birth": str(s.date_of_birth) if s.date_of_birth else None,
        "father_guardian": s.father_guardian_name,
        "mother": s.mother_name,
        "mobile": s.mobile_number,
        "email": s.email,
        "aadhaar": s.aadhaar_number,
        "pen": s.pen,
        "rfid": s.rfid_id,
        "blood_group": s.blood_group,
        "address": s.address,
        "admission_date": str(s.admission_date) if s.admission_date else None,
    }

    reply_lines = [
        f"## 🎓 Student Profile: {name}",
        "",
        f"| Field | Details |",
        f"|-------|---------|",
        f"| **Admission No** | {s.admission_number} |",
        f"| **Class** | {cls} |",
        f"| **Gender** | {s.gender or 'N/A'} |",
        f"| **Date of Birth** | {s.date_of_birth or 'N/A'} |",
        f"| **Father/Guardian** | {s.father_guardian_name or 'N/A'} |",
        f"| **Mother** | {s.mother_name or 'N/A'} |",
        f"| **Mobile** | {s.mobile_number or 'N/A'} |",
        f"| **Email** | {s.email or 'N/A'} |",
        f"| **Aadhaar** | {s.aadhaar_number or 'N/A'} |",
        f"| **PEN** | {s.pen or 'N/A'} |",
        f"| **Blood Group** | {s.blood_group or 'N/A'} |",
        f"| **RFID ID** | {s.rfid_id or 'N/A'} |",
        f"| **Address** | {s.address or 'N/A'} |",
    ]

    return ChatResponse(
        reply="\n".join(reply_lines),
        tool_used="student_details",
        data=details,
        suggestions=[
            f"attendance of {s.admission_number} last 30 days",
            f"marks of {s.admission_number}",
        ]
    )


def tool_attendance_history(db: Session, identifier: str, days: int = 30) -> ChatResponse:
    """Tool: Get attendance history for a student."""
    student = find_student(db, identifier)
    if not student:
        return ChatResponse(
            reply=f"❌ No student found matching **\"{identifier}\"**. Please check and try again.",
            tool_used="attendance_history",
            suggestions=["Try: attendance of <admission_number> last 30 days"]
        )

    name = f"{student.first_name} {student.surname or ''}".strip()
    cls = f"{student.class_info.class_name} - {student.class_info.section_name}" if student.class_info else "N/A"

    end_date = date.today()
    start_date = end_date - timedelta(days=days - 1)

    # Get attendance logs
    logs = db.query(AttendanceLog).filter(
        AttendanceLog.student_id == student.id,
        AttendanceLog.attendance_date >= start_date,
        AttendanceLog.attendance_date <= end_date
    ).order_by(AttendanceLog.attendance_date.desc()).all()

    # Count statuses
    present = sum(1 for l in logs if l.status in ("present", "late"))
    absent = sum(1 for l in logs if l.status == "absent")
    late = sum(1 for l in logs if l.status == "late")
    total_logged = len(logs)

    # Working days in range (Mon-Sat)
    working_days = sum(1 for d in range((end_date - start_date).days + 1)
                       if (start_date + timedelta(days=d)).weekday() < 6)

    not_marked = max(0, working_days - total_logged)
    total_absent = absent + not_marked
    percentage = round((present / working_days * 100), 1) if working_days > 0 else 0

    # Build day-wise table (last 15 entries max for readability)
    recent_logs = logs[:15]

    reply_lines = [
        f"## 📋 Attendance History: {name}",
        f"**Class:** {cls} | **Period:** Last {days} days ({start_date} to {end_date})",
        "",
        f"### Summary",
        f"| Metric | Count |",
        f"|--------|-------|",
        f"| Working Days | {working_days} |",
        f"| ✅ Present | {present} |",
        f"| ❌ Absent | {total_absent} |",
        f"| ⏰ Late | {late} |",
        f"| 📊 Attendance % | **{percentage}%** |",
        "",
    ]

    if recent_logs:
        reply_lines.append("### Recent Records")
        reply_lines.append("| Date | Status | Check-in | Check-out |")
        reply_lines.append("|------|--------|----------|-----------|")
        for log in recent_logs:
            status_icon = {"present": "✅", "absent": "❌", "late": "⏰", "half_day": "🔶"}.get(log.status, "❓")
            checkin = log.check_in_time.strftime("%I:%M %p") if log.check_in_time else "—"
            checkout = log.check_out_time.strftime("%I:%M %p") if log.check_out_time else "—"
            reply_lines.append(f"| {log.attendance_date} | {status_icon} {log.status.title()} | {checkin} | {checkout} |")

    data = {
        "student_id": student.id,
        "student_name": name,
        "class": cls,
        "period_days": days,
        "working_days": working_days,
        "present": present,
        "absent": total_absent,
        "late": late,
        "percentage": percentage,
    }

    return ChatResponse(
        reply="\n".join(reply_lines),
        tool_used="attendance_history",
        data=data,
        suggestions=[
            f"attendance of {student.admission_number} last 60 days",
            f"marks of {student.admission_number}",
            f"student details of {student.admission_number}",
        ]
    )


def tool_marks_details(db: Session, identifier: str) -> ChatResponse:
    """Tool: Get assessment / marks details for a student."""
    student = find_student(db, identifier)
    if not student:
        return ChatResponse(
            reply=f"❌ No student found matching **\"{identifier}\"**. Please check and try again.",
            tool_used="marks_details",
            suggestions=["Try: marks of <admission_number>"]
        )

    name = f"{student.first_name} {student.surname or ''}".strip()
    cls = f"{student.class_info.class_name} - {student.class_info.section_name}" if student.class_info else "N/A"

    # Get all marks for this student with related data
    marks = db.query(StudentExamMark).options(
        joinedload(StudentExamMark.subject),
        joinedload(StudentExamMark.exam_type),
        joinedload(StudentExamMark.academic_year),
    ).filter(
        StudentExamMark.student_id == student.id
    ).order_by(
        StudentExamMark.academic_year_id.desc(),
        StudentExamMark.exam_type_id,
        StudentExamMark.subject_id,
    ).all()

    if not marks:
        return ChatResponse(
            reply=f"📝 No exam marks found for **{name}** ({student.admission_number}).\n\nThe student may not have any marks entered yet.",
            tool_used="marks_details",
            data={"student_id": student.id, "student_name": name, "marks": []},
            suggestions=[
                f"attendance of {student.admission_number} last 30 days",
                f"student details of {student.admission_number}",
            ]
        )

    # Load grade criteria for grading
    grade_criteria = db.query(GradeCriteria).filter(
        GradeCriteria.is_active == True
    ).order_by(GradeCriteria.min_percentage.desc()).all()

    def get_grade(pct: float) -> str:
        for gc in grade_criteria:
            if gc.min_percentage <= pct <= gc.max_percentage:
                return gc.grade
        return "N/A"

    # Group by exam type
    exam_groups: Dict[str, List] = {}
    for mark in marks:
        exam_name = mark.exam_type.name if mark.exam_type else "Unknown"
        ay = mark.academic_year.name if mark.academic_year else ""
        key = f"{exam_name} ({ay})" if ay else exam_name
        if key not in exam_groups:
            exam_groups[key] = []
        exam_groups[key].append(mark)

    reply_lines = [
        f"## 📝 Assessment Report: {name}",
        f"**Class:** {cls} | **Admission No:** {student.admission_number}",
        "",
    ]

    all_marks_data = []

    for exam_key, exam_marks in exam_groups.items():
        reply_lines.append(f"### 📄 {exam_key}")
        reply_lines.append("| Subject | Marks | Max | Min | % | Grade | Status |")
        reply_lines.append("|---------|-------|-----|-----|---|-------|--------|")

        total_obtained = 0
        total_max = 0
        exam_data = {"exam": exam_key, "subjects": []}

        for m in exam_marks:
            subj = m.subject.name if m.subject else "Unknown"
            if m.is_absent:
                reply_lines.append(f"| {subj} | AB | {m.max_marks} | {m.min_marks} | — | — | ❌ Absent |")
                exam_data["subjects"].append({
                    "subject": subj, "marks": "AB", "max": m.max_marks,
                    "min": m.min_marks, "percentage": None, "grade": None, "status": "Absent"
                })
            else:
                obtained = m.marks_obtained or 0
                pct = round(obtained / m.max_marks * 100, 1) if m.max_marks > 0 else 0
                grade = get_grade(pct)
                passed = obtained >= (m.min_marks or 0)
                status = "✅ Pass" if passed else "❌ Fail"
                reply_lines.append(f"| {subj} | {obtained} | {m.max_marks} | {m.min_marks} | {pct}% | {grade} | {status} |")
                total_obtained += obtained
                total_max += m.max_marks
                exam_data["subjects"].append({
                    "subject": subj, "marks": obtained, "max": m.max_marks,
                    "min": m.min_marks, "percentage": pct, "grade": grade,
                    "status": "Pass" if passed else "Fail"
                })

        if total_max > 0:
            overall_pct = round(total_obtained / total_max * 100, 1)
            overall_grade = get_grade(overall_pct)
            reply_lines.append(f"| **Total** | **{total_obtained}** | **{total_max}** | — | **{overall_pct}%** | **{overall_grade}** | — |")
            exam_data["total_obtained"] = total_obtained
            exam_data["total_max"] = total_max
            exam_data["overall_percentage"] = overall_pct
            exam_data["overall_grade"] = overall_grade

        reply_lines.append("")
        all_marks_data.append(exam_data)

    return ChatResponse(
        reply="\n".join(reply_lines),
        tool_used="marks_details",
        data={"student_id": student.id, "student_name": name, "class": cls, "exams": all_marks_data},
        suggestions=[
            f"attendance of {student.admission_number} last 30 days",
            f"student details of {student.admission_number}",
        ]
    )


def tool_fee_details(db: Session, identifier: str) -> ChatResponse:
    """Tool: Get fee summary and payment history for a student."""
    student = find_student(db, identifier)
    if not student:
        return ChatResponse(
            reply=f"❌ No student found matching **\"{identifier}\"**. Please check and try again.",
            tool_used="fee_details",
            suggestions=["Try: fee details of <admission_number>", "Try: fees of <student name>"]
        )

    name = f"{student.first_name} {student.surname or ''}".strip()
    cls = f"{student.class_info.class_name} - {student.class_info.section_name}" if student.class_info else "N/A"

    # Get current academic year (fallback to latest active if none marked current)
    current_ay = db.query(AcademicYear).filter(AcademicYear.is_current == True).first()
    if not current_ay:
        current_ay = db.query(AcademicYear).filter(
            AcademicYear.is_active == True
        ).order_by(AcademicYear.id.desc()).first()
    if not current_ay:
        return ChatResponse(
            reply=f"⚠️ No current academic year is set. Please configure an academic year first.",
            tool_used="fee_details",
            suggestions=["student details of " + student.admission_number]
        )

    # Bridge: Student -> Class -> ClassName to get the correct class_name_id
    class_name_id = None
    if student.class_info:
        # Class model has class_name (string like "1 CLASS"), match it to ClassName.name
        cn = db.query(ClassName).filter(
            func.lower(ClassName.name) == func.lower(student.class_info.class_name)
        ).first()
        if cn:
            class_name_id = cn.id

    fee_structures = db.query(FeeStructure).filter(
        FeeStructure.academic_year_id == current_ay.id,
        FeeStructure.is_active == True
    ).all()

    # Filter to student's class if we resolved the class_name_id
    if class_name_id:
        class_fees = [f for f in fee_structures if f.class_name_id == class_name_id]
        if class_fees:
            fee_structures = class_fees

    # Get all payments for this student in current AY
    payments = db.query(FeePayment).filter(
        FeePayment.student_id == student.id,
        FeePayment.academic_year_id == current_ay.id,
        FeePayment.status == "completed"
    ).order_by(FeePayment.payment_date.desc()).all()

    total_fee = sum(f.amount for f in fee_structures)
    total_paid = sum(p.amount_paid for p in payments)
    total_due = max(0, total_fee - total_paid)

    # Build fee breakdown
    fee_breakdown = []
    for fs in fee_structures:
        paid_for_type = sum(p.amount_paid for p in payments if p.fee_structure_id == fs.id)
        due_for_type = max(0, fs.amount - paid_for_type)
        fee_breakdown.append({
            "fee_type": fs.fee_type,
            "amount": fs.amount,
            "paid": paid_for_type,
            "due": due_for_type,
            "frequency": fs.frequency,
            "mandatory": fs.is_mandatory,
        })

    # Build response — using card_type for adaptive card rendering
    card_data = {
        "card_type": "fee_summary",
        "student_id": student.id,
        "student_name": name,
        "admission_number": student.admission_number,
        "class": cls,
        "academic_year": current_ay.name if hasattr(current_ay, 'name') else str(current_ay.id),
        "total_fee": float(total_fee),
        "total_paid": float(total_paid),
        "total_due": float(total_due),
        "payment_percentage": round(total_paid / total_fee * 100, 1) if total_fee > 0 else 0,
        "fee_breakdown": fee_breakdown,
        "recent_payments": [
            {
                "date": p.payment_date.strftime("%Y-%m-%d") if p.payment_date else "N/A",
                "amount": float(p.amount_paid),
                "method": p.payment_method,
                "receipt": p.receipt_number or "N/A",
                "status": p.status,
            }
            for p in payments[:10]
        ],
    }

    # Text reply (also rendered, but adaptive card takes priority)
    reply_lines = [
        f"## 💰 Fee Summary: {name}",
        f"**Class:** {cls} | **Adm No:** {student.admission_number} | **AY:** {card_data['academic_year']}",
        "",
        f"| | Amount |",
        f"|---|---|",
        f"| **Total Fee** | ₹{total_fee:,.2f} |",
        f"| **Total Paid** | ₹{total_paid:,.2f} |",
        f"| **Balance Due** | ₹{total_due:,.2f} |",
        "",
    ]

    if fee_breakdown:
        reply_lines.append("### Fee Breakdown")
        reply_lines.append("| Fee Type | Amount | Paid | Due |")
        reply_lines.append("|----------|--------|------|-----|")
        for fb in fee_breakdown:
            reply_lines.append(f"| {fb['fee_type']} | ₹{fb['amount']:,.2f} | ₹{fb['paid']:,.2f} | ₹{fb['due']:,.2f} |")
        reply_lines.append("")

    if payments:
        reply_lines.append("### Recent Payments")
        reply_lines.append("| Date | Amount | Method | Receipt |")
        reply_lines.append("|------|--------|--------|---------|")
        for p in payments[:5]:
            dt = p.payment_date.strftime("%d %b %Y") if p.payment_date else "N/A"
            reply_lines.append(f"| {dt} | ₹{p.amount_paid:,.2f} | {p.payment_method.title()} | {p.receipt_number or 'N/A'} |")
    else:
        reply_lines.append("_No payments recorded yet for this academic year._")

    return ChatResponse(
        reply="\n".join(reply_lines),
        tool_used="fee_details",
        data=card_data,
        suggestions=[
            f"student details of {student.admission_number}",
            f"attendance of {student.admission_number} last 30 days",
            f"marks of {student.admission_number}",
        ]
    )


# ==================== STAFF TOOLS ====================

def find_staff(db: Session, identifier: str) -> Optional[Staff]:
    """Find a staff member by employee ID, name, or RFID."""
    # Try exact employee_id match
    staff = db.query(Staff).options(
        joinedload(Staff.department),
        joinedload(Staff.class_sections).joinedload(StaffClassSection.class_section).joinedload(ClassSection.class_name),
        joinedload(Staff.class_sections).joinedload(StaffClassSection.class_section).joinedload(ClassSection.section),
        joinedload(Staff.subjects).joinedload(StaffSubject.subject),
    ).filter(
        Staff.is_active == True,
        func.lower(Staff.employee_id) == identifier.lower()
    ).first()
    if staff:
        return staff

    # Try RFID
    staff = db.query(Staff).options(
        joinedload(Staff.department),
        joinedload(Staff.class_sections).joinedload(StaffClassSection.class_section).joinedload(ClassSection.class_name),
        joinedload(Staff.class_sections).joinedload(StaffClassSection.class_section).joinedload(ClassSection.section),
        joinedload(Staff.subjects).joinedload(StaffSubject.subject),
    ).filter(
        Staff.is_active == True,
        func.lower(Staff.rfid) == identifier.lower()
    ).first()
    if staff:
        return staff

    # Try name search
    results = db.query(Staff).options(
        joinedload(Staff.department),
        joinedload(Staff.class_sections).joinedload(StaffClassSection.class_section).joinedload(ClassSection.class_name),
        joinedload(Staff.class_sections).joinedload(StaffClassSection.class_section).joinedload(ClassSection.section),
        joinedload(Staff.subjects).joinedload(StaffSubject.subject),
    ).filter(
        Staff.is_active == True,
        or_(
            func.lower(Staff.first_name).contains(identifier.lower()),
            func.lower(Staff.last_name).contains(identifier.lower()),
            func.lower(Staff.first_name + " " + func.coalesce(Staff.last_name, "")).contains(identifier.lower())
        )
    ).limit(10).all()

    if len(results) == 1:
        return results[0]
    elif len(results) > 1:
        return results[0]  # Caller can handle multiples
    return None


def find_staff_multiple(db: Session, identifier: str) -> List[Staff]:
    """Find all staff matching a name / employee ID."""
    # Exact employee_id
    staff = db.query(Staff).options(
        joinedload(Staff.department),
        joinedload(Staff.class_sections).joinedload(StaffClassSection.class_section).joinedload(ClassSection.class_name),
        joinedload(Staff.class_sections).joinedload(StaffClassSection.class_section).joinedload(ClassSection.section),
        joinedload(Staff.subjects).joinedload(StaffSubject.subject),
    ).filter(
        Staff.is_active == True,
        func.lower(Staff.employee_id) == identifier.lower()
    ).first()
    if staff:
        return [staff]

    # Name search
    return db.query(Staff).options(
        joinedload(Staff.department),
        joinedload(Staff.class_sections).joinedload(StaffClassSection.class_section).joinedload(ClassSection.class_name),
        joinedload(Staff.class_sections).joinedload(StaffClassSection.class_section).joinedload(ClassSection.section),
        joinedload(Staff.subjects).joinedload(StaffSubject.subject),
    ).filter(
        Staff.is_active == True,
        or_(
            func.lower(Staff.first_name).contains(identifier.lower()),
            func.lower(Staff.last_name).contains(identifier.lower()),
            func.lower(Staff.first_name + " " + func.coalesce(Staff.last_name, "")).contains(identifier.lower())
        )
    ).limit(10).all()


def tool_staff_details(db: Session, identifier: str) -> ChatResponse:
    """Tool: Get staff details including subjects taught and class-sections."""
    staff_list = find_staff_multiple(db, identifier)

    if not staff_list:
        return ChatResponse(
            reply=f"❌ No staff member found matching **\"{identifier}\"**. Please check the name or employee ID and try again.",
            tool_used="staff_details",
            suggestions=[
                "Try: staff details of <employee_id>",
                "Try: teacher details of <name>",
            ]
        )

    if len(staff_list) > 1:
        lines = [f"🔍 Found **{len(staff_list)} staff members** matching \"{identifier}\":\n"]
        staff_data = []
        for i, s in enumerate(staff_list, 1):
            name = f"{s.first_name} {s.last_name or ''}".strip()
            dept = s.department.name if s.department else "N/A"
            lines.append(f"**{i}.** {name} | EmpID: `{s.employee_id or 'N/A'}` | Dept: {dept}")
            staff_data.append({"id": s.id, "name": name, "employee_id": s.employee_id, "department": dept})
        lines.append("\n💡 Please specify the exact employee ID or full name for detailed info.")
        return ChatResponse(
            reply="\n".join(lines),
            tool_used="staff_details",
            data=staff_data,
            suggestions=[f"staff details of {s.employee_id or s.first_name}" for s in staff_list[:3]]
        )

    # Single staff member found
    s = staff_list[0]
    name = f"{s.first_name} {s.last_name or ''}".strip()
    dept = s.department.name if s.department else "N/A"

    # Class-Sections
    cs_list = []
    for scs in s.class_sections:
        cs = scs.class_section
        cn = cs.class_name.name if cs and cs.class_name else "?"
        sec = cs.section.name if cs and cs.section else "?"
        cs_list.append(f"{cn} - {sec}")

    # Subjects
    subj_list = [ss.subject.name for ss in s.subjects if ss.subject]

    details = {
        "id": s.id,
        "name": name,
        "employee_id": s.employee_id,
        "department": dept,
        "designation": s.designation or "N/A",
        "gender": s.gender,
        "date_of_birth": str(s.date_of_birth) if s.date_of_birth else None,
        "mobile": s.mobile,
        "email": s.email,
        "qualification": s.qualification,
        "date_of_joining": str(s.date_of_joining) if s.date_of_joining else None,
        "class_sections": cs_list,
        "subjects": subj_list,
    }

    reply_lines = [
        f"## 👨‍🏫 Staff Profile: {name}",
        "",
        f"| Field | Details |",
        f"|-------|---------|" ,
        f"| **Employee ID** | {s.employee_id or 'N/A'} |",
        f"| **Department** | {dept} |",
        f"| **Designation** | {s.designation or 'N/A'} |",
        f"| **Gender** | {s.gender or 'N/A'} |",
        f"| **Date of Birth** | {s.date_of_birth or 'N/A'} |",
        f"| **Mobile** | {s.mobile or 'N/A'} |",
        f"| **Email** | {s.email or 'N/A'} |",
        f"| **Qualification** | {s.qualification or 'N/A'} |",
        f"| **Date of Joining** | {s.date_of_joining or 'N/A'} |",
        f"| **Aadhaar** | {s.aadhar_number or 'N/A'} |",
        f"| **RFID** | {s.rfid or 'N/A'} |",
        f"| **Address** | {s.address or 'N/A'} |",
        "",
    ]

    if cs_list:
        reply_lines.append("### 📚 Classes & Sections")
        for cs_name in cs_list:
            reply_lines.append(f"- {cs_name}")
        reply_lines.append("")
    else:
        reply_lines.append("_No class-section assignments._\n")

    if subj_list:
        reply_lines.append("### 📖 Subjects")
        for subj in subj_list:
            reply_lines.append(f"- {subj}")
        reply_lines.append("")
    else:
        reply_lines.append("_No subject assignments._\n")

    emp_key = s.employee_id or s.first_name
    return ChatResponse(
        reply="\n".join(reply_lines),
        tool_used="staff_details",
        data=details,
        suggestions=[
            f"staff attendance of {emp_key} last 30 days",
            f"staff details of <another_name>",
        ]
    )


def tool_staff_attendance(db: Session, identifier: str, days: int = 30) -> ChatResponse:
    """Tool: Get attendance history for a staff member."""
    staff_list = find_staff_multiple(db, identifier)

    if not staff_list:
        return ChatResponse(
            reply=f"❌ No staff member found matching **\"{identifier}\"**. Please check and try again.",
            tool_used="staff_attendance",
            suggestions=["Try: staff attendance of <employee_id> last 30 days"]
        )

    if len(staff_list) > 1:
        lines = [f"🔍 Found **{len(staff_list)} staff members** matching \"{identifier}\":\n"]
        staff_data = []
        for i, s in enumerate(staff_list, 1):
            name = f"{s.first_name} {s.last_name or ''}".strip()
            dept = s.department.name if s.department else "N/A"
            lines.append(f"**{i}.** {name} | EmpID: `{s.employee_id or 'N/A'}` | Dept: {dept}")
            staff_data.append({"id": s.id, "name": name, "employee_id": s.employee_id, "department": dept})
        lines.append("\n💡 Please specify the exact employee ID or full name to view attendance.")
        return ChatResponse(
            reply="\n".join(lines),
            tool_used="staff_attendance",
            data=staff_data,
            suggestions=[f"staff attendance of {s.employee_id or s.first_name} last {days} days" for s in staff_list[:3]]
        )

    staff = staff_list[0]
    name = f"{staff.first_name} {staff.last_name or ''}".strip()
    dept = staff.department.name if staff.department else "N/A"

    end_date = date.today()
    start_date = end_date - timedelta(days=days - 1)

    logs = db.query(StaffAttendance).filter(
        StaffAttendance.staff_id == staff.id,
        StaffAttendance.attendance_date >= start_date,
        StaffAttendance.attendance_date <= end_date
    ).order_by(StaffAttendance.attendance_date.desc()).all()

    present = sum(1 for l in logs if l.status in ("present", "late"))
    absent = sum(1 for l in logs if l.status == "absent")
    late = sum(1 for l in logs if l.status == "late")
    leave = sum(1 for l in logs if l.status == "leave")
    total_logged = len(logs)

    # Working days (Mon-Sat)
    working_days = sum(1 for d in range((end_date - start_date).days + 1)
                       if (start_date + timedelta(days=d)).weekday() < 6)

    not_marked = max(0, working_days - total_logged)
    total_absent = absent + not_marked
    percentage = round((present / working_days * 100), 1) if working_days > 0 else 0

    recent_logs = logs[:15]

    reply_lines = [
        f"## 📋 Staff Attendance: {name}",
        f"**Department:** {dept} | **Period:** Last {days} days ({start_date} to {end_date})",
        "",
        f"### Summary",
        f"| Metric | Count |",
        f"|--------|-------|",
        f"| Working Days | {working_days} |",
        f"| ✅ Present | {present} |",
        f"| ❌ Absent | {total_absent} |",
        f"| ⏰ Late | {late} |",
        f"| 🏖️ Leave | {leave} |",
        f"| 📊 Attendance % | **{percentage}%** |",
        "",
    ]

    if recent_logs:
        reply_lines.append("### Recent Records")
        reply_lines.append("| Date | Status | Check-in | Check-out |")
        reply_lines.append("|------|--------|----------|-----------|")
        for log in recent_logs:
            status_icon = {"present": "✅", "absent": "❌", "late": "⏰", "half_day": "🔶", "leave": "🏖️"}.get(log.status, "❓")
            checkin = log.check_in_time.strftime("%I:%M %p") if log.check_in_time else "—"
            checkout = log.check_out_time.strftime("%I:%M %p") if log.check_out_time else "—"
            reply_lines.append(f"| {log.attendance_date} | {status_icon} {log.status.title()} | {checkin} | {checkout} |")
    else:
        reply_lines.append("_No attendance records found for this period._")

    data = {
        "staff_id": staff.id,
        "staff_name": name,
        "department": dept,
        "period_days": days,
        "working_days": working_days,
        "present": present,
        "absent": total_absent,
        "late": late,
        "leave": leave,
        "percentage": percentage,
    }

    emp_key = staff.employee_id or staff.first_name
    return ChatResponse(
        reply="\n".join(reply_lines),
        tool_used="staff_attendance",
        data=data,
        suggestions=[
            f"staff attendance of {emp_key} last 60 days",
            f"staff details of {emp_key}",
        ]
    )


def tool_small_talk(talk_type: str, original: str) -> ChatResponse:
    """Tool: Handle greetings, thanks, and farewells."""
    import random

    if talk_type == 'thanks':
        replies = [
            "You're welcome! 😊 Let me know if you need anything else.",
            "Happy to help! Feel free to ask more questions.",
            "Anytime! I'm here whenever you need me. 🤖",
            "Glad I could help! What else would you like to know?",
        ]
    elif talk_type == 'farewell':
        replies = [
            "Goodbye! Have a great day! 👋",
            "See you later! Don't hesitate to come back anytime. 😊",
            "Bye! Take care! 🌟",
            "See you! I'll be here whenever you need help. 👋",
        ]
    else:
        replies = [
            f"Hello! 👋 I'm your School ERP Assistant. How can I help you today?",
            f"Hi there! 😊 I can help you with student details, attendance, marks, and fee information. What would you like to know?",
            f"Hey! 🤖 Welcome! Ask me about any student's details, attendance, marks or fee status.",
            f"Hello! Great to see you! I'm ready to help with student info, fees, attendance, or exam results.",
        ]

    return ChatResponse(
        reply=random.choice(replies),
        tool_used=None,
        data={"card_type": "text"},
        suggestions=[
            "student details of <admission_no>",
            "fees of <student>",
            "attendance of <student> last 30 days",
            "staff details of <name>",
        ]
    )


def tool_help() -> ChatResponse:
    """Tool: Show help / available commands."""
    return ChatResponse(
        reply=(
            "## 🤖 School Assistant — Available Commands\n\n"
            "I can help you find information about students and staff. Here's what I can do:\n\n"
            "### 1️⃣ Student Details\n"
            "Find student info by name or admission number.\n"
            "- `student details of 1234`\n"
            "- `find John`\n"
            "- `who is Ravi Kumar`\n\n"
            "### 2️⃣ Student Attendance\n"
            "Check attendance records for a student.\n"
            "- `attendance of 1234 last 30 days`\n"
            "- `attendance history of John`\n\n"
            "### 3️⃣ Marks / Assessment\n"
            "View exam marks and grades for a student.\n"
            "- `marks of 1234`\n"
            "- `results for John`\n\n"
            "### 4️⃣ Fee Details\n"
            "Check fee status, payments, and dues for a student.\n"
            "- `fee details of 1234`\n"
            "- `fees of John`\n\n"
            "### 5️⃣ Staff Details\n"
            "View staff info, subjects taught, and class-section assignments.\n"
            "- `staff details of RK`\n"
            "- `teacher details of <name>`\n"
            "- `what subjects does <name> teach`\n\n"
            "### 6️⃣ Staff Attendance\n"
            "Check attendance records for a staff member.\n"
            "- `staff attendance of <name> last 30 days`\n"
            "- `teacher attendance of <employee_id>`\n\n"
            "---\n"
            "💡 **Tip:** Use admission numbers, employee IDs, or names in any query!\n"
            "💬 **Tip:** You can also just say hi for a quick chat!"
        ),
        tool_used="help",
        data={"card_type": "text"},
        suggestions=[
            "student details of <admission_no>",
            "staff details of <name>",
            "attendance of <student> last 30 days",
            "fees of <student>",
        ]
    )


def tool_help_menu() -> ChatResponse:
    """Tool: Show help menu with two main options."""
    return ChatResponse(
        reply=(
            "## 🆘 How can I help you?\n\n"
            "Please choose one of the options below:\n\n"
            "**🎓 Student Details Help** — Learn how to find student information, attendance, marks, and fees\n\n"
            "**�‍🏫 Staff Details Help** — Look up staff details, subjects, classes, and attendance\n\n"
            "**�🛠️ Technical Help** — Report a bug, request a feature, or raise a support ticket to the development team"
        ),
        tool_used="help_menu",
        data={"card_type": "help_menu"},
        suggestions=[
            "Student Details Help",
            "Staff Details Help",
            "Technical Help",
        ]
    )


def tool_student_help() -> ChatResponse:
    """Tool: Show student-related help."""
    return ChatResponse(
        reply=(
            "## 🎓 Student Details Help\n\n"
            "Here's how to find information about students:\n\n"
            "### 🔍 Search by Admission Number\n"
            "Type the admission number directly:\n"
            "- `KTSN20251`\n"
            "- `student details of KTSN20251`\n\n"
            "### 🔍 Search by Name\n"
            "Type the student name:\n"
            "- `find Ravi Kumar`\n"
            "- `who is John`\n\n"
            "### 📋 Attendance\n"
            "- `attendance of KTSN20251`\n"
            "- `attendance of Ravi last 7 days`\n\n"
            "### 📝 Marks & Results\n"
            "- `marks of KTSN20251`\n"
            "- `results for Ravi`\n\n"
            "### 💰 Fee Details\n"
            "- `fees of KTSN20251`\n"
            "- `pending fees of Ravi`\n\n"
            "---\n"
            "💡 Just type any admission number or name and I'll look it up!"
        ),
        tool_used="student_help",
        data={"card_type": "text"},
        suggestions=[
            "student details of <admission_no>",
            "attendance of <student>",
            "marks of <student>",
            "fees of <student>",
            "help",
        ]
    )


def tool_staff_help() -> ChatResponse:
    """Tool: Show staff-related help."""
    return ChatResponse(
        reply=(
            "## 👨‍🏫 Staff Details Help\n\n"
            "Here's how to find information about staff members:\n\n"
            "### 🔍 Search by Name or Employee ID\n"
            "- `staff details of RK`\n"
            "- `teacher details of <employee_id>`\n\n"
            "### 📚 Subjects & Classes\n"
            "- `what subjects does <name> teach`\n"
            "- `which classes does <name> handle`\n\n"
            "### 📋 Staff Attendance\n"
            "- `staff attendance of <name> last 30 days`\n"
            "- `teacher attendance of <name>`\n\n"
            "---\n"
            "💡 Use staff name or employee ID in any query!"
        ),
        tool_used="staff_help",
        data={"card_type": "text"},
        suggestions=[
            "staff details of <name>",
            "staff attendance of <name> last 30 days",
            "help",
        ]
    )


def tool_raise_ticket() -> ChatResponse:
    """Tool: Prompt user to raise a support ticket."""
    return ChatResponse(
        reply=(
            "## 🛠️ Technical Support\n\n"
            "You can raise a ticket to report an issue or request a feature. "
            "The development team will be notified via email.\n\n"
            "Click the button below to open the ticket form:"
        ),
        tool_used="raise_ticket",
        data={"card_type": "raise_ticket"},
        suggestions=["help"],
    )


# ==================== ENDPOINT ====================

@router.post("/message", response_model=ChatResponse)
async def chat_message(
    body: ChatMessage,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Process a chat message using a tool-calling approach (MCP pattern).
    
    1. Parse the user's message to detect intent
    2. Route to the appropriate internal tool
    3. Execute the database query
    4. Return a formatted response
    """
    intent = detect_intent(body.message)

    if intent.tool == "student_details":
        return tool_student_details(db, intent.params["identifier"])
    elif intent.tool == "attendance_history":
        return tool_attendance_history(db, intent.params["identifier"], intent.params.get("days", 30))
    elif intent.tool == "marks_details":
        return tool_marks_details(db, intent.params["identifier"])
    elif intent.tool == "fee_details":
        return tool_fee_details(db, intent.params["identifier"])
    elif intent.tool == "staff_details":
        return tool_staff_details(db, intent.params["identifier"])
    elif intent.tool == "staff_attendance":
        return tool_staff_attendance(db, intent.params["identifier"], intent.params.get("days", 30))
    elif intent.tool == "small_talk":
        return tool_small_talk(intent.params.get("type", "greeting"), intent.params.get("original", ""))
    elif intent.tool == "help_menu":
        return tool_help_menu()
    elif intent.tool == "student_help":
        return tool_student_help()
    elif intent.tool == "staff_help":
        return tool_staff_help()
    elif intent.tool == "raise_ticket":
        return tool_raise_ticket()
    else:
        return tool_help_menu()
