import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTextI18n, defineAppMessages, languages } from '@vt/i18n';
import { overviewResources } from './overview';
import { adminResources } from './resources';
import { isQueueField, isQueueState } from './queues';
import { isCaseKind, isCaseState } from './cases';
import { isRecordField, isRecordType } from './records';
import { isReviewField } from './reviews';
import { isDocumentType } from './verification';
import { reviewInput } from '../lib/document-reviews';
import { DocumentReviewError } from '../lib/review-errors';
import { isSubjectBlocker, subjectBlockerMessages } from './subject-review';

test('subject review catalogues preserve original brand/document/status values and map only known blockers', () => {
  for (const language of languages) {
    const t = createTextI18n(language, adminResources).getFixedT(
      language,
      'vtAdminSubject',
    );
    assert.ok(
      t('help', { brand: 'Original_Brand' }).includes('Original_Brand'),
    );
    assert.ok(
      t('blocker.current', { document: 'Original_Document' }).includes(
        'Original_Document',
      ),
    );
    assert.ok(
      t('revision', { revision: '7', status: 'ORIGINAL_STATUS' }).includes(
        'ORIGINAL_STATUS',
      ),
    );
    assert.ok(t('errors.EARLIER_ENTITY_PENDING').length > 20);
  }
  assert.equal(
    isSubjectBlocker('current independent manual review required'),
    true,
  );
  assert.equal(subjectBlockerMessages['submitted evidence required'], 'upload');
  assert.equal(isSubjectBlocker('Original_human_reason'), false);
});

test('document form messages preserve original reviewer/expiry values and share exact local error codes', () => {
  for (const language of languages) {
    const t = createTextI18n(language, adminResources).getFixedT(
      language,
      'vtAdminDocumentReview',
    );
    const history = t('historyMeta', {
      reviewer: 'Original_Reviewer_ID',
      time: 'Original_Time',
      expiry: '2030-12-31',
    });
    assert.ok(history.includes('Original_Reviewer_ID'));
    assert.ok(history.includes('2030-12-31'));
    assert.ok(t('errors.INVALID_REVIEW_CHECKS').includes('160'));
    assert.ok(t('reasonHelp').length > 30);
    assert.ok(t('unresolved').length > 40);
  }
});

test('typed local review errors retain validation and the original successful write payload', () => {
  assert.deepEqual(
    reviewInput(
      'REJECTED',
      'Original_check\nSecond_check',
      ' Original_reason ',
      '',
      null,
    ),
    {
      decision: 'REJECTED',
      checksPerformed: ['Original_check', 'Second_check'],
      reason: 'Original_reason',
      expiresOn: null,
    },
  );
  assert.throws(
    () => reviewInput('REJECTED', 'xy', 'Original_reason', '', null),
    (error) =>
      error instanceof Error &&
      error instanceof DocumentReviewError &&
      error.code === 'INVALID_REVIEW_CHECKS',
  );
  assert.throws(
    () => reviewInput('REJECTED', 'Original_check', 'bad', '', null),
    (error) =>
      error instanceof DocumentReviewError &&
      error.code === 'INVALID_REVIEW_REASON',
  );
  assert.throws(
    () =>
      reviewInput(
        'MANUALLY_REVIEWED',
        'Original_check',
        'Original_reason',
        '2030-02-30',
        null,
      ),
    (error) =>
      error instanceof DocumentReviewError &&
      error.code === 'INVALID_REVIEW_EXPIRY',
  );
  assert.throws(
    () =>
      reviewInput(
        'MANUALLY_REVIEWED',
        'Original_check',
        'Original_reason',
        '2030-12-20',
        '2030-12-01',
      ),
    (error) =>
      error instanceof DocumentReviewError &&
      error.code === 'REVIEW_OUTLIVES_DOCUMENT',
  );
});

