"""Exercise the synthetic VT actors against the hosted API with real email OTPs.

Run locally with the ignored apps/api/.env.staging file. This writes only demo
records and prints step names/statuses, never OTPs, cookies, or credentials.
"""

from __future__ import annotations

import base64
import email
import http.cookiejar
import imaplib
import json
import os
from email_branding import matching_code
import sys
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener


ROOT = Path(__file__).resolve().parents[1]
API = "https://vt-api-git-staging-akuma-lakshays-projects.vercel.app"
DEMO_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/"
    "lXcAAAAASUVORK5CYII="
)


def load_env() -> dict[str, str]:
    values: dict[str, str] = {}
    for line in (ROOT / "apps/api/.env.staging").read_text(encoding="utf-8").splitlines():
        if not line or line.lstrip().startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        value = value.strip()
        if value.startswith(("'", '"')):
            quote = value[0]
            end = value.find(quote, 1)
            values[name.strip()] = value[1:end] if end > 0 else value[1:]
        else:
            values[name.strip()] = value.split("#", 1)[0].strip()
    values.update({key: os.environ[key] for key in ("APP_NAME", "BRAND_NAME", "EMAIL_PRODUCT_NAME") if key in os.environ})
    return values


class Actor:
    def __init__(self, label: str, address: str):
        self.label = label
        self.address = address
        self.opener = build_opener(HTTPCookieProcessor(http.cookiejar.CookieJar()))
        self.businesses: list[dict] = []

    def call(self, method: str, path: str, body: object = None, key: str = "") -> dict:
        headers = {"Content-Type": "application/json"}
        if key:
            headers["Idempotency-Key"] = key
        request = Request(
            API + path,
            data=None if body is None else json.dumps(body).encode(),
            headers=headers,
            method=method,
        )
        for attempt in range(2 if method == "GET" else 1):
            try:
                response = self.opener.open(request, timeout=60)
                break
            except HTTPError as exc:
                payload = exc.read().decode("utf-8", errors="replace")
                raise RuntimeError(f"{self.label} {method} {path}: HTTP {exc.code} {payload[:500]}") from None
            except OSError as exc:
                if method != "GET" or attempt == 1:
                    raise RuntimeError(f"{self.label} {method} {path}: network error {type(exc).__name__}") from None
                time.sleep(2)
        data = json.load(response)
        print(f"PASS {self.label} {method} {path}: {response.status}", flush=True)
        return data.get("data", data)


def upload_png(url: str) -> None:
    request = Request(url, data=DEMO_PNG, headers={"Content-Type": "image/png"}, method="PUT")
    try:
        with build_opener().open(request, timeout=30) as response:
            if response.status not in (200, 201):
                raise RuntimeError(f"Storage upload HTTP {response.status}")
            print(f"PASS private Storage PUT: {response.status}", flush=True)
    except HTTPError as exc:
        raise RuntimeError(f"Private Storage upload failed HTTP {exc.code}") from None


def mailbox_code(values: dict[str, str], address: str, after: datetime,
                 purpose: str = "sign-in") -> str:
    deadline = time.monotonic() + 85
    while time.monotonic() < deadline:
        with imaplib.IMAP4_SSL("imap.gmail.com", 993, timeout=20) as box:
            box.login(values["SMTP_USER"], values["SMTP_PASSWORD"])
            box.select("INBOX", readonly=True)
            _, result = box.search(None, "HEADER", "To", address)
            for msg_id in reversed(result[0].split()[-20:]):
                _, parts = box.fetch(msg_id, "(RFC822)")
                raw = next((item[1] for item in parts if isinstance(item, tuple)), None)
                if not raw:
                    continue
                message = email.message_from_bytes(raw)
                date = email.utils.parsedate_to_datetime(message.get("Date"))
                if not date or date.astimezone(timezone.utc).timestamp() < after.timestamp() - 15:
                    continue
                code = matching_code(message, values, address, purpose)
                if code:
                    return code
        time.sleep(4)
    raise RuntimeError(f"OTP email did not arrive for {address}")


