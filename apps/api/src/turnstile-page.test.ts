import { afterEach, expect, it } from 'vitest';
import { config } from './config.js';
import { createApp } from './server.js';
import { turnstileChallengePage } from './turnstile-page.js';

const original = {
  mode: config.TURNSTILE_MODE,
  siteKey: config.TURNSTILE_SITE_KEY,
};
afterEach(() => {
  config.TURNSTILE_MODE = original.mode;
  config.TURNSTILE_SITE_KEY = original.siteKey;
});

it('renders a nonce-restricted native challenge with the verified OTP action', () => {
  const page = turnstileChallengePage('0x4AAAAexampleSiteKey');
  expect(page.html).toContain("action: 'email_otp'");
  expect(page.html).toContain('VT_TURNSTILE_TOKEN');
  expect(page.html).toContain('window.ReactNativeWebView.postMessage');
  expect(page.html).not.toContain('TURNSTILE_SECRET_KEY');
  const nonce = /<script nonce="([^"]+)"/.exec(page.html)?.[1];
  expect(nonce).toBeTruthy();
  expect(page.contentSecurityPolicy).toContain(
    `script-src 'nonce-${nonce}' https://challenges.cloudflare.com`,
  );
});

it('serves the WebView page only when Turnstile enforcement is configured', async () => {
  const server = createApp().listen(0);
  try {
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const url = `http://127.0.0.1:${address.port}/api/auth/turnstile-challenge`;
    config.TURNSTILE_MODE = 'disabled';
    expect((await fetch(url)).status).toBe(404);
    config.TURNSTILE_MODE = 'enforce';
    config.TURNSTILE_SITE_KEY = '0x4AAAAexampleSiteKey';
    const response = await fetch(url);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-security-policy')).toContain(
      "default-src 'none'",
    );
    expect(await response.text()).toContain('0x4AAAAexampleSiteKey');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it('escapes configured brand text in title/script while retaining the native message protocol', () => {
  const page = turnstileChallengePage(
    'public-site-key',
    'Prayaan </script><script>alert(1)</script>',
  );
  expect(page.html).toContain('Prayaan &lt;/script&gt;');
  expect(page.html).not.toContain('Prayaan </script>');
  expect(page.html).toContain('VT_TURNSTILE_TOKEN');
});
