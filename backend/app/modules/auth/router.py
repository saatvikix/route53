
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.dependencies import (
    get_db,
    get_current_user,
)

from app.core.schemas import MessageResponse

from app.modules.auth.models import User
from app.modules.auth import service

from app.modules.auth.schemas import (
    SignupRequest,
    LoginRequest,
    LoginResponse,
    UserResponse,
)


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"],
)


@router.post(
    "/signup",
    response_model=UserResponse,
    status_code=201,
)
def signup(
    data: SignupRequest,
    db: Session = Depends(get_db),
):

    user = service.signup(db, data)

    return service.serialize_user(user)


@router.post(
    "/login",
    response_model=LoginResponse,
)
def login(
    data: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
):

    user = service.login(db, data)

    request.session.clear()

    request.session["user_id"] = user.id

    return LoginResponse(
        message="Login successful",
        user=service.serialize_user(user),
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
)
def logout(request: Request):

    request.session.clear()

    return MessageResponse(
        message="Logout successful"
    )


@router.get(
    "/me",
    response_model=UserResponse,
)
def current_user(
    user: User = Depends(get_current_user),
):

    return service.serialize_user(user)
