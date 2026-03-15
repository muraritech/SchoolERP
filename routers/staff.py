from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
from models import Staff, Department, User
from schemas import StaffCreate, StaffResponse, StaffUpdate
from auth import get_current_user, require_role

router = APIRouter(prefix="/api/staff", tags=["Staff"])


def _staff_to_response(s: Staff) -> dict:
    """Convert Staff ORM object to response dict with department_name."""
    data = {
        "id": s.id,
        "rfid": s.rfid,
        "employee_id": s.employee_id,
        "first_name": s.first_name,
        "last_name": s.last_name,
        "father_name": s.father_name,
        "gender": s.gender,
        "date_of_birth": s.date_of_birth,
        "mobile": s.mobile,
        "email": s.email,
        "aadhar_number": s.aadhar_number,
        "address": s.address,
        "qualification": s.qualification,
        "designation": s.designation,
        "department_id": s.department_id,
        "department_name": s.department.name if s.department else None,
        "date_of_joining": s.date_of_joining,
        "salary": s.salary,
        "photo_data": s.photo_data,
        "is_active": s.is_active,
        "created_at": s.created_at,
        "updated_at": s.updated_at,
    }
    return data


@router.post("/", response_model=StaffResponse, summary="Add Staff Member")
async def create_staff(
    data: StaffCreate,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    # Validate department if provided
    if data.department_id:
        dept = db.query(Department).filter(Department.id == data.department_id).first()
        if not dept:
            raise HTTPException(status_code=400, detail="Department not found")

    # Check RFID uniqueness
    if data.rfid:
        existing = db.query(Staff).filter(Staff.rfid == data.rfid).first()
        if existing:
            raise HTTPException(status_code=400, detail="RFID already assigned to another staff member")

    # Check employee_id uniqueness
    if data.employee_id:
        existing = db.query(Staff).filter(Staff.employee_id == data.employee_id).first()
        if existing:
            raise HTTPException(status_code=400, detail="Employee ID already exists")

    staff = Staff(**data.model_dump())
    db.add(staff)
    db.commit()
    db.refresh(staff)
    return _staff_to_response(staff)


@router.get("/", response_model=List[StaffResponse], summary="List Staff")
async def list_staff(
    department_id: Optional[int] = Query(None, description="Filter by department"),
    search: Optional[str] = Query(None, description="Search by name, RFID, mobile"),
    include_inactive: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Staff)

    if not include_inactive:
        query = query.filter(Staff.is_active == True)

    if department_id:
        query = query.filter(Staff.department_id == department_id)

    if search:
        search_term = f"%{search}%"
        query = query.filter(
            (Staff.first_name.ilike(search_term))
            | (Staff.last_name.ilike(search_term))
            | (Staff.rfid.ilike(search_term))
            | (Staff.mobile.ilike(search_term))
            | (Staff.employee_id.ilike(search_term))
        )

    staff_list = query.order_by(Staff.first_name, Staff.id).all()
    return [_staff_to_response(s) for s in staff_list]


@router.get("/{staff_id}", response_model=StaffResponse, summary="Get Staff Member")
async def get_staff(
    staff_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    staff = db.query(Staff).filter(Staff.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    return _staff_to_response(staff)


@router.put("/{staff_id}", response_model=StaffResponse, summary="Update Staff Member")
async def update_staff(
    staff_id: int,
    data: StaffUpdate,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    staff = db.query(Staff).filter(Staff.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")

    update_data = data.model_dump(exclude_unset=True)

    # Validate department if being updated
    if "department_id" in update_data and update_data["department_id"]:
        dept = db.query(Department).filter(Department.id == update_data["department_id"]).first()
        if not dept:
            raise HTTPException(status_code=400, detail="Department not found")

    # Check RFID uniqueness
    if "rfid" in update_data and update_data["rfid"]:
        existing = db.query(Staff).filter(
            Staff.rfid == update_data["rfid"], Staff.id != staff_id
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="RFID already assigned to another staff member")

    # Check employee_id uniqueness
    if "employee_id" in update_data and update_data["employee_id"]:
        existing = db.query(Staff).filter(
            Staff.employee_id == update_data["employee_id"], Staff.id != staff_id
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="Employee ID already exists")

    for key, val in update_data.items():
        setattr(staff, key, val)

    db.commit()
    db.refresh(staff)
    return _staff_to_response(staff)


@router.delete("/{staff_id}", status_code=204, summary="Delete Staff Member (soft)")
async def delete_staff(
    staff_id: int,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    staff = db.query(Staff).filter(Staff.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    staff.is_active = False
    db.commit()
    return None


@router.delete("/{staff_id}/permanent", status_code=204, summary="Permanently Delete Staff")
async def permanent_delete_staff(
    staff_id: int,
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db),
):
    staff = db.query(Staff).filter(Staff.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    db.delete(staff)
    db.commit()
    return None