test('verification queue catalogues retain original subject and unknown document codes across locales', () => {
  for (const language of languages) {
    const t = createTextI18n(language, adminResources).getFixedT(
      language,
      'vtAdminVerification',
    );
    assert.ok(
      t('documentsFor', { name: 'Original_Subject_Name' }).includes(
        'Original_Subject_Name',
      ),
    );
    assert.ok(
      t('unknownDocument', { code: 'ORIGINAL_DOC_TYPE' }).includes(
        'ORIGINAL_DOC_TYPE',
      ),
    );
    assert.ok(t('progress', { reviewed: '1', required: '4' }).includes('4'));
    assert.ok(t('documentHelp').length > 40);
  }
  assert.equal(isDocumentType('REGISTRATION_CERTIFICATE'), true);
  assert.equal(isDocumentType('ORIGINAL_DOC_TYPE'), false);
});

test('review and private-preview catalogues have full locale parity with original metadata codes', () => {
  for (const language of languages) {
    const t = createTextI18n(language, adminResources).getFixedT(
      language,
      'vtAdminReviews',
    );
    assert.ok(
      t('technical', { code: 'original_history_field' }).includes(
        'original_history_field',
      ),
    );
    assert.ok(t('descriptions.eway').length > 20);
    assert.ok(t('recovering').length > 20);
    assert.ok(t('preview.pdfHelp').length > 20);
  }
  assert.equal(isReviewField('change_reason'), true);
  assert.equal(isReviewField('original_history_field'), false);
});

test('record catalogues preserve original unknown metadata/type codes and exact paise units', () => {
  for (const language of languages) {
    const t = createTextI18n(language, adminResources).getFixedT(
      language,
      'vtAdminRecords',
    );
    assert.ok(
      t('technical', { code: 'original_field' }).includes('original_field'),
    );
    assert.ok(
      t('unknownType', { code: 'ORIGINAL_TYPE' }).includes('ORIGINAL_TYPE'),
    );
    assert.ok(
      t('paise', { amount: '65000000000000' }).includes('65000000000000'),
    );
    assert.ok(t('paise', { amount: '0' }).includes('0'));
  }
  assert.equal(isRecordField('seller_business_id'), true);
  assert.equal(isRecordField('unknown_field'), false);
  assert.equal(isRecordType('trip'), true);
  assert.equal(isRecordType('unknown_source_type'), false);
});

test('access and audit catalogues preserve original account/role/code interpolation in every locale', () => {
  const headings: string[] = [];
  for (const language of languages) {
    const t = createTextI18n(language, adminResources).getFixedT(
      language,
      'vtAdminAccess',
    );
    headings.push(t('audit'));
    const confirmation = t('confirmRevoked', {
      email: 'Original_Account@example.test',
      role: 'SOURCE_ROLE',
    });
    assert.ok(confirmation.includes('Original_Account@example.test'));
    assert.ok(confirmation.includes('SOURCE_ROLE'));
    assert.ok(
      t('unknownRole', { code: 'ORIGINAL_ROLE' }).includes('ORIGINAL_ROLE'),
    );
    assert.ok(t('errors.missing', { brand: 'VT' }).includes('VT'));
  }
  assert.equal(new Set(headings).size, 3);
  const en = createTextI18n('en', adminResources).getFixedT(
    'en',
    'vtAdminAccess',
  );
  assert.equal(en('onPage', { count: 1, total: '1' }), '1 event on this page');
  assert.equal(en('onPage', { count: 2, total: '2' }), '2 events on this page');
});

test('case copy covers every locale while original diagnostic/state values remain exact', () => {
  const headings: string[] = [];
  for (const language of languages) {
    const t = createTextI18n(language, adminResources).getFixedT(
      language,
      'vtAdminCases',
    );
    headings.push(t('queue'));
    assert.ok(
      t('unknown', { code: 'SOURCE_STATUS' }).includes('SOURCE_STATUS'),
    );
    assert.ok(
      t('internalHelp', { state: 'SOURCE_STATE' }).includes('SOURCE_STATE'),
    );
    assert.ok(t('older', { hours: '24' }).includes('24'));
    assert.ok(t('saved.STATE').length > 10);
  }
  assert.equal(new Set(headings).size, 3);
  assert.equal(isCaseKind('SUPPORT'), true);
  assert.equal(isCaseKind('Human supplied title'), false);
  assert.equal(isCaseState('CLOSED_INTERNAL'), true);
  assert.equal(isCaseState('Unknown_state'), false);
});

