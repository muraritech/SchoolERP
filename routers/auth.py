from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from schemas import LoginRequest, TokenResponse, UserCreate, UserResponse
from auth import AuthService, require_role, get_current_user
from services.auth_service import UserAuthService
from models import User

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

@router.post("/login", response_model=TokenResponse, summary="User Login")
async def login(
    credentials: LoginRequest,
    db: Session = Depends(get_db)
):
    """
    Login endpoint for all user roles.
    
    Returns JWT token on successful authentication.
    """
    user = UserAuthService.authenticate_user(
        email=credentials.email,
        password=credentials.password,
        db=db
    )
    
    access_token = AuthService.create_access_token(
        user_id=user.id,
        role=user.role.name
    )
    
    return TokenResponse(
        access_token=access_token,
        user_id=user.id,
        role=user.role.name
    )

@router.post("/register", response_model=UserResponse, summary="Register New User")
async def register(
    user_data: UserCreate,
    db: Session = Depends(get_db)
):
    """
    Register new user (Super Admin only).
    """
    user = UserAuthService.create_user(user_data, db)
    return UserResponse.from_orm(user)

@router.get("/users", response_model=List[UserResponse], summary="List All Users")
async def list_users(
    current_user: User = Depends(require_role("super_admin")),
    db: Session = Depends(get_db)
):
    """
    Get list of all users in the system (Super Admin only).
    
    Returns a list of all users with their details.
    """
    users = db.query(User).all()
    return [UserResponse.from_orm(user) for user in users]