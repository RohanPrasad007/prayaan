import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config();
dotenv.config({ path: path.resolve(currentDir, '../.env') });
import { z } from 'zod';
import { optionalProductName } from './email-brand.js';
import { runtimeTargetIssues } from './runtime-target.js';

export const configSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    APP_NAME: optionalProductName.transform((value) => value ?? 'VT'),
    BRAND_NAME: optionalProductName,
    DATABASE_URL: z.url(),
    VT_SUPABASE_PROJECT_REF: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z
        .string()
        .regex(/^[a-z0-9]{20}$/)
        .optional(),
    ),
    RUNTIME_DATABASE_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url().optional(),
    ),
    BETTER_AUTH_SECRET: z.string().min(32),
    JUDGE_DEMO_ENABLED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    JUDGE_DEMO_INSTALLATION_ID: z.uuid().optional(),
    BETTER_AUTH_URL: z.url(),
    AUTH_SESSION_RATE_MAX: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().min(30).max(600).default(120),
    ),
    WEB_ORIGIN: z.url(),
    VENDOR_WEB_ORIGIN: z.url().optional(),
    VENDOR_WEB_ORIGINS: z.string().optional(),
    FLEET_WEB_ORIGINS: z.string().optional(),
    DRIVER_WEB_ORIGINS: z.string().optional(),
    WEB_ORIGINS: z.string().optional(),
    CRON_SECRET: z.string().min(16).optional(),
    WORKER_PUBLIC_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url().optional(),
    ),
    QSTASH_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url().optional(),
    ),
    QSTASH_TOKEN: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(16).optional(),
    ),
    QSTASH_CURRENT_SIGNING_KEY: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(16).optional(),
    ),
    QSTASH_NEXT_SIGNING_KEY: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(16).optional(),
    ),
    TURNSTILE_MODE: z.enum(['disabled', 'enforce']).default('disabled'),
    TURNSTILE_SECRET_KEY: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(10).optional(),
    ),
    TURNSTILE_SITE_KEY: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z
        .string()
        .regex(/^[A-Za-z0-9_-]{10,128}$/)
        .optional(),
    ),
    SENTRY_DSN: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url().optional(),
    ),
    ORS_API_KEY: z.string().optional(),
    GEOAPIFY_API_KEY: z.string().optional(),
    VT_POOL_PICKUP_SEARCH_RADIUS_KM: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().min(1).max(1000).default(200),
    ),
    ORS_BASE_URL: z.url().default('https://api.heigit.org/openrouteservice'),
    ORS_GEOCODE_URL: z.url().default('https://api.heigit.org/pelias/v1/search'),
    ORS_REVERSE_GEOCODE_URL: z
      .url()
      .default('https://api.heigit.org/pelias/v1/reverse'),
    UPSTASH_REDIS_REST_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url().optional(),
    ),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
    EXPO_PUSH_ENABLED: z.enum(['true', 'false']).default('false'),
    EWAY_GATE_ENABLED: z.enum(['true', 'false']).default('false'),
    EXPO_ACCESS_TOKEN: z.string().optional(),
    DATA_GOV_IN_API_KEY: z.string().optional(),
    AGMARKNET_RESOURCE_ID: z.string().uuid().optional(),
    AGMARKNET_MODAL_DAILY_FETCH_LIMIT: z.coerce
      .number()
      .int()
      .min(1)
      .max(10000)
      .default(200),
    POSTHOG_PROJECT_KEY: z.string().optional(),
    POSTHOG_HOST: z.url().default('https://us.i.posthog.com'),
    SUPABASE_JWT_SECRET: z.string().optional(),
    SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
    OTP_MODE: z.enum(['console', 'disabled']).default('disabled'),
    EMAIL_OTP_MODE: z.enum(['smtp', 'disabled']).default('smtp'),
    EMAIL_PRODUCT_NAME: optionalProductName,
    SMTP_HOST: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(1).optional(),
    ),
    SMTP_PORT: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().min(1).max(65535).optional(),
    ),
    SMTP_USER: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(1).optional(),
    ),
    SMTP_PASSWORD: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(1).optional(),
    ),
    SMTP_FROM: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.email().optional(),
    ),
    DRIVER_ACTIVATION_PEPPER: z.string().min(32),
    ALLOW_DEMO_KYC: z.enum(['true', 'false']).default('false'),
    WHATSAPP_ACCESS_TOKEN: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().optional(),
    ),
    WHATSAPP_PHONE_NUMBER_ID: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().optional(),
    ),
    WHATSAPP_BUSINESS_ACCOUNT_ID: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().optional(),
    ),
    VERIFICATION_MODE: z.enum(['strict', 'simulated']).default('strict'),
    EWAY_BILL_MODE: z.enum(['disabled', 'simulated']).default('disabled'),
    SUPABASE_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url().optional(),
    ),
    SUPABASE_SERVICE_ROLE_KEY: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().optional(),
    ),
    STORAGE_BUCKET: z.string().default('prayaan-private'),
    FLEET_DOCUMENT_BUCKET: z.string().default('fleet-documents'),
    BANK_DETAILS_ENCRYPTION_KEY: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z
        .string()
        .regex(/^[a-fA-F0-9]{64}$/)
        .optional(),
    ),
  })
  .superRefine((value, context) => {
    for (const issue of runtimeTargetIssues(value)) {
      context.addIssue({
        code: 'custom',
        path: [issue.field],
        message: issue.message,
      });
    }
    if (value.WORKER_PUBLIC_URL) {
      const target = new URL(value.WORKER_PUBLIC_URL);
      if (
        target.protocol !== 'https:' ||
        value.WORKER_PUBLIC_URL.replace(/\/$/, '') !== target.origin
      ) {
        context.addIssue({
          code: 'custom',
          path: ['WORKER_PUBLIC_URL'],
          message: 'Use the HTTPS API origin without a path',
        });
      }
    }
    if (
      Boolean(value.QSTASH_CURRENT_SIGNING_KEY) !==
      Boolean(value.QSTASH_NEXT_SIGNING_KEY)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['QSTASH_NEXT_SIGNING_KEY'],
        message: 'Both QStash signing keys are required together',
      });
    }
    if (value.NODE_ENV !== 'test') {
      for (const key of [
        'SUPABASE_URL',
        'SUPABASE_SERVICE_ROLE_KEY',
        'SUPABASE_PUBLISHABLE_KEY',
      ] as const) {
        if (!value[key])
          context.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required for Realtime`,
          });
      }
      if (!value.SUPABASE_JWT_SECRET || value.SUPABASE_JWT_SECRET.length < 32) {
        context.addIssue({
          code: 'custom',
          path: ['SUPABASE_JWT_SECRET'],
          message:
            'A 32+ character Supabase JWT secret is required for Realtime',
        });
      }
    }
    if (value.TURNSTILE_MODE === 'enforce' && !value.TURNSTILE_SECRET_KEY) {
      context.addIssue({
        code: 'custom',
        path: ['TURNSTILE_SECRET_KEY'],
        message: 'Turnstile secret is required when enforcement is enabled',
      });
    }
    if (value.TURNSTILE_MODE === 'enforce' && !value.TURNSTILE_SITE_KEY) {
      context.addIssue({
        code: 'custom',
        path: ['TURNSTILE_SITE_KEY'],
        message: 'Turnstile site key is required when enforcement is enabled',
      });
    }
    if (value.NODE_ENV === 'production' && !value.RUNTIME_DATABASE_URL) {
      context.addIssue({
        code: 'custom',
        path: ['RUNTIME_DATABASE_URL'],
        message: 'Dedicated runtime database URL is required in production',
      });
    }
    if (
      (value.NODE_ENV === 'production' || process.env.VERCEL === '1') &&
      value.OTP_MODE === 'console'
    ) {
      context.addIssue({
        code: 'custom',
        path: ['OTP_MODE'],
        message: 'Console OTP delivery is unavailable on deployed builds',
      });
    }
    if (value.JUDGE_DEMO_ENABLED && !value.JUDGE_DEMO_INSTALLATION_ID)
      context.addIssue({
        code: 'custom',
        path: ['JUDGE_DEMO_INSTALLATION_ID'],
        message: 'An isolated judge installation ID is required',
      });
    if (
      value.NODE_ENV === 'production' &&
      value.EMAIL_OTP_MODE !== 'smtp' &&
      !value.JUDGE_DEMO_ENABLED
    ) {
      context.addIssue({
        code: 'custom',
        path: ['EMAIL_OTP_MODE'],
        message: 'Production requires SMTP email OTP delivery',
      });
    }
    if (value.EMAIL_OTP_MODE === 'smtp') {
      for (const key of [
        'SMTP_HOST',
        'SMTP_PORT',
        'SMTP_USER',
        'SMTP_PASSWORD',
        'SMTP_FROM',
      ] as const) {
        if (!value[key])
          context.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required for SMTP email OTP`,
          });
      }
    }
    if (
      value.RUNTIME_DATABASE_URL &&
      !/^prayaan_api(?:\.[a-z0-9_-]+)?$/i.test(
        decodeURIComponent(new URL(value.RUNTIME_DATABASE_URL).username),
      )
    ) {
      context.addIssue({
        code: 'custom',
        path: ['RUNTIME_DATABASE_URL'],
        message:
          'Runtime database URL must use prayaan_api; switch the runtime connection before starting this release',
      });
    }
  });

