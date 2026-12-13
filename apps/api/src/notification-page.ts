import type { PoolClient } from 'pg';
import { z } from 'zod';
import { ApiError, parse } from './http.js';

const pageInput = z.object({
  cursor: z.string().max(256).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});
const cursorInput = z.tuple([z.iso.datetime({ offset: true }), z.uuid()]);

/** One actor-scoped statement keeps count/page consistent, including an empty page. */
export async function notificationPage(
  q: Pick<PoolClient, 'query'>,
  userId: string,
  businessId: string | null,
  query: unknown,
) {
  const input = parse(pageInput, query);
  let before: [string, string] | null = null;
  if (input.cursor) {
    try {
      before = cursorInput.parse(
        JSON.parse(Buffer.from(input.cursor, 'base64url').toString('utf8')),
      );
    } catch {
      throw new ApiError(400, 'INVALID_CURSOR', 'Invalid notification cursor');
    }
  }
  const result = await q.query(
    `with inbox as (
    select n.id,n.auth_user_id,n.kind,n.payload,${businessId ? 'f.read_at' : 'n.read_at'},n.created_at
    from app.notifications n ${businessId ? 'join app.fleet_notification_inbox f on f.notification_id=n.id and f.fleet_business_id=$2::uuid' : ''}
    where n.auth_user_id=$1 ${businessId ? '' : 'and $2::uuid is null'}
  ), page as (
    select *,to_char(created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as cursor_created_at
    from inbox where ($3::timestamptz is null or (created_at,id)<($3::timestamptz,$4::uuid))
    order by created_at desc,id desc limit $5
  ) select coalesce((select jsonb_agg(to_jsonb(p) order by created_at desc,id desc) from page p),'[]'::jsonb) as records,
    (select count(*)::int from inbox where read_at is null) as unread_count`,
    [
      userId,
      businessId,
      before?.[0] ?? null,
      before?.[1] ?? null,
      input.limit + 1,
    ],
  );
  const records = result.rows[0].records as Array<
    Record<string, unknown> & { id: string; cursor_created_at: string }
  >;
  const hasMore = records.length > input.limit;
  const visible = records.slice(0, input.limit),
    last = visible.at(-1);
  return {
    data: visible.map(({ cursor_created_at: _cursor, ...record }) => record),
    unreadCount: result.rows[0].unread_count as number,
    pageInfo: {
      nextCursor:
        hasMore && last
          ? Buffer.from(
              JSON.stringify([last.cursor_created_at, last.id]),
            ).toString('base64url')
          : null,
    },
  };
}
