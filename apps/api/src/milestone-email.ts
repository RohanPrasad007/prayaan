import nodemailer from 'nodemailer';
import { brandedEmailSender } from './email-brand.js';
import type { PoolClient } from 'pg';
import { adminTransaction } from './db.js';
import { config } from './config.js';
import { resolvePresentationLanguage } from './presentation-language.js';

const milestones: Record<string, string> = {
  ORDER_ADVANCE_PAID: 'ORDER_CONFIRMED',
  LOAD_RECORDED: 'LOAD_RECORDED',
  CONSIGNMENT_IN_TRANSIT: 'IN_TRANSIT',
  SELLER_SELF_DISPATCHED: 'IN_TRANSIT',
  CONSIGNMENT_DELIVERED: 'DELIVERED',
  SELLER_CONSIGNMENT_DELIVERED: 'DELIVERED',
  E_POD_AVAILABLE: 'E_POD_AVAILABLE',
};

/** Called inside the outbox transaction; one row per event, consignment and business recipient. */
export async function enqueueMilestoneEmails(
  client: PoolClient,
  event: {
    id: string;
    kind: string;
    aggregate_id: string;
  },
): Promise<void> {
  const milestone = milestones[event.kind];
  if (!milestone) return;
  const byOrder = event.kind === 'ORDER_ADVANCE_PAID';
  await client.query(
    `insert into app.milestone_email_deliveries
       (outbox_event_id,consignment_id,recipient_user_id,recipient_business_id,milestone)
     select $1,c.id,m.auth_user_id,m.business_id,$3
     from app.consignments c join app.orders o on o.id=c.order_id
     join app.business_memberships m on m.business_id in (o.buyer_business_id,c.seller_business_id)
       and m.status='ACTIVE'
     join app.businesses b on b.id=m.business_id and b.status='ACTIVE'
     join better_auth."user" u on u.id=m.auth_user_id and u."emailVerified"=true
     where ${byOrder ? "o.id=$2 and o.status='CONFIRMED'" : 'c.id=$2'}
       and exists (select 1 from app.business_capabilities bc
         where bc.business_id=b.id and bc.status='ACTIVE'
           and bc.capability=case when b.id=o.buyer_business_id then 'BUYER' else 'SELLER' end)
     on conflict do nothing`,
    [event.id, event.aggregate_id, milestone],
  );
}

type MailRow = {
  id: string;
  attempts: number;
  milestone: string;
  email: string;
  order_id: string;
  order_ref: string;
  consignment_ref: string;
  event_at: Date;
  email_verified: boolean;
  membership_active: boolean;
  preferred_language?: string;
  address_bounced?: boolean;
};

export type MilestoneSendReceipt = { messageId: string };

export function milestoneSmtpFailure(error: unknown): {
  code: string;
  permanent: boolean;
} {
  const failure = error as { responseCode?: unknown; code?: unknown } | null;
  const responseCode = failure?.responseCode;
  if (
    typeof responseCode === 'number' &&
    responseCode >= 500 &&
    responseCode < 600
  )
    return {
      code: `SMTP_${responseCode}`,
      permanent: responseCode !== 530 && responseCode !== 535,
    };
  if (
    typeof responseCode === 'number' &&
    responseCode >= 400 &&
    responseCode < 500
  )
    return { code: `SMTP_${responseCode}`, permanent: false };
  const code = failure?.code;
  if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ESOCKET')
    return { code, permanent: false };
  if (error instanceof Error && error.message === 'SMTP_NOT_CONFIGURED')
    return { code: 'SMTP_NOT_CONFIGURED', permanent: false };
  if (error instanceof Error && error.message === 'SMTP_RECIPIENT_REJECTED')
    return { code: 'SMTP_RECIPIENT_REJECTED', permanent: true };
  return { code: 'SMTP_SEND_FAILED', permanent: false };
}

