"""
Database engine and session management.

Uses SQLAlchemy's async engine (asyncpg driver) so the whole request path
stays non-blocking — important since Render/Neon connections have network
latency and we don't want to block the event loop.
"""
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings

# Neon/Render Postgres URLs are typically postgresql://; asyncpg needs
# postgresql+asyncpg:// — normalize here so .env can stay driver-agnostic.
_raw_url = str(settings.DATABASE_URL)
ASYNC_DATABASE_URL = _raw_url.replace("postgresql://", "postgresql+asyncpg://", 1)

engine = create_async_engine(
    ASYNC_DATABASE_URL,
    echo=settings.DEBUG,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=10,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency — yields a request-scoped DB session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
