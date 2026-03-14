from sqlalchemy import func, and_
from sqlalchemy.orm import Session
from models import Fees, FeeStatusEnum
from schemas import FeesDashboard
from datetime import datetime

class FeesService:
    """Service for fees management."""
    
    @staticmethod
    def get_fees_dashboard(db: Session) -> FeesDashboard:
        """
        Get fees dashboard with summary statistics.
        Shows: fees paid, pending, and total collected.
        """
        # Total collected (paid fees)
        total_collected = db.query(
            func.sum(Fees.amount)
        ).filter(
            Fees.status == FeeStatusEnum.PAID
        ).scalar() or 0.0
        
        # Total pending
        total_pending = db.query(
            func.sum(Fees.amount)
        ).filter(
            Fees.status == FeeStatusEnum.PENDING
        ).scalar() or 0.0
        
        # Total partially paid
        total_partially_paid = db.query(
            func.sum(Fees.amount)
        ).filter(
            Fees.status == FeeStatusEnum.PARTIALLY_PAID
        ).scalar() or 0.0
        
        # Count students with different fee statuses
        total_students = db.query(func.count(Fees.student_id.distinct())).scalar() or 0
        
        students_paid = db.query(
            func.count(Fees.student_id.distinct())
        ).filter(
            Fees.status == FeeStatusEnum.PAID
        ).scalar() or 0
        
        students_pending = db.query(
            func.count(Fees.student_id.distinct())
        ).filter(
            Fees.status.in_([FeeStatusEnum.PENDING, FeeStatusEnum.PARTIALLY_PAID])
        ).scalar() or 0
        
        return FeesDashboard(
            total_collected=total_collected,
            total_pending=total_pending,
            total_partially_paid=total_partially_paid,
            total_students=total_students,
            students_paid=students_paid,
            students_pending=students_pending
        )