def sign_in(actor: Actor, values: dict[str, str]) -> None:
    started = datetime.now(timezone.utc)
    actor.call("POST", "/api/auth/email-otp/send-verification-otp", {"email": actor.address, "type": "sign-in"})
    otp = mailbox_code(values, actor.address, started)
    actor.call("POST", "/api/auth/sign-in/email-otp", {"email": actor.address, "otp": otp})
    actor.businesses = actor.call("GET", "/api/v1/me").get("businesses", [])


def evidence(actor: Actor, trip_id: str, kind: str) -> str:
    media = actor.call("POST", f"/api/v1/driver/trips/{trip_id}/media-upload-intents", {
        "mimeType": "image/png", "sizeBytes": len(DEMO_PNG),
    })
    upload_png(media["signedUrl"])
    actor.call("POST", f"/api/v1/driver/media/{media['mediaAssetId']}/complete", {})
    created = actor.call("POST", f"/api/v1/driver/trips/{trip_id}/evidence", {
        "kind": kind, "mediaAssetId": media["mediaAssetId"],
        "metadata": {"source": "synthetic hosted smoke"},
    })
    return created["id"]


def main() -> None:
    values = load_env()
    local, domain = values["SMTP_USER"].split("@", 1)
    def alias(role: str) -> str:
        return f"{local}+vt-demo-{role}01@{domain}"

    seller = Actor("seller", alias("seller"))
    buyer = Actor("buyer", alias("buyer"))
    fleet = Actor("fleet", alias("fleet"))
    for actor in (seller, buyer, fleet):
        sign_in(actor, values)
        print(f"{actor.label} business count: {len(actor.businesses)}", flush=True)

    seller_id = next(b["id"] for b in seller.businesses if "SELLER" in b.get("capabilities", []))
    buyer_id = next(b["id"] for b in buyer.businesses if "BUYER" in b.get("capabilities", []))
    fleet_id = next(b["id"] for b in fleet.businesses if "FLEET_OPERATOR" in b.get("capabilities", []))
    lots = seller.call("GET", f"/api/v1/lots/mine?businessId={seller_id}")
    if isinstance(lots, dict):
        lots = lots.get("lots", [])
    run_id = uuid.uuid4().hex[:12]
    lot = next(item for item in lots if item.get("status") == "PUBLISHED" and
               (item.get("origin_location") or {}).get("city") and
               float(item.get("available_qty", 0)) >= float(item.get("minimum_order_qty", 1)))
    quantity = float(lot["minimum_order_qty"])
    order = buyer.call("POST", "/api/v1/orders", {
        "buyerBusinessId": buyer_id,
        "items": [{"lotId": lot["id"], "quantity": quantity}],
        "destination": {"city": "Jodhpur", "state": "RJ"},
    }, f"hosted-smoke-order-{run_id}")
    detail = buyer.call("GET", f"/api/v1/orders/{order['id']}")
    consignment_id = detail["consignments"][0]["id"]
    card = fleet.call("POST", "/api/v1/rate-cards/demo", {
        "ownerBusinessId": fleet_id, "rateMinorPerKm": 500, "bodyMultiplierBp": 10000,
    })
    estimate = buyer.call("POST", "/api/v1/freight-estimates/demo", {
        "consignmentId": consignment_id, "rateCardId": card["id"],
        "distanceM": 300000, "tollsMinor": 5000,
    })
    buyer.call("POST", f"/api/v1/orders/{order['id']}/accept-freight", {
        "estimateIds": [estimate["id"]],
    }, f"hosted-smoke-freight-{run_id}")
    buyer.call("POST", f"/api/v1/orders/{order['id']}/payments/demo", {
        "purpose": "ADVANCE", "method": "UPI_SIMULATED", "fleetBusinessId": fleet_id,
    }, f"hosted-smoke-advance-{run_id}")
    detail = buyer.call("GET", f"/api/v1/orders/{order['id']}")
    request_id = detail["journey"][0]["transportRequest"]["id"]
    fleet.call("GET", f"/api/v1/transport-requests/{request_id}")
    seller.call("POST", f"/api/v1/consignments/{consignment_id}/ready", {
        "origin": {"city": "Jaipur", "state": "RJ"},
        "weightKg": 1000, "volumeM3": 10,
        "packageEquivalent": 10, "packageCount": 10,
    })
    start = datetime.now(timezone.utc) + timedelta(hours=2)
    trip = fleet.call("POST", "/api/v1/trips", {
        "requestId": request_id, "fleetBusinessId": fleet_id,
        "plannedStartAt": start.isoformat(),
        "plannedEndAt": (start + timedelta(hours=6)).isoformat(),
    }, f"hosted-smoke-trip-{run_id}")
    vehicles = fleet.call("GET", f"/api/v1/vehicles?businessId={fleet_id}")
    vehicle = next(item for item in vehicles if item.get("status") == "AVAILABLE")
    fleet.call("POST", f"/api/v1/trips/{trip['id']}/route/demo", {
        "vehicleId": vehicle["id"], "rateCardId": card["id"],
        "stops": [
            {"kind": "PICKUP", "address": {"city": "Jaipur"}},
            {"kind": "DROP", "address": {"city": "Jodhpur"}},
        ],
        "legs": [{"distanceM": 300000, "tollsMinor": 5000,
                  "consignmentIds": [consignment_id]}],
    })
    fleet.call("GET", f"/api/v1/trips/{trip['id']}")
    driver = Actor("driver", alias("driver"))
    roster = fleet.call("GET", f"/api/v1/drivers?businessId={fleet_id}")
    driver_row = next(item for item in roster if item.get("email") == driver.address)
    if driver_row["status"] == "PENDING_ACTIVATION":
        activation = fleet.call("POST", f"/api/v1/drivers/{driver_row['id']}/activation-code")
        driver.call("POST", "/api/v1/driver/activation-challenge", {
            "email": driver.address, "code": activation["code"],
        })
        started = datetime.now(timezone.utc)
        driver.call("POST", "/api/auth/email-otp/send-verification-otp", {
            "email": driver.address, "type": "sign-in",
        })
        otp = mailbox_code(values, driver.address, started)
        driver.call("POST", "/api/auth/sign-in/email-otp", {
            "email": driver.address, "otp": otp,
        })
        driver.call("POST", "/api/v1/driver/activate", {"code": activation["code"]})
    else:
        sign_in(driver, values)
    fleet.call("POST", f"/api/v1/drivers/{driver_row['id']}/demo-kyc")
    driver.call("PUT", "/api/v1/driver/duty-status", {"dutyStatus": "on_duty"})
    driver.call("GET", "/api/v1/driver/dashboard")
    if vehicle.get("verification_status") != "DEMO":
        valid_until = (datetime.now(timezone.utc) + timedelta(days=365)).date().isoformat()
        for kind in ("REGISTRATION_CERTIFICATE", "FITNESS_CERTIFICATE",
                     "INSURANCE_POLICY", "POLLUTION_UNDER_CONTROL"):
            doc = fleet.call("POST", f"/api/v1/vehicles/{vehicle['id']}/document-upload-intents", {
                "documentType": kind, "fileName": f"synthetic-{kind.lower()}.png",
                "mimeType": "image/png", "sizeBytes": len(DEMO_PNG),
                **({} if kind == "REGISTRATION_CERTIFICATE" else {"validUntil": valid_until}),
            })
            upload_png(doc["signedUploadUrl"])
            fleet.call("POST", f"/api/v1/documents/{doc['documentId']}/complete", {})
            fleet.call("PATCH", f"/api/v1/documents/{doc['documentId']}/verification", {
                "status": "DEMO_VERIFIED",
            })
        fleet.call("POST", f"/api/v1/vehicles/{vehicle['id']}/demo-verification", {})
    assignment = fleet.call("POST", f"/api/v1/trips/{trip['id']}/assign", {
        "driverId": driver_row["id"], "vehicleId": vehicle["id"],
    }, f"hosted-smoke-assignment-{run_id}")
    driver.call("POST", f"/api/v1/driver/assignments/{assignment['id']}/acknowledge", {})
    pickup = seller.call("POST", f"/api/v1/consignments/{consignment_id}/pickup-code", {})
    driver.call("POST", f"/api/v1/driver/trips/{trip['id']}/consignments/{consignment_id}/verify-pickup-otp", {
        "otp": pickup["code"],
    })
    driver.call("POST", f"/api/v1/driver/trips/{trip['id']}/start", {})
    finish_trip(values, buyer, driver, order["id"], trip["id"], consignment_id, run_id)


