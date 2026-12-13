import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import type { PoolClient } from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';
import { releaseDirectBankOrder } from './direct-bank-release.js';

const migration = readFileSync(
  fileURLToPath(
    new URL(
      '../../../infra/database/migrations/20261207013300_direct_bank_payment_records.sql',
      import.meta.url,
    ),
  ),
  'utf8',
);
const pickupGateMigration = readFileSync(
  fileURLToPath(
    new URL(
      '../../../infra/database/migrations/20261207013400_direct_bank_pickup_gate.sql',
      import.meta.url,
    ),
  ),
  'utf8',
);

it('releases a real order transaction only after both payees confirm current credit', async () => {
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  const buyer = randomUUID(),
    seller = randomUUID(),
    carrier = randomUUID();
  const buyerUser = randomUUID(),
    sellerUser = randomUUID(),
    carrierUser = randomUUID();
  const order = randomUUID(),
    cargo = randomUUID(),
    lot = randomUUID();
  const category = randomUUID(),
    commodity = randomUUID();
  const quote = randomUUID(),
    goodsInstruction = randomUUID(),
    freightInstruction = randomUUID();
  const sellerBeneficiary = randomUUID(),
    carrierBeneficiary = randomUUID();
  await client.connect();
  try {
    await client.query('begin');
    const installed = await client.query(
      "select to_regclass('app.direct_bank_instructions') is not null as present",
    );
    if (!installed.rows[0].present) await client.query(migration);
    const gateInstalled = await client.query(
      "select to_regprocedure('app.direct_bank_pickup_ready(uuid)') is not null as present",
    );
    if (!gateInstalled.rows[0].present) await client.query(pickupGateMigration);
    await client.query('grant prayaan_api to current_user');
    for (const [business, user, kind] of [
      [buyer, buyerUser, 'VENDOR'],
      [seller, sellerUser, 'VENDOR'],
      [carrier, carrierUser, 'FLEET_OWNER'],
    ]) {
      await client.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, 'Bank release test', `${user}@example.test`],
      );
      await client.query(
        'insert into app.businesses (id,public_ref,name,kind,created_by) values ($1,$2,$3,$4,$5)',
        [business, `BANK-RELEASE-${business}`, 'Bank release test', kind, user],
      );
      await client.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values ($1,$2,'OWNER')",
        [business, user],
      );
    }
    await client.query(
      "insert into app.business_capabilities(business_id,capability) values ($1,'FLEET_OPERATOR')",
      [carrier],
    );
    await client.query(
      'insert into app.commodity_categories(id,code,name) values ($1,$2,$3)',
      [category, `BANK-RELEASE-${category}`, 'Test category'],
    );
    await client.query(
      'insert into app.commodities(id,category_id,code,name) values ($1,$2,$3,$4)',
      [commodity, category, `BANK-RELEASE-${commodity}`, 'Test commodity'],
    );
    await client.query(
      `insert into app.product_lots
      (id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,commodity_id)
      values ($1,$2,$3,'Test lot','KG',100,10,1,$4)`,
      [lot, `BANK-RELEASE-LOT-${lot}`, seller, commodity],
    );
    await client.query(
      `insert into app.orders
      (id,public_ref,buyer_business_id,goods_subtotal_minor,freight_total_minor,total_minor,advance_due_minor,status)
      values ($1,$2,$3,100,20,120,0,'PLACED')`,
      [order, `BANK-RELEASE-ORDER-${order}`, buyer],
    );
    await client.query(
      `insert into app.order_items
      (order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
      values ($1,$2,$3,'Test lot','KG',1,100,100)`,
      [order, seller, lot],
    );
    await client.query(
      `insert into app.consignments(id,public_ref,order_id,seller_business_id)
      values ($1,$2,$3,$4)`,
      [cargo, `BANK-RELEASE-CARGO-${cargo}`, order, seller],
    );
    await client.query('set local role prayaan_api');
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      buyerUser,
    ]);
    expect(
      (
        await client.query('select app.direct_bank_pickup_ready($1) as ready', [
          cargo,
        ])
      ).rows[0].ready,
    ).toBe(true);
    await client.query('reset role');
    await client.query(
      `insert into app.freight_estimates
      (id,consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at,accepted_at)
      values ($1,$2,20,'CARRIER_QUOTE',$3,'Test accepted quote',now()+interval '1 day',now())`,
      [quote, cargo, carrier],
    );
    for (const [id, business, user] of [
      [sellerBeneficiary, seller, sellerUser],
      [carrierBeneficiary, carrier, carrierUser],
    ]) {
      await client.query(
        `insert into app.bank_beneficiary_versions
        (id,business_id,version,account_holder,ifsc,account_last4,account_ciphertext,created_by)
        values ($1,$2,1,'Test beneficiary','ABCD0123456','1234','encrypted-test-value',$3)`,
        [id, business, user],
      );
    }
    for (const [id, purpose, payee, beneficiary, amount, estimate] of [
      [goodsInstruction, 'GOODS', seller, sellerBeneficiary, 100, null],
      [freightInstruction, 'FREIGHT', carrier, carrierBeneficiary, 20, quote],
    ]) {
      await client.query(
        `insert into app.direct_bank_instructions
        (id,consignment_id,purpose,payer_business_id,payee_business_id,beneficiary_version_id,
         amount_minor,order_version,freight_estimate_id,payment_reference,created_by,status)
        values ($1,$2,$3,$4,$5,$6,$7,1,$8,$9,$10,'PAYER_CLAIMED')`,
        [
          id,
          cargo,
          purpose,
          buyer,
          payee,
          beneficiary,
          amount,
          estimate,
          `BANK-RELEASE-REF-${id}`,
          buyerUser,
        ],
      );
    }
    await expect(
      releaseDirectBankOrder(client as unknown as PoolClient, order, carrier),
    ).rejects.toMatchObject({
      code: 'BANK_CREDIT_NOT_CONFIRMED',
    });
    for (const id of [goodsInstruction, freightInstruction])
      await client.query(
        "update app.direct_bank_instructions set status='PAYEE_CONFIRMED' where id=$1",
        [id],
      );
    const released = await releaseDirectBankOrder(
      client as unknown as PoolClient,
      order,
      carrier,
    );
    expect(released).toMatchObject({ status: 'CONFIRMED', totalMinor: '120' });
    expect(
      (await client.query('select status from app.orders where id=$1', [order]))
        .rows[0].status,
    ).toBe('CONFIRMED');
    expect(
      (
        await client.query(
          'select id from app.transport_requests where consignment_id=$1',
          [cargo],
        )
      ).rowCount,
    ).toBe(1);
    await client.query('set local role prayaan_api');
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      buyerUser,
    ]);
    expect(
      (
        await client.query('select app.direct_bank_pickup_ready($1) as ready', [
          cargo,
        ])
      ).rows[0].ready,
    ).toBe(true);
    await client.query('reset role');
    await client.query(
      "update app.direct_bank_instructions set status='REVERSED' where id=$1",
      [goodsInstruction],
    );
    await client.query('set local role prayaan_api');
    expect(
      (
        await client.query('select app.direct_bank_pickup_ready($1) as ready', [
          cargo,
        ])
      ).rows[0].ready,
    ).toBe(false);
  } finally {
    await client.query('rollback');
    await client.end();
  }
}, 60_000);
