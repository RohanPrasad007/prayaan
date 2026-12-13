import { z } from "zod";
import { adminPool } from "./db.js";

async function main(): Promise<void> {
  const phone = z.string().regex(/^\+[1-9]\d{7,14}$/).parse(process.argv[2]);
  await adminPool.query(
    `insert into app.onboarding_phones (phone_e164,purpose,expires_at)
     values ($1,'BUSINESS',now()+interval '7 days')
     on conflict (phone_e164) do update set purpose='BUSINESS',expires_at=excluded.expires_at`, [phone],
  );
  console.info(`Provisioned ${phone} for one business workspace (expires in 7 days)`);
  await adminPool.end();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
