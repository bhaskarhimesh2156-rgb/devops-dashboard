"""
Shared request-scoped dependencies: DB session, Redis client, and the
current authenticated user resolved from the HttpOnly cookie.
"""
import uuid

import jwt
from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import UnauthorizedException
from app.core.security import decode_token
from app.db.session import get_db_session
from app.models.user import User
from app.repositories.user_repository import UserRepository


async def get_current_user(
    request: Request,
    session: AsyncSession = Depends(get_db_session),
) -> User:
    token = request.cookies.get(settings.COOKIE_NAME)
    if not token:
        raise UnauthorizedException("Not authenticated.")

    try:
        payload = decode_token(token)
    except jwt.ExpiredSignatureError:
        raise UnauthorizedException("Session expired. Please log in again.")
    except jwt.PyJWTError:
        raise UnauthorizedException("Invalid session.")

    if payload.get("type") != "access":
        raise UnauthorizedException("Invalid token type.")

    try:
        user_id = uuid.UUID(payload.get("sub"))
    except (TypeError, ValueError):
        raise UnauthorizedException("Invalid session.")

    repo = UserRepository(session)
    user = await repo.get_by_id(user_id)
    if user is None or not user.is_active:
        raise UnauthorizedException("Invalid session.")

    # If token_version doesn't match the DB, the token was issued before a
    # logout-all / password-change / deletion — reject even though the JWT
    # signature itself is still valid and unexpired.
    if payload.get("ver") != user.token_version:
        raise UnauthorizedException("Session no longer valid. Please log in again.")

    return user
