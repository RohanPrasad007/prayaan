import { expect, it } from "vitest";
import type * as Sentry from "@sentry/node";
import { sanitizeSentryEvent } from "./observability.js";
import { safeRequestId } from "./request-id.js";

it("accepts only canonical UUID request IDs for error correlation", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  expect(safeRequestId(id.toUpperCase())).toBe(id);
  const replaced = safeRequestId("user@example.com?token=secret");
  expect(replaced).toMatch(/^[0-9a-f]{8}-[0-9a-f-]{27,}$/);
  expect(replaced).not.toContain("example.com");
});

it("removes independent Sentry message, context, request, and frame-local leaks", () => {
  const event = {
    message: "secret@example.com password=secret",
    transaction: "/orders/private-secret",
    request: { headers: { authorization: "Bearer secret" } },
    user: { email: "secret@example.com" },
    contexts: { device: { name: "private-device" } },
    extra: { otp: "123456" },
    breadcrumbs: [{ message: "private-cargo" }],
    fingerprint: ["private-order"],
    tags: { requestId: "00000000-0000-4000-8000-000000000001",
      route: "/orders/:orderId", email: "secret@example.com", jobId: "Bearer.secret" },
    exception: { values: [{ type: "Error", value: "secret@example.com password=secret",
      mechanism: { data: { token: "secret" } }, stacktrace: { frames: [{
        filename: "file:///app/orders.ts?token=secret", abs_path: "/private/app/orders.ts",
        lineno: 22, vars: { otp: "123456" },
        context_line: "secret", pre_context: ["secret"], post_context: ["secret"],
      }] } }] },
  } as unknown as Sentry.ErrorEvent;
  const cleaned = sanitizeSentryEvent(event);
  expect(cleaned.tags).toEqual({ requestId: "00000000-0000-4000-8000-000000000001",
    route: "/orders/:orderId" });
  expect(cleaned.exception?.values?.[0]?.value).toBe("Error");
  expect(JSON.stringify(cleaned)).not.toContain("secret");
  expect(JSON.stringify(cleaned)).not.toContain("123456");
  expect(cleaned.exception?.values?.[0]?.stacktrace?.frames?.[0]?.filename).toBe("orders.ts");
});