const parsed = configSchema.parse(process.env);
export const config = {
  ...parsed,
  BRAND_NAME: parsed.BRAND_NAME ?? parsed.APP_NAME,
  EMAIL_PRODUCT_NAME:
    parsed.EMAIL_PRODUCT_NAME ?? parsed.BRAND_NAME ?? parsed.APP_NAME,
};
export const browserOrigins = [
  ...new Set([
    config.WEB_ORIGIN,
    ...(config.WEB_ORIGINS?.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean) ?? []),
    config.BETTER_AUTH_URL,
  ]),
].map((origin) => new URL(origin).origin);

// Browser clients can use any valid port on configured hosts and loopback.
// Origin headers must be canonical; reject credentials, paths and other hosts.
export function isAllowedBrowserOrigin(origin: string): boolean {
  if (browserOrigins.includes(origin)) return true;
  try {
    const parsed = new URL(origin);
    return (
      origin === parsed.origin &&
      ['http:', 'https:'].includes(parsed.protocol) &&
      (!parsed.port || Number(parsed.port) >= 1) &&
      (['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) ||
        browserOrigins.some((allowed) => {
          const configured = new URL(allowed);
          return (
            parsed.protocol === configured.protocol &&
            parsed.hostname === configured.hostname
          );
        }))
    );
  } catch {
    return false;
  }
}

export function isAllowedAppOrigin(
  scope: 'vendor' | 'fleet' | 'driver',
  origin: string | undefined,
): boolean {
  if (!origin) return true; // Native bearer and server-to-server requests may omit Origin.
  if (!isAllowedBrowserOrigin(origin)) return false;
  if (config.NODE_ENV !== 'production') {
    try {
      if (
        ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname)
      )
        return true;
    } catch {
      return false;
    }
  }
  const configured =
    scope === 'vendor'
      ? [
          config.VENDOR_WEB_ORIGIN,
          ...(config.VENDOR_WEB_ORIGINS?.split(',') ?? []),
        ]
      : scope === 'fleet'
        ? [config.WEB_ORIGIN, ...(config.FLEET_WEB_ORIGINS?.split(',') ?? [])]
        : [
            config.BETTER_AUTH_URL,
            ...(config.DRIVER_WEB_ORIGINS?.split(',') ?? []),
          ];
  return configured.some((value) => {
    if (!value?.trim()) return false;
    try {
      return new URL(value.trim()).origin === origin;
    } catch {
      return false;
    }
  });
}
