import { afterEach, expect, it, vi } from 'vitest';
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});
it('uses VT when names are empty and derives SMTP product from configured app/brand', async () => {
  vi.stubEnv('APP_NAME', '');
  vi.stubEnv('BRAND_NAME', '');
  vi.stubEnv('EMAIL_PRODUCT_NAME', '');
  vi.resetModules();
  expect((await import('./config.js')).config.EMAIL_PRODUCT_NAME).toBe('VT');
  vi.stubEnv('APP_NAME', 'Prayaan');
  vi.resetModules();
  const { config } = await import('./config.js');
  expect(config.APP_NAME).toBe('Prayaan');
  expect(config.BRAND_NAME).toBe('Prayaan');
  expect(config.EMAIL_PRODUCT_NAME).toBe('Prayaan');
  const { renderOtpEmail } = await import('./email-templates.js');
  const email = await renderOtpEmail(
    '654321',
    'sign-in',
    config.EMAIL_PRODUCT_NAME,
  );
  expect(email.subject).toBe('Your Prayaan sign-in code');
  expect(email.html).toContain('Prayaan verification');
});
it('rejects an injected mail product header', async () => {
  vi.stubEnv('APP_NAME', 'Prayaan\r\nBcc: unwanted@example.test');
  vi.resetModules();
  await expect(import('./config.js')).rejects.toThrow();
});

it.each([
  ['', '', '', 'VT'],
  ['   ', ' ', ' ', 'VT'],
  [' Application ', '', '', 'Application'],
  ['Application', ' Brand ', '', 'Brand'],
  ['Application', 'Brand', ' Mail Product ', 'Mail Product'],
])(
  'resolves app=%s brand=%s email=%s to %s',
  async (app, brand, email, expected) => {
    vi.stubEnv('APP_NAME', app);
    vi.stubEnv('BRAND_NAME', brand);
    vi.stubEnv('EMAIL_PRODUCT_NAME', email);
    vi.resetModules();
    const { config } = await import('./config.js');
    expect(config.EMAIL_PRODUCT_NAME).toBe(expected);
  },
);

it.each(['APP_NAME', 'BRAND_NAME', 'EMAIL_PRODUCT_NAME'])(
  'rejects trailing header controls in %s before trimming',
  async (key) => {
    vi.stubEnv(key, 'Product\r\n');
    vi.resetModules();
    await expect(import('./config.js')).rejects.toThrow();
  },
);

it('defaults to VT when all three settings are absent from the parsed configuration', async () => {
  const { configSchema } = await import('./config.js');
  const parsed = configSchema.parse({
    ...process.env,
    APP_NAME: undefined,
    BRAND_NAME: undefined,
    EMAIL_PRODUCT_NAME: undefined,
  });
  expect(parsed.APP_NAME).toBe('VT');
  expect(parsed.BRAND_NAME).toBeUndefined();
  expect(parsed.EMAIL_PRODUCT_NAME).toBeUndefined();
});
