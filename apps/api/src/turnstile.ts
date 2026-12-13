import { config, browserOrigins } from "./config.js";

type TurnstileResult = { success?: boolean; hostname?: string; action?: string };

export async function verifyEmailOtpTurnstile(token: unknown): Promise<"valid" | "invalid" | "unavailable"> {
  if (config.TURNSTILE_MODE === "disabled") return "valid";
  if (typeof token !== "string" || !token || token.length > 2048) return "invalid";
  const form = new URLSearchParams({ secret: config.TURNSTILE_SECRET_KEY!, response: token });
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", body: form, signal: AbortSignal.timeout(6_000),
    });
    if (!response.ok) return "unavailable";
    const result = await response.json() as TurnstileResult;
    const hostnames = new Set(browserOrigins.map((origin) => new URL(origin).hostname));
    return result.success && result.action === "email_otp" && result.hostname && hostnames.has(result.hostname)
      ? "valid" : "invalid";
  } catch { return "unavailable"; }
}
