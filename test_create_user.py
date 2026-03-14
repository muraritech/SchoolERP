#!/usr/bin/env python
"""Test the create_user function directly."""

from database import SessionLocal
from schemas import UserCreate
from services.auth_service import UserAuthService

# Test data
user_data = UserCreate(
    email="santosh@gmail.com",
    username="santosh",
    full_name="santhosh murarikar",
    phone="8125771789",
    role_id=2,
    password="DareDevil@071520"
)

db = SessionLocal()

try:
    print(f"Creating user: {user_data.email}")
    user = UserAuthService.create_user(user_data, db)
    print(f"✅ User created successfully!")
    print(f"   ID: {user.id}")
    print(f"   Email: {user.email}")
    print(f"   Username: {user.username}")
    print(f"   Role ID: {user.role_id}")
except Exception as e:
    print(f"❌ Error: {type(e).__name__}")
    print(f"   Details: {str(e)}")
finally:
    db.close()
