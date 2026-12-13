import { Receiver } from "@upstash/qstash";
import { config } from "./config.js";

export function qstashTickUrl(): string | null {
  return config.WORKER_PUBLIC_URL
    ? `${config.WORKER_PUBLIC_URL.replace(/\/$/, "")}/internal/qstash/worker/tick` : null;
}

export async function probeQstashEndpoint(): Promise<"ready" | "missing" | "unavailable" | "not_checked"> {
  const url = qstashTickUrl();
  if (!url) return "not_checked";
  try {
    // The deployed route must reject an unsigned tick before a schedule is
    // created. This probe cannot run the worker or access private data.
    const response = await fetch(url, { method: "POST", body: "", signal: AbortSignal.timeout(3_000) });
    if (response.status === 404) return "missing";
    if (response.status !== 401) return "unavailable";
    const body = await response.json() as { error?: { code?: string } };
    return body.error?.code === "UNAUTHORIZED" ? "ready" : "unavailable";
  } catch {
    return "unavailable";
  }
}

export async function verifyQstashTick(signature: string, body: string): Promise<boolean> {
  const url = qstashTickUrl();
  if (!url || !config.QSTASH_CURRENT_SIGNING_KEY || !config.QSTASH_NEXT_SIGNING_KEY) return false;
  try {
    return await new Receiver({ currentSigningKey: config.QSTASH_CURRENT_SIGNING_KEY,
      nextSigningKey: config.QSTASH_NEXT_SIGNING_KEY, devMode: false }).verify({ signature, body, url });
  } catch {
    return false;
  }
}
