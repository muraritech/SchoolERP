#!/usr/bin/env python3
"""
Database initialization script - Create default roles and admin user
Run this script once after creating the database tables
"""

from sqlalchemy.orm import Session
from database import engine, SessionLocal, Base
from models import Role, User
from auth import AuthService

def init_database():
    """Initialize database with default roles and admin user."""
    
    # Create all tables first
    Base.metadata.create_all(bind=engine)
    print("✓ Database tables created")
    
    db: Session = SessionLocal()
    
    try:
        # 1. Create default roles if they don't exist
        roles_data = [
            {"name": "super_admin", "description": "Super Administrator with full access"},
            {"name": "admin", "description": "Administrator with management access"},
            {"name": "teacher", "description": "Teacher with class and marks management"},
            {"name": "student", "description": "Student with read-only access"},
            {"name": "parent", "description": "Parent with student progress access"},
        ]
        
        roles_created = []
        for role_data in roles_data:
            existing_role = db.query(Role).filter(Role.name == role_data["name"]).first()
            if not existing_role:
                new_role = Role(**role_data)
                db.add(new_role)
                roles_created.append(role_data["name"])
            else:
                print(f"  ℹ Role '{role_data['name']}' already exists")
        
        db.commit()
        if roles_created:
            print(f"✓ Roles created: {', '.join(roles_created)}")
        
        # 2. Create default admin user if doesn't exist
        admin_email = "admin@gmail.com"
        existing_admin = db.query(User).filter(User.email == admin_email).first()
        
        if not existing_admin:
            # Get super_admin role
            super_admin_role = db.query(Role).filter(Role.name == "super_admin").first()
            
            if super_admin_role:
                admin_user = User(
                    email=admin_email,
                    username="admin",
                    full_name="Administrator",
                    phone="9999999999",
                    hashed_password=AuthService.hash_password("admin@12345"),
                    role_id=super_admin_role.id,
                    is_active=True
                )
                db.add(admin_user)
                db.commit()
                print(f"✓ Default admin user created")
                print(f"  Email: {admin_email}")
                print(f"  Password: admin@12345")
                print(f"  Role: super_admin")
            else:
                print("✗ Super admin role not found")
        else:
            print(f"ℹ Admin user '{admin_email}' already exists")
        
        # 3. Create sadmin user
        sadmin_email = "sadmin@gmail.com"
        existing_sadmin = db.query(User).filter(User.email == sadmin_email).first()
        
        if not existing_sadmin:
            admin_role = db.query(Role).filter(Role.name == "admin").first()
            
            if admin_role:
                sadmin_user = User(
                    email=sadmin_email,
                    username="sadmin",
                    full_name="School Administrator",
                    phone="9999999998",
                    hashed_password=AuthService.hash_password("sadmin@12345"),
                    role_id=admin_role.id,
                    is_active=True
                )
                db.add(sadmin_user)
                db.commit()
                print(f"✓ School admin user created")
                print(f"  Email: {sadmin_email}")
                print(f"  Password: sadmin@12345")
                print(f"  Role: admin")
            else:
                print("✗ Admin role not found")
        else:
            print(f"ℹ User '{sadmin_email}' already exists")
        
        print()
        print("=" * 60)
        print("DATABASE INITIALIZATION COMPLETE")
        print("=" * 60)
        print()
        print("Test credentials:")
        print("  Admin User:")
        print("    Email: admin@gmail.com")
        print("    Password: admin@12345")
        print()
        print("  School Admin User:")
        print("    Email: sadmin@gmail.com")
        print("    Password: sadmin@12345")
        print()
        
    except Exception as e:
        print(f"✗ Error: {e}")
        db.rollback()
        return False
    finally:
        db.close()
    
    return True

if __name__ == "__main__":
    import sys
    
    print("=" * 60)
    print("School ERP Database Initialization")
    print("=" * 60)
    print()
    
    success = init_database()
    sys.exit(0 if success else 1)