def finish_trip(values: dict[str, str], buyer: Actor, driver: Actor, order_id: str,
                trip_id: str, consignment_id: str, run_id: str) -> None:
    location = {"events": [{
        "clientEventId": str(uuid.uuid4()), "latitude": 26.9124,
        "longitude": 75.7873, "accuracyM": 15,
        "capturedAt": datetime.now(timezone.utc).isoformat(),
    }]}
    driver.call("POST", f"/api/v1/driver/trips/{trip_id}/location/batch", location)
    driver.call("POST", f"/api/v1/driver/trips/{trip_id}/location/batch", location)
    for stage, kind in (("LOADING", "LOAD"), ("UNLOADING", "UNLOAD")):
        proof_id = evidence(driver, trip_id, stage)
        driver.call("POST", f"/api/v1/driver/trips/{trip_id}/load-events", {
            "consignmentId": consignment_id, "kind": kind,
            "actualWeightKg": 1000, "actualPackageCount": 10,
            "evidenceId": proof_id,
        }, f"hosted-smoke-{kind.lower()}-{run_id}")
    delivery_proof = evidence(driver, trip_id, "DELIVERY")
    driver.call("POST", f"/api/v1/driver/trips/{trip_id}/deliver", {
        "evidenceId": delivery_proof,
    }, f"hosted-smoke-deliver-{run_id}")
    handoff = buyer.call("POST", f"/api/v1/trips/{trip_id}/delivery-code", {})
    driver.call("POST", f"/api/v1/driver/trips/{trip_id}/verify-delivery-otp", {
        "otp": handoff["code"], "evidenceId": delivery_proof,
    }, f"hosted-smoke-handoff-{run_id}")
    confirmation_start = datetime.now(timezone.utc)
    confirmation = buyer.call("POST", "/api/v1/action-confirmations", {
        "action": "CONFIRM_DELIVERY", "resourceId": trip_id,
    })
    confirmation_code = mailbox_code(values, buyer.address, confirmation_start,
                                     "action confirmation")
    buyer.call("POST", f"/api/v1/action-confirmations/{confirmation['confirmationId']}/verify", {
        "code": confirmation_code,
    })
    buyer.call("POST", f"/api/v1/trips/{trip_id}/confirm-delivery", {
        "confirmationId": confirmation["confirmationId"],
    })
    buyer.call("POST", f"/api/v1/orders/{order_id}/payments/demo", {
        "purpose": "BALANCE", "method": "UPI_SIMULATED",
    }, f"hosted-smoke-balance-{run_id}")
    final = buyer.call("GET", f"/api/v1/orders/{order_id}")
    if final.get("status") != "DELIVERED":
        raise RuntimeError(f"Order ended in unexpected status {final.get('status')}")
    print(f"HOSTED_JOURNEY_OK order={order_id} trip={trip_id}", flush=True)


def resume_trip(order_id: str, trip_id: str) -> None:
    values = load_env()
    local, domain = values["SMTP_USER"].split("@", 1)
    buyer = Actor("buyer", f"{local}+vt-demo-buyer01@{domain}")
    driver = Actor("driver", f"{local}+vt-demo-driver01@{domain}")
    sign_in(buyer, values)
    sign_in(driver, values)
    detail = buyer.call("GET", f"/api/v1/orders/{order_id}")
    consignment_id = detail["consignments"][0]["id"]
    finish_trip(values, buyer, driver, order_id, trip_id, consignment_id, uuid.uuid4().hex[:12])


if __name__ == "__main__":
    try:
        if len(sys.argv) == 4 and sys.argv[1] == "--resume":
            resume_trip(sys.argv[2], sys.argv[3])
        elif len(sys.argv) == 1:
            main()
        else:
            raise RuntimeError("Usage: hosted-journey-smoke.py [--resume ORDER_ID TRIP_ID]")
    except Exception as exc:
        print(f"HOSTED_CORE_SMOKE_FAILED {exc}", file=sys.stderr, flush=True)
        raise SystemExit(1) from None
