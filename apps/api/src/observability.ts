import * as Sentry from "@sentry/node";
import { config } from "./config.js";

const safeTags = new Set(["requestId", "method", "route", "worker", "eventKind",
  "integrationType", "providerCode", "jobId", "provider", "kind", "status"]);
const safeTagPatterns: Record<string, RegExp> = {
  requestId: /^[0-9a-f-]{36}$/i,
  jobId: /^[0-9a-f-]{36}$/i,
  method: /^(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)$/,
  route: /^(?:unknown|\/[A-Za-z0-9_/:*.-]{0,150})$/,
  worker: /^[a-z][a-z-]{0,63}$/,
  eventKind: /^[A-Z][A-Z0-9_]{0,63}$/,
  integrationType: /^[A-Z][A-Z0-9_]{0,63}$/,
  providerCode: /^[A-Z][A-Z0-9_]{0,63}$/,
  provider: /^[a-z][a-z0-9_]{0,63}$/,
  kind: /^[A-Z][A-Z0-9_]{0,63}$/,
  status: /^[1-5][0-9]{2}$/,
};

export function sanitizeSentryEvent(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  // The SDK may put the original exception text in several independent fields.
  // Retain only grouping frames and bounded operational tags.
  delete event.user;
  delete event.request;
  delete event.breadcrumbs;
  delete event.contexts;
  delete event.extra;
  delete event.message;
  delete event.transaction;
  delete event.fingerprint;
  delete event.logentry;
  event.tags = Object.fromEntries(Object.entries(event.tags ?? {}).filter(([key, value]) =>
    safeTags.has(key) && typeof value === "string" && safeTagPatterns[key]?.test(value)));
  for (const value of event.exception?.values ?? []) {
    value.type = typeof value.type === "string" && /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(value.type)
      ? value.type : "UnhandledError";
    value.value = value.type;
    if (value.mechanism) delete value.mechanism.data;
    for (const frame of value.stacktrace?.frames ?? []) {
      if (frame.filename) {
        const file = frame.filename.split(/[?#]/, 1)[0]!.replaceAll("\\", "/").split("/").at(-1) ?? "";
        frame.filename = /^[A-Za-z0-9_.-]{1,120}$/.test(file) ? file : "unknown";
      }
      if (frame.function && !/^[A-Za-z0-9_.$<>-]{1,120}$/.test(frame.function)) frame.function = "unknown";
      delete frame.abs_path;
      delete frame.module;
      delete frame.vars;
      delete frame.context_line;
      delete frame.pre_context;
      delete frame.post_context;
    }
  }
  return event;
}

if (config.SENTRY_DSN) {
  Sentry.init({
    dsn: config.SENTRY_DSN,
    environment: config.NODE_ENV,
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    tracesSampleRate: 0,
    beforeSend: sanitizeSentryEvent,
  });
}

export function reportUnexpected(error: unknown, tags: Record<string, string> = {}): void {
  if (!config.SENTRY_DSN) return;
  Sentry.captureException(error, { tags });
}