test('queue copy has exact locale parity, manual-only evidence boundaries and stable machine-code guards', () => {
  const headings: string[] = [];
  for (const language of languages) {
    const t = createTextI18n(language, adminResources).getFixedT(
      language,
      'vtAdminQueues',
    );
    headings.push(t('titles.records'));
    assert.ok(t('descriptions.eway').includes('VT'));
    assert.ok(
      t('technicalField', { code: 'original_field_name' }).includes(
        'original_field_name',
      ),
    );
    assert.ok(
      t('unknownStatus', { code: 'ORIGINAL_STATUS' }).includes(
        'ORIGINAL_STATUS',
      ),
    );
  }
  assert.equal(new Set(headings).size, 3);
  assert.equal(isQueueField('business_name'), true);
  assert.equal(isQueueField('unknown_business_column'), false);
  assert.equal(isQueueState('MANUALLY_REVIEWED'), true);
  assert.equal(isQueueState('Unknown Human Name'), false);
});

test('composed Admin shell messages have locale parity and preserve original brand interpolation', () => {
  const labels: string[] = [];
  for (const language of languages) {
    const t = createTextI18n(language, adminResources).getFixedT(
      language,
      'vtAdminShell',
    );
    labels.push(t('nav.overview'));
    assert.ok(
      t('deniedHelp', { brand: 'Original & Brand' }).includes(
        'Original & Brand',
      ),
    );
    assert.ok(t('logoutFailed').length > 30);
    assert.notEqual(t('superAdmin'), t('admin'));
  }
  assert.equal(new Set(labels).size, 3);
});

function compileOnlyContract() {
  const t = createTextI18n('en', overviewResources).getFixedT(
    'en',
    'vtAdminOverview',
  );
  // @ts-expect-error unknown app namespace keys remain rejected
  t('notRegistered');
  // @ts-expect-error the formatted time is required
  t('checked');
  // @ts-expect-error formatted totals must use the declared placeholder
  t('failed', { count: 2 });
}
void compileOnlyContract;

test('the actual Admin namespace has complete locale/placeholder parity and localized overview copy', () => {
  const titles: string[] = [];
  for (const language of languages) {
    const instance = createTextI18n(language, overviewResources);
    const t = instance.getFixedT(language, 'vtAdminOverview');
    titles.push(t('title'));
    assert.ok(
      t('checked', { time: 'ORIGINAL-TIME' }).includes('ORIGINAL-TIME'),
    );
    assert.ok(t('failed', { total: '1,234' }).includes('1,234'));
    assert.ok(t('lookupHelp').length > 20);
  }
  assert.equal(new Set(titles).size, 3);
});

test('app namespaces cannot replace shared messages or silently fall back on missing locale/variables', () => {
  assert.throws(
    () => defineAppMessages('vtCommon', { en: {}, hi: {}, kn: {} }),
    /reserved/,
  );
  assert.throws(
    () =>
      defineAppMessages('testCopy', {
        en: { greeting: 'Hi {{name}}' },
        hi: { greeting: 'नमस्ते {{email}}' },
        kn: { greeting: 'ನಮಸ್ಕಾರ {{name}}' },
      }),
    /interpolation mismatch/,
  );
  assert.throws(
    () =>
      createTextI18n('kn', {
        en: { testCopy: { text: 'Original' } },
        hi: {},
        kn: {},
      }),
    /missing namespace/,
  );
  assert.throws(
    () =>
      createTextI18n('hi', {
        en: { testCopy: { text: 'Hi {{name}}' } },
        hi: { testCopy: { text: 'Hi {{email}}' } },
        kn: { testCopy: { text: 'Hi {{name}}' } },
      }),
    /interpolation mismatch/,
  );
});

test('an app bundle is not automatically loaded into another app engine', () => {
  assert.equal(
    createTextI18n('en').hasResourceBundle('en', 'vtAdminOverview'),
    false,
  );
  const first = createTextI18n('hi', overviewResources),
    second = createTextI18n('hi', overviewResources);
  first.addResource('hi', 'vtAdminOverview', 'title', 'Private override');
  assert.notEqual(
    second.getResource('hi', 'vtAdminOverview', 'title'),
    'Private override',
  );
});
