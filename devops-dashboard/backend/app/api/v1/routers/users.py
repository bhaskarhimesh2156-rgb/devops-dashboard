"""
Users router: current-user profile and account deletion.

Account deletion is permanent and requires password re-entry plus an
explicit confirm=true flag so it can't be triggered by a stray click or a
CSRF'd request that merely reached the endpoint.
"""
import redis.asyncio as redis
from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.exceptions import BadRequestException
from app.core.redis_client import get_redis_client
from app.db.session import get_db_session
from app.models.user import User
from app.schemas.auth import DeleteAccountRequest, UserOut
from app.services.auth_service import AuthService

router = APIRouter()


@router.get("/me", response_model=UserOut)
async def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.delete("/me", status_code=204)
async def delete_me(
    body: DeleteAccountRequest,
    response: Response,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
    redis_client: redis.Redis = Depends(get_redis_client),
):
    if not body.confirm:
        raise BadRequestException("You must set confirm=true to delete your account.")

    service = AuthService(session, redis_client)
    await service.delete_account(current_user, body.password)

    response.delete_cookie(settings.COOKIE_NAME, path="/")
    response.delete_cookie("refresh_token", path="/api/v1/auth")
    return None
