import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';

export const judgeAccounts = [
  ['buyer-a', 'vendor', 'Judge Buyer A · Ahmedabad'],
  ['buyer-b', 'vendor', 'Judge Buyer B · Vadodara'],
  ['seller-a', 'vendor', 'Judge Seller A · Bhiwandi Rice'],
  ['seller-b', 'vendor', 'Judge Seller B · Sachin Feed'],
  ['fleet', 'fleet', 'Judge Fleet · Western Corridor'],
  ['driver', 'driver', 'Judge Driver'],
  ['admin', 'legacy', 'Judge Admin'],
] as const;
export type JudgeSeedOptions = {
  databaseMode?: 'ISOLATED' | 'SHARED_STAGING';
  allowStagingAdmin?: boolean;
};
export function judgeSeedOptions(
  env: Record<string, string | undefined>,
): JudgeSeedOptions {
  const databaseMode = z
    .enum(['ISOLATED', 'SHARED_STAGING'])
    .default('ISOLATED')
    .parse(env.JUDGE_DEMO_DATABASE_MODE);
  const allowStagingAdmin = env.JUDGE_DEMO_ALLOW_STAGING_ADMIN === 'true';
  if (databaseMode === 'SHARED_STAGING' && !allowStagingAdmin)
    throw Error(
      'Shared staging requires explicit confirmation that judge Admin may manage all staging records',
    );
  return { databaseMode, allowStagingAdmin };
}
export function judgeId(installation: string, key: string) {
  const bytes = createHash('sha256')
    .update(`vt-judge:${installation}:${key}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6]! & 15) | 64;
  bytes[8] = (bytes[8]! & 63) | 128;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
/** Explicit target, no fallback to DATABASE_URL or the developer's dotenv file. */
export function assertJudgeTarget(
  url: string,
  installation: string,
  projectRef?: string,
  options: JudgeSeedOptions = {},
) {
  z.uuid().parse(installation);
  if (options.databaseMode === 'SHARED_STAGING' && !options.allowStagingAdmin)
    throw Error('Explicit staging Admin access confirmation is required');
  const target = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(target.protocol))
    throw Error('A PostgreSQL owner connection is required');
  if (['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)) {
    if (!/^prayaan_judge_[a-z0-9_]+$/.test(target.pathname.slice(1)))
      throw Error('Local judge database names must start prayaan_judge_');
  } else {
    const ref =
      /^db\.([a-z0-9]{20})\.supabase\.co$/.exec(target.hostname)?.[1] ??
      (target.hostname.endsWith('.pooler.supabase.com')
        ? decodeURIComponent(target.username).split('.').at(-1)
        : undefined);
    if (
      !projectRef ||
      !/^[a-z0-9]{20}$/.test(projectRef) ||
      ref !== projectRef ||
      ref === 'vswyapjmlyjdcjceyugv' ||
      (ref === 'aqziacloliklfqxvtzjj' &&
        options.databaseMode !== 'SHARED_STAGING') ||
      (options.databaseMode === 'SHARED_STAGING' &&
        ref !== 'aqziacloliklfqxvtzjj')
    )
      throw Error(
        'Database does not match the explicitly selected judge project and database mode',
      );
    if (target.port === '6543')
      throw Error(
        'Judge provisioning requires the owner direct/session connection on port 5432',
      );
  }
}

/** Owner transaction; shared staging is explicit and inserts only owned demo rows. */
export async function seedJudgeDemo(
  q: Pick<PoolClient, 'query'>,
  installation: string,
  expiresAt: Date,
  apply: boolean,
  options: JudgeSeedOptions = {},
) {
  const databaseMode = options.databaseMode ?? 'ISOLATED';
  if (databaseMode === 'SHARED_STAGING' && !options.allowStagingAdmin)
    throw Error('Explicit staging Admin access confirmation is required');
  const prefix = `judge-demo:${installation}:`;
  await q.query("select pg_advisory_xact_lock(hashtext('vt:judge-seed'))");
  const previous = await q.query(
    'select installation_id,expires_at,database_mode from app.judge_demo_environment',
  );
  if (previous.rows.length && previous.rows[0].installation_id !== installation)
    throw Error('Another judge installation already owns this database');
  if (previous.rows.length && previous.rows[0].database_mode !== databaseMode)
    throw Error('The existing installation uses a different database mode');
  const ordinary = await q.query(
    `select exists(select 1 from better_auth."user" where left(id,length($1))<>$1)
    or exists(select 1 from app.businesses where left(created_by,length($1))<>$1) as present`,
    [prefix],
  );
  if (ordinary.rows[0].present && databaseMode !== 'SHARED_STAGING')
    throw Error(
      'Refusing to seed: this database contains non-judge accounts or businesses',
    );
  const accounts = judgeAccounts.map(([key, scope, label]) => ({
    key,
    scope,
    label,
    userId: prefix + key,
    businessId: ['driver', 'admin'].includes(key)
      ? null
      : judgeId(installation, key),
    email: `${key}@judge.prayaan.invalid`,
  }));
  const result = {
    installationId: installation,
    databaseMode,
    adminAccess:
      databaseMode === 'SHARED_STAGING'
        ? 'All staging records'
        : 'Isolated installation records',
    expiresAt: new Date(
      previous.rows[0]?.expires_at ?? expiresAt,
    ).toISOString(),
    accounts,
    listings: ['seller-a', 'seller-b'].map((key) => ({
      seller: key,
      id: judgeId(installation, `${key}:lot`),
    })),
    driverId: judgeId(installation, 'driver'),
    vehicleId: judgeId(installation, 'vehicle'),
    alreadySeeded: previous.rows.length > 0,
  };
  if (!apply || previous.rows.length) return result;
  if (
    expiresAt.getTime() <= Date.now() ||
    expiresAt.getTime() > Date.now() + 14 * 86400000
  )
    throw Error('Demo expiry must be in the next 14 days');
  // Activate only after all records have been created successfully in this transaction.
  await q.query(
    `insert into app.judge_demo_environment(installation_id,expires_at,database_mode,staging_admin_access_confirmed_at)
     values($1,$2,$3,case when $3='SHARED_STAGING' then now() end)`,
    [installation, expiresAt, databaseMode],
  );
  for (const account of accounts) {
    await q.query(
      'insert into better_auth."user"(id,name,email,"emailVerified") values($1,$2,$3,true)',
      [account.userId, account.label, account.email],
    );
    await q.query(
      'insert into app.profiles(auth_user_id,display_name) values($1,$2)',
      [account.userId, account.label],
    );
    if (account.businessId) {
      await q.query(
        'insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,$3,$4,$5)',
        [
          account.businessId,
          `JUDGE-${account.key.toUpperCase()}`,
          account.label,
          account.key === 'fleet' ? 'FLEET_OWNER' : 'VENDOR',
          account.userId,
        ],
      );
      await q.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [account.businessId, account.userId],
      );
      await q.query(
        'insert into app.business_capabilities(business_id,capability) values($1,$2)',
        [
          account.businessId,
          account.key === 'fleet'
            ? 'FLEET_OPERATOR'
            : account.key.startsWith('seller')
              ? 'SELLER'
              : 'BUYER',
        ],
      );
      await q.query(
        `insert into app.subscriptions(business_id,plan_id,status,starts_at,ends_at)
        select $1,id,'ACTIVE_DEMO',now(),$2 from app.subscription_plans where id='BUSINESS_MONTHLY_DEMO'`,
        [account.businessId, expiresAt],
      );
    }
    await q.query(
      'insert into app.judge_demo_accounts(account_key,installation_id,auth_user_id,app_scope,label,business_id) values($1,$2,$3,$4,$5,$6)',
      [
        account.key,
        installation,
        account.userId,
        account.scope,
        account.label,
        account.businessId,
      ],
    );
  }
  const gates = [
    [
      'buyer-a',
      'Ahmedabad',
      'Changodar synthetic judge warehouse',
      '382213',
      22.9676,
      72.5937,
    ],
    [
      'buyer-b',
      'Vadodara',
      'Makarpura synthetic judge warehouse',
      '390013',
      22.2442,
      73.1883,
    ],
    [
      'seller-a',
      'Bhiwandi',
      'Bhiwandi synthetic judge warehouse',
      '421302',
      19.2813,
      73.0483,
    ],
    [
      'seller-b',
      'Sachin',
      'Sachin synthetic judge warehouse',
      '394235',
      21.0844,
      72.8744,
    ],
  ] as const;
  for (const [key, city, address, pin, latitude, longitude] of gates) {
    const account = accounts.find((a) => a.key === key)!;
    const pickup = key.startsWith('seller');
    const location = judgeId(installation, `${key}:gate`);
    await q.query(
      'insert into app.business_locations(id,business_id,kind,created_by) values($1,$2,$3,$4)',
      [
        location,
        account.businessId,
        pickup ? 'PICKUP_GATE' : 'DELIVERY_GATE',
        account.userId,
      ],
    );
    await q.query(
      `insert into app.business_location_versions(location_id,version,label,city,address_line,pin_code,latitude,longitude,source,precision,confirmation_status,created_by,confirmed_by,confirmed_at)
      values($1,1,'Synthetic judge gate',$2,$3,$4,$5,$6,'MANUAL_PIN','GATE','USER_CONFIRMED',$7,$7,now())`,
      [location, city, address, pin, latitude, longitude, account.userId],
    );
    // NANP's reserved fictional 555-01xx range; never a real user's contact.
    await q.query(
      `insert into app.business_operation_contacts(business_id,kind,contact_name,phone_e164,phone_verification,updated_by)
      values($1,$2,$3,$4,'UNVERIFIED',$5)`,
      [
        account.businessId,
        pickup ? 'PICKUP' : 'DELIVERY',
        account.label,
        `+1202555010${gates.findIndex((g) => g[0] === key) + 1}`,
        account.userId,
      ],
    );
    if (!pickup) continue;
    const lot = judgeId(installation, `${key}:lot`),
      profile = judgeId(installation, `${key}:packing`);
    await q.query(
      `insert into app.product_lots(id,public_ref,seller_business_id,title,description,unit_code,units_per_pack,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
      values($1,$2,$3,$4,'Synthetic hackathon stock; no real goods or money','KG',50,1000,10000,50,'PUBLISHED',$5)`,
      [
        lot,
        `JUDGE-LOT-${key.toUpperCase()}`,
        account.businessId,
        key === 'seller-a'
          ? 'Judge Rice · 50 KG bag'
          : 'Judge Fish Feed · 50 KG bag',
        JSON.stringify({
          city,
          address,
          addressLine: address,
          pincode: pin,
          latitude,
          longitude,
          source: 'MANUAL_PIN',
          precision: 'GATE',
          confirmationStatus: 'USER_CONFIRMED',
          confirmedAt: new Date().toISOString(),
          confirmedBy: account.userId,
          sourceLocationId: location,
          sourceLocationVersion: 1,
        }),
      ],
    );
    await q.query(
      'insert into app.listing_price_versions(lot_id,version,price_minor,changed_by) values($1,1,1000,$2)',
      [lot, account.userId],
    );
    await q.query(
      "insert into app.listing_supply_versions(lot_id,version,supply_mode,changed_by) values($1,1,'STOCKED',$2)",
      [lot, account.userId],
    );
    await q.query(
      "insert into app.stock_ledger(lot_id,event_kind,delta_qty,balance_qty,actor_user_id) values($1,'LOT_CREATED',10000,10000,$2)",
      [lot, account.userId],
    );
    await q.query(
      "insert into app.seller_packing_profiles(id,seller_business_id,sale_unit_code,name,created_by) values($1,$2,'KG','Judge 50 KG bag',$3)",
      [profile, account.businessId, account.userId],
    );
    await q.query(
      `insert into app.seller_packing_profile_versions(profile_id,version,package_type,units_per_pack,length_mm,width_mm,height_mm,gross_weight_grams,stackable,created_by)
      values($1,1,'bag',50,800,500,250,51000,true,$2)`,
      [profile, account.userId],
    );
    await q.query(
      "insert into app.lot_packing_profiles(lot_id,seller_business_id,sale_unit_code,profile_id,profile_version,is_default,linked_by) values($1,$2,'KG',$3,1,true,$4)",
      [lot, account.businessId, profile, account.userId],
    );
  }
  const fleet = accounts.find((a) => a.key === 'fleet')!,
    driver = accounts.find((a) => a.key === 'driver')!;
  await q.query(
    `insert into app.drivers(id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,email,status,kyc_status,duty_status)
    values($1,'JUDGE-DRIVER', $2,$3,'Judge Driver (synthetic)','+12025550109',$4,'ACTIVE','NOT_STARTED','on_duty')`,
    [result.driverId, fleet.businessId, driver.userId, driver.email],
  );
  await q.query(
    `insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,body_type_code,payload_kg,volume_m3,package_capacity,max_cargo_length_m)
    values($1,'JUDGE-VEHICLE',$2,'JUDGE-TRUCK-01','Closed container','CLOSED_CONTAINER',19000,58,600,12)`,
    [result.vehicleId, fleet.businessId],
  );
  await q.query(
    'update app.judge_demo_environment set active=true where installation_id=$1',
    [installation],
  );
  return result;
}
