import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';

const migration = readFileSync(
  fileURLToPath(
    new URL(
      '../../../infra/database/migrations/20261207013300_direct_bank_payment_records.sql',
      import.meta.url,
    ),
  ),
  'utf8',
);

it('isolates direct bank instructions and beneficiary versions by business', async () => {
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  const users = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const businesses = [randomUUID(), randomUUID(), randomUUID()];
  const order = randomUUID(),
    consignment = randomUUID(),
    beneficiary = randomUUID();
  const instruction = randomUUID();
  await client.connect();
  try {
    await client.query('begin');
    const installed = await client.query(
      "select to_regclass('app.direct_bank_instructions') is not null as present",
    );
    if (!installed.rows[0].present) await client.query(migration);
    await client.query('grant prayaan_api to current_user');
    for (const [index, user] of users.slice(0, 3).entries()) {
      await client.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, `Direct bank test ${index}`, `${user}@example.test`],
      );
      await client.query(
        `insert into app.businesses (id,public_ref,name,kind,created_by)
        values ($1,$2,$3,'VENDOR',$4)`,
        [
          businesses[index],
          `BANK-${businesses[index]}`,
          `Bank business ${index}`,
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
      [users[3], 'Bank member', `${users[3]}@example.test`],
    );
    await client.query(
      "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'MEMBER')",
      [businesses[1], users[3]],
    );
    await client.query(
      `insert into app.orders
      (id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
      values ($1,$2,$3,100,100,0)`,
      [order, `BANK-ORDER-${order}`, businesses[1]],
    );
    await client.query(
      `insert into app.consignments (id,public_ref,order_id,seller_business_id)
      values ($1,$2,$3,$4)`,
      [consignment, `BANK-CONS-${consignment}`, order, businesses[0]],
    );
    await client.query(
      `insert into app.bank_beneficiary_versions
      (id,business_id,version,account_holder,ifsc,account_last4,account_ciphertext,created_by)
      values ($1,$2,1,'Test beneficiary','ABCD0123456','1234','encrypted-test-value',$3)`,
      [beneficiary, businesses[0], users[0]],
    );
    await client.query(
      `insert into app.direct_bank_instructions
      (id,consignment_id,purpose,payer_business_id,payee_business_id,beneficiary_version_id,
        amount_minor,order_version,payment_reference,created_by)
      values ($1,$2,'GOODS',$3,$4,$5,100,1,$6,$7)`,
      [
        instruction,
        consignment,
        businesses[1],
        businesses[0],
        beneficiary,
        `BANK-REF-${instruction}`,
        users[1],
      ],
    );

    const actor = async (index: number) => {
      await client.query('set local role prayaan_api');
      await client.query("select set_config('app.actor_user_id',$1,true)", [
        users[index],
      ]);
    };
    for (const index of [0, 1]) {
      await actor(index);
      expect(
        (
          await client.query(
            'select id from app.direct_bank_instructions where id=$1',
            [instruction],
          )
        ).rowCount,
      ).toBe(1);
      expect(
        (
          await client.query(
            'select id from app.bank_beneficiary_versions where id=$1',
            [beneficiary],
          )
        ).rowCount,
      ).toBe(1);
      await client.query('reset role');
    }
    await actor(2);
    expect(
      (
        await client.query(
          'select id from app.direct_bank_instructions where id=$1',
          [instruction],
        )
      ).rowCount,
    ).toBe(0);
    expect(
      (
        await client.query(
          'select id from app.bank_beneficiary_versions where id=$1',
          [beneficiary],
        )
      ).rowCount,
    ).toBe(0);
    await client.query('savepoint unrelated_instruction');
    await expect(
      client.query(
        `insert into app.direct_bank_instructions
      (consignment_id,purpose,payer_business_id,payee_business_id,beneficiary_version_id,
        amount_minor,order_version,payment_reference,created_by)
      values ($1,'FREIGHT',$2,$3,$4,100,1,$5,$6)`,
        [
          consignment,
          businesses[1],
          businesses[0],
          beneficiary,
          `BANK-WRONG-${instruction}`,
          users[2],
        ],
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await client.query('rollback to savepoint unrelated_instruction');
    await client.query('reset role');
    await actor(3);
    expect(
      (
        await client.query(
          'select id from app.direct_bank_instructions where id=$1',
          [instruction],
        )
      ).rowCount,
    ).toBe(1);
    expect(
      (
        await client.query(
          "update app.direct_bank_instructions set status='DISPUTED' where id=$1",
          [instruction],
        )
      ).rowCount,
    ).toBe(0);
    await client.query('savepoint member_event');
    await expect(
      client.query(
        `insert into app.direct_bank_events
      (instruction_id,kind,actor_user_id,business_id) values ($1,'DISPUTED',$2,$3)`,
        [instruction, users[3], businesses[1]],
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await client.query('rollback to savepoint member_event');
    await client.query('reset role');
    const secondConsignment = randomUUID();
    const secondInstruction = randomUUID();
    await client.query(
      `insert into app.consignments (id,public_ref,order_id,seller_business_id)
       values ($1,$2,$3,$4)`,
      [
        secondConsignment,
        `BANK-CONS-${secondConsignment}`,
        order,
        businesses[0],
      ],
    );
    await client.query(
      `insert into app.direct_bank_instructions
       (id,consignment_id,purpose,payer_business_id,payee_business_id,
        beneficiary_version_id,amount_minor,order_version,payment_reference,created_by)
       values ($1,$2,'GOODS',$3,$4,$5,100,1,$6,$7)`,
      [
        secondInstruction,
        secondConsignment,
        businesses[1],
        businesses[0],
        beneficiary,
        `BANK-REF-${secondInstruction}`,
        users[1],
      ],
    );
    await actor(1);
    await client.query(
      "update app.direct_bank_instructions set status='PAYER_CLAIMED',claimed_utr='UTR12345678' where id=$1",
      [instruction],
    );
    await client.query('savepoint duplicate_utr');
    await expect(
      client.query(
        "update app.direct_bank_instructions set status='PAYER_CLAIMED',claimed_utr='UTR12345678' where id=$1",
        [secondInstruction],
      ),
    ).rejects.toMatchObject({
      code: '23505',
      constraint: 'direct_bank_payer_utr',
    });
    await client.query('rollback to savepoint duplicate_utr');
  } finally {
    await client.query('rollback');
    await client.end();
  }
}, 60_000);
