import { adminPool, adminTransaction } from './db.js';
import { config } from './config.js';

export type BounceRecord = 'recorded' | 'already-recorded';

export function legacyMilestoneDeliveryId(
  messageId: string,
  senderDomain: string,
): string | null {
  const match = /^<vt-milestone-([1-9][0-9]*)@([a-z0-9.-]+)>$/i.exec(messageId);
  if (!match || match[2]?.toLowerCase() !== senderDomain.toLowerCase())
    return null;
  return match[1] ?? null;
}

/** Reconcile a confirmed permanent DSN from the sender mailbox/provider. */
export async function recordMilestoneBounce(input: {
  messageId: string;
  smtpCode: number | string;
  evidenceRef: string;
}): Promise<BounceRecord> {
  if (!/^<[^<>\r\n]{1,250}>$/.test(input.messageId))
    throw new Error('INVALID_MESSAGE_ID');
  const deliveryStatus = String(input.smtpCode);
  if (!/^(5[0-9][0-9]|5\.[0-9]\.[0-9])$/.test(deliveryStatus))
    throw new Error('PERMANENT_DELIVERY_STATUS_REQUIRED');
  if (!/^[^\r\n]{1,255}$/.test(input.evidenceRef))
    throw new Error('BOUNCE_EVIDENCE_REQUIRED');
  const legacyId = legacyMilestoneDeliveryId(
    input.messageId,
    config.SMTP_FROM?.split('@')[1] ?? '',
  );
  return adminTransaction(async (client) => {
    const result = await client.query<{
      id: string;
      accepted_at: Date | null;
      bounced_at: Date | null;
      provider_message_id: string | null;
    }>(
      `select id::text,accepted_at,bounced_at,provider_message_id
       from app.milestone_email_deliveries
       where provider_message_id=$1 or (provider_message_id is null and id=$2::bigint)
       for update`,
      [input.messageId, legacyId],
    );
    const row = result.rows[0];
    if (
      !row ||
      (row.provider_message_id && row.provider_message_id !== input.messageId)
    )
      throw new Error('MILESTONE_MESSAGE_NOT_FOUND');
    if (!row.accepted_at) throw new Error('MILESTONE_MESSAGE_NOT_ACCEPTED');
    if (row.bounced_at) return 'already-recorded';
    await client.query(
      `update app.milestone_email_deliveries
         set bounced_at=now(),bounce_code=$2,bounce_evidence_ref=$3
       where id=$1`,
      [row.id, deliveryStatus, input.evidenceRef],
    );
    return 'recorded';
  });
}

async function main() {
  const [messageId, codeText, evidenceRef] = process.argv.slice(2);
  if (!messageId || !codeText || !evidenceRef || process.argv.length !== 5)
    throw new Error(
      'Usage: npm run mail:record-bounce -- <Message-ID> <5xx-or-5.x.x-status> <DSN-reference>',
    );
  const result = await recordMilestoneBounce({
    messageId,
    smtpCode: codeText,
    evidenceRef,
  });
  process.stdout.write(`Milestone email bounce ${result}\n`);
}

if (process.argv[1]?.endsWith('record-milestone-bounce.ts')) {
  main()
    .catch((error) => {
      process.stderr.write(
        `${error instanceof Error ? error.message : 'BOUNCE_RECORD_FAILED'}\n`,
      );
      process.exitCode = 1;
    })
    .finally(() => adminPool.end());
}
