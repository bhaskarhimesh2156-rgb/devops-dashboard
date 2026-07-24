"""
Auth business logic.

Every state change here (new user, failed-attempt counter, lockout,
token_version bump, deletion, password change) is written through
UserRepository and committed to Postgres — nothing is kept only in memory
or in the JWT. The JWT only carries the user id + token_version; the DB
row is always the source of truth. Password-reset tokens are the one
exception: they live in Redis (hashed, one-time-use, auto-expiring) since
they're short-lived, sensitive, and should never touch Postgres or logs.
"""
import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

import redis.asyncio as redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.email import send_email
from app.core.exceptions import ConflictException, ForbiddenException, UnauthorizedException
from app.core.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories.user_repository import UserRepository

_RESET_TOKEN_PREFIX = "pwreset:"


class AuthService:
    def __init__(self, session: AsyncSession, redis_client: redis.Redis):
        self.session = session
        self.repo = UserRepository(session)
        self.redis = redis_client

    async def signup(self, email: str, password: str, full_name: str | None) -> User:
        email = email.lower().strip()
        existing = await self.repo.get_by_email(email)
        if existing:
            raise ConflictException("An account with this email already exists.")

        user = User(
            email=email,
            hashed_password=hash_password(password),
            full_name=full_name,
        )
        user = await self.repo.create(user)
        await self.repo.commit()
        return user

    async def check_ip_rate_limit(self, ip: str) -> None:
        key = f"login_rate:{ip}"
        count = await self.redis.incr(key)
        if count == 1:
            await self.redis.expire(key, settings.LOGIN_IP_RATE_WINDOW_SECONDS)
        if count > settings.LOGIN_IP_RATE_LIMIT:
            raise ForbiddenException(
                "Too many login attempts from this network. Please try again shortly."
            )

    async def authenticate(self, email: str, password: str) -> User:
        email = email.lower().strip()
        user = await self.repo.get_by_email(email)

        if user is None:
            hash_password(password)  # burn roughly the same time as a real verify
            raise UnauthorizedException("Incorrect email or password.")

        now = datetime.now(timezone.utc)
        if user.locked_until and user.locked_until > now:
            remaining = int((user.locked_until - now).total_seconds() // 60) + 1
            raise ForbiddenException(
                f"Account temporarily locked due to repeated failed logins. "
                f"Try again in {remaining} minute(s)."
            )

        if not verify_password(password, user.hashed_password):
            user.failed_login_attempts += 1
            if user.failed_login_attempts >= settings.LOGIN_MAX_ATTEMPTS:
                user.locked_until = now + timedelta(minutes=settings.LOGIN_LOCKOUT_MINUTES)
                user.failed_login_attempts = 0
            await self.repo.commit()
            raise UnauthorizedException("Incorrect email or password.")

        if not user.is_active:
            raise ForbiddenException("This account has been deactivated.")

        user.failed_login_attempts = 0
        user.locked_until = None
        await self.repo.commit()
        return user

    def issue_tokens(self, user: User) -> tuple[str, str]:
        claims = {"ver": user.token_version, "role": user.role}
        access = create_access_token(str(user.id), extra_claims=claims)
        refresh = create_refresh_token(str(user.id))
        return access, refresh

    async def revoke_all_sessions(self, user: User) -> None:
        """Bump token_version so every previously issued refresh/access
        token for this user is rejected on next use (logout-all-devices,
        password change, or account deletion)."""
        user.token_version += 1
        await self.repo.commit()

    async def delete_account(self, user: User, password: str) -> None:
        if not verify_password(password, user.hashed_password):
            raise UnauthorizedException("Incorrect password.")
        await self.repo.delete(user)
        await self.repo.commit()

    async def change_password(self, user: User, current_password: str, new_password: str) -> None:
        if not verify_password(current_password, user.hashed_password):
            raise UnauthorizedException("Current password is incorrect.")
        user.hashed_password = hash_password(new_password)
        user.token_version += 1  # log out every other session on password change
        await self.repo.commit()

    async def check_reset_rate_limit(self, key: str) -> None:
        """Applied to both IP and email so the endpoint can't be used to
        spam a target's inbox or to enumerate registered emails via timing."""
        redis_key = f"reset_rate:{key}"
        count = await self.redis.incr(redis_key)
        if count == 1:
            await self.redis.expire(redis_key, settings.RESET_REQUEST_RATE_WINDOW_SECONDS)
        if count > settings.RESET_REQUEST_RATE_LIMIT:
            raise ForbiddenException(
                "Too many password reset requests. Please try again later."
            )

    async def request_password_reset(self, email: str) -> None:
        """
        Always succeeds from the caller's point of view (no 'email not
        found' response) so this endpoint can't be used to enumerate which
        emails have accounts. If the email does match a user, a one-time
        token is stored in Redis (hashed, not the raw token — the same
        principle as never storing plaintext passwords) and emailed to
        them; the raw token is never persisted in Postgres or logged.
        """
        email = email.lower().strip()
        user = await self.repo.get_by_email(email)
        if user is None:
            return

        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
        redis_key = f"{_RESET_TOKEN_PREFIX}{token_hash}"
        await self.redis.set(
            redis_key,
            str(user.id),
            ex=settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES * 60,
        )

        reset_link = f"{settings.FRONTEND_URL}/reset-password?token={raw_token}"
        await send_email(
            to_email=user.email,
            subject="Reset your NexusOps password",
            body=(
                f"We received a request to reset your password.\n\n"
                f"Reset it here (expires in {settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES} minutes):\n"
                f"{reset_link}\n\n"
                f"If you didn't request this, you can safely ignore this email."
            ),
        )

    async def reset_password(self, token: str, new_password: str) -> None:
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        redis_key = f"{_RESET_TOKEN_PREFIX}{token_hash}"

        user_id = await self.redis.get(redis_key)
        if user_id is None:
            raise UnauthorizedException("This reset link is invalid or has expired.")

        user = await self.repo.get_by_id(uuid.UUID(user_id))
        if user is None:
            raise UnauthorizedException("This reset link is invalid or has expired.")

        user.hashed_password = hash_password(new_password)
        # Resetting the password also invalidates every existing session —
        # if someone else had gained access to the account, this locks
        # them out immediately.
        user.token_version += 1
        user.failed_login_attempts = 0
        user.locked_until = None
        await self.repo.commit()

        # One-time use: delete the token immediately after a successful reset.
        await self.redis.delete(redis_key)
