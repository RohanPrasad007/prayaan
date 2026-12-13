import { z } from "zod";
import { adminPool } from "./db.js";

async function main(): Promise<void> {
  const email = z.email().parse(process.argv[2]).toLowerCase();
  const existingPhone = process.argv[3] ? z.string().regex(/^\+[1-9]\d{7,14}$/).parse(process.argv[3]) : undefined;
  const client = await adminPool.connect();
  try {
    await client.query("begin");
    if (existingPhone) {
      const account = await client.query(
        `update better_auth."user" set email=$2,"emailVerified"=false,"updatedAt"=now()
         where "phoneNumber"=$1 returning id`, [existingPhone, email],
      );
      if (!account.rowCount) throw new Error("No Better Auth account has that phone number");
      await client.query("update app.drivers set email=$2 where phone_e164=$1", [existingPhone, email]);
      await client.query("delete from better_auth.session where \"userId\"=$1", [account.rows[0].id]);
    } else {
      await client.query(
        `insert into app.onboarding_emails (email,purpose,expires_at)
         values ($1,'BUSINESS',now()+interval '7 days')
         on conflict (email) do update set purpose='BUSINESS',expires_at=excluded.expires_at`, [email],
      );
    }
    await client.query("commit");
    console.info(existingPhone ? `Linked ${email} to existing account; previous sessions revoked` : `Provisioned ${email} for one business workspace (7 days)`);
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
    await adminPool.end();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
