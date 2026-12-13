import { config } from '../config.js';
import './loopback-fetch.js';

const expected = 'aqziacloliklfqxvtzjj';
const matches = (raw: string | undefined) => {
  if (!raw) return false;
  const url = new URL(raw);
  return (
    url.hostname === `db.${expected}.supabase.co` ||
    (url.hostname.endsWith('.pooler.supabase.com') &&
      decodeURIComponent(url.username).split('.').at(-1) === expected)
  );
};
if (
  config.VT_SUPABASE_PROJECT_REF !== expected ||
  !matches(config.DATABASE_URL) ||
  !matches(config.RUNTIME_DATABASE_URL)
)
  throw new Error(
    'Connected existing-staff smoke requires canonical vt-staging in tester. Use the loopback integration project for synthetic fixtures.',
  );
