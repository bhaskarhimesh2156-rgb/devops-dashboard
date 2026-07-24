"""
FastAPI application entrypoint.

Responsible only for wiring: creating the app instance, registering
middleware, exception handlers, and the versioned API router. All actual
business logic lives in services/repositories/routers — this file should
stay small forever.
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging, get_logger
from app.core.redis_client import get_redis_pool
from app.db.session import engine
from app.middleware.logging_middleware import RequestLoggingMiddleware

configure_logging()
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"Starting {settings.APP_NAME} [{settings.ENVIRONMENT}]")
    yield
    logger.info("Shutting down application")


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.APP_NAME,
        version="0.1.0",
        docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
        redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
        lifespan=lifespan,
    )

    # NOTE: allow_credentials=True + allow_origins=["*"] is rejected by
    # browsers anyway (and is a real vulnerability if it weren't), since it
    # would let any site read cookie-authenticated responses. CORS_ORIGINS
    # must always be an explicit, comma-separated allowlist in every
    # environment — there is no wildcard fallback.
    if not settings.cors_origins_list:
        logger.warning(
            "CORS_ORIGINS is empty — no cross-origin frontend will be able "
            "to call this API with credentials. Set it in your environment."
        )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )
    app.add_middleware(RequestLoggingMiddleware)

    register_exception_handlers(app)

    app.include_router(api_router, prefix=settings.API_V1_PREFIX)

    @app.get("/health", tags=["Health"])
    async def health_check():
        """Actually checks Postgres and Redis connectivity instead of just
        returning 200 unconditionally — on Render's free tier there's no
        shell to poke around in, so this endpoint has to be trustworthy
        enough to diagnose a bad DATABASE_URL/REDIS_URL from the outside."""
        checks: dict[str, str] = {}
        healthy = True

        try:
            async with engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
            checks["database"] = "ok"
        except Exception as exc:
            healthy = False
            checks["database"] = f"error: {exc}"
            logger.error("Health check: database unreachable", exc_info=exc)

        try:
            import redis.asyncio as redis_asyncio

            client = redis_asyncio.Redis(connection_pool=get_redis_pool())
            try:
                await client.ping()
                checks["redis"] = "ok"
            finally:
                await client.aclose()
        except Exception as exc:
            healthy = False
            checks["redis"] = f"error: {exc}"
            logger.error("Health check: redis unreachable", exc_info=exc)

        body = {"status": "ok" if healthy else "error", "environment": settings.ENVIRONMENT, "checks": checks}
        return JSONResponse(status_code=200 if healthy else 503, content=body)

    return app


app = create_app()
