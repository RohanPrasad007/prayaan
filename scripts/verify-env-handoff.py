"""Verify an existing archive without extraction or printing credentials."""
import argparse
from pathlib import Path

import pyzipper
from env_handoff import HandoffError, ROOT, copy_password, env_path, protected_password, validate_api_schema, verify_archive

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--check-current", action="store_true", help="Compare against current local/template settings")
    parser.add_argument("--check-runtime", action="store_true", help="Read-only owner/runtime connection and role checks")
    parser.add_argument("--copy-password", action="store_true", help="Copy password to the local Windows clipboard after verification")
    args = parser.parse_args()
    try:
        password = protected_password(path=Path(str(args.archive) + ".password.dpapi"))
        result = verify_archive(args.archive, password, check_current=args.check_current)
        with pyzipper.AESZipFile(args.archive) as source:
            source.setpassword(password.encode())
            validate_api_schema(source.read(env_path("api")), ROOT, check_runtime=args.check_runtime)
        print(f"Verified AES-256 handoff: {result.file_count} files, {result.variable_count} variables")
        print(f"SHA256={result.sha256}")
        print("Current API schema: passed")
        if args.check_runtime:
            print("Canonical owner/runtime read-only connection checks: passed")
        if args.copy_password:
            copy_password(password)
            print("Password copied to the local clipboard; share through the separate private channel")
    except HandoffError as error:
        raise SystemExit(str(error)) from None
    except Exception:
        raise SystemExit("Handoff verification failed; no private input or provider error logged") from None
