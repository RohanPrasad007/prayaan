import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';

const migration = readFileSync(
  fileURLToPath(
    new URL(
      '../../../infra/database/migrations/20261207013200_party_eway_records.sql',
      import.meta.url,
    ),
  ),
  'utf8',
);

it('limits e-way decisions to sellers and bill submission to the named generator', async () => {
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  const users = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const businesses = [randomUUID(), randomUUID(), randomUUID()];
  const order = randomUUID(),
    consignment = randomUUID();
  await client.connect();
  try {
    await client.query('begin');
    const installed = await client.query(
      "select to_regprocedure('app.actor_eway_party_ok(uuid)') is not null as present",
    );
    if (!installed.rows[0].present) await client.query(migration);
    await client.query('grant prayaan_api to current_user');
    for (const [index, user] of users.slice(0, 3).entries()) {
      await client.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, `E-way test ${index}`, `${user}@example.test`],
      );
      await client.query(
        `insert into app.businesses (id,public_ref,name,kind,created_by)
        values ($1,$2,$3,'VENDOR',$4)`,
        [
          businesses[index],
          `EWAY-${businesses[index]}`,
          `E-way business ${index}`,
          user,
        ],
      );
      await client.query(
        "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
        [businesses[index], user],
      );
    }
    await client.query(
      'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
      [users[3], 'E-way member', `${users[3]}@example.test`],
    );
    await client.query(
      "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'MEMBER')",
      [businesses[0], users[3]],
    );
    await client.query(
      `insert into app.orders
      (id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
      values ($1,$2,$3,100,100,0)`,
      [order, `EWAY-ORDER-${order}`, businesses[1]],
    );
    await client.query(
      `insert into app.consignments (id,public_ref,order_id,seller_business_id)
      values ($1,$2,$3,$4)`,
      [consignment, `EWAY-CONS-${consignment}`, order, businesses[0]],
    );

    const actor = async (index: number) => {
      await client.query('set local role prayaan_api');
      await client.query("select set_config('app.actor_user_id',$1,true)", [
        users[index],
      ]);
    };
    await actor(1);
    await client.query('savepoint buyer_decision');
    await expect(
      client.query(
        `insert into app.eway_decisions
      (consignment_id,applicability,reason,decided_by)
      values ($1,'NOT_REQUIRED','Buyer cannot decide',$2)`,
        [consignment, users[1]],
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await client.query('rollback to savepoint buyer_decision');
    await client.query('reset role');

    await actor(0);
    await client.query(
      `insert into app.eway_decisions
      (consignment_id,applicability,reason,generator_business_id,generator_role,generator_identifier,decided_by)
      values ($1,'REQUIRED','Seller requests official bill',$2,'BUYER','TEST-IDENTIFIER',$3)`,
      [consignment, businesses[1], users[0]],
    );
    await client.query('savepoint seller_bill');
    await expect(
      client.query(
        `insert into app.eway_bill_records
      (consignment_id,decision_version,bill_number,invoice_reference,issued_at,valid_until,
        vehicle_number,evidence_path,evidence_mime,evidence_size,submitted_by)
      values ($1,1,'123456789012','TEST-INV',now(),now()+interval '1 day',
        'GJ01AB1234','test/eway/evidence.pdf','application/pdf',1,$2)`,
        [consignment, users[0]],
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await client.query('rollback to savepoint seller_bill');
    await client.query('reset role');

    await actor(1);
    await client.query(
      `insert into app.eway_bill_records
      (consignment_id,decision_version,bill_number,invoice_reference,issued_at,valid_until,
        vehicle_number,evidence_path,evidence_mime,evidence_size,submitted_by)
      values ($1,1,'123456789012','TEST-INV',now(),now()+interval '1 day',
        'GJ01AB1234','test/eway/evidence.pdf','application/pdf',1,$2)`,
      [consignment, users[1]],
    );
    const buyer = await client.query(
      'select id from app.eway_bill_records where consignment_id=$1',
      [consignment],
    );
    expect(buyer.rowCount).toBe(1);
    await client.query('savepoint second_current_bill');
    await expect(
      client.query(
        `insert into app.eway_bill_records
        (consignment_id,decision_version,bill_number,invoice_reference,issued_at,valid_until,
          vehicle_number,evidence_path,evidence_mime,evidence_size,submitted_by)
        values ($1,1,'123456789013','TEST-INV-2',now(),now()+interval '1 day',
          'GJ01AB1234','test/eway/second.pdf','application/pdf',1,$2)`,
        [consignment, users[1]],
      ),
    ).rejects.toMatchObject({
      code: '23505',
      constraint: 'eway_bill_one_current',
    });
    await client.query('rollback to savepoint second_current_bill');
    await client.query(
      "update app.eway_bill_records set status='CANCELLED' where id=$1",
      [buyer.rows[0].id],
    );
    await client.query(
      `insert into app.eway_bill_records
      (consignment_id,decision_version,bill_number,invoice_reference,issued_at,valid_until,
        vehicle_number,evidence_path,evidence_mime,evidence_size,submitted_by)
      values ($1,1,'123456789013','TEST-INV-2',now(),now()+interval '1 day',
        'GJ01AB1234','test/eway/second.pdf','application/pdf',1,$2)`,
      [consignment, users[1]],
    );
    await client.query('reset role');

    await actor(3);
    expect(
      (
        await client.query(
          'select consignment_id from app.eway_decisions where consignment_id=$1',
          [consignment],
        )
      ).rowCount,
    ).toBe(1);
    expect(
      (
        await client.query(
          "update app.eway_decisions set reason='Member cannot revise decision' where consignment_id=$1",
          [consignment],
        )
      ).rowCount,
    ).toBe(0);
    await client.query('reset role');
    await actor(2);
    const stranger = await client.query(
      'select id from app.eway_bill_records where consignment_id=$1',
      [consignment],
    );
    expect(stranger.rowCount).toBe(0);
  } finally {
    await client.query('rollback');
    await client.end();
  }
}, 60_000);
