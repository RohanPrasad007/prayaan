import type { NextFunction, Request, Response } from 'express';
import type { PoolClient } from 'pg';

import { ZodError, z, type ZodType } from 'zod';

import { fromNodeHeaders } from 'better-auth/node';

import { authForApp, type AppAuthScope } from './auth.js';
import { config, isAllowedAppOrigin } from './config.js';
import { actorContext, authPool, pool } from './db.js';
import { ApiError } from './errors.js';
import { reportUnexpected } from './observability.js';
import { contextualLogger } from './logging.js';
import { judgeSessionAllowed } from './judge-demo-auth.js';

export { ApiError } from './errors.js';

// --------------------------------------------------
// ACTOR TYPES
// --------------------------------------------------

export interface Actor {
  userId: string;
  sessionId: string;
  sessionCreatedAt: Date;
  appScope?: AppAuthScope;
  phoneNumber?: string;
  email?: string;
}

export interface AuthedRequest extends Request {
  actor: Actor;
}

export function requestedAppScope(request: Request): AppAuthScope {
  const header = request.header('X-VT-App');
  if (header !== undefined) {
    if (header === 'vendor' || header === 'fleet' || header === 'driver')
      return header;
    throw new ApiError(
      400,
      'INVALID_APP_SCOPE',
      `Unknown ${config.APP_NAME} app scope`,
    );
  }
  const cookie = request.headers.cookie ?? '';
  const scopes = (['vendor', 'fleet', 'driver'] as const).filter((scope) =>
    new RegExp(`(?:^|;\\s*)(?:__Secure-)?vt-${scope}\\.session_token=`).test(
      cookie,
    ),
  );
  if (scopes.length > 1)
    throw new ApiError(
      400,
      'APP_SCOPE_REQUIRED',
      `Select the current ${config.APP_NAME} app`,
    );
  return scopes[0] ?? 'legacy';
}

// Native clients may persist the session value under Better Auth's plain
// cookie name even when the HTTPS API expects its __Secure- prefix. Keep the
// signed value intact; Better Auth still verifies it against the session DB.
export function authRequestHeaders(
  headers: Request['headers'],
  secureCookies = config.BETTER_AUTH_URL.startsWith('https://'),
): Request['headers'] {
  if (!secureCookies) return headers;
  const cookie = headers.cookie ?? '';
  if (/(?:^|;\s*)__Secure-better-auth\.session_token=/.test(cookie))
    return headers;
  const plain = cookie.match(/(?:^|;\s*)better-auth\.session_token=([^;]+)/);
  if (!plain?.[1]) return headers;
  return {
    ...headers,
    cookie: `${cookie}; __Secure-better-auth.session_token=${plain[1]}`,
  };
}

// --------------------------------------------------
// VALIDATION HELPERS
// --------------------------------------------------

export function parse<T>(schema: ZodType<T>, value: unknown): T {
  return schema.parse(value);
}

/**
 * Standard businessId query parameter
 * with an explicit error message.
 */
export function queryBusinessId(request: Request): string {
  const parsed = z.uuid().safeParse(request.query.businessId);

  if (!parsed.success) {
    throw new ApiError(
      400,
      'INVALID_BUSINESS_ID',
      "Query parameter 'businessId' is required and must be a valid UUID",
    );
  }

  return parsed.data;
}

// --------------------------------------------------
// ASYNC ROUTE WRAPPER
// --------------------------------------------------

export function asyncRoute(
  handler: (request: Request, response: Response) => Promise<void>,
) {
  return (request: Request, response: Response, next: NextFunction): void => {
    handler(request, response).catch(next);
  };
}

// --------------------------------------------------
// AUTHENTICATION MIDDLEWARE
// Supports Better Auth session cookies
// and Bearer tokens when bearer() is enabled.
// --------------------------------------------------

