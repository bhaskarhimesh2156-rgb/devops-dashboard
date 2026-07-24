"""
User model.

Holds authentication + account state. Passwords are never stored in
plaintext — only bcrypt hashes (see app.core.security). Lockout fields
support brute-force protection at the account level, complementing the
IP-based rate limiting in the auth endpoints.
"""
import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class User(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "users"

    email: Mapped[str] = mapped_column(String(320), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Email verification is a placeholder for now: column exists, defaults to
    # False, but nothing currently blocks login on it. Wire up a verification
    # email flow later and enforce it in auth_service.authenticate().
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    role: Mapped[str] = mapped_column(String(20), default="member", nullable=False)

    # --- Brute-force protection ---
    failed_login_attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    locked_until: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # --- Refresh token revocation ---
    # Bumping this invalidates every previously-issued refresh token for the
    # user (used on logout-all-devices, password change, and account
    # deletion) without needing a DB-backed token blacklist table.
    token_version: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<User id={self.id} email={self.email}>"