export function milestoneMessage(row: MailRow): {
  subject: string;
  text: string;
} {
  const labels: Record<string, string> = {
    ORDER_CONFIRMED: 'Order confirmed',
    LOAD_RECORDED: 'Cargo loading recorded',
    IN_TRANSIT: 'Consignment in transit',
    DELIVERED: 'Delivery confirmed',
    E_POD_AVAILABLE: `${config.EMAIL_PRODUCT_NAME} delivery proof available`,
  };
  const language = resolvePresentationLanguage(row.preferred_language);
  const localized: Record<'hi' | 'kn', Record<string, string>> = {
    hi: {
      ORDER_CONFIRMED: 'ऑर्डर की पुष्टि हुई',
      LOAD_RECORDED: 'माल लोड करने का रिकॉर्ड बना',
      IN_TRANSIT: 'खेप रास्ते में है',
      DELIVERED: 'डिलीवरी की पुष्टि हुई',
      E_POD_AVAILABLE: `${config.EMAIL_PRODUCT_NAME} डिलीवरी प्रमाण उपलब्ध है`,
    },
    kn: {
      ORDER_CONFIRMED: 'ಆರ್ಡರ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ',
      LOAD_RECORDED: 'ಸರಕು ಲೋಡ್ ದಾಖಲಿಸಲಾಗಿದೆ',
      IN_TRANSIT: 'ಸರಕು ಸಾಗಣೆಯಲ್ಲಿದೆ',
      DELIVERED: 'ವಿತರಣೆ ದೃಢೀಕರಿಸಲಾಗಿದೆ',
      E_POD_AVAILABLE: `${config.EMAIL_PRODUCT_NAME} ವಿತರಣೆಯ ಪುರಾವೆ ಲಭ್ಯವಿದೆ`,
    },
  };
  const label =
    language === 'en'
      ? labels[row.milestone]
      : localized[language][row.milestone];
  if (!label) throw new Error('UNKNOWN_MAIL_MILESTONE');
  if (!config.VENDOR_WEB_ORIGIN)
    throw new Error('VENDOR_WEB_ORIGIN_NOT_CONFIGURED');
  const url = new URL(
    `/orders/${row.order_id}`,
    config.VENDOR_WEB_ORIGIN,
  ).toString();
  return {
    subject: `${config.EMAIL_PRODUCT_NAME}: ${label} · ${row.consignment_ref}`,
    text:
      language === 'hi'
        ? `${row.order_ref} ऑर्डर की खेप ${row.consignment_ref}: ${label}।\nदर्ज करने का समय (UTC): ${row.event_at.toISOString()}\nसाइन इन करने के बाद अपना ऑर्डर और उपलब्ध दस्तावेज़ देखें: ${url}\n\nयह ${config.EMAIL_PRODUCT_NAME} की स्थिति का रिकॉर्ड है। डिलीवरी का कोई भी प्रमाण ${config.EMAIL_PRODUCT_NAME} का दस्तावेज़ है, सरकारी प्रमाणपत्र नहीं।`
        : language === 'kn'
          ? `${row.order_ref} ಆರ್ಡರ್‌ನ ಸರಕು ${row.consignment_ref}: ${label}.\nದಾಖಲಿಸಿದ ಸಮಯ (UTC): ${row.event_at.toISOString()}\nಸೈನ್ ಇನ್ ಮಾಡಿದ ನಂತರ ನಿಮ್ಮ ಆರ್ಡರ್ ಮತ್ತು ಲಭ್ಯವಿರುವ ದಾಖಲೆಗಳನ್ನು ವೀಕ್ಷಿಸಿ: ${url}\n\nಇದು ${config.EMAIL_PRODUCT_NAME} ಸ್ಥಿತಿಯ ದಾಖಲೆ. ಯಾವುದೇ ವಿತರಣೆಯ ಪುರಾವೆಯು ${config.EMAIL_PRODUCT_NAME} ದಾಖಲೆಯಾಗಿದೆ, ಸರ್ಕಾರ ನೀಡಿದ ಪ್ರಮಾಣಪತ್ರವಲ್ಲ.`
          : `${label} for consignment ${row.consignment_ref} in order ${row.order_ref}.\nRecorded: ${row.event_at.toISOString()}\nView your order and available documents after signing in: ${url}\n\nThis is a ${config.EMAIL_PRODUCT_NAME} status record. Any delivery proof is a ${config.EMAIL_PRODUCT_NAME} document, not a government-issued certificate.`,
  };
}

