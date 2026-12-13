import { describe, expect, it } from "vitest";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { authRequestHeaders } from "./http.js";
import { createApp } from "./server.js";
import { isAllowedBrowserOrigin } from "./config.js";

describe("HTTPS session cookie compatibility", () => {
  it("aliases a plain native-client cookie without changing its signed value", () => {
    const headers = authRequestHeaders({ cookie: "theme=dark; better-auth.session_token=abc.def" }, true);
    expect(headers.cookie).toBe("theme=dark; better-auth.session_token=abc.def; __Secure-better-auth.session_token=abc.def");
  });

  it("preserves an existing secure cookie and does not alias on HTTP", () => {
    const secure = { cookie: "__Secure-better-auth.session_token=secure.token; better-auth.session_token=old.token" };
    expect(authRequestHeaders(secure, true)).toBe(secure);
    const local = { cookie: "better-auth.session_token=local.token" };
    expect(authRequestHeaders(local, false)).toBe(local);
  });
});

it("allows browser clients on every loopback port and rejects unrelated origins", async () => {
  for (const origin of ["http://localhost:1", "http://localhost:5173", "http://localhost:3000",
    "http://localhost:8081", "http://127.0.0.1:45321", "https://localhost:65535",
    "http://[::1]:9000"]) {
    expect(isAllowedBrowserOrigin(origin), origin).toBe(true);
  }
  for (const origin of ["https://untrusted.example", "http://localhost.evil.example:5173",
    "http://localhost:65536", "http://localhost:70000", "http://localhost:5173/path",
    "http://user@localhost:5173"]) {
    expect(isAllowedBrowserOrigin(origin), origin).toBe(false);
  }
  const server = createApp().listen(0);
  try {
    await once(server, "listening");
    const port = (server.address() as AddressInfo).port;
    for (const origin of ["http://localhost:5173", "http://localhost:3000",
      "http://127.0.0.1:45321"]) {
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/driver/dashboard`, {
        method: "OPTIONS",
        headers: { Origin: origin, "Access-Control-Request-Method": "GET" },
      });
      expect(response.status).toBe(204);
      expect(response.headers.get("access-control-allow-origin")).toBe(origin);
      expect(response.headers.get("access-control-allow-credentials")).toBe("true");
    }
    const denied = await fetch(`http://127.0.0.1:${port}/api/v1/driver/dashboard`, {
      method: "OPTIONS",
      headers: { Origin: "https://untrusted.example", "Access-Control-Request-Method": "GET" },
    });
    expect(denied.headers.get("access-control-allow-origin")).toBeNull();
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
