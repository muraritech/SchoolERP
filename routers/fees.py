from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import Fees, User
from schemas import FeesCreate, FeesResponse, FeesUpdate, FeesDashboard
from auth import get_current_user, require_role
from services.fees_service import FeesService

router = APIRouter(prefix="/api/fees", tags=["Fees Management"])

@router.post("/", response_model=FeesResponse, summary="Create Fee Record")
async def create_fee(
    fee_data: FeesCreate,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db)
):
    """Create new fee record (Admin/Super Admin only)."""
    new_fee = Fees(**fee_data.model_dump())
    db.add(new_fee)
    db.commit()
    db.refresh(new_fee)
    return new_fee

@router.get("/", response_model=list[FeesResponse], summary="List Fees")
async def list_fees(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get list of all fee records."""
    fees = db.query(Fees).all()
    return fees

@router.get("/dashboard/summary", response_model=FeesDashboard, summary="Fees Dashboard")
async def get_fees_dashboard(
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db)
):
    """
    Get fees dashboard with summary statistics.
    Shows: total collected, pending, and breakdown by status.
    Admin/Super Admin only.
    """
    return FeesService.get_fees_dashboard(db)

@router.get("/{fee_id}", response_model=FeesResponse, summary="Get Fee Record")
async def get_fee(
    fee_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get fee record by ID."""
    fee = db.query(Fees).filter(Fees.id == fee_id).first()
    if not fee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Fee record not found"
        )
    return fee

@router.put("/{fee_id}", response_model=FeesResponse, summary="Update Fee Record")
async def update_fee(
    fee_id: int,
    fee_data: FeesUpdate,
    current_user: User = Depends(require_role("super_admin", "admin")),
    db: Session = Depends(get_db)
):
    """Update fee record (Admin/Super Admin only)."""
    fee = db.query(Fees).filter(Fees.id == fee_id).first()
    if not fee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Fee record not found"
        )
    
    update_data = fee_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(fee, field, value)
    
    db.commit()
    db.refresh(fee)
    return fee