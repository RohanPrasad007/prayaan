import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  catalogs,
  feedbackCopy,
  getTranslator,
  resolveLanguage,
  languages,
  indianLocales,
  preferenceKeys,
  validateCatalog,
  createTextI18n,
} from './index.ts';
test('feedback copy has matching nonempty English, Hindi and Kannada catalogues', () => {
  const english = feedbackCopy('en');
  for (const language of languages) {
    const copy = feedbackCopy(language);
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(english).sort());
    for (const value of Object.values(copy)) assert.ok(value.trim().length > 0);
    if (language !== 'en') {
      assert.notEqual(copy.title, english.title);
      assert.notEqual(copy.waitingUser, english.waitingUser);
    }
  }
});

test('per-tree React engines isolate locale and resource changes while preserving plain text data', async () => {
  const first = createTextI18n('hi'),
    second = createTextI18n('kn');
  assert.equal(
    first.t('scope.currentBusiness', { name: 'A & B <original>' }),
    'व्यवसाय: A & B <original>',
  );
  first.addResource('kn', 'vtCommon', 'common.save', 'Private test override');
  await first.changeLanguage('kn');
  assert.equal(first.t('common.save'), 'Private test override');
  assert.equal(second.t('common.save'), 'ಉಳಿಸಿ');
  assert.equal(getTranslator('kn')('common.save'), 'ಉಳಿಸಿ');
});

test('normalizes only supported locale aliases and preserves existing Driver key', () => {
  for (const language of languages) {
    assert.equal(resolveLanguage(language), language);
    assert.equal(resolveLanguage(indianLocales[language]), language);
  }
  for (const value of [
    null,
    undefined,
    {},
    'de',
    'hi-US',
    'kn-IN,hi;q=0.8',
    '../hi',
  ])
    assert.equal(resolveLanguage(value), 'en');
  assert.equal(resolveLanguage(' HI-in '), 'hi');
  assert.equal(preferenceKeys.driver, 'vt_driver_language');
});

test('every draft locale has exact key and placeholder parity', () => {
  for (const language of languages)
    assert.deepEqual(validateCatalog(catalogs.en, catalogs[language]), []);
  assert.deepEqual(
    validateCatalog(
      { greeting: 'Hello {{name}}' },
      { greeting: 'Hello {{email}}', extra: 'Unexpected' },
    ),
    ['greeting: interpolation mismatch', 'extra: unexpected key'],
  );
  assert.deepEqual(
    validateCatalog({ first: 'First', second: 'Second' }, { first: '' }),
    ['first: empty translation', 'second: missing key'],
  );
});

test('fixed translators keep concurrent recipient locales isolated', async () => {
  const en = getTranslator('en'),
    hi = getTranslator('hi'),
    kn = getTranslator('kn');
  const outputs = await Promise.all(
    Array.from({ length: 60 }, async (_, index) => {
      await Promise.resolve();
      const language = languages[index % languages.length];
      return [language, getTranslator(language)('common.save')];
    }),
  );
  for (const [language, text] of outputs)
    assert.equal(text, catalogs[language as keyof typeof catalogs].common.save);
  assert.equal(en('common.save'), 'Save');
  assert.equal(hi('common.save'), 'सहेजें');
  assert.equal(kn('common.save'), 'ಉಳಿಸಿ');
});

test('uses locale plural forms with explicit zero/one/multiple counts', () => {
  assert.equal(
    getTranslator('en')('notifications.unread', { count: 0 }),
    '0 unread notifications',
  );
  assert.equal(
    getTranslator('en')('notifications.unread', { count: 1 }),
    '1 unread notification',
  );
  assert.equal(
    getTranslator('en')('notifications.unread', { count: 2 }),
    '2 unread notifications',
  );
  for (const language of ['hi', 'kn'] as const)
    for (const count of [0, 1, 2, 25]) {
      const category = new Intl.PluralRules(indianLocales[language]).select(
        count,
      );
      const key = category === 'one' ? 'unread_one' : 'unread_other';
      assert.equal(
        getTranslator(language)('notifications.unread', { count }),
        catalogs[language].notifications[key].replace(
          '{{count}}',
          String(count),
        ),
      );
    }
});

test('workflow count labels use whole locale plural phrases instead of English suffixes', () => {
  assert.equal(
    getTranslator('en')('counts.submittedQuotes', { count: 0 }),
    '0 Submitted Quotes',
  );
  assert.equal(
    getTranslator('en')('counts.suppliers', { count: 1 }),
    '1 Supplier',
  );
  assert.equal(getTranslator('hi')('counts.items', { count: 2 }), '2 वस्तुएँ');
  assert.equal(
    getTranslator('kn')('counts.quotes', { count: 2 }),
    '2 ಕೊಟೇಶನ್‌ಗಳು',
  );
});

test('interpolated business records are preserved as escaped data, never keys or nested translations', () => {
  const name = '<img src=x onerror=alert(1)> $t(common.save) {{email}}';
  const text = getTranslator('kn')('scope.currentBusiness', { name });
  assert.ok(text.includes('&lt;img'));
  assert.ok(text.includes('$t(common.save)'));
  assert.ok(text.includes('{{email}}'));
  assert.ok(!text.includes('<img'));
});
