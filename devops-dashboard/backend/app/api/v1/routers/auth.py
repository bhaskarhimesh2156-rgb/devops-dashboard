"""
Auth endpoints: signup, login, refresh, logout, logout-all.

Access token is set as an HttpOnly, Secure, SameSite cookie so the JS
frontend never touches the raw JWT (mitigates token theft via XSS).
"""
from datetime import timedelta

import jwt
import redis.asyncio as redis
from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.exceptions import UnauthorizedException
from app.core.redis_client import get_redis_client
from app.core.security import decode_token
from app.db.session import get_db_session
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    SignupRequest,
    TokenResponse,
    UserOut,
)
from app.services.auth_service import AuthService

router = APIRouter()


def _set_auth_cookie(response: Response, access_token: str) -> None:
    response.set_cookie(
        key=settings.COOKIE_NAME,
        value=access_token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        domain=settings.COOKIE_DOMAIN or None,
        path="/",
    )
    # Refresh token as a separate, longer-lived, path-scoped cookie so it's
    # only ever sent to the refresh endpoint, minimizing exposure.


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        domain=settings.COOKIE_DOMAIN or None,
        path="/api/v1/auth",
    )


@router.post("/signup", response_model=TokenResponse, status_code=201)
async def signup(
    body: SignupRequest,
    response: Response,
    session: AsyncSession = Depends(get_db_session),
    redis_client: redis.Redis = Depends(get_redis_client),
):
    service = AuthService(session, redis_client)
    user = await service.signup(body.email, body.password, body.full_name)
    access, refresh = service.issue_tokens(user)
    _set_auth_cookie(response, access)
    _set_refresh_cookie(response, refresh)
    return TokenResponse(access_token=access, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenResponse)
async def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_db_session),
    redis_client: redis.Redis = Depends(get_redis_client),
):
    service = AuthService(session, redis_client)

    client_ip = request.client.host if request.client else "unknown"
    await service.check_ip_rate_limit(client_ip)

    user = await service.authenticate(body.email, body.password)
    access, refresh = service.issue_tokens(user)
    _set_auth_cookie(response, access)
    _set_refresh_cookie(response, refresh)
    return TokenResponse(access_token=access, user=UserOut.model_validate(user))


@router.post("/refresh", response_model=TokenResponse)
async def refresh(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_db_session),
    redis_client: redis.Redis = Depends(get_redis_client),
):
    token = request.cookies.get("refresh_token")
    if not token:
        raise UnauthorizedException("Not authenticated.")

    try:
        payload = decode_token(token)
    except jwt.ExpiredSignatureError:
        raise UnauthorizedException("Session expired. Please log in again.")
    except jwt.PyJWTError:
        raise UnauthorizedException("Invalid session.")

    if payload.get("type") != "refresh":
        raise UnauthorizedException("Invalid token type.")

    import uuid

    repo = UserRepository(session)
    user = await repo.get_by_id(uuid.UUID(payload["sub"]))
    if user is None or not user.is_active:
        raise UnauthorizedException("Invalid session.")

    service = AuthService(session, redis_client)
    access, new_refresh = service.issue_tokens(user)
    _set_auth_cookie(response, access)
    _set_refresh_cookie(response, new_refresh)
    return TokenResponse(access_token=access, user=UserOut.model_validate(user))


@router.post("/logout", status_code=204)
async def logout(response: Response):
    response.delete_cookie(settings.COOKIE_NAME, path="/")
    response.delete_cookie("refresh_token", path="/api/v1/auth")
    return None


@router.post("/logout-all", status_code=204)
async def logout_all(
    response: Response,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
    redis_client: redis.Redis = Depends(get_redis_client),
):
    service = AuthService(session, redis_client)
    await service.revoke_all_sessions(current_user)
    response.delete_cookie(settings.COOKIE_NAME, path="/")
    response.delete_cookie("refresh_token", path="/api/v1/auth")
    return None


@router.post("/change-password", status_code=204)
async def change_password(
    body: ChangePasswordRequest,
    response: Response,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
    redis_client: redis.Redis = Depends(get_redis_client),
):
    service = AuthService(session, redis_client)
    await service.change_password(current_user, body.current_password, body.new_password)
    # token_version was just bumped, invalidating the cookie this request
    # came in with — clear it so the client re-authenticates cleanly.
    response.delete_cookie(settings.COOKIE_NAME, path="/")
    response.delete_cookie("refresh_token", path="/api/v1/auth")
    return None


@router.post("/forgot-password", status_code=202)
async def forgot_password(
    body: ForgotPasswordRequest,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    redis_client: redis.Redis = Depends(get_redis_client),
):
    """
    Always returns 202 regardless of whether the email exists — this
    prevents attackers from using this endpoint to discover which emails
    are registered. Rate-limited by IP the same way login is, since it's
    another endpoint that sends something based on unauthenticated input.
    """
    service = AuthService(session, redis_client)
    client_ip = request.client.host if request.client else "unknown"
    await service.check_ip_rate_limit(client_ip)
    await service.request_password_reset(body.email)
    return {"message": "If an account exists for that email, a reset link has been sent."}


@router.post("/reset-password", status_code=204)
async def reset_password(
    body: ResetPasswordRequest,
    session: AsyncSession = Depends(get_db_session),
    redis_client: redis.Redis = Depends(get_redis_client),
):
    service = AuthService(session, redis_client)
    await service.reset_password(body.token, body.new_password)
    return None
