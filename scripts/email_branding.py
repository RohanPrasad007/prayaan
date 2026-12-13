"""Secret-safe email branding and strict OTP acceptance helpers."""
from __future__ import annotations
import re
from email.header import decode_header, make_header
from email.utils import getaddresses
from typing import Mapping


def product_name(value: str | None) -> str | None:
    if value is None:
        return None
    if any(ord(char) < 32 or ord(char) == 127 for char in value) or len(value.strip()) > 80:
        raise ValueError("Invalid product name setting")
    return value.strip() or None


def email_brand(values: Mapping[str, str]) -> str:
    # Validate every supplied field, even if shadowed, as the API does.
    names = [product_name(values.get(key)) for key in ("EMAIL_PRODUCT_NAME", "BRAND_NAME", "APP_NAME")]
    return next((name for name in names if name), "VT")


def check_brands(api: Mapping[str, str], frontends: Mapping[str, Mapping[str, str]]) -> None:
    resolved = email_brand(api)
    explicit = product_name(api.get("EMAIL_PRODUCT_NAME")) or product_name(api.get("BRAND_NAME"))
    for app, values in frontends.items():
        frontend = product_name(values.get("NEXT_PUBLIC_APP_NAME")) or "VT"
        if not explicit and frontend != resolved:
            raise ValueError(f"Email/frontend brand mismatch: {app}; set APP_NAME to match or configure an intentional BRAND_NAME/EMAIL_PRODUCT_NAME override")


def otp_subject(values: Mapping[str, str], purpose: str = "sign-in") -> str:
    if purpose not in ("sign-in", "action confirmation"):
        raise ValueError("Unknown OTP purpose")
    name = email_brand(values)
    return f"Your {name} sign-in code" if purpose == "sign-in" else f"Confirm your {name} action"


def matching_code(message, values: Mapping[str, str], address: str, purpose: str = "sign-in") -> str | None:
    subject = str(make_header(decode_header(message.get("Subject", ""))))
    if address.lower() not in {parsed.lower() for _, parsed in getaddresses(message.get_all("To", []))}:
        return None
    if subject != otp_subject(values, purpose):
        return None
    pattern = re.compile(r"Your " + re.escape(email_brand(values)) + " " + re.escape(purpose) + r" code is (\d{6})(?!\d)")
    for part in message.walk():
        if part.get_content_type() != "text/plain":
            continue
        raw = part.get_payload(decode=True)
        if raw is None:
            continue
        found = pattern.search(raw.decode(part.get_content_charset() or "utf-8", errors="replace"))
        if found:
            return found.group(1)
    return None
