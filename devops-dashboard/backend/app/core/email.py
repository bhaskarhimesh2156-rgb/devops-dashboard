"""
Outbound email.

send_email() is synchronous (smtplib) so it's run in a thread via
asyncio.to_thread to avoid blocking the event loop. If SMTP_HOST is not
configured (the default for local dev), we don't fail the request — we log
the content instead, so password reset is fully testable without setting
up a real mail provider.
"""
import asyncio
import smtplib
from email.message import EmailMessage

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


def _send_sync(to_email: str, subject: str, body: str) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = to_email
    msg.set_content(body)

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
        if settings.SMTP_USE_TLS:
            server.starttls()
        if settings.SMTP_USERNAME:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
        server.send_message(msg)


async def send_email(to_email: str, subject: str, body: str) -> None:
    if not settings.SMTP_HOST:
        # Dev fallback: no mail provider configured. Log the content
        # (including any reset link it carries) so the flow is fully
        # testable locally. Never do this silently in production —
        # SMTP_HOST must be set there.
        logger.warning(
            "SMTP not configured — email NOT sent, logging content instead",
            extra={"to": to_email, "subject": subject, "body": body},
        )
        return

    await asyncio.to_thread(_send_sync, to_email, subject, body)
