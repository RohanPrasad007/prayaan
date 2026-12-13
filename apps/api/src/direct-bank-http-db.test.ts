import { randomUUID } from 'node:crypto';
import express from 'express';
import sharp from 'sharp';
import { afterAll, expect, it } from 'vitest';
import { config } from './config.js';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import directBank from './routes/direct-bank.js';
import freightRoutes from './routes/freight.js';
import { storage } from './storage.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('requires separate seller and carrier credit confirmations before release', async () => {
  const users = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const businesses = [randomUUID(), randomUUID(), randomUUID()];
  const order = randomUUID(),
    cargo = randomUUID(),
    lot = randomUUID();
  const category = randomUUID(),
    commodity = randomUUID();
  const quote = randomUUID();
  const requestPrefix = `bank-http-${randomUUID()}`;
  const bucket = storage(config.FLEET_DOCUMENT_BUCKET);
  const receiptPaths: string[] = [];
  let requestId: string | null = null;
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const index = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[index]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[index]!,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(directBank, freightRoutes, errorHandler);
  const server = app.listen(0);
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  const base = `http://127.0.0.1:${address.port}`;
  let sequence = 0;
  const call = (
    path: string,
    method: string,
    body: object | undefined,
    actor: number,
    key?: string,
  ) =>
    fetch(`${base}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-test-actor': String(actor),
        ...(method === 'GET'
          ? {}
          : { 'idempotency-key': key ?? `${requestPrefix}-${++sequence}` }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(20000),
    });
  try {
    for (const [index, user] of users.entries())
      await adminPool.query(
        'insert into better_auth."user"(id,name,email) values ($1,$2,$3)',
        [user, 'Bank HTTP test', `${user}@example.invalid`],
      );
    for (const [index, business] of businesses.entries()) {
      await adminPool.query(
        `insert into app.businesses(id,public_ref,name,kind,created_by)
        values ($1,$2,'Bank HTTP test',$3,$4)`,
        [
          business,
          `BANK-HTTP-${business}`,
          index === 2 ? 'FLEET_OWNER' : 'VENDOR',
          users[index],
        ],
      );
      await adminPool.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values ($1,$2,'OWNER')",
        [business, users[index]],
      );
    }
    await adminPool.query(
      "insert into app.business_capabilities(business_id,capability) values ($1,'FLEET_OPERATOR')",
      [businesses[2]],
    );
    await adminPool.query(
      "insert into app.business_capabilities(business_id,capability,status) values($1,'BUYER','ACTIVE')",
      [businesses[0]],
    );
    await adminPool.query(
      'insert into app.commodity_categories(id,code,name) values ($1,$2,$3)',
      [category, `BANK-HTTP-${category}`, 'Bank test category'],
    );
    await adminPool.query(
      'insert into app.commodities(id,category_id,code,name) values ($1,$2,$3,$4)',
      [commodity, category, `BANK-HTTP-${commodity}`, 'Bank test commodity'],
    );
    await adminPool.query(
      `insert into app.product_lots
      (id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,commodity_id)
      values ($1,$2,$3,'Test lot','KG',100,10,1,$4)`,
      [lot, `BANK-HTTP-LOT-${lot}`, businesses[1], commodity],
    );
    await adminPool.query(
      `insert into app.orders
      (id,public_ref,buyer_business_id,goods_subtotal_minor,freight_total_minor,total_minor,advance_due_minor,status,advance_schedule)
      values ($1,$2,$3,100,20,120,0,'PLACED','UPFRONT_20_TOTAL')`,
      [order, `BANK-HTTP-ORDER-${order}`, businesses[0]],
    );
    await adminPool.query(
      `insert into app.order_items
      (order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
      values ($1,$2,$3,'Test lot','KG',1,100,100)`,
      [order, businesses[1], lot],
    );
    await adminPool.query(
      `insert into app.consignments(id,public_ref,order_id,seller_business_id)
      values ($1,$2,$3,$4)`,
      [cargo, `BANK-HTTP-CARGO-${cargo}`, order, businesses[1]],
    );
    await adminPool.query(
      `insert into app.freight_estimates
      (id,consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at,accepted_at)
      values ($1,$2,20,'CARRIER_QUOTE',$3,'Controlled quote awaiting bank approval',now()+interval '1 day',null)`,
      [quote, cargo, businesses[2]],
    );

    for (const [actor, business, account] of [
      [1, businesses[1], '123456789012'],
      [2, businesses[2], '123456789013'],
    ] as const) {
      const created = await call(
        `/businesses/${business}/bank-beneficiary`,
        'PUT',
        {
          expectedVersion: 0,
          accountHolder: 'Test beneficiary',
          accountNumber: account,
          ifsc: 'ABCD0123456',
        },
        actor,
      );
      expect(created.status, await created.clone().text()).toBe(200);
    }
    expect(
      (
        await call(
          `/businesses/${businesses[1]}/bank-beneficiary`,
          'GET',
          undefined,
          0,
        )
      ).status,
    ).toBe(403);
    const beforePriceConsent = await call(
      `/consignments/${cargo}/bank-instructions`,
      'POST',
      { purpose: 'GOODS' },
      0,
    );
    expect(beforePriceConsent.status).toBe(409);
    expect((await beforePriceConsent.json()).error.code).toBe(
      'FREIGHT_NOT_ACCEPTED',
    );
    const freightAcceptPath = `/orders/${order}/accept-freight`;
    const stalePriceConsent = await call(
      freightAcceptPath,
      'POST',
      {
        estimateIds: [quote],
        expectedOrderVersion: 99,
        expectedTotalMinor: '120',
      },
      0,
    );
    expect(stalePriceConsent.status).toBe(409);
    expect((await stalePriceConsent.json()).error.code).toBe(
      'ORDER_VERSION_CHANGED',
    );
    const wrongTotalConsent = await call(
      freightAcceptPath,
      'POST',
      {
        estimateIds: [quote],
        expectedOrderVersion: 1,
        expectedTotalMinor: '121',
      },
      0,
    );
    expect(wrongTotalConsent.status).toBe(409);
    expect((await wrongTotalConsent.json()).error.code).toBe(
      'ORDER_TOTAL_CHANGED',
    );
    const acceptedBankPrice = await call(
      freightAcceptPath,
      'POST',
      {
        estimateIds: [quote],
        expectedOrderVersion: 1,
        expectedTotalMinor: '120',
      },
      0,
    );
    expect(
      acceptedBankPrice.status,
      await acceptedBankPrice.clone().text(),
    ).toBe(200);
    expect((await acceptedBankPrice.json()).data).toMatchObject({
      status: 'PLACED',
      version: 2,
    });
    expect(
      (
        await adminPool.query(
          'select id from app.transport_requests where consignment_id=$1',
          [cargo],
        )
      ).rowCount,
    ).toBe(0);
    const [firstGoods, secondGoods] = await Promise.all([
      call(
        `/consignments/${cargo}/bank-instructions`,
        'POST',
        { purpose: 'GOODS' },
        0,
      ),
      call(
        `/consignments/${cargo}/bank-instructions`,
        'POST',
        { purpose: 'GOODS' },
        0,
      ),
    ]);
    expect(firstGoods.status, await firstGoods.clone().text()).toBe(201);
    expect(secondGoods.status, await secondGoods.clone().text()).toBe(201);
    let goods = (await firstGoods.json()).data.id as string;
    expect((await secondGoods.json()).data.id).toBe(goods);
    const singleCurrent = await adminPool.query(
      `select count(*)::int as count from app.direct_bank_instructions
       where consignment_id=$1 and purpose='GOODS' and status not in ('VOIDED','REVERSED')`,
      [cargo],
    );
    expect(singleCurrent.rows[0].count).toBe(1);
    const issuedFreight = await call(
      `/consignments/${cargo}/bank-instructions`,
      'POST',
      { purpose: 'FREIGHT' },
      0,
    );
    expect(issuedFreight.status, await issuedFreight.clone().text()).toBe(201);
    const freight = (await issuedFreight.json()).data.id as string;
    const staleBeneficiary = await call(
      `/businesses/${businesses[1]}/bank-beneficiary`,
      'PUT',
      {
        expectedVersion: 0,
        accountHolder: 'Stale overwrite attempt',
        accountNumber: '123456789098',
        ifsc: 'ABCD0123456',
      },
      1,
    );
    expect(staleBeneficiary.status).toBe(409);
    expect((await staleBeneficiary.json()).error.code).toBe(
      'BANK_BENEFICIARY_CHANGED',
    );
    await adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values ($1,$2,'OWNER')",
      [businesses[1], users[0]],
    );
    const selectedSeller = await call(
      `/consignments/${cargo}/bank-instructions?businessId=${businesses[1]}`,
      'GET',
      undefined,
      0,
    );
    expect(selectedSeller.status, await selectedSeller.clone().text()).toBe(
      200,
    );
    expect((await selectedSeller.json()).data).toEqual([
      expect.objectContaining({
        id: goods,
        consignmentId: cargo,
        purpose: 'GOODS',
      }),
    ]);
    expect(
      (
        await call(
          `/bank-instructions/${goods}/dispute`,
          'POST',
          {
            businessId: businesses[1],
            note: 'Selected Seller business reports dispute',
          },
          0,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          `/bank-instructions/${goods}/withdraw-dispute`,
          'POST',
          {
            businessId: businesses[0],
            note: 'Wrong selected business cannot withdraw',
          },
          0,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await call(
          `/bank-instructions/${goods}/withdraw-dispute`,
          'POST',
          {
            businessId: businesses[1],
            note: 'Selected Seller business withdraws own dispute',
          },
          0,
        )
      ).status,
    ).toBe(200);
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1 and auth_user_id=$2',
      [businesses[1], users[0]],
    );
    const oldGoods = goods;
    const revisedBeneficiary = await call(
      `/businesses/${businesses[1]}/bank-beneficiary`,
      'PUT',
      {
        expectedVersion: 1,
        accountHolder: 'Test beneficiary',
        accountNumber: '123456789099',
        ifsc: 'ABCD0123456',
      },
      1,
    );
    expect(
      revisedBeneficiary.status,
      await revisedBeneficiary.clone().text(),
    ).toBe(200);
    expect((await revisedBeneficiary.json()).data.version).toBe(2);
    const voided = await adminPool.query(
      'select status from app.direct_bank_instructions where id=$1',
      [oldGoods],
    );
    expect(voided.rows[0].status).toBe('VOIDED');
    const revisedGoods = await call(
      `/consignments/${cargo}/bank-instructions`,
      'POST',
      { purpose: 'GOODS' },
      0,
    );
    expect(revisedGoods.status, await revisedGoods.clone().text()).toBe(201);
    goods = (await revisedGoods.json()).data.id as string;
    expect(goods).not.toBe(oldGoods);
    const releasePath = `/orders/${order}/bank-release`;
    expect(
      (await call(releasePath, 'POST', { fleetBusinessId: businesses[2] }, 3))
        .status,
    ).toBe(404);
    expect(
      (await call(releasePath, 'POST', { fleetBusinessId: businesses[2] }, 0))
        .status,
    ).toBe(409);

    for (const id of [goods, freight]) {
      const ack = await call(
        `/bank-instructions/${id}/acknowledge-beneficiary`,
        'POST',
        {
          verificationMethod: 'PHONE_CALL',
          note: 'Verified through a separate phone call',
        },
        0,
      );
      expect(ack.status, await ack.clone().text()).toBe(200);
    }
    const utrs = ['BANKTESTUTR001', 'BANKTESTUTR002'];
    const receipt = await sharp({
      create: { width: 12, height: 12, channels: 3, background: '#2856a4' },
    })
      .png()
      .toBuffer();
    const receiptIntent = await call(
      `/bank-instructions/${goods}/receipt-upload-intents`,
      'POST',
      { mimeType: 'image/png', sizeBytes: receipt.length },
      0,
    );
    expect(receiptIntent.status, await receiptIntent.clone().text()).toBe(201);
    const receiptUpload = (await receiptIntent.json()).data;
    receiptPaths.push(receiptUpload.storagePath);
    expect(
      (
        await bucket.uploadToSignedUrl(
          receiptUpload.storagePath,
          receiptUpload.token,
          receipt,
          { contentType: 'image/png' },
        )
      ).error,
    ).toBeNull();
    const goodsClaim = {
      utr: utrs[0],
      amountMinor: '100',
      paidAt: new Date(Date.now() - 60_000).toISOString(),
      receiptPath: receiptUpload.storagePath,
      receiptMime: 'image/png',
      receiptSizeBytes: receipt.length,
    };
    const claimKey = `${requestPrefix}-goods-claim`;
    const claimedGoods = await call(
      `/bank-instructions/${goods}/claim`,
      'POST',
      goodsClaim,
      0,
      claimKey,
    );
    expect(claimedGoods.status, await claimedGoods.clone().text()).toBe(200);
    expect((await claimedGoods.json()).data.status).toBe('PAYER_CLAIMED');
    const replay = await call(
      `/bank-instructions/${goods}/claim`,
      'POST',
      goodsClaim,
      0,
      claimKey,
    );
    expect(replay.status, await replay.clone().text()).toBe(200);
    expect((await replay.json()).data.status).toBe('PAYER_CLAIMED');
    const receiptRead = await call(
      `/bank-instructions/${goods}/receipt`,
      'GET',
      undefined,
      1,
    );
    expect(receiptRead.status, await receiptRead.clone().text()).toBe(200);
    const signedReceipt = (await receiptRead.json()).data
      .signedReadUrl as string;
    const fetchedReceipt = await fetch(signedReceipt);
    expect(fetchedReceipt.status).toBe(200);
    expect(Buffer.from(await fetchedReceipt.arrayBuffer())).toEqual(receipt);
    expect(
      (await call(`/bank-instructions/${goods}/receipt`, 'GET', undefined, 3))
        .status,
    ).toBe(404);
    const duplicateUtr = await call(
      `/bank-instructions/${freight}/claim`,
      'POST',
      {
        utr: utrs[0],
        amountMinor: '20',
        paidAt: new Date(Date.now() - 60_000).toISOString(),
      },
      0,
    );
    expect(duplicateUtr.status).toBe(409);
    expect((await duplicateUtr.json()).error.code).toBe(
      'PAYMENT_REFERENCE_ALREADY_CLAIMED',
    );
    const claimedFreight = await call(
      `/bank-instructions/${freight}/claim`,
      'POST',
      {
        utr: utrs[1],
        amountMinor: '20',
        paidAt: new Date(Date.now() - 60_000).toISOString(),
      },
      0,
    );
    expect(claimedFreight.status, await claimedFreight.clone().text()).toBe(
      200,
    );
    expect(
      (await call(releasePath, 'POST', { fleetBusinessId: businesses[2] }, 0))
        .status,
    ).toBe(409);
    const confirm = (id: string, utr: string, amount: string, actor: number) =>
      call(
        `/bank-instructions/${id}/confirm-credit`,
        'POST',
        {
          utr,
          creditedAmountMinor: amount,
          creditedAt: new Date(Date.now() - 30_000).toISOString(),
          statementChecked: true,
          note: 'Matched credit against own bank statement',
        },
        actor,
      );
    expect((await confirm(goods, utrs[0]!, '100', 0)).status).toBe(403);
    expect((await confirm(goods, utrs[0]!, '99', 1)).status).toBe(409);
    expect((await confirm(goods, utrs[0]!, '100', 1)).status).toBe(200);
    expect(
      (await call(releasePath, 'POST', { fleetBusinessId: businesses[2] }, 0))
        .status,
    ).toBe(409);
    expect((await confirm(freight, utrs[1]!, '20', 2)).status).toBe(200);
    const released = await call(
      releasePath,
      'POST',
      { fleetBusinessId: businesses[2] },
      0,
    );
    expect(released.status, await released.clone().text()).toBe(200);
    expect((await released.json()).data).toMatchObject({
      status: 'CONFIRMED',
      totalMinor: '120',
    });
    requestId = (
      await adminPool.query(
        'select id from app.transport_requests where consignment_id=$1',
        [cargo],
      )
    ).rows[0].id as string;
    expect(requestId).toBeTruthy();
    expect(
      (
        await call(
          `/consignments/${cargo}/bank-instructions`,
          'POST',
          { purpose: 'GOODS' },
          0,
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await call(
          `/bank-instructions/${freight}/record-reversal`,
          'POST',
          {
            note: 'Carrier reports a controlled reversed credit before pickup',
          },
          2,
        )
      ).status,
    ).toBe(200);
    const postReleaseFreight = await call(
      `/consignments/${cargo}/bank-instructions`,
      'POST',
      { purpose: 'FREIGHT' },
      0,
    );
    expect(
      postReleaseFreight.status,
      await postReleaseFreight.clone().text(),
    ).toBe(201);
    expect((await postReleaseFreight.json()).data.id).not.toBe(freight);
    await adminPool.query(
      "update app.orders set status='IN_TRANSIT' where id=$1",
      [order],
    );
    const laterCargoFreight = await call(
      `/consignments/${cargo}/bank-instructions`,
      'POST',
      { purpose: 'FREIGHT' },
      0,
    );
    expect(
      laterCargoFreight.status,
      await laterCargoFreight.clone().text(),
    ).toBe(201);
    await adminPool.query(
      "update app.consignments set status='IN_TRANSIT' where id=$1",
      [cargo],
    );
    const afterPickup = await call(
      `/consignments/${cargo}/bank-instructions`,
      'POST',
      { purpose: 'FREIGHT' },
      0,
    );
    expect(afterPickup.status).toBe(409);
    expect((await afterPickup.json()).error.code).toBe('PICKUP_STARTED');
    await adminPool.query(
      "update app.consignments set status='PENDING' where id=$1",
      [cargo],
    );
    const reversed = await call(
      `/bank-instructions/${goods}/record-reversal`,
      'POST',
      { note: 'Seller reports the confirmed credit was reversed' },
      1,
    );
    expect(reversed.status, await reversed.clone().text()).toBe(200);
    expect((await reversed.json()).data.status).toBe('REVERSED');
    const pickupReady = await actorContext.run(users[0]!, () =>
      pool.query('select app.direct_bank_pickup_ready($1) as ready', [cargo]),
    );
    expect(pickupReady.rows[0].ready).toBe(false);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (receiptPaths.length) await bucket.remove(receiptPaths);
    await adminPool.query(
      'delete from app.idempotency_records where actor_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query(
      'delete from app.direct_bank_events where instruction_id in (select id from app.direct_bank_instructions where consignment_id=$1)',
      [cargo],
    );
    await adminPool.query(
      'delete from app.direct_bank_instructions where consignment_id=$1',
      [cargo],
    );
    await adminPool.query(
      'delete from app.bank_beneficiary_versions where business_id=any($1::uuid[])',
      [businesses],
    );
    const requests = await adminPool.query(
      'select id from app.transport_requests where consignment_id=$1',
      [cargo],
    );
    const requestIds = requests.rows.map((row) => row.id as string);
    await adminPool.query(
      'delete from app.outbox_events where aggregate_id=any($1::uuid[])',
      [[order, ...requestIds]],
    );
    await adminPool.query(
      'delete from app.transport_requests where consignment_id=$1',
      [cargo],
    );
    await adminPool.query('delete from app.freight_estimates where id=$1', [
      quote,
    ]);
    await adminPool.query('delete from app.consignments where id=$1', [cargo]);
    await adminPool.query('delete from app.order_items where order_id=$1', [
      order,
    ]);
    await adminPool.query('delete from app.orders where id=$1', [order]);
    await adminPool.query('delete from app.product_lots where id=$1', [lot]);
    await adminPool.query('delete from app.commodities where id=$1', [
      commodity,
    ]);
    await adminPool.query('delete from app.commodity_categories where id=$1', [
      category,
    ]);
    await adminPool.query(
      'delete from app.business_capabilities where business_id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.business_memberships where business_id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.businesses where id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [users],
    );
  }
}, 60_000);
