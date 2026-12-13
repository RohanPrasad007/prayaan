import { createHash } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { pool, transaction } from './db.js';
import { ApiError, type AuthedRequest, parse } from './http.js';
import { contextualLogger } from './logging.js';
import {
  replayAuthorization,
  replayContext,
  replayEnvelope,
} from './idempotency-authorization.js';

/**
 * Shared idempotency for mutating endpoints (master plan §v9.3).
 *
 * Requires an `Idempotency-Key` header. The key is claimed atomically before
 * the handler runs: a concurrent identical request gets 409, a retry after a
 * successful response replays the stored status + body without re-executing,
 * and a failed request releases the key so a retry can proceed. Reusing a key
 * with a different request payload is 409 IDEMPOTENCY_MISMATCH.
 */
const requestHash = (request: Request): string =>
  createHash('sha256')
    .update(
      JSON.stringify({
        method: request.method,
        path: request.originalUrl.split('?')[0],
        body: request.body ?? null,
      }),
    )
    .digest('hex');

function extractResourceId(body: unknown): string | null {
  if (body && typeof body === 'object' && 'data' in body) {
    const data = (body as { data: unknown }).data;
    if (data && typeof data === 'object' && 'id' in data) {
      const id = (data as { id: unknown }).id;
      if (typeof id === 'string') return id;
    }
  }
  return null;
}

export function idempotent(operation: string) {
  return (request: Request, response: Response, next: NextFunction): void => {
    void (async () => {
      const actor = (request as AuthedRequest).actor;
      const key = parse(
        z.string().min(8).max(120),
        request.header('Idempotency-Key'),
      );
      const hash = requestHash(request);
      const lockKey = `${actor.userId}:${operation}:${key}`;

      const replay = await transaction(async (client) => {
        await client.query(
          'select pg_advisory_xact_lock(hashtextextended($1,0))',
          [lockKey],
        );
        const prior = await client.query(
          'select * from app.idempotency_records where actor_user_id=$1 and operation=$2 and key=$3',
          [actor.userId, operation, key],
        );
        const existing = prior.rows[0];
        if (existing) {
          if (existing.request_hash !== hash) {
            throw new ApiError(
              409,
              'IDEMPOTENCY_MISMATCH',
              'Key was used for a different request',
            );
          }
          if (
            existing.http_status !== null &&
            existing.response_body !== null
          ) {
            const saved = replayEnvelope(existing.response_body);
            if (
              !saved ||
              saved.context !== replayContext(request, actor) ||
              saved.authorization !==
                (await replayAuthorization(client, actor, request))
            ) {
              throw new ApiError(
                409,
                'IDEMPOTENCY_ACCESS_CHANGED',
                'Access or app context changed. Refresh and reconcile the saved resource before retrying. Do not replace this request key automatically.',
              );
            }
            return {
              status: existing.http_status as number,
              body: saved.body,
            };
          }
          // The handler may have committed its business transaction before a
          // process crash prevented the response snapshot from being stored.
          // Re-running that key could duplicate the business effect.
          if (Date.now() - new Date(existing.created_at).getTime() < 60_000) {
            throw new ApiError(
              409,
              'REQUEST_IN_PROGRESS',
              'Request is still in progress',
            );
          }
          throw new ApiError(
            409,
            'REQUEST_RECONCILIATION_REQUIRED',
            'Request outcome is unknown; inspect the resource before retrying with a new key',
          );
        }
        await client.query(
          'insert into app.idempotency_records (actor_user_id,operation,key,request_hash) values ($1,$2,$3,$4)',
          [actor.userId, operation, key, hash],
        );
        return undefined;
      });

      if (replay) {
        response.status(replay.status).json(replay.body);
        return;
      }

      // Capture the handler's success body and persist the claim BEFORE the
      // response is sent, so an immediate retry can replay it without racing.
      const originalJson = response.json.bind(response);
      let captured = false;
      const send = (body: unknown): void => {
        originalJson(body);
      };
      response.json = ((body: unknown) => {
        captured = true;
        const status = response.statusCode;
        const persisted =
          status >= 200 && status < 300 && body !== undefined
            ? (async () => {
                const authorization = await replayAuthorization(
                  pool,
                  actor,
                  request,
                );
                await pool.query(
                  `update app.idempotency_records set http_status=$4,response_body=$5,
                   resource_id=coalesce($6::uuid,resource_id)
                   where actor_user_id=$1 and operation=$2 and key=$3`,
                  [
                    actor.userId,
                    operation,
                    key,
                    status,
                    JSON.stringify({
                      vtReplayVersion: 1,
                      context: replayContext(request, actor),
                      authorization,
                      body,
                    }),
                    extractResourceId(body),
                  ],
                );
              })().catch((error: unknown) => {
                contextualLogger().error(
                  {
                    operation,
                    errorType:
                      error instanceof Error ? error.name : 'UnknownError',
                  },
                  'Idempotency persistence failed',
                );
              })
            : pool
                .query(
                  'delete from app.idempotency_records where actor_user_id=$1 and operation=$2 and key=$3 and response_body is null',
                  [actor.userId, operation, key],
                )
                .catch((error: unknown) => {
                  contextualLogger().error(
                    {
                      operation,
                      errorType:
                        error instanceof Error ? error.name : 'UnknownError',
                    },
                    'Idempotency release failed',
                  );
                });
        void persisted.then(() => send(body));
        return response;
      }) as typeof response.json;
      response.on('finish', () => {
        if (!captured) {
          // The handler never produced JSON: release the key so a retry can run
          void pool
            .query(
              'delete from app.idempotency_records where actor_user_id=$1 and operation=$2 and key=$3 and response_body is null',
              [actor.userId, operation, key],
            )
            .catch((error: unknown) => {
              contextualLogger().error(
                {
                  operation,
                  errorType:
                    error instanceof Error ? error.name : 'UnknownError',
                },
                'Idempotency release failed',
              );
            });
        }
      });
      next();
    })().catch(next);
  };
}

// Existing online clients may omit the header. An offline client supplies a
// stable key for each queued command and receives the original result on replay.
export function optionallyIdempotent(operation: string) {
  const middleware = idempotent(operation);
  return (request: Request, response: Response, next: NextFunction): void => {
    if (!request.header('Idempotency-Key')) {
      next();
      return;
    }
    middleware(request, response, next);
  };
}
