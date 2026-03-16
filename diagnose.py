#!/usr/bin/env python3
"""
Diagnostic script to check database and authentication issues
"""

from sqlalchemy.orm import Session
from database import SessionLocal
from models import User, Role
from auth import AuthService
from services.auth_service import UserAuthService

def diagnose():
    """Run diagnostics on database and auth."""
    print("=" * 60)
    print("Database & Authentication Diagnostics")
    print("=" * 60)
    print()
    
    db: Session = SessionLocal()
    
    try:
        # 1. Check roles
        print("1. Checking Roles Table:")
        roles = db.query(Role).all()
        if roles:
            print(f"   [OK] Found {len(roles)} role(s):")
            for role in roles:
                print(f"      - {role.name}: {role.description}")
        else:
            print("   [ERROR] No roles found in database")
        print()
        
        # 2. Check users
        print("2. Checking Users Table:")
        users = db.query(User).all()
        if users:
            print(f"   [OK] Found {len(users)} user(s):")
            for user in users:
                role_name = user.role.name if user.role else "N/A"
                print(f"      - {user.email} (role: {role_name}, active: {user.is_active})")
        else:
            print("   [ERROR] No users found in database")
        print()
        
        # 3. Try authenticate admin
        print("3. Testing Authentication:")
        try:
            user = UserAuthService.authenticate_user(
                email="admin@gmail.com",
                password="admin@12345",
                db=db
            )
            print(f"   [OK] Authentication successful for {user.email}")
            print(f"      User ID: {user.id}, Role: {user.role.name}")
            
            # Create token
            token = AuthService.create_access_token(user.id, user.role.name)
            print(f"   [OK] JWT Token created: {token[:50]}...")
            
        except Exception as e:
            print(f"   [ERROR] Authentication failed: {e}")
        
        print()
        
    finally:
        db.close()
    
    print("=" * 60)

if __name__ == "__main__":
    diagnose()
