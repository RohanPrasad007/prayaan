import { randomUUID } from 'node:crypto';
import { Expo } from 'expo-server-sdk';
import { config } from './config.js';
import { adminPool, adminTransaction } from './db.js';
import {
  localizeSystemNotification,
  pushNotificationFallback,
} from '@vt/api-contract/notification-localization';
import { resolvePresentationLanguage } from './presentation-language.js';

const expo = new Expo(
  config.EXPO_ACCESS_TOKEN
    ? { accessToken: config.EXPO_ACCESS_TOKEN }
    : undefined,
);
type Claimed = {
  id: string;
  token_id: string;
  expo_token: string;
  status: string;
  expo_receipt_id: string | null;
  attempts: number;
  receipt_checks: number;
  leaseId: string;
  payload: { title?: string; message?: string; actionUrl?: string };
  kind: string;
  preferred_language?: string;
};

export function pushRetryDelaySeconds(previousAttempts: number): number {
  return Math.min(300, 5 * 2 ** Math.max(1, previousAttempts + 1));
}

async function claim(targetDeliveryId?: string): Promise<Claimed | null> {
  return adminTransaction(async (client) => {
    await client.query(
      `with exhausted as (
         select id from app.driver_push_deliveries
         where ($1::uuid is null or id=$1) and (
              (status='PENDING' and attempts>=5)
              or (status='WAITING_RECEIPT' and (receipt_checks>=5 or expo_receipt_id is null))
              or (status='SENDING' and locked_at<now()-interval '5 minutes'
                and (case when expo_receipt_id is null then attempts>=5 else receipt_checks>=5 end)))
         order by next_attempt_at,id for update skip locked limit 100
       ) update app.driver_push_deliveries p set status='FAILED',locked_at=null,locked_by=null,
           safe_error_code=case when p.status='WAITING_RECEIPT' and p.expo_receipt_id is null
               then 'RECEIPT_ID_MISSING'
             when p.expo_receipt_id is null then 'SEND_ATTEMPTS_EXHAUSTED'
             else 'RECEIPT_CHECKS_EXHAUSTED' end
         from exhausted e where p.id=e.id`,
      [targetDeliveryId ?? null],
    );
    const found = await client.query<Omit<Claimed, 'leaseId'>>(
      `select p.id,p.token_id,t.expo_token,p.status,p.expo_receipt_id,p.attempts,p.receipt_checks,n.payload,n.kind,profile.preferred_language
       from app.driver_push_deliveries p join app.driver_push_tokens t on t.id=p.token_id
       join app.notifications n on n.id=p.notification_id
       left join app.profiles profile on profile.auth_user_id=n.auth_user_id
       where ($1::uuid is null or p.id=$1) and ((p.status='PENDING' and p.attempts<5 and p.next_attempt_at<=now())
          or (p.status='WAITING_RECEIPT' and p.expo_receipt_id is not null
            and p.receipt_checks<5 and p.next_attempt_at<=now())
          or (p.status='SENDING' and p.locked_at<now()-interval '5 minutes'
            and (case when p.expo_receipt_id is null then p.attempts<5 else p.receipt_checks<5 end)))
         and t.revoked_at is null
       order by p.next_attempt_at,p.id for update of p skip locked limit 1`,
      [targetDeliveryId ?? null],
    );
    const row = found.rows[0];
    if (!row) return null;
    const leaseId = randomUUID();
    await client.query(
      `update app.driver_push_deliveries set status='SENDING',locked_at=now(),locked_by=$2,
         attempts=attempts+case when expo_receipt_id is null then 1 else 0 end,
         receipt_checks=receipt_checks+case when expo_receipt_id is null then 0 else 1 end
       where id=$1`,
      [row.id, leaseId],
    );
    return { ...row, leaseId };
  });
}

