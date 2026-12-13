import { spawn } from "node:child_process";
import { config as loadEnv } from "dotenv";

loadEnv({ path: "apps/api/.env", quiet: true });
const env = { ...process.env };
for (const name of ["DATABASE_URL", "RUNTIME_DATABASE_URL"]) {
  if (!env[name]) throw new Error(`${name} is required`);
  const url = new URL(env[name]);
  if (!url.hostname.endsWith(".pooler.supabase.com") || url.port !== "5432") {
    throw new Error(`${name} must target the Supabase session pool on port 5432`);
  }
  url.port = "6543";
  env[name] = url.toString();
}
const scripts = {
  start: "apps/api/dist/server.js",
  worker: "apps/api/dist/worker.js",
  smoke: "apps/api/dist/smoke.js",
  test: "node_modules/vitest/vitest.mjs",
};
const task = process.argv[2];
if (!Object.hasOwn(scripts, task) || (task !== "test" && process.argv.length !== 3)) {
  throw new Error("Usage: node scripts/with-transaction-pool.mjs <start|worker|smoke|test> [test args] (run npm run build first)");
}
const child = spawn(process.execPath, [scripts[task], ...(task === "test" ? process.argv.slice(3) : [])],
  { env, stdio: "inherit" });
child.on("exit", (code, signal) => { process.exitCode = signal ? 1 : code ?? 1; });
child.on("error", (error) => { console.error(error); process.exitCode = 1; });
