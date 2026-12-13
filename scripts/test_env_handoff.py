"""Security/regression checks use synthetic credentials and isolated temp files."""
from __future__ import annotations

import copy
import io
import os
import runpy
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

import pyzipper
import env_handoff as handoff


class HandoffTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for app in handoff.APPS:
            target = self.root / "apps" / app
            target.mkdir(parents=True)
            (target / ".env.example").write_bytes((handoff.ROOT / "apps" / app / ".env.example").read_bytes())
        api = {key: "fixture-value" for key in handoff.REQUIRED_API}
        api.update(
            DATABASE_URL=f"postgresql://postgres.{handoff.PROJECT}:fixture@aws-1-ap-south-1.pooler.supabase.com:5432/postgres",
            RUNTIME_DATABASE_URL=f"postgresql://prayaan_api.{handoff.PROJECT}:fixture@aws-1-ap-south-1.pooler.supabase.com:6543/postgres",
            SUPABASE_URL=f"https://{handoff.PROJECT}.supabase.co",
            EMAIL_OTP_MODE="smtp", OTP_MODE="disabled", APP_NAME='"Configured brand"', BRAND_NAME='"Configured brand"',
        )
        (self.root / "apps/api/.env").write_bytes(handoff.render(api))
        self.configured = handoff.collect(self.root)
        self.expected = handoff.templates(self.root)

    def archive(self, files: dict[str, bytes] | None = None, *, aes: bool = True) -> Path:
        target = self.root / "fixture.zip"
        options = {"encryption": pyzipper.WZ_AES} if aes else {}
        with pyzipper.AESZipFile(target, "w", **options) as output:
            if aes:
                output.setpassword(b"fixture-password")
                output.setencryption(pyzipper.WZ_AES, nbits=256)
            for name, content in (files or handoff.archive_files(self.configured)).items():
                output.writestr(name, content)
        return target

    def test_collect_preserves_brand_and_applies_consistent_local_routes(self) -> None:
        self.assertEqual(self.configured["api"]["APP_NAME"], '"Configured brand"')
        self.assertEqual(self.configured["fleet-owner"]["NEXT_PUBLIC_API_BASE_URL"], "http://localhost:3001")
        self.assertEqual(self.configured["driver"]["EXPO_PUBLIC_VT_API_BASE_URL"], "http://10.0.2.2:4000")
        self.assertEqual(sum(map(len, self.configured.values())), sum(map(len, self.expected.values())))

    def test_brand_mismatch_is_rejected_without_an_intentional_override(self) -> None:
        bad = copy.deepcopy(self.configured)
        bad["api"].update(BRAND_NAME="", EMAIL_PRODUCT_NAME="")
        with self.assertRaisesRegex(handoff.HandoffError, "brand mismatch"):
            handoff.validate(bad, self.expected)
        bad["api"]["EMAIL_PRODUCT_NAME"] = "Intentional email brand"
        handoff.validate(bad, self.expected)

    def test_mixed_database_project_is_rejected_even_with_correct_project_label(self) -> None:
        for key in ("DATABASE_URL", "RUNTIME_DATABASE_URL", "SUPABASE_URL"):
            with self.subTest(key=key):
                bad = copy.deepcopy(self.configured)
                bad["api"][key] = bad["api"][key].replace(handoff.PROJECT, "bbbbbbbbbbbbbbbbbbbb")
                with self.assertRaises(handoff.HandoffError):
                    handoff.validate(bad, self.expected)

    def test_wrong_roles_ports_and_deceptive_host_are_rejected_without_url_echo(self) -> None:
        for key, value in (
            ("RUNTIME_DATABASE_URL", self.configured["api"]["RUNTIME_DATABASE_URL"].replace("prayaan_api.", "postgres.")),
            ("DATABASE_URL", self.configured["api"]["DATABASE_URL"].replace(":5432/", ":6543/")),
            ("RUNTIME_DATABASE_URL", self.configured["api"]["RUNTIME_DATABASE_URL"].replace(":6543/", ":invalid/")),
            ("DATABASE_URL", self.configured["api"]["DATABASE_URL"].replace("pooler.supabase.com", "pooler.supabase.com.example.test")),
        ):
            with self.subTest(key=key):
                bad = copy.deepcopy(self.configured)
                bad["api"][key] = value
                with self.assertRaises(handoff.HandoffError) as failure:
                    handoff.validate(bad, self.expected)
                self.assertNotIn(value, str(failure.exception))

    def test_missing_placeholder_and_console_email_are_rejected(self) -> None:
        for key, value in (("SMTP_PASSWORD", ""), ("BETTER_AUTH_SECRET", "replace-me"),
                           ("EMAIL_OTP_MODE", "console"), ("OTP_MODE", "console")):
            bad = copy.deepcopy(self.configured)
            bad["api"][key] = value
            with self.assertRaises(handoff.HandoffError):
                handoff.validate(bad, self.expected)

    def test_public_secret_and_missing_template_key_are_rejected(self) -> None:
        for change in ("extra", "missing"):
            bad = copy.deepcopy(self.configured)
            if change == "extra":
                bad["driver"]["SUPABASE_SERVICE_ROLE_KEY"] = "never-bundle-this"
            else:
                del bad["api"]["SMTP_PASSWORD"]
            with self.assertRaisesRegex(handoff.HandoffError, "coverage"):
                handoff.validate(bad, self.expected)

    def test_wrong_proxy_origin_driver_target_or_hosted_scope_is_rejected(self) -> None:
        for app, key in (("fleet-owner", "NEXT_PUBLIC_VT_API_BASE_URL"),
                         ("vendor-web", "VT_API_BASE_URL"), ("driver", "EXPO_PUBLIC_VT_API_BASE_URL"),
                         ("api", "VENDOR_WEB_ORIGINS")):
            bad = copy.deepcopy(self.configured)
            bad[app][key] = "https://example.test"
            with self.assertRaises(handoff.HandoffError):
                handoff.validate(bad, self.expected)

    def test_enforced_turnstile_requires_matching_admin_public_key(self) -> None:
        bad = copy.deepcopy(self.configured)
        bad["api"].update(TURNSTILE_MODE="enforce", TURNSTILE_SITE_KEY="fixture-public-key")
        with self.assertRaisesRegex(handoff.HandoffError, "Turnstile"):
            handoff.validate(bad, self.expected)

    def test_duplicate_and_malformed_assignments_do_not_echo_values(self) -> None:
        for content in ("SMTP_PASSWORD=secret-value\nSMTP_PASSWORD=other-private\n", "not-an-assignment-private"):
            with self.assertRaises(handoff.HandoffError) as failure:
                handoff.parse_entries(content)
            self.assertNotIn("secret-value", str(failure.exception))
            self.assertNotIn("not-an-assignment-private", str(failure.exception))

    def test_aes_archive_authentication_and_full_inventory(self) -> None:
        archive = self.archive()
        result = handoff.verify_archive(archive, "fixture-password", self.root, check_current=True)
        self.assertEqual(result.file_count, 7)
        self.assertEqual(result.variable_count, sum(map(len, self.expected.values())))
        self.assertEqual(len(result.sha256), 64)
        with self.assertRaisesRegex(handoff.HandoffError, "authenticate/decrypt"):
            handoff.verify_archive(archive, "wrong-password", self.root)

    def test_plaintext_archive_is_refused(self) -> None:
        with self.assertRaisesRegex(handoff.HandoffError, "AES-256"):
            handoff.verify_archive(self.archive(aes=False), "fixture-password", self.root)

    def test_unexpected_or_duplicate_members_are_refused(self) -> None:
        files = handoff.archive_files(self.configured)
        files["../outside.env"] = b"private=fixture"
        with self.assertRaisesRegex(handoff.HandoffError, "Unexpected archive"):
            handoff.verify_archive(self.archive(files), "fixture-password", self.root)
        archive = self.archive()
        with pyzipper.AESZipFile(archive, "a", encryption=pyzipper.WZ_AES) as output:
            output.setpassword(b"fixture-password")
            with self.assertWarns(UserWarning):
                output.writestr("README.md", b"duplicate")
        with self.assertRaisesRegex(handoff.HandoffError, "Unexpected archive"):
            handoff.verify_archive(archive, "fixture-password", self.root)

    def test_stale_local_credentials_are_detected_without_values(self) -> None:
        archive = self.archive()
        local = self.root / "apps/api/.env"
        local.write_text(local.read_text(encoding="utf-8") + "GEOAPIFY_API_KEY=rotated-private-fixture\n", encoding="utf-8")
        with self.assertRaisesRegex(handoff.HandoffError, "differs from current") as failure:
            handoff.verify_archive(archive, "fixture-password", self.root, check_current=True)
        self.assertNotIn("rotated-private-fixture", str(failure.exception))

    def test_false_variable_inventory_is_refused(self) -> None:
        files = handoff.archive_files(self.configured)
        files["VARIABLES.md"] = b"Everything is configured"
        with self.assertRaisesRegex(handoff.HandoffError, "inventory disagrees"):
            handoff.verify_archive(self.archive(files), "fixture-password", self.root)

    def test_api_schema_receives_secrets_only_on_stdin_and_discards_raw_errors(self) -> None:
        with patch.object(handoff.subprocess, "run") as process:
            process.return_value.returncode = 1
            process.return_value.stderr = b"provider-private-error"
            with self.assertRaises(handoff.HandoffError) as failure:
                handoff.validate_api_schema(b"SMTP_PASSWORD=stdin-private", self.root)
            self.assertNotIn("provider-private-error", str(failure.exception))
            self.assertNotIn("stdin-private", str(process.call_args.args))
            self.assertEqual(process.call_args.kwargs["input"], b"SMTP_PASSWORD=stdin-private")

    def test_same_day_build_preserves_prior_artifact_and_protects_password(self) -> None:
        output = self.root / "output"
        with patch.object(handoff, "validate_api_schema"), patch.object(handoff, "protected_password", return_value="protected-fixture"):
            first, checksum, _ = handoff.build(self.root, output)
            original = first.read_bytes()
            second, _, _ = handoff.build(self.root, output)
        self.assertEqual(first.read_bytes(), original)
        self.assertNotEqual(first, second)
        self.assertIn("-r2.zip", second.name)
        self.assertEqual(Path(str(first) + ".password.dpapi").read_text().strip(), "protected-fixture")
        self.assertEqual(len(checksum), 64)

    @unittest.skipUnless(os.name == "nt", "Windows DPAPI")
    def test_dpapi_round_trip(self) -> None:
        path = self.root / "protected.dpapi"
        path.write_text(handoff.protected_password("private-🔐-fixture"), encoding="utf-8")
        self.assertEqual(handoff.protected_password(path=path), "private-🔐-fixture")

    def test_builder_cli_outputs_no_password(self) -> None:
        with patch.object(handoff, "build", return_value=(Path("fixture.zip"), "checksum", 91)):
            capture = io.StringIO()
            with redirect_stdout(capture):
                runpy.run_path(str(handoff.ROOT / "scripts/create-env-handoff.py"), run_name="__main__")
        self.assertNotIn("PASSWORD=", capture.getvalue())
        self.assertIn("PASSWORD_STORE=", capture.getvalue())

    def test_clipboard_password_is_stdin_only_and_raw_errors_are_suppressed(self) -> None:
        with patch.object(handoff.subprocess, "run") as process:
            process.return_value.returncode = 1
            with self.assertRaises(handoff.HandoffError):
                handoff.copy_password("clipboard-private-fixture")
            self.assertNotIn("clipboard-private-fixture", str(process.call_args.args))
            self.assertEqual(process.call_args.kwargs["input"], b"clipboard-private-fixture")


if __name__ == "__main__":
    unittest.main()
