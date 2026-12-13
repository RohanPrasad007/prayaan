import { afterEach, expect, it, vi } from "vitest";
import { browserOrigins, config } from "./config.js";
import { verifyEmailOtpTurnstile } from "./turnstile.js";

const previous = { mode: config.TURNSTILE_MODE, secret: config.TURNSTILE_SECRET_KEY };
afterEach(() => {
  config.TURNSTILE_MODE = previous.mode;
  config.TURNSTILE_SECRET_KEY = previous.secret;
  vi.unstubAllGlobals();
});

it("requires a fresh provider token with the OTP action and an allowed hostname", async () => {
  config.TURNSTILE_MODE = "enforce";
  config.TURNSTILE_SECRET_KEY = "test-secret-key";
  expect(await verifyEmailOtpTurnstile(undefined)).toBe("invalid");
  const hostname = new URL(browserOrigins[0]!).hostname;
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({
    success: true, hostname, action: "email_otp",
  }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  expect(await verifyEmailOtpTurnstile("one-time-token")).toBe("valid");
  const request = fetchMock.mock.calls[0];
  expect(request?.[0]).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
  expect(String((request?.[1] as RequestInit).body)).toContain("response=one-time-token");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
    success: true, hostname: "attacker.example", action: "email_otp",
  }), { status: 200 })));
  expect(await verifyEmailOtpTurnstile("another-token")).toBe("invalid");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
    success: true, hostname, action: "other_action",
  }), { status: 200 })));
  expect(await verifyEmailOtpTurnstile("third-token")).toBe("invalid");
});

it("reports provider unavailability separately from an invalid challenge", async () => {
  config.TURNSTILE_MODE = "enforce";
  config.TURNSTILE_SECRET_KEY = "test-secret-key";
  vi.stubGlobal("fetch", vi.fn(async () => new Response("unavailable", { status: 503 })));
  expect(await verifyEmailOtpTurnstile("one-time-token")).toBe("unavailable");
});