export async function processPushOne(
  targetDeliveryId?: string,
): Promise<boolean> {
  const row = await claim(targetDeliveryId);
  if (!row) return false;
  try {
    // A reclaimed SENDING lease may already have a receipt ID. Poll that
    // receipt instead of sending a duplicate notification to the device.
    if (row.expo_receipt_id) {
      const receipt = (
        await expo.getPushNotificationReceiptsAsync([row.expo_receipt_id])
      )[row.expo_receipt_id];
      if (!receipt) {
        await adminPool.query(
          `update app.driver_push_deliveries set status=case when receipt_checks>=5 then 'FAILED' else 'WAITING_RECEIPT' end,
           next_attempt_at=now()+interval '5 minutes',locked_at=null,locked_by=null,
           safe_error_code=case when receipt_checks>=5 then 'RECEIPT_MISSING' else 'RECEIPT_PENDING' end
           where id=$1 and status='SENDING' and locked_by=$2`,
          [row.id, row.leaseId],
        );
      } else if (receipt.status === 'ok') {
        await adminPool.query(
          "update app.driver_push_deliveries set status='DELIVERED',locked_at=null,locked_by=null,safe_error_code=null where id=$1 and status='SENDING' and locked_by=$2",
          [row.id, row.leaseId],
        );
      } else {
        const code =
          receipt.details?.error === 'DeviceNotRegistered'
            ? 'DEVICE_NOT_REGISTERED'
            : 'PROVIDER_REJECTED';
        const retryable = ['MessageRateExceeded', 'ProviderError'].includes(
          receipt.details?.error ?? '',
        );
        await adminTransaction(async (client) => {
          const updated = await client.query(
            `update app.driver_push_deliveries set status=case when $3::boolean and attempts<5 then 'PENDING' else 'FAILED' end,
             expo_receipt_id=case when $3::boolean and attempts<5 then null else expo_receipt_id end,
             receipt_checks=case when $3::boolean and attempts<5 then 0 else receipt_checks end,
             next_attempt_at=now()+($4::integer * interval '1 second'),locked_at=null,locked_by=null,
             safe_error_code=$2 where id=$1 and status='SENDING' and locked_by=$5`,
            [
              row.id,
              code,
              retryable,
              pushRetryDelaySeconds(row.attempts),
              row.leaseId,
            ],
          );
          if (updated.rowCount && code === 'DEVICE_NOT_REGISTERED') {
            await client.query(
              'update app.driver_push_tokens set revoked_at=now() where id=$1',
              [row.token_id],
            );
          }
        });
      }
      return true;
    }
    const language = resolvePresentationLanguage(row.preferred_language);
    const fallback = pushNotificationFallback(language, config.APP_NAME);
    const copy = localizeSystemNotification(
      {
        kind: row.kind,
        title: row.payload.title ?? fallback.title,
        body: row.payload.message ?? fallback.body,
      },
      language,
    );
    const [ticket] = await expo.sendPushNotificationsAsync([
      {
        to: row.expo_token,
        title: copy.title,
        body: copy.body,
        data: { actionUrl: row.payload.actionUrl ?? '/notifications' },
        ttl: 3600,
      },
    ]);
    if (ticket?.status === 'ok' && ticket.id) {
      await adminPool.query(
        `update app.driver_push_deliveries set status='WAITING_RECEIPT',expo_receipt_id=$2,
         receipt_checks=0,next_attempt_at=now()+interval '15 minutes',locked_at=null,locked_by=null,
         safe_error_code=null where id=$1 and status='SENDING' and locked_by=$3`,
        [row.id, ticket.id, row.leaseId],
      );
    } else {
      const providerError =
        ticket?.status === 'error' ? ticket.details?.error : undefined;
      const code =
        providerError === 'DeviceNotRegistered'
          ? 'DEVICE_NOT_REGISTERED'
          : 'PROVIDER_REJECTED';
      const retryable = ['MessageRateExceeded', 'ProviderError'].includes(
        providerError ?? '',
      );
      await adminTransaction(async (client) => {
        const updated = await client.query(
          `update app.driver_push_deliveries set status=case when $3::boolean and attempts<5 then 'PENDING' else 'FAILED' end,
           next_attempt_at=now()+($4::integer * interval '1 second'),locked_at=null,locked_by=null,
           safe_error_code=$2 where id=$1 and status='SENDING' and locked_by=$5`,
          [
            row.id,
            code,
            retryable,
            pushRetryDelaySeconds(row.attempts),
            row.leaseId,
          ],
        );
        if (updated.rowCount && code === 'DEVICE_NOT_REGISTERED') {
          await client.query(
            'update app.driver_push_tokens set revoked_at=now() where id=$1',
            [row.token_id],
          );
        }
      });
    }
  } catch {
    await adminPool.query(
      `update app.driver_push_deliveries set status=case when
         (case when $2::boolean then receipt_checks else attempts end)>=5 then 'FAILED'
         when $2::boolean then 'WAITING_RECEIPT' else 'PENDING' end,
       next_attempt_at=now()+case when $2::boolean then interval '5 minutes'
         else $3::integer * interval '1 second' end,
       locked_at=null,locked_by=null,safe_error_code='PUSH_UNAVAILABLE'
       where id=$1 and status='SENDING' and locked_by=$4`,
      [
        row.id,
        Boolean(row.expo_receipt_id),
        pushRetryDelaySeconds(row.attempts),
        row.leaseId,
      ],
    );
  }
  return true;
}

export async function closeRevokedPushDeliveries(): Promise<number> {
  const result = await adminPool.query(
    `with revoked as (
       select p.id from app.driver_push_deliveries p
       join app.driver_push_tokens t on t.id=p.token_id
       where t.revoked_at is not null and p.status in ('PENDING','SENDING','WAITING_RECEIPT')
       order by p.created_at limit 100
     ) update app.driver_push_deliveries p set status='FAILED',locked_at=null,locked_by=null,safe_error_code='TOKEN_REVOKED'
       from revoked where p.id=revoked.id`,
  );
  return result.rowCount ?? 0;
}
