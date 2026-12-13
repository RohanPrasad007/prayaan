"""Check actual local branding, with process environment taking precedence. Never prints values."""
import os
from env_handoff import ROOT, plain, values
from email_branding import check_brands

if __name__ == "__main__":
    try:
        api = {key: plain(value) for key, value in values(ROOT / "apps/api/.env").items()}
        api.update({key: os.environ[key] for key in ("APP_NAME", "BRAND_NAME", "EMAIL_PRODUCT_NAME") if key in os.environ})
        frontends = {}
        for app in ("vendor-web", "fleet-owner"):
            entries = values(ROOT / f"apps/{app}/.env")
            mode = os.environ.get("NODE_ENV", "development")
            if mode in ("development", "production", "test"):
                entries.update(values(ROOT / f"apps/{app}/.env.{mode}"))
            if mode != "test":
                entries.update(values(ROOT / f"apps/{app}/.env.local"))
            if mode in ("development", "production", "test"):
                entries.update(values(ROOT / f"apps/{app}/.env.{mode}.local"))
            frontends[app] = {key: plain(value) for key, value in entries.items()}
            if "NEXT_PUBLIC_APP_NAME" in os.environ:
                frontends[app]["NEXT_PUBLIC_APP_NAME"] = os.environ["NEXT_PUBLIC_APP_NAME"]
        check_brands(api, frontends)
        print("Local email/frontend branding: passed (explicit overrides respected; values withheld)")
    except ValueError as error:
        raise SystemExit(str(error)) from None
