#!/usr/bin/env python3
"""
Create sample classes for testing student creation
"""

from sqlalchemy.orm import Session
from database import SessionLocal
from models import Class

def create_classes():
    """Create sample classes."""
    db: Session = SessionLocal()
    
    try:
        # Check if classes already exist
        existing = db.query(Class).count()
        if existing > 0:
            print(f"Classes already exist: {existing} found")
            return
        
        classes_data = [
            {"name": "1 CLASS - A", "class_name": "1 CLASS", "section_name": "A", "capacity": 40},
            {"name": "1 CLASS - B", "class_name": "1 CLASS", "section_name": "B", "capacity": 40},
            {"name": "2 CLASS - A", "class_name": "2 CLASS", "section_name": "A", "capacity": 40},
            {"name": "2 CLASS - B", "class_name": "2 CLASS", "section_name": "B", "capacity": 40},
            {"name": "3 CLASS - A", "class_name": "3 CLASS", "section_name": "A", "capacity": 40},
            {"name": "3 CLASS - B", "class_name": "3 CLASS", "section_name": "B", "capacity": 40},
            {"name": "4 CLASS - A", "class_name": "4 CLASS", "section_name": "A", "capacity": 40},
            {"name": "5 CLASS - A", "class_name": "5 CLASS", "section_name": "A", "capacity": 40},
            {"name": "6 CLASS - A", "class_name": "6 CLASS", "section_name": "A", "capacity": 40},
            {"name": "7 CLASS - A", "class_name": "7 CLASS", "section_name": "A", "capacity": 40},
            {"name": "8 CLASS - A", "class_name": "8 CLASS", "section_name": "A", "capacity": 40},
            {"name": "9 CLASS - A", "class_name": "9 CLASS", "section_name": "A", "capacity": 40},
            {"name": "10 CLASS - A", "class_name": "10 CLASS", "section_name": "A", "capacity": 40},
        ]
        
        for class_data in classes_data:
            new_class = Class(**class_data)
            db.add(new_class)
        
        db.commit()
        print(f"[OK] Created {len(classes_data)} classes")
        
        # Show created classes
        classes = db.query(Class).all()
        for cls in classes:
            print(f"   - {cls.name} (ID: {cls.id})")
        
    except Exception as e:
        print(f"[ERROR] {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    print("=" * 60)
    print("Creating Sample Classes")
    print("=" * 60)
    create_classes()
