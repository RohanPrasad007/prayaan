"""Create a verified AES-256 local handoff; never print its password."""
from env_handoff import HandoffError, build

if __name__ == "__main__":
    try:
        archive, sha256, count = build()
        print(f"ARCHIVE={archive}\nSHA256={sha256}\nVARIABLE_COUNT={count}")
        print(f"PASSWORD_STORE={archive}.password.dpapi (current Windows user only)")
    except HandoffError as error:
        raise SystemExit(str(error)) from None
    except Exception:
        raise SystemExit("Handoff creation failed; validate private settings and Windows password protection. No secrets logged.") from None