export async function sendMilestoneEmail(
  row: MailRow,
): Promise<MilestoneSendReceipt> {
  if (
    !config.SMTP_HOST ||
    !config.SMTP_PORT ||
    !config.SMTP_USER ||
    !config.SMTP_PASSWORD ||
    !config.SMTP_FROM
  )
    throw new Error('SMTP_NOT_CONFIGURED');
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    requireTLS: config.SMTP_PORT !== 465,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
  });
  const message = milestoneMessage(row);
  const domain = config.SMTP_FROM.split('@')[1];
  const sent = await transport.sendMail({
    from: brandedEmailSender(config.SMTP_FROM, config.EMAIL_PRODUCT_NAME),
    to: row.email,
    ...message,
    messageId: `<vt-milestone-${row.id}@${domain}>`,
  });
  if (
    !sent.accepted.some(
      (address) => address.toLowerCase() === row.email.toLowerCase(),
    )
  )
    throw new Error('SMTP_RECIPIENT_REJECTED');
  return { messageId: sent.messageId };
}

/** SMTP acceptance is at-least-once: a process crash after send can cause a retry. */
export async function processMilestoneEmailOne(
  options: {
    deliveryId?: string;
    send?: (row: MailRow) => Promise<MilestoneSendReceipt>;
  } = {},
): Promise<boolean> {
  return adminTransaction(async (client) => {
    const result = await client.query<MailRow>(
      `select d.id::text,d.attempts,d.milestone,u.email,
         u."emailVerified" as email_verified,
         exists(select 1 from app.business_memberships m
           join app.businesses b on b.id=m.business_id and b.status='ACTIVE'
           where m.auth_user_id=d.recipient_user_id
             and m.business_id=d.recipient_business_id and m.status='ACTIVE'
             and exists (select 1 from app.business_capabilities bc
               where bc.business_id=b.id and bc.status='ACTIVE'
                 and bc.capability=case when b.id=o.buyer_business_id then 'BUYER' else 'SELLER' end)
         ) as membership_active,
         exists(select 1 from app.milestone_email_deliveries previous
           where previous.bounced_at is not null
             and lower(previous.sent_to_email)=lower(u.email)) as address_bounced,
         o.id as order_id,o.public_ref as order_ref,c.public_ref as consignment_ref,
         e.created_at as event_at,p.preferred_language
       from app.milestone_email_deliveries d
       join better_auth."user" u on u.id=d.recipient_user_id
       left join app.profiles p on p.auth_user_id=d.recipient_user_id
       join app.consignments c on c.id=d.consignment_id
       join app.orders o on o.id=c.order_id
       join app.outbox_events e on e.id=d.outbox_event_id
       where d.accepted_at is null and d.dead_lettered_at is null and d.available_at<=now()
         and ($1::bigint is null or d.id=$1)
       order by d.available_at,d.id for update of d skip locked limit 1`,
      [options.deliveryId ?? null],
    );
    const row = result.rows[0];
    if (!row) return false;
    if (!row.email_verified || !row.membership_active || row.address_bounced) {
      await client.query(
        `update app.milestone_email_deliveries set dead_lettered_at=now(),
           last_error=$2 where id=$1`,
        [
          row.id,
          row.address_bounced
            ? 'RECIPIENT_ADDRESS_BOUNCED'
            : 'RECIPIENT_NO_LONGER_AUTHORIZED',
        ],
      );
      return true;
    }
    try {
      const receipt = await (options.send ?? sendMilestoneEmail)(row);
      await client.query(
        `update app.milestone_email_deliveries
           set accepted_at=now(),attempts=attempts+1,last_error=null,
               provider_message_id=$2,sent_to_email=lower($3)
         where id=$1`,
        [row.id, receipt.messageId, row.email],
      );
    } catch (error) {
      const failure = milestoneSmtpFailure(error);
      await client.query(
        `update app.milestone_email_deliveries set attempts=attempts+1,
           available_at=now()+(least(360, power(2,least(attempts,8))::int)) * interval '1 minute',
           dead_lettered_at=case when $3::boolean or attempts>=9 then now() else null end,
           last_error=$2 where id=$1`,
        [row.id, failure.code, failure.permanent],
      );
    }
    return true;
  });
}
