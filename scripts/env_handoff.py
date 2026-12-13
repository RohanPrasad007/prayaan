"""Local-only encrypted handoffs. No plaintext staging or secret-bearing reports."""

from __future__ import annotations

import ctypes
import hashlib
import os
import re
import secrets
import subprocess
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import unquote, urlparse

import pyzipper
from email_branding import check_brands

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT.parent / "output"
PROJECT = "aqziacloliklfqxvtzjj"
APPS = ("api", "vendor-web", "fleet-owner", "admin-web", "driver")
KEY = re.compile(r"^([A-Za-z_][A-Za-z_0-9]*)=(.*)$")
REQUIRED_API = (
    "DATABASE_URL", "RUNTIME_DATABASE_URL", "BETTER_AUTH_SECRET", "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_JWT_SECRET",
    "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM",
    "BANK_DETAILS_ENCRYPTION_KEY",
)


class HandoffError(ValueError):
    """Safe diagnostic; contains names/status, never private input values."""


@dataclass(frozen=True)
class Verification:
    variable_count: int
    file_count: int
    sha256: str


def plain(value: str) -> str:
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
        return value[1:-1]
    return value


def parse_entries(content: str) -> dict[str, str]:
    entries: dict[str, str] = {}
    for number, line in enumerate(content.splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        match = KEY.fullmatch(line)
        if not match:
            raise HandoffError(f"Invalid environment assignment at line {number}")
        key = match.group(1)
        if key in entries:
            raise HandoffError(f"Duplicate environment key: {key}")
        entries[key] = match.group(2)
    return entries


def values(path: Path) -> dict[str, str]:
    return parse_entries(path.read_text(encoding="utf-8-sig")) if path.exists() else {}


def env_path(app: str) -> str:
    return f"apps/{app}/{'.env' if app == 'api' else '.env.local'}"


def render(entries: dict[str, str]) -> bytes:
    return ("\n".join(f"{key}={value}" for key, value in entries.items()) + "\n").encode()


def templates(root: Path) -> dict[str, dict[str, str]]:
    result = {app: values(root / "apps" / app / ".env.example") for app in APPS}
    if any(not entries for entries in result.values()):
        raise HandoffError("A required app environment template is missing")
    return result


def collect(root: Path = ROOT) -> dict[str, dict[str, str]]:
    configured = {}
    for app, template in templates(root).items():
        local = values(root / env_path(app))
        configured[app] = {key: local.get(key, default) for key, default in template.items()}
    configured["api"].update(
        NODE_ENV="development", PORT="4000", BETTER_AUTH_URL="http://localhost:4000",
        WEB_ORIGIN="http://localhost:3001", VENDOR_WEB_ORIGIN="http://localhost:3000",
        WEB_ORIGINS='"http://localhost:3000,http://localhost:3001,http://localhost:3003"',
        VENDOR_WEB_ORIGINS="", FLEET_WEB_ORIGINS="",
    )
    for app, port in (("vendor-web", 3000), ("fleet-owner", 3001)):
        entry = configured[app]
        entry["NEXT_PUBLIC_APP_NAME"] = plain(entry.get("NEXT_PUBLIC_APP_NAME", "")) or "Prayaan"
        entry["NEXT_PUBLIC_BRAND_SHORT_NAME"] = plain(entry.get("NEXT_PUBLIC_BRAND_SHORT_NAME", "")) or entry["NEXT_PUBLIC_APP_NAME"]
        entry.update(NEXT_PUBLIC_VT_API_BASE_URL=f"http://localhost:{port}",
                     VT_API_BASE_URL="http://localhost:4000", VT_API_BYPASS_SECRET="")
    configured["fleet-owner"]["NEXT_PUBLIC_API_BASE_URL"] = "http://localhost:3001"
    configured["admin-web"].update(VT_API_BASE_URL="http://localhost:4000", VT_API_BYPASS_SECRET="")
    configured["driver"].update(EXPO_PUBLIC_VT_API_BASE_URL="http://10.0.2.2:4000", EXPO_PUBLIC_DEMO_KYC="false")
    validate(configured, templates(root))
    return configured


def validate(configured: dict[str, dict[str, str]], expected: dict[str, dict[str, str]]) -> None:
    for app in APPS:
        if set(configured[app]) != set(expected[app]):
            raise HandoffError(f"Template key coverage mismatch: {app}")
    api = {key: plain(value) for key, value in configured["api"].items()}
    try:
        check_brands(api, {app: {key: plain(value) for key, value in configured[app].items()} for app in ("vendor-web", "fleet-owner")})
    except ValueError as error:
        raise HandoffError(str(error)) from None
    if api.get("VT_SUPABASE_PROJECT_REF") != PROJECT:
        raise HandoffError("API target project is not the canonical VT tester project")
    for key, role, port in (("DATABASE_URL", "postgres", 5432), ("RUNTIME_DATABASE_URL", "prayaan_api", 6543)):
        try:
            url = urlparse(api.get(key, ""))
            user = unquote(url.username or "")
            valid = url.scheme in ("postgres", "postgresql") and bool(url.password) and url.path == "/postgres" and url.port == port
            if (url.hostname or "").endswith(".pooler.supabase.com"):
                valid = valid and user == f"{role}.{PROJECT}"
            else:
                valid = valid and url.hostname == f"db.{PROJECT}.supabase.co" and user == role
            if not valid:
                raise HandoffError()
        except ValueError:
            raise HandoffError(f"Invalid canonical connection/role/port: {key}") from None
    if api.get("SUPABASE_URL", "").rstrip("/") != f"https://{PROJECT}.supabase.co":
        raise HandoffError("SUPABASE_URL is not the canonical target")
    for key in REQUIRED_API:
        value = api.get(key, "")
        if not value or value.lower().startswith(("replace", "your_", "change_me")):
            raise HandoffError(f"Missing or placeholder API value: {key}")
    if api.get("EMAIL_OTP_MODE") != "smtp" or api.get("OTP_MODE") != "disabled":
        raise HandoffError("Local handoff requires SMTP email and disabled phone-console OTP")
    required = {
        "api": {"NODE_ENV": "development", "PORT": "4000", "BETTER_AUTH_URL": "http://localhost:4000",
                "WEB_ORIGIN": "http://localhost:3001", "VENDOR_WEB_ORIGIN": "http://localhost:3000",
                "VENDOR_WEB_ORIGINS": "", "FLEET_WEB_ORIGINS": "",
                "WEB_ORIGINS": "http://localhost:3000,http://localhost:3001,http://localhost:3003"},
        "vendor-web": {"NEXT_PUBLIC_VT_API_BASE_URL": "http://localhost:3000", "VT_API_BASE_URL": "http://localhost:4000", "VT_API_BYPASS_SECRET": ""},
        "fleet-owner": {"NEXT_PUBLIC_VT_API_BASE_URL": "http://localhost:3001", "NEXT_PUBLIC_API_BASE_URL": "http://localhost:3001", "VT_API_BASE_URL": "http://localhost:4000", "VT_API_BYPASS_SECRET": ""},
        "admin-web": {"VT_API_BASE_URL": "http://localhost:4000", "VT_API_BYPASS_SECRET": ""},
        "driver": {"EXPO_PUBLIC_VT_API_BASE_URL": "http://10.0.2.2:4000", "EXPO_PUBLIC_DEMO_KYC": "false"},
    }
    for app, entries in required.items():
        for key, value in entries.items():
            if plain(configured[app].get(key, "")) != value:
                raise HandoffError(f"Invalid local handoff setting: {app}/{key}")
    if api.get("TURNSTILE_MODE") == "enforce":
        if plain(configured["admin-web"].get("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "")) != api.get("TURNSTILE_SITE_KEY"):
            raise HandoffError("Admin Turnstile public site key must match API")


def archive_files(configured: dict[str, dict[str, str]]) -> dict[str, bytes]:
    files = {env_path(app): render(entries) for app, entries in configured.items()}
    files["README.md"] = (
        "# VT local environment handoff\n\n"
        "Extract into the vt repository root; existing private env files will be replaced. "
        "Use an AES-256 ZIP-compatible extractor, not Windows Explorer.\n\n"
        "After npm ci, use separate terminals: npm run dev:api; npm run dev:vendor; "
        "npm run dev --workspace=@vt/fleet-owner -- --port 3001; npm run dev:admin. "
        "Check npm run runtime:check --workspace=@vt/api first. API 4000, Vendor 3000, "
        "Fleet 3001, Admin 3003. Driver emulator uses 10.0.2.2:4000; a physical phone "
        "needs your computer LAN IP or adb reverse and localhost:4000. Use a matching "
        "development APK; Metro uses apps/driver/.env.local. Restart after env changes.\n\n"
        "Database/Storage are the shared canonical vt-staging target in tester. "
        "Do not run seed, migrate, worker or scheduler setup just to start the apps. "
        "The archive configures local clients; it does not change Vercel/EAS or prove "
        "provider delivery. See docs/team/environment-handoff.md.\n\n"
        "Contains server secrets. Share only with authorized team members; send the "
        "password separately. Keep extracted env files out of Git. Never include this "
        "archive/password in PRs, Trello, public issues or screenshots.\n"
    ).encode()
    lines = ["# Variable coverage", "", "Active template keys only; optional empty values need their own provider setup.", ""]
    for app, entries in configured.items():
        lines.extend((f"## {app}", ""))
        lines.extend(f"- `{key}`: {'set' if plain(value) else 'empty'}" for key, value in entries.items())
        lines.append("")
    files["VARIABLES.md"] = ("\n".join(lines) + "\n").encode()
    return files


def verify_archive(archive: Path, password: str, root: Path = ROOT, *, check_current: bool = False) -> Verification:
    names = {env_path(app) for app in APPS} | {"README.md", "VARIABLES.md"}
    try:
        with pyzipper.AESZipFile(archive) as source:
            source.setpassword(password.encode())
            members = source.infolist()
            if len(members) != len(names) or {entry.filename for entry in members} != names:
                raise HandoffError("Unexpected archive members; do not extract")
            if any(entry.wz_aes_strength != 3 or not entry.flag_bits & 1 for entry in members):
                raise HandoffError("Every archive member must use AES-256 encryption")
            if any(entry.file_size > 1_000_000 for entry in members):
                raise HandoffError("Archive member exceeds handoff size limit")
            files = {entry.filename: source.read(entry) for entry in members}
    except (RuntimeError, OSError, pyzipper.BadZipFile) as error:
        raise HandoffError("Cannot authenticate/decrypt handoff archive") from error
    configured = {app: parse_entries(files[env_path(app)].decode("utf-8-sig")) for app in APPS}
    validate(configured, templates(root))
    if files["VARIABLES.md"] != archive_files(configured)["VARIABLES.md"]:
        raise HandoffError("Archive variable inventory disagrees with included settings")
    if check_current:
        current = collect(root)
        for app in APPS:
            if configured[app] != current[app]:
                raise HandoffError(f"Archive differs from current configured handoff: {app}")
    return Verification(sum(len(entry) for entry in configured.values()), len(files), hashlib.sha256(archive.read_bytes()).hexdigest())


def validate_api_schema(content: bytes, root: Path = ROOT, *, check_runtime: bool = False) -> None:
    # Read via stdin, never argv, disk staging or console. Do not let Zod's
    # detailed error formatter echo a private input into a build log.
    code = """
      import {readFileSync} from 'node:fs'; import dotenv from 'dotenv';
      Object.assign(process.env,dotenv.parse(readFileSync(0,'utf8')));
      delete process.env.VERCEL;
      try {
        const {config}=await import('./apps/api/src/config.ts');
        if (process.env.VT_HANDOFF_VERIFY_CONNECTIONS === '1') {
          const {default: pg}=await import('pg');
          const owner=new pg.Client({connectionString:config.DATABASE_URL,connectionTimeoutMillis:10000,query_timeout:10000});
          try { await owner.connect(); const r=await owner.query('select current_user as role'); if(r.rows[0]?.role!=='postgres') throw Error(); }
          finally { await owner.end(); }
          await import('./apps/api/src/check-runtime.ts');
        }
      }
      catch { process.exitCode=1; }
    """
    result = subprocess.run(["node", "--import", "tsx", "--input-type=module", "-e", code],
                            input=content, capture_output=True, cwd=root, timeout=45, check=False,
                            env={**os.environ, "VT_HANDOFF_VERIFY_CONNECTIONS": "1" if check_runtime else "0"})
    if result.returncode:
        raise HandoffError("Archived API configuration/connection verification failed" if check_runtime else "Archived API configuration fails the current application schema")


def copy_password(password: str) -> None:
    """Explicit operator action only; pass the password on stdin, never argv."""
    result = subprocess.run(
        ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command",
         "Set-Clipboard -Value ([Console]::In.ReadToEnd())"],
        input=password.encode(), capture_output=True, check=False, timeout=10,
    )
    if result.returncode:
        raise HandoffError("Unable to copy the password to the local clipboard")


def protected_password(password: str | None = None, *, path: Path | None = None) -> str:
    """Compatible with PowerShell ConvertFrom-SecureString current-user DPAPI."""
    if os.name != "nt":
        raise HandoffError("Password protection requires Windows current-user DPAPI")
    from ctypes import wintypes

    class Blob(ctypes.Structure):
        _fields_ = [("length", wintypes.DWORD), ("data", ctypes.POINTER(ctypes.c_ubyte))]

    raw = bytes.fromhex(path.read_text(encoding="utf-8-sig").strip()) if path else (password or "").encode("utf-16-le")
    buffer = (ctypes.c_ubyte * len(raw)).from_buffer_copy(raw)
    incoming, outgoing = Blob(len(raw), buffer), Blob()
    crypt = ctypes.WinDLL("crypt32", use_last_error=True)
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    operation = crypt.CryptUnprotectData if path else crypt.CryptProtectData
    operation.argtypes = [ctypes.POINTER(Blob), ctypes.c_void_p, ctypes.c_void_p,
                          ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(Blob)]
    operation.restype = wintypes.BOOL
    kernel.LocalFree.argtypes = [ctypes.c_void_p]
    kernel.LocalFree.restype = ctypes.c_void_p
    if not operation(ctypes.byref(incoming), None, None, None, None, 1, ctypes.byref(outgoing)):
        raise HandoffError("Current-user password protection/unprotection failed")
    try:
        result = ctypes.string_at(outgoing.data, outgoing.length)
        return result.decode("utf-16-le") if path else result.hex()
    finally:
        kernel.LocalFree(outgoing.data)


def build(root: Path = ROOT, output: Path = OUTPUT) -> tuple[Path, str, int]:
    configured = collect(root)
    files = archive_files(configured)
    validate_api_schema(files[env_path("api")], root)
    password = secrets.token_urlsafe(32)
    protected = protected_password(password)
    output.mkdir(parents=True, exist_ok=True)
    # Team timezone, independent of the execution host and installed IANA tzdata.
    day = datetime.now(timezone(timedelta(hours=5, minutes=30))).date().isoformat()
    base = f"vt-full-local-env-handoff-{day}"
    revision = 1
    while True:
        suffix = "" if revision == 1 else f"-r{revision}"
        archive = output / f"{base}{suffix}.zip"
        if Path(str(archive) + ".password.dpapi").exists():
            revision += 1
            continue
        try:
            with pyzipper.AESZipFile(archive, "x", compression=pyzipper.ZIP_DEFLATED, encryption=pyzipper.WZ_AES) as target:
                target.setpassword(password.encode())
                target.setencryption(pyzipper.WZ_AES, nbits=256)
                for name, content in files.items():
                    target.writestr(name, content)
            break
        except FileExistsError:
            revision += 1
    with Path(str(archive) + ".password.dpapi").open("x", encoding="utf-8") as destination:
        destination.write(protected + "\n")
    report = verify_archive(archive, password, root, check_current=True)
    return archive, report.sha256, report.variable_count
