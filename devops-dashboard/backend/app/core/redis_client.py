"""
Redis client factory.

Single shared async Redis connection pool, used for caching, rate limiting,
and (later) pub/sub for real-time log streaming to the frontend.
"""
from functools import lru_cache

import redis.asyncio as redis

from app.core.config import settings


@lru_cache
def get_redis_pool() -> redis.ConnectionPool:
    return redis.ConnectionPool.from_url(
        str(settings.REDIS_URL),
        decode_responses=True,
        max_connections=20,
    )


async def get_redis_client() -> redis.Redis:
    """FastAPI dependency — yields a Redis client backed by the shared pool."""
    client = redis.Redis(connection_pool=get_redis_pool())
    try:
        yield client
    finally:
        await client.aclose()
