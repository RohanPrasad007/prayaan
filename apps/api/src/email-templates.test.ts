import { expect, it } from 'vitest';
import { renderOtpEmail } from './email-templates.js';

it('uses the configured product name in sign-in and action emails', async () => {
  for (const purpose of ['sign-in', 'action confirmation'] as const) {
    const message = await renderOtpEmail('123456', purpose, 'Controlled Trade');
    expect(message.subject).toContain('Controlled Trade');
    expect(message.text).toContain('Controlled Trade');
    expect(message.html).toContain('Controlled Trade verification');
    expect(message.subject).not.toContain('VT');
  }
});

it('falls back on unset/blank names and escapes HTML without changing plain branding', async () => {
  for (const name of [undefined, '', '   ']) {
    expect((await renderOtpEmail('123456', 'sign-in', name)).subject).toBe(
      'Your VT sign-in code',
    );
  }
  const message = await renderOtpEmail(
    '123456',
    'action confirmation',
    '<Trade & Co>',
  );
  expect(message.subject).toBe('Confirm your <Trade & Co> action');
  expect(message.html).toContain('&lt;Trade &amp; Co&gt; verification');
  expect(message.html).not.toContain('<Trade & Co>');
});

it.each(['Product\r\nBcc: other@example.test', 'Product\n', 'Product\0'])(
  'rejects invalid names at the template boundary',
  async (name) => {
    await expect(renderOtpEmail('123456', 'sign-in', name)).rejects.toThrow();
  },
);
