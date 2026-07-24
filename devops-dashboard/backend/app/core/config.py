"""
Application configuration.

All runtime configuration is sourced from environment variables. This keeps
the app 12-factor compliant and lets us swap config per environment
(local, Render, CI) without code changes.
"""
from functools import lru_cache
from typing import List, Literal

from pydantic import Field, PostgresDsn, RedisDsn
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # --- App ---
    APP_NAME: str = "DevOps Dashboard Backend"
    ENVIRONMENT: Literal["local", "staging", "production", "test"] = "local"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    # --- Security / JWT ---
    JWT_SECRET_KEY: str = Field(..., description="Secret key for signing JWTs")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # --- Database ---
    DATABASE_URL: PostgresDsn

    # --- Redis ---
    REDIS_URL: RedisDsn

    # --- CORS ---
    # Stored as a raw comma-separated string (avoids pydantic-settings'
    # eager JSON-decoding of List-typed env vars); use `cors_origins_list`
    # to get the parsed list.
    CORS_ORIGINS: str = ""

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    # --- AI Provider ---
    AI_PROVIDER: Literal["gemini", "openai", "openrouter"] = "openai"
    AI_API_KEY: str = Field(default="", description="API key for the active AI provider")
    AI_MODEL_NAME: str = Field(default="gpt-4o-mini")

    # --- Logging ---
    LOG_LEVEL: str = "INFO"
    LOG_JSON: bool = True

    # --- GitHub Integration ---
    GITHUB_CLIENT_ID: str = ""
    GITHUB_CLIENT_SECRET: str = ""
    GITHUB_WEBHOOK_SECRET: str = ""

    # --- Auth cookie ---
    # Access token is delivered as an HttpOnly cookie (not readable by JS,
    # so it can't be stolen via XSS). SameSite=lax blocks it being sent on
    # cross-site requests. COOKIE_SECURE must stay True in any real
    # deployment (HTTPS only) — only set false for local http:// dev.
    COOKIE_NAME: str = "access_token"
    COOKIE_SECURE: bool = True
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
    COOKIE_DOMAIN: str = ""

    # --- Login rate limiting / lockout ---
    LOGIN_MAX_ATTEMPTS: int = 5
    LOGIN_LOCKOUT_MINUTES: int = 15
    LOGIN_IP_RATE_LIMIT: int = 10
    LOGIN_IP_RATE_WINDOW_SECONDS: int = 60

    # --- Password reset ---
    PASSWORD_RESET_TOKEN_EXPIRE_MINUTES: int = 30
    # Rate limit on /forgot-password, per IP and per email, to stop the
    # endpoint being used to spam a target's inbox or to enumerate which
    # emails are registered.
    RESET_REQUEST_RATE_LIMIT: int = 3
    RESET_REQUEST_RATE_WINDOW_SECONDS: int = 900  # 15 min
    # Base URL of the deployed frontend, used to build the reset link sent
    # by email (e.g. https://your-app.vercel.app). Locally this defaults to
    # the Vite dev server.
    FRONTEND_URL: str = "http://localhost:5173"

    # --- Outbound email (password reset, future notifications) ---
    # If SMTP_HOST is left empty, emails are not actually sent — the reset
    # link is written to the application log instead, which is fine for
    # local development but must be configured with a real provider
    # (SendGrid, Postmark, SES, etc.) before going to production.
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "no-reply@nexusops.local"
    SMTP_USE_TLS: bool = True


@lru_cache
def get_settings() -> Settings:
    """Cached settings instance — avoids re-parsing env on every request."""
    return Settings()


settings = get_settings()
