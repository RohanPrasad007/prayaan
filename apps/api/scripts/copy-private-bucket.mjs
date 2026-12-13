import { config as loadEnv } from 'dotenv';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import { checkDatabaseTarget } from '../../../scripts/check-db-target.mjs';

loadEnv({ path: new URL('../.env', import.meta.url), quiet: true });
checkDatabaseTarget(process.env);
if (process.env.VT_SUPABASE_PROJECT_REF !== 'aqziacloliklfqxvtzjj')
  throw Error('This cutover is scoped to the canonical VT tester project');
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
  throw Error('Private Storage credentials required');
const apply = process.argv.includes('--apply'),
  source = process.argv
    .find((arg) => arg.startsWith('--source-bucket='))
    ?.slice('--source-bucket='.length),
  destination = 'prayaan-private';
if (
  !source ||
  !/^[a-z0-9][a-z0-9_-]{1,62}$/.test(source) ||
  source === destination
)
  throw Error(
    'Specify the existing private source explicitly with --source-bucket=BUCKET; destination is canonical',
  );
const sdk = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10000,
});
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const missing = (error) =>
  String(error?.statusCode) === '404' ||
  /^(?:bucket|object) not found$/i.test(error?.message ?? '');
try {
  await client.connect();
  const from = await sdk.storage.getBucket(source);
  if (from.error)
    throw Error(`Cannot inspect source bucket: ${from.error.message}`);
  if (from.data.public) throw Error('Source bucket unexpectedly public');
  let target = await sdk.storage.getBucket(destination);
  const objects = (
    await client.query(
      'select name,metadata,version,updated_at::text from storage.objects where bucket_id=$1 order by name',
      [source],
    )
  ).rows;
  if (target.error && !missing(target.error))
    throw Error(`Cannot inspect destination: ${target.error.message}`);
  if (!apply) {
    console.log(
      JSON.stringify({
        mode: 'read-only',
        source,
        destination,
        objects: objects.length,
        destinationExists: !target.error,
        sourceRetained: true,
      }),
    );
  } else {
    if (target.error) {
      const created = await sdk.storage.createBucket(destination, {
        public: false,
        fileSizeLimit: from.data.file_size_limit ?? undefined,
        allowedMimeTypes: from.data.allowed_mime_types ?? undefined,
      });
      if (created.error)
        throw Error(
          `Cannot create private destination: ${created.error.message}`,
        );
      target = await sdk.storage.getBucket(destination);
    }
    if (target.error || target.data.public)
      throw Error('Destination must be private');
    let copied = 0,
      verified = 0,
      bytes = 0;
    for (const object of objects) {
      const current = await sdk.storage.from(destination).info(object.name);
      if (current.error) {
        if (!missing(current.error))
          throw Error(
            `Destination object lookup failed: ${current.error.message}`,
          );
        const copy = await sdk.storage
          .from(source)
          .copy(object.name, object.name, { destinationBucket: destination });
        if (copy.error)
          throw Error(`Private object copy failed: ${copy.error.message}`);
        copied++;
      }
      const original = await sdk.storage.from(source).download(object.name);
      const duplicate = await sdk.storage
        .from(destination)
        .download(object.name);
      if (original.error || duplicate.error)
        throw Error('Private object verification download failed');
      const a = Buffer.from(await original.data.arrayBuffer()),
        b = Buffer.from(await duplicate.data.arrayBuffer());
      if (a.length !== b.length || hash(a) !== hash(b))
        throw Error('Destination differs from source; refusing cutover');
      verified++;
      bytes += a.length;
    }
    const after = (
      await client.query(
        'select name,metadata,version,updated_at::text from storage.objects where bucket_id=$1 order by name',
        [source],
      )
    ).rows;
    if (JSON.stringify(after) !== JSON.stringify(objects))
      throw Error(
        'Source inventory changed during copy; repeat before cutover',
      );
    console.log(
      JSON.stringify({
        source,
        destination,
        copied,
        verified,
        bytes,
        sourceRetained: true,
        public: false,
        cutoverPerformed: false,
      }),
    );
  }
} finally {
  await client.end();
}
