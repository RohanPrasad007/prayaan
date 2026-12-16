import express from 'express';
import { expect, it } from 'vitest';
import { renderOtpEmail } from './email-templates.js';
import {
  languagePreferenceInput,
  otpLanguageCopy,
  requestPresentationLanguage,
  presentationLanguageMiddleware,
  resolvePresentationLanguage,
} from './presentation-language.js';

it('accepts only explicit supported presentation preferences, never actor or business fields', () => {
  for (const language of ['en', 'hi', 'kn'])
    expect(languagePreferenceInput.parse({ language })).toEqual({ language });
  for (const input of [
    { language: 'fr' },
    { language: 'HI' },
    { language: 'hi', userId: 'other' },
    { language: 'kn', businessId: 'other' },
  ])
    expect(languagePreferenceInput.safeParse(input).success).toBe(false);
  expect(resolvePresentationLanguage(' KN-in ')).toBe('kn');
  expect(resolvePresentationLanguage('hi-IN, en;q=0.9')).toBe('en');
  expect(resolvePresentationLanguage('<script>')).toBe('en');
});

it('isolates concurrent request presentation without a mutable global locale', async () => {
  const values = await Promise.all(
    ['hi', 'kn'].map((language) =>
      requestPresentationLanguage.run(
        resolvePresentationLanguage(language),
        async () => {
          await new Promise((resolve) =>
            setTimeout(resolve, language === 'hi' ? 10 : 1),
          );
          return requestPresentationLanguage.getStore();
        },
      ),
    ),
  );
  expect(values).toEqual(['hi', 'kn']);
  expect(requestPresentationLanguage.getStore()).toBeUndefined();
});

it('keeps codes and brands original in both OTP purposes, with full translated safety guidance and HTML escaping', async () => {
  for (const language of ['en', 'hi', 'kn'] as const) {
    expect(Object.keys(otpLanguageCopy[language]).sort()).toEqual(
      Object.keys(otpLanguageCopy.en).sort(),
    );
    for (const purpose of ['sign-in', 'action confirmation'] as const) {
      const message = await renderOtpEmail(
        '001234',
        purpose,
        '<Trade & Co>',
        language,
      );
      expect(message.subject).toContain('<Trade & Co>');
      expect(message.text).toContain('001234');
      expect(message.text).toContain('5');
      expect(message.html).toContain(`lang="${language}-IN"`);
      expect(message.html).toContain('&lt;Trade &amp; Co&gt;');
      expect(message.html).not.toContain('<Trade & Co>');
      if (language !== 'en')
        expect(message.text).not.toContain('If you did not request');
    }
  }
});

it('keeps concurrent HTTP presentation headers isolated across asynchronous handlers and defaults invalid values to English', async () => {
  const app = express();
  app.use(presentationLanguageMiddleware);
  app.get('/locale', async (request, response) => {
    const before = requestPresentationLanguage.getStore();
    await new Promise((resolve) =>
      setTimeout(resolve, request.header('x-test-delay') === 'yes' ? 20 : 1),
    );
    response.json({ before, after: requestPresentationLanguage.getStore() });
  });
  const server = app.listen(0),
    address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('Missing local test port');
  try {
    const results = await Promise.all(
      ['hi-IN', 'kn', 'fr'].map(async (language) => {
        const response = await fetch(
          `http://127.0.0.1:${address.port}/locale`,
          {
            headers: {
              'X-VT-Language': language,
              'x-test-delay': language === 'hi-IN' ? 'yes' : 'no',
            },
          },
        );
        return response.json();
      }),
    );
    expect(results).toEqual([
      { before: 'hi', after: 'hi' },
      { before: 'kn', after: 'kn' },
      { before: 'en', after: 'en' },
    ]);
    expect(requestPresentationLanguage.getStore()).toBeUndefined();
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
