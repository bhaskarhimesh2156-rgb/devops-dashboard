"""
Shared pytest fixtures.

Will be expanded with an async test client and a test DB session
fixture (using a transactional rollback-per-test pattern) once the
Auth and DB model features land.
"""
import asyncio

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from app.core.redis_client import get_redis_pool
from app.db.session import engine
from app.main import app


@pytest.fixture(scope="session")
def event_loop():
    """Session-scoped loop: the async SQLAlchemy engine and Redis pool are
    created once and bound to a loop — tearing the loop down after every
    test (pytest-asyncio's default) breaks their connection pools with
    'Event loop is closed' on the next test."""
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest.fixture(autouse=True)
async def _clean_state():
    """Truncate users table and flush Redis before every test so tests
    (signup/login/lockout) never collide on email uniqueness or stale
    rate-limit counters from a previous test."""
    async with engine.begin() as conn:
        await conn.execute(text('TRUNCATE TABLE "users" RESTART IDENTITY CASCADE'))
    import redis.asyncio as redis

    from app.core.config import settings

    # Use a standalone connection (not the lru_cache'd pool) — that pool is
    # bound to whichever event loop created it, and pytest-asyncio gives
    # each test function a fresh loop, so reusing it here would crash with
    # "Event loop is closed" on the second test.
    r = redis.Redis.from_url(str(settings.REDIS_URL))
    await r.flushdb()
    await r.aclose()
    get_redis_pool.cache_clear()
    yield


@pytest.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
