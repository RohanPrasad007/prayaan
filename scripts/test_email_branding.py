import unittest
from email.message import EmailMessage
from email_branding import email_brand, check_brands, matching_code, otp_subject

class EmailBrandTests(unittest.TestCase):
    def test_precedence_and_blanks(self):
        for values, expected in (({}, "VT"), ({"APP_NAME": "   "}, "VT"), ({"APP_NAME": " App "}, "App"), ({"APP_NAME": "App", "BRAND_NAME": "Brand"}, "Brand"), ({"BRAND_NAME": "Brand", "EMAIL_PRODUCT_NAME": "Email"}, "Email")):
            self.assertEqual(email_brand(values), expected)
        for name in ("Product\n", "\t", "Product\r\nBcc: x", "x" * 81):
            with self.assertRaises(ValueError):
                email_brand({"APP_NAME": name, "EMAIL_PRODUCT_NAME": "Override"})

    def test_mismatch_requires_explicit_override_without_leaking_values(self):
        frontend = {"vendor": {"NEXT_PUBLIC_APP_NAME": "Frontend-private"}}
        with self.assertRaises(ValueError) as failure:
            check_brands({"APP_NAME": "Backend-private"}, frontend)
        self.assertNotIn("private", str(failure.exception))
        for override in ("BRAND_NAME", "EMAIL_PRODUCT_NAME"):
            check_brands({"APP_NAME": "Backend-private", override: "Intentional"}, frontend)

    def test_exact_brand_recipient_and_purpose(self):
        values = {"EMAIL_PRODUCT_NAME": "Trade+ (Team) & Co"}
        for purpose in ("sign-in", "action confirmation"):
            message = EmailMessage()
            message["To"] = "Controlled <owner@example.test>"
            message["Subject"] = otp_subject(values, purpose)
            message.set_content(f"Your {email_brand(values)} {purpose} code is 123456. It expires in 5 minutes.")
            self.assertEqual(matching_code(message, values, "owner@example.test", purpose), "123456")
            self.assertIsNone(matching_code(message, values, "ner@example.test", purpose))
            self.assertIsNone(matching_code(message, values, "owner@example.test", "sign-in" if purpose != "sign-in" else "action confirmation"))
            self.assertIsNone(matching_code(message, {}, "owner@example.test", purpose))
            message.set_content(f"Your {email_brand(values)} {purpose} code is 1234567.")
            self.assertIsNone(matching_code(message, values, "owner@example.test", purpose))
