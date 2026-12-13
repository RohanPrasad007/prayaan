// Read-only HTTP load probe. Keep writes out of synthetic load runs.
const base = process.env.LOAD_BASE_URL ?? "http://localhost:4000";
const target = new URL(process.env.LOAD_PATH ?? "/ready", base);
if (!['/health', '/ready', '/api/v1/me', '/api/v1/driver/dashboard', '/internal/status'].includes(target.pathname)) {
  throw new Error('LOAD_PATH must be an approved read-only probe path');
}
const concurrency = Number(process.env.LOAD_CONCURRENCY ?? 5);
const durationSeconds = Number(process.env.LOAD_DURATION_SECONDS ?? 15);
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 50 ||
    !Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 300) {
  throw new Error('LOAD_CONCURRENCY must be 1–50 and LOAD_DURATION_SECONDS must be 1–300');
}
const cookie = process.env.LOAD_SESSION_COOKIE;
const bearer = process.env.LOAD_INTERNAL_BEARER;
const results = [];
const end = performance.now() + durationSeconds * 1000;
await Promise.all(Array.from({ length: concurrency }, async () => {
  while (performance.now() < end) {
    const started = performance.now();
    try {
      const response = await fetch(target, {
        headers: {
          ...(cookie ? { cookie } : {}),
          ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
        },
        signal: AbortSignal.timeout(10000),
      });
      await response.arrayBuffer();
      results.push({ ms: performance.now() - started, status: response.status });
    } catch (error) {
      results.push({ ms: performance.now() - started, error: error.message });
    }
  }
}));
const sorted = results.map((item) => item.ms).sort((a, b) => a - b);
const percentile = (p) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
const statuses = Object.groupBy(results, (item) => item.error ? 'network_error' : String(item.status));
const output = {
  url: target.toString(), concurrency, durationSeconds, requests: results.length,
  requestsPerSecond: Number((results.length / durationSeconds).toFixed(2)),
  latencyMs: { p50: Math.round(percentile(0.5)), p95: Math.round(percentile(0.95)), p99: Math.round(percentile(0.99)) },
  statuses: Object.fromEntries(Object.entries(statuses).map(([status, items]) => [status, items.length])),
};
console.log(JSON.stringify(output, null, 2));
if (results.some((item) => item.error || item.status >= 500)) process.exitCode = 1;
