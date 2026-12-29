"""Transactional email delivery for email verification and password reset codes."""
from email.message import EmailMessage
import os
import smtplib

import httpx


class EmailNotConfiguredError(Exception):
    """Raised when no SMTP or Resend delivery credentials are configured."""


class EmailDeliveryError(Exception):
    """Raised when configured email provider fails to accept the message."""


def email_delivery_status() -> dict:
    """Report whether real email delivery is configured (without exposing secrets)."""
    if os.getenv("RESEND_API_KEY", "").strip():
        return {"email_configured": True, "provider": "resend"}
    if (
        os.getenv("SMTP_HOST", "").strip()
        and os.getenv("SMTP_USER", "").strip()
        and os.getenv("SMTP_PASS", "").strip()
    ):
        return {"email_configured": True, "provider": "smtp"}
    return {"email_configured": False, "provider": None}


def send_email(to_email: str, subject: str, text_body: str) -> str:
    """Send a plain-text transactional email via Resend or SMTP."""
    resend_key = os.getenv("RESEND_API_KEY", "").strip()
    mail_from = os.getenv("MAIL_FROM", "").strip()

    if resend_key:
        sender = mail_from or "MUDICHIDU <onboarding@resend.dev>"
        try:
            r = httpx.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {resend_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": sender,
                    "to": [to_email],
                    "subject": subject,
                    "text": text_body,
                },
                timeout=15,
            )
        except httpx.HTTPError as e:
            raise EmailDeliveryError(f"Could not reach email service: {e}") from e
        if r.is_error:
            raise EmailDeliveryError(f"Email provider returned {r.status_code}: {r.text[:200]}")
        return "resend"

    smtp_host = os.getenv("SMTP_HOST", "").strip()
    smtp_user = os.getenv("SMTP_USER", "").strip()
    smtp_pass = os.getenv("SMTP_PASS", "").strip()
    if smtp_host and smtp_user and smtp_pass:
        smtp_port = int((os.getenv("SMTP_PORT") or "587").strip())
        sender = mail_from or smtp_user
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = sender
        msg["To"] = to_email
        msg.set_content(text_body)
        try:
            if smtp_port == 465:
                with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=15) as server:
                    server.login(smtp_user, smtp_pass)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
                    server.ehlo()
                    server.starttls()
                    server.ehlo()
                    server.login(smtp_user, smtp_pass)
                    server.send_message(msg)
        except OSError as e:
            raise EmailDeliveryError(f"SMTP delivery failed: {e}") from e
        return "smtp"

    raise EmailNotConfiguredError(
        "Email delivery is not configured on the server. Add SMTP_HOST, SMTP_USER, SMTP_PASS "
        "(or RESEND_API_KEY) in backend/.env or Render Environment."
    )
