import { randomUUID, randomInt } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool, transaction } from './db.js';
import { bookingContact, locationWithContact } from './shipment-contacts.js';
import { errorHandler, type AuthedRequest } from './http.js';
import businessesRouter from './routes/businesses.js';
import consignmentsRouter from './routes/consignments.js';
afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});
it('persists private defaults and exact mixed-seller booking overrides with owner-only pinned corrections', async () => {
  const users = Array.from({ length: 4 }, () => randomUUID()),
    businesses = Array.from({ length: 4 }, () => randomUUID()),
    lots = [randomUUID(), randomUUID()],
    cargo = [randomUUID(), randomUUID()],
    order = randomUUID(),
    phones = Array.from(
      { length: 4 },
      () => `+919${randomInt(100000000, 999999999)}`,
    );
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const i = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[i]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[i]!,
        phoneNumber: phones[i],
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(businessesRouter, consignmentsRouter, errorHandler);
  const server = app.listen(0);
  try {
    for (let i = 0; i < 4; i++) {
      await adminPool.query(
        'insert into better_auth."user"(id,name,email,"emailVerified") values($1,$2,$3,true)',
        [users[i], `Contact fixture ${i}`, `${users[i]}@example.test`],
      );
      await adminPool.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,$3,'VENDOR',$4)",
        [
          businesses[i],
          `CONTACT-${businesses[i]}`,
          `Contact fixture ${i}`,
          users[i],
        ],
      );
      await adminPool.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [businesses[i], users[i]],
      );
      await adminPool.query(
        "insert into app.business_capabilities(business_id,capability,status) values($1,$2,'ACTIVE') on conflict(business_id,capability) do update set status='ACTIVE'",
        [businesses[i], i === 0 || i === 3 ? 'BUYER' : 'SELLER'],
      );
    }
    const address = server.address();
    if (!address || typeof address === 'string')
      throw Error('Missing fixture port');
    const call = (method: string, path: string, body?: unknown, actor = 0) =>
      fetch(`http://127.0.0.1:${address.port}${path}`, {
        method,
        headers: {
          'content-type': 'application/json',
          'x-test-actor': String(actor),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(20000),
      });
    for (let i = 0; i < 3; i++) {
      const kind = i === 0 ? 'DELIVERY' : 'PICKUP',
        path = `/businesses/${businesses[i]}/operation-contacts/${kind}`;
      expect((await call('GET', path, undefined, i)).status).toBe(200);
      const saved = await call(
        'PUT',
        path,
        {
          contactName: `Confirmed fixture ${i}`,
          contactPhone: phones[i],
          expectedUpdatedAt: null,
        },
        i,
      );
      expect(saved.status, await saved.clone().text()).toBe(200);
      const record = (await saved.json()).data.contact;
      expect(record.phone_verification).toBe('ACCOUNT_MATCH');
      expect(record.updated_at).toMatch(/Z$/);
      const stale = await call(
        'PUT',
        path,
        {
          contactName: 'Stale draft',
          contactPhone: null,
          expectedUpdatedAt: null,
        },
        i,
      );
      expect(stale.status).toBe(409);
      expect((await stale.json()).error.code).toBe('CONTACT_DEFAULT_CHANGED');
      const read = await call('GET', path, undefined, i);
      expect((await read.json()).data.contact).toMatchObject(record);
    }
    const forbidden = await call(
      'GET',
      `/businesses/${businesses[1]}/operation-contacts/PICKUP`,
      undefined,
      3,
    );
    expect(forbidden.status).toBe(403);
    for (let i = 0; i < 2; i++)
      await adminPool.query(
        "insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status) values($1,$2,$3,'Contact fixture grain','KG',100,10,1,'PUBLISHED')",
        [lots[i], `CONTACT-LOT-${lots[i]}`, businesses[i + 1]],
      );
    await adminPool.query(
      "insert into app.orders(id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status) values($1,$2,$3,400,400,80,'CONFIRMED')",
      [order, `CONTACT-ORDER-${order}`, businesses[0]],
    );
    for (let i = 0; i < 2; i++)
      await adminPool.query(
        "insert into app.order_items(order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor) values($1,$2,$3,'Contact fixture grain','KG',2,100,200)",
        [order, businesses[i + 1], lots[i]],
      );
    const override = {
      contactName: 'Third-party receiver fixture',
      contactPhone: phones[3]!,
    };
    for (let i = 0; i < 2; i++) {
      const snapshots = await actorContext.run(users[0]!, () =>
        transaction(async (client) => ({
          pickup: await bookingContact(
            client,
            order,
            businesses[i + 1]!,
            'PICKUP',
            {
              userId: users[0]!,
              phoneNumber: phones[0],
              sessionId: randomUUID(),
              sessionCreatedAt: new Date(),
            },
            undefined,
          ),
          delivery: await bookingContact(
            client,
            order,
            businesses[0]!,
            'DELIVERY',
            {
              userId: users[0]!,
              phoneNumber: phones[0],
              sessionId: randomUUID(),
              sessionCreatedAt: new Date(),
            },
            override,
          ),
        })),
      );
      expect(snapshots.pickup.contactPhone).toBe(phones[i + 1]);
      expect(snapshots.delivery).toMatchObject({
        ...override,
        contactSource: 'BOOKING_OVERRIDE',
        contactPhoneVerification: 'UNVERIFIED',
      });
      await adminPool.query(
        'insert into app.consignments(id,public_ref,order_id,seller_business_id,origin,destination) values($1,$2,$3,$4,$5,$6)',
        [
          cargo[i],
          `CONTACT-CARGO-${cargo[i]}`,
          order,
          businesses[i + 1],
          JSON.stringify(
            locationWithContact({ city: 'Mumbai' }, snapshots.pickup),
          ),
          JSON.stringify(
            locationWithContact({ city: 'Navi Mumbai' }, snapshots.delivery),
          ),
        ],
      );
    }
    const buyerPath = `/businesses/${businesses[0]}/operation-contacts/DELIVERY`;
    const before = await call('GET', buyerPath);
    const old = (await before.json()).data.contact;
    const updated = await call('PUT', buyerPath, {
      contactName: 'Future receiver fixture',
      contactPhone: null,
      expectedUpdatedAt: old.updated_at,
    });
    expect(updated.status, await updated.clone().text()).toBe(200);
    expect((await updated.json()).data.contact.phone_verification).toBe(
      'MISSING',
    );
    expect(
      (
        await adminPool.query(
          'select destination from app.consignments where id=$1',
          [cargo[0]],
        )
      ).rows[0].destination.contactPhone,
    ).toBe(phones[3]);
    const current = (
        await adminPool.query(
          'select version from app.consignments where id=$1',
          [cargo[0]],
        )
      ).rows[0].version,
      path = `/consignments/${cargo[0]}/contacts/DELIVERY`;
    const edited = await call('PUT', path, {
      contactName: 'Booking override fixture',
      contactPhone: phones[0],
      expectedVersion: current,
    });
    expect(edited.status, await edited.clone().text()).toBe(200);
    expect((await edited.json()).data).toMatchObject({
      changed: true,
      contact: {
        contactSource: 'BOOKING_UPDATE',
        contactPhone: phones[0],
        contactPhoneVerification: 'ACCOUNT_MATCH',
      },
    });
    expect(
      (
        await call('PUT', path, {
          contactName: 'Stale booking',
          contactPhone: phones[0],
          expectedVersion: current,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await call(
          'PUT',
          path,
          { contactName: 'Other account', contactPhone: null },
          3,
        )
      ).status,
    ).toBe(404);
    const audit = await adminPool.query(
      'select previous_contact,current_contact from app.consignment_contact_changes where consignment_id=$1',
      [cargo[0]],
    );
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0].previous_contact.contactPhone).toBe(phones[3]);
    await adminPool.query(
      "update app.consignments set status='CANCELLED' where id=$1",
      [cargo[0]],
    );
    const locked = await call('PUT', path, {
      contactName: 'Historical edit',
      contactPhone: null,
    });
    expect(locked.status).toBe(409);
    expect((await locked.json()).error.code).toBe('CONTACT_HISTORY_LOCKED');
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query(
      'delete from app.consignment_contact_changes where consignment_id=any($1::uuid[])',
      [cargo],
    );
    await adminPool.query(
      'delete from app.consignments where id=any($1::uuid[])',
      [cargo],
    );
    await adminPool.query('delete from app.order_items where order_id=$1', [
      order,
    ]);
    await adminPool.query('delete from app.orders where id=$1', [order]);
    await adminPool.query(
      'delete from app.product_lots where id=any($1::uuid[])',
      [lots],
    );
    await adminPool.query(
      'delete from app.business_operation_contacts where business_id=any($1::uuid[])',
      [businesses],
    );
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
});