export async function requireActor(
  request: Request,
  _response: Response,
  next: NextFunction,
): Promise<void> {
  try {
    /**
     * Pass the original HTTP headers to Better Auth.
     *
     * Supports:
     * Cookie: better-auth.session_token=...
     *
     * OR
     *
     * Authorization: Bearer <session-token>
     *
     * Better Auth validates the session.
     */
    const requestedScope = requestedAppScope(request);
    if (
      requestedScope !== 'legacy' &&
      !isAllowedAppOrigin(requestedScope, request.header('Origin'))
    )
      throw new ApiError(
        403,
        'APP_ORIGIN_MISMATCH',
        `Use the current ${config.APP_NAME} app`,
      );
    const session = await authForApp(requestedScope).api.getSession({
      headers: fromNodeHeaders(authRequestHeaders(request.headers)),
    });

    if (!session) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in required');
    }

    const user = session.user;
    const authSession = session.session;
    if (!(await judgeSessionAllowed(user.id, requestedScope)))
      throw new ApiError(
        401,
        'JUDGE_DEMO_UNAVAILABLE',
        'Judge demo access has expired or is disabled',
      );
    const recorded = await authPool.query<{ appScope: AppAuthScope }>(
      'select "appScope" from better_auth.session where id=$1 and "userId"=$2 and "expiresAt">now()',
      [authSession.id, user.id],
    );
    const appScope = recorded.rows[0]?.appScope;
    if (appScope !== requestedScope)
      throw new ApiError(
        401,
        'APP_SESSION_MISMATCH',
        `Sign in to the current ${config.APP_NAME} app`,
      );

    // Set the authenticated actor context.
    await actorContext.run(user.id, async () => {
      // Create application profile if missing.
      await pool.query(
        `INSERT INTO app.profiles
          (auth_user_id, display_name)
         VALUES ($1, $2)
         ON CONFLICT (auth_user_id)
         DO NOTHING`,
        [user.id, user.name || user.email || user.phoneNumber || user.id],
      );

      // Check the profile status.
      const profile = await pool.query(
        `SELECT status
         FROM app.profiles
         WHERE auth_user_id = $1`,
        [user.id],
      );

      if (profile.rows[0]?.status !== 'ACTIVE') {
        throw new ApiError(
          403,
          'PROFILE_RESTRICTED',
          'Active profile required',
        );
      }

      // Attach the authenticated actor.
      (request as AuthedRequest).actor = {
        userId: user.id,

        sessionId: authSession.id,

        sessionCreatedAt: authSession.createdAt,
        appScope,

        phoneNumber: user.phoneNumber ?? undefined,

        email:
          user.emailVerified && user.email
            ? user.email.toLowerCase()
            : undefined,
      };

      next();
    });
  } catch (error) {
    next(error);
  }
}

// --------------------------------------------------
// BUSINESS AUTHORIZATION
// --------------------------------------------------

export async function requireBusiness(
  actor: Actor,
  businessId: string,
  capability?: string,
  ownerOnly = false,
  queryContext: Pick<PoolClient, 'query'> = pool,
): Promise<void> {
  // A transaction caller must pass its actor-scoped client. Checking through
  // the pool while holding that client can exhaust every available checkout.
  const result = await queryContext.query(
    `SELECT 1
     FROM app.business_memberships m
     JOIN app.businesses b
       ON b.id = m.business_id
     WHERE m.auth_user_id = $1
       AND m.business_id = $2
       AND m.status = 'ACTIVE'
       AND b.status = 'ACTIVE'
       AND ($5::text IS NULL OR b.kind = $5)
       AND (
         $4::boolean = false
         OR m.role = 'OWNER'
       )
       AND (
         $3::text IS NULL
         OR EXISTS (
           SELECT 1
           FROM app.business_capabilities c
           WHERE c.business_id = b.id
             AND c.capability = $3
             AND c.status = 'ACTIVE'
         )
       )`,
    [
      actor.userId,
      businessId,
      capability ?? null,
      ownerOnly,
      actor.appScope === 'vendor'
        ? 'VENDOR'
        : actor.appScope === 'fleet'
          ? 'FLEET_OWNER'
          : actor.appScope === 'driver'
            ? 'DRIVER'
            : null,
    ],
  );

  if (!result.rowCount) {
    throw new ApiError(403, 'FORBIDDEN', 'Business access denied');
  }
}

// --------------------------------------------------
// GLOBAL ERROR HANDLER
// --------------------------------------------------

export function errorHandler(
  error: unknown,
  request: Request,
  response: Response,
  _next: NextFunction,
): void {
  // Zod validation errors
  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request',
        details: error.issues,
      },
    });
    return;
  }

  // Application errors
  if (error instanceof ApiError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.field ? { field: error.field } : {}),
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    });
    return;
  }

  // PostgreSQL errors
  const pgCode =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';

  if (pgCode === '23505' || pgCode === '23P01') {
    response.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'Resource conflict',
      },
    });
    return;
  }

  const pgMessage = error instanceof Error ? error.message : '';
  if (
    (pgCode === '42883' &&
      /function app\.(lot_packing_view|order_assignment_display)\(/i.test(
        pgMessage,
      )) ||
    (pgCode === '42703' &&
      /column .?advance_schedule.? (?:of relation .* )?does not exist/i.test(
        pgMessage,
      ))
  ) {
    contextualLogger().error({ pgCode }, 'API schema rollout is incomplete');
    response.status(503).json({
      error: {
        code: 'SCHEMA_MIGRATION_REQUIRED',
        message:
          'The API database schema is not ready. Complete the reviewed migration rollout before retrying.',
      },
    });
    return;
  }

  // Unexpected errors
  contextualLogger().error(
    {
      errorType: error instanceof Error ? error.name : 'UnknownError',
      pgCode: pgCode || undefined,
    },
    'Unexpected API error',
  );
  reportUnexpected(error, {
    requestId: String(response.getHeader('X-Request-ID') ?? ''),
    method: request.method,
    route: request.route?.path ?? 'unknown',
  });

  if (
    [
      '53300',
      '57P03',
      '08000',
      '08001',
      '08006',
      'ETIMEDOUT',
      'ECONNRESET',
    ].includes(pgCode) ||
    (error instanceof Error &&
      /timeout exceeded when trying to connect/i.test(error.message))
  ) {
    response.setHeader('Retry-After', '5');
    response.status(503).json({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database temporarily unavailable',
      },
    });
    return;
  }

  response.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    },
  });
}
