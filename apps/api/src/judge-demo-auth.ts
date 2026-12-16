import { APIError, createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import type { BetterAuthPlugin } from 'better-auth';
import { z } from 'zod';
import { authPool } from './db.js';
import {
  config,
  isAllowedBrowserOrigin,
  isAllowedAppOrigin,
} from './config.js';
import type { AppAuthScope } from './auth.js';

const accountKey = z.enum([
  'buyer-a',
  'buyer-b',
  'seller-a',
  'seller-b',
  'fleet',
  'driver',
  'admin',
]);
type Account = {
  account_key: z.infer<typeof accountKey>;
  auth_user_id: string;
  label: string;
  email: string;
  expires_at: Date;
  database_mode: string;
};
async function accounts(scope: AppAuthScope): Promise<Account[]> {
  if (!config.JUDGE_DEMO_ENABLED || !config.JUDGE_DEMO_INSTALLATION_ID)
    throw APIError.from('NOT_FOUND', {
      code: 'JUDGE_DEMO_UNAVAILABLE',
      message: 'Judge demo is unavailable',
    });
  try {
    const result = await authPool.query<Account>(
      `select a.account_key,a.auth_user_id,a.label,u.email,e.expires_at,e.database_mode
      from app.judge_demo_accounts a join app.judge_demo_environment e on e.installation_id=a.installation_id
      join better_auth."user" u on u.id=a.auth_user_id join app.profiles p on p.auth_user_id=u.id
      where e.installation_id=$1 and e.active and e.expires_at>clock_timestamp()
        and a.app_scope=$2 and u."emailVerified"=true and p.status='ACTIVE' order by a.account_key`,
      [config.JUDGE_DEMO_INSTALLATION_ID, scope],
    );
    return result.rows;
  } catch {
    throw APIError.from('SERVICE_UNAVAILABLE', {
      code: 'JUDGE_DEMO_UNAVAILABLE',
      message: 'Judge access is not prepared',
    });
  }
}
export function judgeDemoAuth(scope: AppAuthScope) {
  return {
    id: 'judge-demo',
    endpoints: {
      judgeSignIn: createAuthEndpoint(
        '/judge-sign-in',
        {
          method: 'POST',
          body: z.object({ email: z.email().trim().toLowerCase() }).strict(),
          requireHeaders: true,
        },
        async (ctx) => {
          ctx.setHeader('Cache-Control', 'private, no-store');
          const origin = ctx.headers?.get('origin');
          if (
            origin &&
            !(scope === 'legacy'
              ? isAllowedBrowserOrigin(origin)
              : isAllowedAppOrigin(scope, origin))
          )
            throw APIError.from('FORBIDDEN', {
              code: 'INVALID_ORIGIN',
              message: 'Use the current judge demo app',
            });
          const account = (await accounts(scope)).find(
            (row) => row.email.toLowerCase() === ctx.body.email,
          );
          if (!account)
            throw APIError.from('FORBIDDEN', {
              code: 'JUDGE_ACCOUNT_UNAVAILABLE',
              message: 'Use the designated demo email for this app',
            });
          const user = (
            await ctx.context.internalAdapter.findUserByEmail(account.email)
          )?.user;
          if (!user?.emailVerified || user.id !== account.auth_user_id)
            throw APIError.from('FORBIDDEN', {
              code: 'JUDGE_ACCOUNT_UNAVAILABLE',
              message: 'Judge account is unavailable',
            });
          const expiresAt = new Date(
            Math.min(
              Date.now() + 4 * 60 * 60 * 1000,
              new Date(account.expires_at).getTime(),
            ),
          );
          const session = await ctx.context.internalAdapter.createSession(
            user.id,
            true,
            { expiresAt },
            true,
          );
          if (!session)
            throw APIError.from('INTERNAL_SERVER_ERROR', {
              code: 'JUDGE_SESSION_FAILED',
              message: 'Judge sign-in could not be completed',
            });
          await setSessionCookie(ctx, { session, user }, true);
          return ctx.json({
            token: session.token,
            user: {
              id: user.id,
              name: user.name,
              email: user.email,
              emailVerified: user.emailVerified,
            },
            synthetic: true,
          });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}
export async function judgeSessionAllowed(
  userId: string,
  scope: AppAuthScope,
): Promise<boolean> {
  if (!userId.startsWith('judge-demo:')) return true;
  if (!config.JUDGE_DEMO_ENABLED) return false;
  try {
    return (await accounts(scope)).some(
      (account) => account.auth_user_id === userId,
    );
  } catch {
    return false;
  }
}
