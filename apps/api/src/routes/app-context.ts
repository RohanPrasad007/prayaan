import { config } from '../config.js';
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { ApiError, type AuthedRequest, asyncRoute, parse } from '../http.js';

const router = Router();
const appScope = z.enum(['vendor', 'fleet', 'driver']);
const optionalBusinessId = z.uuid().optional();

type BusinessRow = {
  id: string;
  name: string;
  kind: string;
  business_status: string;
  membership_status: string;
  capabilities: string[];
};

export function selectBusinessContext(
  rows: BusinessRow[],
  scope: 'vendor' | 'fleet',
  preferredBusinessId?: string,
) {
  const relevant = rows.filter((row) =>
    scope === 'vendor' ? row.kind === 'VENDOR' : row.kind === 'FLEET_OWNER',
  );
  const eligible = relevant.filter(
    (row) =>
      row.business_status === 'ACTIVE' &&
      row.membership_status === 'ACTIVE' &&
      (scope === 'vendor'
        ? row.capabilities.some((c) => c === 'BUYER' || c === 'SELLER')
        : row.capabilities.includes('FLEET_OPERATOR')),
  );
  const choices = eligible.map((row) => ({
    businessId: row.id,
    businessName: row.name,
    capabilities: row.capabilities.filter((c) =>
      scope === 'vendor'
        ? c === 'BUYER' || c === 'SELLER'
        : c === 'FLEET_OPERATOR',
    ),
  }));
  if (eligible.length === 0)
    return {
      state: relevant.length ? 'ACCESS_DENIED' : 'ONBOARDING_REQUIRED',
      context: null,
      choices: [],
    };
  if (preferredBusinessId) {
    const preferred = choices.find(
      (row) => row.businessId === preferredBusinessId,
    );
    if (preferred) return { state: 'READY', context: preferred, choices: [] };
  }
  if (choices.length === 1)
    return { state: 'READY', context: choices[0], choices: [] };
  return { state: 'AMBIGUOUS', context: null, choices };
}

router.get(
  '/app-context/:scope',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const scope = parse(appScope, request.params.scope);
    if (
      actor.appScope &&
      actor.appScope !== 'legacy' &&
      actor.appScope !== scope
    )
      throw new ApiError(
        403,
        'WRONG_APP_SESSION',
        `Sign in to this ${config.APP_NAME} app`,
      );
    const preferredBusinessId = parse(
      optionalBusinessId,
      request.query.preferredBusinessId,
    );
    const profile = await pool.query(
      'select display_name from app.profiles where auth_user_id=$1',
      [actor.userId],
    );
    if (scope === 'driver') {
      const driver = await pool.query<{
        id: string;
        full_name: string;
        status: string;
        kyc_status: string;
        fleet_name: string;
        fleet_status: string;
        session_bound: boolean;
      }>('select * from app.actor_driver_context($1)', [actor.sessionId]);
      const current = driver.rows[0];
      response.json({
        data: {
          app: scope,
          userId: actor.userId,
          displayName: profile.rows[0]?.display_name ?? null,
          state: !current
            ? 'INVITATION_REQUIRED'
            : current.status !== 'ACTIVE' || current.fleet_status !== 'ACTIVE'
              ? 'SUSPENDED'
              : current.session_bound
                ? 'READY'
                : 'SESSION_BINDING_REQUIRED',
          context:
            current?.status === 'ACTIVE' && current.fleet_status === 'ACTIVE'
              ? {
                  driverId: current.id,
                  driverName: current.full_name,
                  fleetName: current.fleet_name,
                  kycStatus: current.kyc_status,
                }
              : null,
        },
      });
      return;
    }
    const membership = await pool.query<BusinessRow>(
      'select * from app.actor_app_business_memberships() order by id',
    );
    response.json({
      data: {
        app: scope,
        userId: actor.userId,
        displayName: profile.rows[0]?.display_name ?? null,
        ...selectBusinessContext(membership.rows, scope, preferredBusinessId),
      },
    });
  }),
);

export default router;
