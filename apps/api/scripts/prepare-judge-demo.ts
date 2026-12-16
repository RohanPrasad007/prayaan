import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { assertJudgeTarget, judgeSeedOptions } from '../src/judge-demo-seed.js';

import { prepareJudgeDemo } from '../src/judge-demo-prepare.js';

// This command exercises normal upload/review endpoints; it does not invent a
// KYC bypass or grant real-world verification to the synthetic documents.
const installation = process.env.JUDGE_DEMO_INSTALLATION_ID;
const owner = process.env.JUDGE_DEMO_DATABASE_URL;
const runtime = process.env.RUNTIME_DATABASE_URL;
if (!installation || !owner || !runtime)
  throw Error(
    'Explicit judge owner/runtime connections and installation ID are required',
  );
const options = judgeSeedOptions(process.env);
assertJudgeTarget(
  owner,
  installation,
  process.env.JUDGE_DEMO_PROJECT_REF,
  options,
);
const runtimeTarget = new URL(runtime);
// Runtime may use transaction pooling; only the owner's seed connection must be session-scoped.
runtimeTarget.port = '5432';
assertJudgeTarget(
  runtimeTarget.toString(),
  installation,
  process.env.JUDGE_DEMO_PROJECT_REF,
  options,
);
const storageOrigin = new URL(
  process.env.SUPABASE_URL || 'https://not-configured.invalid',
);
if (
  !['localhost', '127.0.0.1', '[::1]'].includes(storageOrigin.hostname) &&
  (storageOrigin.hostname !==
    `${process.env.JUDGE_DEMO_PROJECT_REF}.supabase.co` ||
    storageOrigin.hostname === 'vswyapjmlyjdcjceyugv.supabase.co' ||
    (storageOrigin.hostname === 'aqziacloliklfqxvtzjj.supabase.co' &&
      options.databaseMode !== 'SHARED_STAGING'))
)
  throw Error('Storage must match the explicitly selected judge project/mode');
if (process.argv.slice(2).join(' ') !== '--apply')
  throw Error('Use prepare:judge --apply after seeding the selected database');
process.env.DATABASE_URL = owner;
process.env.JUDGE_DEMO_ENABLED = 'true';
const { createApp } = await import('../src/server.js');
const { adminPool, authPool, pool } = await import('../src/db.js');
const { storage } = await import('../src/storage.js');
const server = createApp().listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
try {
  await prepareJudgeDemo({
    installation,
    options,
    base,
    db: adminPool,
    upload: async (ticket, bytes) => {
      const uploaded = await storage(ticket.bucket).uploadToSignedUrl(
        ticket.storagePath,
        ticket.token,
        bytes,
        { contentType: 'image/png' },
      );
      if (uploaded.error) throw Error('Synthetic document upload failed');
    },
  });
  console.log(
    'Judge Driver and truck prepared through normal document/review APIs. All documents are synthetic; handover PINs remain required.',
  );
} finally {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
}
