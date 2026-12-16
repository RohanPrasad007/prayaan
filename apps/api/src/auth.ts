import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { bearer } from 'better-auth/plugins';
import { phoneNumber } from 'better-auth/plugins/phone-number';
import { emailOTP } from 'better-auth/plugins/email-otp';

import { adminPool, authPool } from './db.js';
import { browserOrigins, config, isAllowedBrowserOrigin } from './config.js';
import { sendEmailOtp } from './email-otp-delivery.js';
import { verifyEmailOtpTurnstile } from './turnstile.js';
import { authRateLimitForScope } from './auth-rate-limit.js';
import { emailOtpDeliveryContext } from './email-otp-delivery-context.js';
import { contextualLogger } from './logging.js';
import { judgeDemoAuth } from './judge-demo-auth.js';

export type AppAuthScope = 'legacy' | 'vendor' | 'fleet' | 'driver';

const createAppAuth = (scope: AppAuthScope) =>
  betterAuth({
    database: authPool,

    appName: config.APP_NAME,

    baseURL: config.BETTER_AUTH_URL,
    ...(scope === 'legacy' ? {} : { basePath: `/api/auth/${scope}` }),
    secret: config.BETTER_AUTH_SECRET,
    session: {
      additionalFields: {
        appScope: {
          type: 'string',
          required: false,
          input: false,
          returned: false,
        },
      },
    },
    databaseHooks: {
      session: {
        update: {
          before: async (data, ctx) => {
            const current = ctx?.context.session;
            // Native bearer restoration has no dont_remember cookie. Keep only
            // judge sessions at their issued expiry; ordinary refresh is unchanged.
            if (current?.user.id.startsWith('judge-demo:') && data.expiresAt)
              return {
                data: { ...data, expiresAt: current.session.expiresAt },
              };
            return { data };
          },
        },
        create: {
          before: async () => ({ data: { appScope: scope } }),
        },
      },
    },

    // The local Vite client calls the deployed HTTPS API across sites.
    // CORS alone does not make browser session cookies eligible for that request.
    advanced: {
      ...(scope === 'legacy' ? {} : { cookiePrefix: `vt-${scope}` }),
      ...(config.BETTER_AUTH_URL.startsWith('https://')
        ? {
            defaultCookieAttributes: {
              sameSite: 'none' as const,
              secure: true,
              httpOnly: true,
            },
          }
        : {}),
      ...(process.env.VERCEL === '1'
        ? { ipAddress: { ipAddressHeaders: ['x-real-ip'] } }
        : {}),
    },

    trustedOrigins: (request) => {
      const origin = request?.headers.get('origin');
      return origin && isAllowedBrowserOrigin(origin)
        ? [...browserOrigins, origin]
        : browserOrigins;
    },

    emailAndPassword: {
      enabled: false,
    },

    rateLimit: {
      enabled: true,
      window: 60,
      // Connected integration suites create many distinct fixture users in one process.
      max: config.NODE_ENV === 'test' ? 1000 : 10,
      customRules: {
        ...(config.JUDGE_DEMO_ENABLED
          ? {
              '/judge-sign-in': { window: 60, max: 30 },
            }
          : {}),
        '/get-session': { window: 60, max: config.AUTH_SESSION_RATE_MAX },
        ...(config.NODE_ENV === 'test'
          ? { '/phone-number/*': { window: 60, max: 1000 } }
          : {}),
      },
      storage: 'database',
      customStorage: authRateLimitForScope(scope),
    },

    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== '/email-otp/send-verification-otp') {
          return;
        }

        if (typeof ctx.body?.type === 'string' && ctx.body.type !== 'sign-in') {
          throw APIError.from('FORBIDDEN', {
            code: 'UNSUPPORTED_OTP_TYPE',
            message: 'Only sign-in codes are enabled',
          });
        }
        const challenge = await verifyEmailOtpTurnstile(
          ctx.body?.turnstileToken,
        );
        if (challenge === 'invalid') {
          throw APIError.from('FORBIDDEN', {
            code: 'CHALLENGE_REQUIRED',
            message: 'Complete the security challenge and try again',
          });
        }
        if (challenge === 'unavailable') {
          throw APIError.from('SERVICE_UNAVAILABLE', {
            code: 'CHALLENGE_UNAVAILABLE',
            message: 'Security challenge is unavailable; try again shortly',
          });
        }
      }),
    },

    plugins: [
      judgeDemoAuth(scope),
      // Enable Bearer token authentication.
      // Better Auth still creates and manages sessions.
      bearer(),

      // EMAIL OTP AUTHENTICATION
      emailOTP({
        storeOTP: 'hashed',
        allowedAttempts: 3,
        expiresIn: 300,
        // Shared database tests may run repeatedly from one machine. Keep the
        // production plugin limit while avoiding cross-run test interference.
        ...(config.NODE_ENV === 'test'
          ? { rateLimit: { window: 60, max: 1000 } }
          : {}),

        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type !== 'sign-in') {
            throw APIError.from('FORBIDDEN', {
              code: 'UNSUPPORTED_OTP_TYPE',
              message: 'Only sign-in codes are enabled',
            });
          }

          if (config.EMAIL_OTP_MODE === 'smtp') {
            try {
              const receipt = await sendEmailOtp(email, otp, {
                host: config.SMTP_HOST!,
                port: config.SMTP_PORT!,
                user: config.SMTP_USER!,
                password: config.SMTP_PASSWORD!,
                from: config.SMTP_FROM!,
              });

              contextualLogger().info(
                {
                  event: 'EMAIL_OTP_ACCEPTED',
                  provider: 'smtp',
                  providerMessageId: receipt?.messageId,
                },
                'Email OTP accepted by provider',
              );

              return;
            } catch {
              const delivery = emailOtpDeliveryContext.getStore();
              if (delivery) delivery.failed = true;
              contextualLogger().error(
                { event: 'EMAIL_OTP_FAILED', provider: 'smtp' },
                'Email OTP delivery failed',
              );

              throw APIError.from('SERVICE_UNAVAILABLE', {
                code: 'OTP_DELIVERY_UNAVAILABLE',
                message:
                  'Verification code could not be sent. Please try again.',
              });
            }
          }

          const delivery = emailOtpDeliveryContext.getStore();
          if (delivery) delivery.failed = true;
          throw APIError.from('SERVICE_UNAVAILABLE', {
            code: 'EMAIL_OTP_NOT_CONFIGURED',
            message: 'Email code delivery is not configured',
          });
        },
      }),

      // PHONE OTP AUTHENTICATION
      phoneNumber({
        sendOTP: async ({ phoneNumber, code }) => {
          const approved = await adminPool.query(
            `SELECT 1
           FROM app.onboarding_phones
           WHERE phone_e164 = $1
             AND expires_at > now()`,
            [phoneNumber],
          );

          const existing = await authPool.query(
            `SELECT 1
           FROM better_auth."user"
           WHERE "phoneNumber" = $1`,
            [phoneNumber],
          );

          if (!approved.rowCount && !existing.rowCount) {
            throw APIError.from('FORBIDDEN', {
              code: 'PHONE_NOT_PROVISIONED',
              message: 'Phone number is not provisioned',
            });
          }

          if (
            config.OTP_MODE === 'console' &&
            config.NODE_ENV !== 'production'
          ) {
            console.info(
              JSON.stringify({
                event: 'DEV_OTP',
                phoneNumber,
                code,
              }),
            );

            return;
          }

          throw APIError.from('INTERNAL_SERVER_ERROR', {
            code: 'SMS_NOT_CONFIGURED',
            message: 'SMS delivery is not configured',
          });
        },

        signUpOnVerification: {
          getTempEmail: (phoneNumber) =>
            `${phoneNumber.replace(/\D/g, '')}@phone.prayaan.invalid`,

          getTempName: (phoneNumber) => phoneNumber,
        },
      }),
    ],
  });

// Keep the old route during the client transition. It cannot provide independent
// portal sessions; new clients must use their dedicated auth path and cookie.
export const auth = createAppAuth('legacy');
export const vendorAuth = createAppAuth('vendor');
export const fleetAuth = createAppAuth('fleet');
export const driverAuth = createAppAuth('driver');

export function authForApp(scope: AppAuthScope) {
  switch (scope) {
    case 'vendor':
      return vendorAuth;
    case 'fleet':
      return fleetAuth;
    case 'driver':
      return driverAuth;
    default:
      return auth;
  }
}
