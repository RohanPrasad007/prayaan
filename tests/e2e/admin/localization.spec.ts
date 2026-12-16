import { test, expect, type Page } from '@playwright/test';

const caseId = '11111111-1111-4111-8111-111111111111';

test('invalid document reference uses saved locale without reading evidence and preserves document language across navigation', async ({
  page,
}) => {
  const state = await subjectFixture(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('vt_language') === null)
      localStorage.setItem('vt_language', 'kn');
  });
  await page.goto('/document-reviews/INVALID/not-an-id');
  await expect(
    page.getByRole('heading', { name: 'ದಾಖಲೆಯ ಉಲ್ಲೇಖ ಅಮಾನ್ಯವಾಗಿದೆ' }),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'kn-IN');
  await expect(page).toHaveTitle(/ಕಾರ್ಯಾಚರಣೆಗಳು$/);
  await expect
    .poll(() =>
      page
        .locator('meta[name="description"]')
        .evaluateAll(
          (nodes) =>
            nodes.length > 0 &&
            nodes.every((node) =>
              node.getAttribute('content')?.includes('ಆಂತರಿಕ ಕಾರ್ಯಾಚರಣೆ'),
            ),
        ),
    )
    .toBe(true);
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
    'content',
    /noindex.*nofollow/,
  );
  expect(state.documentReads).toBe(0);
  expect(state.previews).toBe(0);
  const me = state.me;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'दस्तावेज़ संदर्भ अमान्य है' }),
  ).toBeVisible();
  await expect(page).toHaveTitle(/संचालन$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
  expect(state.me).toBe(me);
  await page.getByRole('link', { name: 'दस्तावेज़ समीक्षा पर लौटें' }).click();
  await expect(page).toHaveURL(/\/document-reviews$/);
  await expect(page).toHaveTitle(/संचालन$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
  await page.reload();
  await expect(page).toHaveTitle(/संचालन$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
  expect(state.previews).toBe(0);
});

test('signed-out document metadata follows selected locale and invalid preferences retain English fallback', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('vt_language', 'invalid'),
  );
  await page.goto('/login');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-IN');
  await expect(page).toHaveTitle(/Operations$/);
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page).toHaveTitle(/ಕಾರ್ಯಾಚರಣೆಗಳು$/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /ಆಂತರಿಕ ಕಾರ್ಯಾಚರಣೆ/,
  );
  await expect(page.locator('html')).toHaveAttribute('lang', 'kn-IN');
});

async function subjectFixture(page: Page) {
  const docId = '22222222-2222-4222-8222-222222222222';
  const licenceId = '33333333-3333-4333-8333-333333333333';
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf9kAAAAASUVORK5CYII=',
    'base64',
  );
  const state = {
    me: 0,
    reads: 0,
    documentReads: 0,
    previews: 0,
    loseFirst: false,
    blocked: false,
    revision: 0,
    status: 'PENDING',
    reason: '',
    attempts: [] as {
      key: string | undefined;
      body: Record<string, unknown>;
    }[],
    applied: new Set<string>(),
  };
  await page.route(
    'https://aqziacloliklfqxvtzjj.supabase.co/storage/**',
    (route) => {
      state.previews++;
      return route.fulfill({ contentType: 'image/png', body: png });
    },
  );
  await page.route('**/api/**', (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const reply = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (path.endsWith('/me')) {
      state.me++;
      return reply({
        data: {
          userId: 'controlled-reviewer',
          email: 'original@example.test',
          role: 'ADMIN',
        },
      });
    }
    if (path.endsWith(`/verifications/DRIVER/${caseId}`)) {
      if (request.method() === 'POST') {
        const key = request.headers()['idempotency-key'],
          body = request.postDataJSON();
        state.attempts.push({ key, body });
        if (key && !state.applied.has(key)) {
          state.applied.add(key);
          state.revision++;
          state.status = body.decision === 'REJECT' ? 'REJECTED' : 'APPROVED';
          state.reason = body.reason;
        }
        if (state.loseFirst && state.attempts.length === 1)
          return route.abort('failed');
        return reply({
          data: {
            id: caseId,
            kind: 'DRIVER',
            status: state.status,
            revision: state.revision,
            auditId: licenceId,
            officialVerification: false,
          },
        });
      }
      state.reads++;
      return reply({
        data: {
          kind: 'DRIVER',
          id: caseId,
          label: 'Original_Driver_Name',
          publicRef: 'Original_Driver_Ref',
          businessName: 'Original_Fleet_Name',
          status: state.status,
          finalDecision: {
            decision: state.status === 'REJECTED' ? 'REJECT' : null,
            reason: state.reason || null,
            decidedAt: null,
          },
          revision: state.revision,
          canApprove: !state.blocked,
          blockers: state.blocked
            ? [
                'AADHAAR_FRONT: submitted evidence required',
                'Original_Backend_Diagnostic',
              ]
            : [],
          officialVerification: false,
          documents: [
            {
              id: docId,
              documentType: 'AADHAAR_FRONT',
              uploaded: true,
              current: !state.blocked,
              independent: true,
              reviewDecision: state.blocked ? null : 'MANUALLY_REVIEWED',
              reviewExpiresOn: '2030-12-31',
            },
            {
              id: licenceId,
              documentType: 'DRIVING_LICENSE',
              uploaded: true,
              current: true,
              independent: true,
              reviewDecision: 'MANUALLY_REVIEWED',
              reviewExpiresOn: '2030-12-31',
            },
          ],
        },
      });
    }
    if (path.endsWith(`/document-reviews/DRIVER_ASSET/${docId}`)) {
      state.documentReads++;
      return reply({
        data: {
          kind: 'DRIVER_ASSET',
          id: docId,
          subjectId: caseId,
          ownerBusinessId: caseId,
          documentType: 'AADHAAR_FRONT',
          status: 'READY',
          mimeType: 'image/png',
          sizeBytes: png.length,
          uploadedAt: '2026-12-13T20:00:00Z',
          submittedByAuthUserId: 'Original_Submitter_ID',
          validUntil: '2030-12-31',
          signedReadUrl:
            'https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/test/subject-language.png?token=controlled-fixture',
          expiresInSeconds: 300,
          reviews: [],
          officialVerification: false,
        },
      });
    }
    return reply({}, 404);
  });
  return state;
}

test('final subject decision translation preserves confirmation and raw revision/body/key through a lost reply', async ({
  page,
}) => {
  const state = await subjectFixture(page);
  state.loseFirst = true;
  await page.goto(`/verifications/DRIVER/${caseId}`);
  await page
    .getByLabel('Decision reason (shared with owner)', { exact: true })
    .fill('Original_final_owner_reason');
  await page.getByRole('checkbox').check();
  const reads = state.reads,
    me = state.me;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByLabel('निर्णय का कारण (मालिक को दिखता है)', { exact: true }),
  ).toHaveValue('Original_final_owner_reason');
  await expect(page.getByRole('checkbox')).toBeChecked();
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'दस्तावेज़ पूरे · अंतिम एडमिन स्वीकृति की प्रतीक्षा' }),
  ).toBeVisible();
  expect({ reads: state.reads, me: state.me }).toEqual({ reads, me });
  expect(state.attempts).toHaveLength(0);
  await page.getByLabel('निर्णय', { exact: true }).selectOption('REJECT');
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('checkbox').check();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.getByLabel('ನಿರ್ಧಾರ', { exact: true })).toHaveValue('REJECT');
  await page
    .getByRole('button', { name: 'ಚಾಲಕರನ್ನು ತಿರಸ್ಕರಿಸಿ', exact: true })
    .click();
  await expect(
    page.getByText('ಫಲಿತಾಂಶ ಅನಿಶ್ಚಿತವಾಗಿದೆ', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByLabel('ನಿರ್ಧಾರದ ಕಾರಣ (ಮಾಲೀಕರಿಗೆ ಕಾಣುತ್ತದೆ)', { exact: true }),
  ).toBeDisabled();
  await page.getByTestId('vt-language-selector').selectOption('en');
  expect(state.attempts).toHaveLength(1);
  expect(state.reads).toBe(reads);
  await page
    .getByRole('button', { name: 'Retry exact decision', exact: true })
    .click();
  await expect(
    page.getByText('Final decision recorded. Current status is shown below.', {
      exact: true,
    }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(2);
  expect(state.attempts[0]).toEqual(state.attempts[1]);
  expect(state.applied.size).toBe(1);
  expect(state.attempts[0].body).toEqual({
    decision: 'REJECT',
    reason: 'Original_final_owner_reason',
    expectedRevision: 0,
  });
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain('Original_final_owner_reason');
});

test('subject language switching keeps the opened document and both private and final reason drafts without reading again', async ({
  page,
}) => {
  const state = await subjectFixture(page);
  await page.goto(`/verifications/DRIVER/${caseId}`);
  await page
    .getByRole('button', {
      name: 'Review document · Aadhaar front',
      exact: true,
    })
    .click();
  const document = page.locator(
    '#document-22222222-2222-4222-8222-222222222222',
  );
  await expect(document.getByRole('img')).toBeVisible();
  await document
    .getByLabel('Checks actually performed', { exact: true })
    .fill('Original_private_document_draft');
  await document
    .getByLabel('Decision reason', { exact: true })
    .fill('Original_document_owner_reason');
  await page
    .getByLabel('Decision reason (shared with owner)', { exact: true })
    .fill('Original_final_reason_draft');
  const reads = {
    me: state.me,
    subject: state.reads,
    document: state.documentReads,
    previews: state.previews,
  };
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    document.getByLabel('वास्तव में की गई जाँच', { exact: true }),
  ).toHaveValue('Original_private_document_draft');
  await expect(
    document.getByLabel('निर्णय का कारण', { exact: true }),
  ).toHaveValue('Original_document_owner_reason');
  await expect(
    page.getByLabel('निर्णय का कारण (मालिक को दिखता है)', { exact: true }),
  ).toHaveValue('Original_final_reason_draft');
  await expect(
    page.getByRole('button', {
      name: 'दस्तावेज़ छिपाएँ · आधार का सामने का भाग',
      exact: true,
    }),
  ).toHaveAttribute('aria-expanded', 'true');
  await expect(
    page.getByRole('heading', { name: 'Original_Driver_Name', exact: true }),
  ).toBeVisible();
  expect({
    me: state.me,
    subject: state.reads,
    document: state.documentReads,
    previews: state.previews,
  }).toEqual(reads);
  expect(state.attempts).toHaveLength(0);
});

test('translated subject blockers keep original diagnostics and reject a foreign document target without opening another', async ({
  page,
}) => {
  const state = await subjectFixture(page);
  state.blocked = true;
  await page.goto(
    `/verifications/DRIVER/${caseId}?document=44444444-4444-4444-8444-444444444444`,
  );
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByText('दूसरा दस्तावेज़ अपने आप नहीं खोला गया', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'स्वीकृति की बाधाएँ' }),
  ).toContainText('मालिक से अपलोड पूरा करवाएँ');
  await expect(
    page.getByText('Original_Backend_Diagnostic', { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel('निर्णय का कारण (मालिक को दिखता है)', { exact: true })
    .fill('Original_blocked_approval_reason');
  await page.getByRole('checkbox').check();
  await expect(
    page.getByRole('button', { name: 'ड्राइवर स्वीकारें', exact: true }),
  ).toBeDisabled();
  expect(state.documentReads).toBe(0);
  expect(state.previews).toBe(0);
  expect(state.attempts).toHaveLength(0);
});

async function documentFormFixture(page: Page) {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf9kAAAAASUVORK5CYII=',
    'base64',
  );
  const state = {
    reads: 0,
    me: 0,
    previews: 0,
    loseFirst: false,
    changed: false,
    self: false,
    attempts: [] as {
      key: string | undefined;
      body: Record<string, unknown>;
    }[],
    decisions: new Map<string, Record<string, unknown>>(),
  };
  await page.route(
    'https://aqziacloliklfqxvtzjj.supabase.co/storage/**',
    (route) => {
      state.previews++;
      return route.fulfill({ contentType: 'image/png', body: png });
    },
  );
  await page.route('**/api/**', (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const reply = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (path.endsWith('/me')) {
      state.me++;
      return reply({
        data: {
          userId: 'controlled-reviewer',
          email: 'original@example.test',
          role: 'ADMIN',
        },
      });
    }
    if (!path.endsWith(`/document-reviews/VEHICLE_DOCUMENT/${caseId}`))
      return reply({}, 404);
    if (request.method() === 'POST') {
      const body = request.postDataJSON(),
        key = request.headers()['idempotency-key'];
      state.attempts.push({ key, body });
      if (key) state.decisions.set(key, body);
      if (state.loseFirst && state.attempts.length === 1)
        return route.abort('failed');
      return reply({
        data: {
          id: caseId,
          decision: body.decision,
          officialVerification: false,
        },
      });
    }
    state.reads++;
    return reply({
      data: {
        kind: 'VEHICLE_DOCUMENT',
        id: caseId,
        subjectId: caseId,
        ownerBusinessId: caseId,
        documentType: 'REGISTRATION_CERTIFICATE',
        status: 'PENDING_REVIEW',
        mimeType: 'image/png',
        sizeBytes: png.length,
        uploadedAt:
          state.changed && state.reads > 1
            ? '2026-12-14T01:00:00Z'
            : '2026-12-13T20:00:00Z',
        submittedByAuthUserId: state.self
          ? 'controlled-reviewer'
          : 'Original_Submitter_ID',
        validUntil: '2030-12-31',
        signedReadUrl:
          'https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/test/doc-language.png?token=controlled-fixture',
        expiresInSeconds: 300,
        reviewState: {
          submissionStatus: 'PENDING_REVIEW',
          isLatestSubmission: true,
          entityApproval: {
            status: 'PENDING',
            documentsCurrent: false,
            ready: false,
            blockers: ['Original_backend_diagnostic'],
          },
        },
        reviews: Array.from(state.decisions.values()).map((body) => ({
          id: '33333333-3333-4333-8333-333333333333',
          decision: body.decision,
          checks_performed: body.checksPerformed,
          reason: body.reason,
          expires_on: body.expiresOn,
          reviewer_user_id: 'controlled-reviewer',
          created_at: '2026-12-14T01:00:00Z',
        })),
        officialVerification: false,
      },
    });
  });
  return state;
}

async function fillOriginalDocumentDecision(page: Page) {
  await page
    .getByLabel('Checks actually performed')
    .fill('Original_private_check\nSecond_original_check');
  await page
    .getByLabel('Decision reason', { exact: true })
    .fill('Original_owner_visible_reason');
  await page.getByLabel('Review expires on (India)').fill('2030-12-20');
  await page.getByRole('checkbox').check();
}

test('full document review preserves checks, owner reason, ISO expiry, confirmation and private preview through exact multilingual replay', async ({
  page,
}) => {
  const state = await documentFormFixture(page);
  state.loseFirst = true;
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${caseId}`);
  await expect(
    page.getByRole('img', { name: 'Submitted document evidence' }),
  ).toBeVisible();
  await fillOriginalDocumentDecision(page);
  const reads = state.reads,
    me = state.me,
    previews = state.previews;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByLabel('वास्तव में की गई जाँच', { exact: true }),
  ).toHaveValue('Original_private_check\nSecond_original_check');
  await expect(page.getByLabel('निर्णय का कारण', { exact: true })).toHaveValue(
    'Original_owner_visible_reason',
  );
  await expect(
    page.getByLabel('समीक्षा समाप्ति तिथि (भारत)', { exact: true }),
  ).toHaveValue('2030-12-20');
  await expect(page.getByRole('checkbox')).toBeChecked();
  await expect(
    page.getByText('दस्तावेज़ मालिक को दिखता है', { exact: false }),
  ).toBeVisible();
  expect({
    reads: state.reads,
    me: state.me,
    previews: state.previews,
  }).toEqual({ reads, me, previews });
  expect(state.attempts).toHaveLength(0);
  await page
    .getByRole('button', { name: 'मानवीय निर्णय सहेजें', exact: true })
    .click();
  await expect(
    page.getByText('परिणाम अनसुलझा है', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByLabel('वास्तव में की गई जाँच', { exact: true }),
  ).toBeDisabled();
  const pendingReads = state.reads,
    pendingPreviews = state.previews;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByText('ಫಲಿತಾಂಶ ಪರಿಹಾರವಾಗಿಲ್ಲ', { exact: false }),
  ).toBeVisible();
  expect(state.reads).toBe(pendingReads);
  expect(state.previews).toBe(pendingPreviews);
  expect(state.attempts).toHaveLength(1);
  await page
    .getByRole('button', { name: 'ಅದೇ ನಿರ್ಧಾರ ಮತ್ತೆ ಮಾಡಿ', exact: true })
    .click();
  await expect(
    page.getByRole('status').filter({ hasText: 'ಮಾನವ ಪರಿಶೀಲನೆ ಉಳಿಸಲಾಗಿದೆ' }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(2);
  expect(state.attempts[0]).toEqual(state.attempts[1]);
  expect(state.decisions.size).toBe(1);
  expect(state.attempts[0].key).toBeTruthy();
  expect(state.attempts[0].body).toEqual({
    decision: 'MANUALLY_REVIEWED',
    checksPerformed: ['Original_private_check', 'Second_original_check'],
    reason: 'Original_owner_visible_reason',
    expiresOn: '2030-12-20',
  });
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain('Original_private_check');
  await expect(
    page.getByText('Original_owner_visible_reason', { exact: true }).first(),
  ).toBeVisible();
});

test('local document validation uses translated guidance and stable codes without any decision or preflight request', async ({
  page,
}) => {
  const state = await documentFormFixture(page);
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${caseId}`);
  await expect(page.getByRole('img')).toBeVisible();
  await fillOriginalDocumentDecision(page);
  await page.getByLabel('Checks actually performed').fill('xy');
  await page.getByRole('checkbox').check();
  const reads = state.reads;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await page
    .getByRole('button', { name: 'मानवीय निर्णय सहेजें', exact: true })
    .click();
  const alert = page.getByRole('main').getByRole('alert');
  await expect(alert).toContainText('INVALID_REVIEW_CHECKS');
  await expect(alert).toContainText('3–160');
  await expect(alert).not.toContainText('Describe');
  expect(state.reads).toBe(reads);
  expect(state.attempts).toHaveLength(0);
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(alert).toContainText('ತಪಾಸಣೆಗಳನ್ನು');
  expect(state.reads).toBe(reads);
});

test('document preflight still rejects changed evidence after choosing Hindi and retains the original reason', async ({
  page,
}) => {
  const state = await documentFormFixture(page);
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${caseId}`);
  await expect(page.getByRole('img')).toBeVisible();
  await fillOriginalDocumentDecision(page);
  state.changed = true;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await page
    .getByRole('button', { name: 'मानवीय निर्णय सहेजें', exact: true })
    .click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'DOCUMENT_CHANGED',
  );
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'इतिहास बदल गया',
  );
  await expect(page.getByLabel('निर्णय का कारण', { exact: true })).toHaveValue(
    'Original_owner_visible_reason',
  );
  expect(state.attempts).toHaveLength(0);
});

test('Kannada full document review continues to forbid self-review', async ({
  page,
}) => {
  const state = await documentFormFixture(page);
  state.self = true;
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${caseId}`);
  await expect(
    page.getByText(
      'You submitted this document. Another admin must review it.',
      { exact: true },
    ),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByText('ಈ ದಾಖಲೆಯನ್ನು ನೀವೇ ಸಲ್ಲಿಸಿದ್ದೀರಿ', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'ಮಾನವ ನಿರ್ಧಾರ ಉಳಿಸಿ', exact: true }),
  ).toHaveCount(0);
  expect(state.attempts).toHaveLength(0);
});

async function verificationQueueFixture(page: Page) {
  const docId = '22222222-2222-4222-8222-222222222222';
  const state = { reads: [] as string[], writes: 0, fail: false };
  await page.route('**/api/**', (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname;
    const reply = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (request.method() !== 'GET') {
      state.writes++;
      return reply({}, 405);
    }
    state.reads.push(path + url.search);
    if (path.endsWith('/me'))
      return reply({
        data: {
          userId: 'controlled-admin',
          email: 'original@example.test',
          role: 'ADMIN',
        },
      });
    if (state.fail)
      return reply(
        {
          error: {
            code: 'QUEUE_SCOPE_FAILED',
            message: 'Raw verification server English',
          },
        },
        503,
      );
    const kind = url.searchParams.get('kind');
    if (path.endsWith('/verifications'))
      return reply({
        data: [
          {
            kind: kind || 'VEHICLE',
            id: caseId,
            label: 'Original_Subject_Name',
            public_ref: 'Original_Public_Ref',
            business_name: 'Original_Fleet_Name',
            status: 'PENDING',
            created_at: '2026-12-13T20:00:00Z',
            required_documents: 2,
            reviewed_documents: 1,
            documents: [
              {
                id: docId,
                documentType:
                  kind === 'DRIVER'
                    ? 'AADHAAR_FRONT'
                    : 'REGISTRATION_CERTIFICATE',
                uploaded: true,
                current: true,
                reviewDecision: 'MANUALLY_REVIEWED',
              },
            ],
          },
        ],
        nextOffset: Number(url.searchParams.get('offset')) + 25,
      });
    if (path.endsWith('/document-review-queue'))
      return reply({
        data: [
          {
            kind: kind || 'VEHICLE_DOCUMENT',
            id: docId,
            subject_id: caseId,
            owner_business_id: caseId,
            document_type: 'REGISTRATION_CERTIFICATE',
            uploaded_at: '2026-12-13T20:00:00Z',
            latest_decision: 'REJECTED',
            reviewed_at: '2026-12-13T21:00:00Z',
            subject_label: 'Original_Subject_Name',
            subject_ref: 'Original_Public_Ref',
            business_name: 'Original_Fleet_Name',
            review_expires_on: '2030-12-31',
          },
        ],
        nextOffset: Number(url.searchParams.get('offset')) + 25,
      });
    return reply({}, 404);
  });
  return state;
}

test('verification queue preserves search drafts, subject/document links and raw filters across languages', async ({
  page,
}) => {
  const state = await verificationQueueFixture(page);
  await page.goto('/verifications?kind=VEHICLE&offset=25&status=NEEDS_REVIEW');
  await expect(
    page.getByRole('heading', { name: 'Original_Subject_Name' }),
  ).toBeVisible();
  await page.getByText('Inspect current documents', { exact: true }).click();
  const link = await page
    .getByRole('link', { name: 'Open vehicle review', exact: true })
    .getAttribute('href');
  await page
    .getByLabel('Search registration, Driver name or business')
    .fill('Original_search_draft');
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(page.getByLabel('पंजीकरण, ड्राइवर नाम या व्यवसाय खोजें')).toHaveValue(
    'Original_search_draft',
  );
  await expect(
    page.getByRole('link', { name: 'वाहन समीक्षा खोलें', exact: true }),
  ).toHaveAttribute('href', link!);
  await expect(
    page.getByText('Original_Fleet_Name', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', {
      name: 'पंजीकरण प्रमाणपत्र (RC) · समीक्षित',
      exact: true,
    }),
  ).toHaveAttribute('href', /document=22222222-2222-4222-8222-222222222222/);
  expect(state.reads.length).toBe(reads);
  await page.getByRole('button', { name: 'समीक्षाएँ खोजें', exact: true }).click();
  await expect
    .poll(() => state.reads.at(-1))
    .toContain('search=Original_search_draft');
  await expect
    .poll(() =>
      new URL(state.reads.at(-1)!, 'http://controlled.test').searchParams.get(
        'offset',
      ),
    )
    .toBe('0');
  await page.getByLabel('समीक्षा प्रकार', { exact: true }).selectOption('DRIVER');
  await expect.poll(() => state.reads.at(-1)).toContain('kind=DRIVER');
  await page
    .getByLabel('समीक्षा स्थिति', { exact: true })
    .selectOption('REJECTED');
  await expect.poll(() => state.reads.at(-1)).toContain('status=REJECTED');
  state.fail = true;
  await page
    .getByRole('button', { name: 'कतार फिर से लाएँ', exact: true })
    .click();
  const alert = page.getByRole('main').getByRole('alert');
  await expect(alert).toContainText('QUEUE_SCOPE_FAILED');
  await expect(alert).not.toContainText('Raw verification server English');
  await expect(
    page.getByRole('heading', { name: 'Original_Subject_Name' }),
  ).toHaveCount(0);
  expect(state.writes).toBe(0);
});

test('document queue translates taxonomy and decisions without changing original subject, pagination or private route context', async ({
  page,
}) => {
  const state = await verificationQueueFixture(page);
  await page.goto(
    '/document-reviews?kind=VEHICLE_DOCUMENT&offset=25&status=REJECTED',
  );
  await expect(
    page.getByRole('link', {
      name: /Registration certificate \(RC\) · Original_Subject_Name/,
    }),
  ).toBeVisible();
  const link = await page
    .getByRole('link', { name: 'Open complete subject review', exact: true })
    .getAttribute('href');
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByRole('heading', { name: 'ದಾಖಲೆ ಪರಿಶೀಲನೆ', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'ಪೂರ್ಣ ಸಂಬಂಧಿತ ಪರಿಶೀಲನೆ ತೆರೆಯಿರಿ', exact: true }),
  ).toHaveAttribute('href', link!);
  await expect(
    page.getByRole('link', {
      name: /ನೋಂದಣಿ ಪ್ರಮಾಣಪತ್ರ \(RC\) · Original_Subject_Name/,
    }),
  ).toBeVisible();
  await expect(
    page.getByText('Original_Fleet_Name', { exact: false }),
  ).toBeVisible();
  expect(state.reads.length).toBe(reads);
  await page.getByRole('button', { name: 'ಮುಂದಿನ ಪುಟ', exact: true }).click();
  await expect.poll(() => state.reads.at(-1)).toContain('offset=50');
  await page
    .getByLabel('ಸಲ್ಲಿಕೆಯ ಪ್ರಕಾರ', { exact: true })
    .selectOption('DRIVER_ASSET');
  await expect.poll(() => state.reads.at(-1)).toContain('kind=DRIVER_ASSET');
  await expect
    .poll(() =>
      new URL(state.reads.at(-1)!, 'http://controlled.test').searchParams.get(
        'offset',
      ),
    )
    .toBe('0');
  state.fail = true;
  await page
    .getByRole('button', { name: 'ಸರದಿಯನ್ನು ಮತ್ತೆ ಪಡೆಯಿರಿ', exact: true })
    .click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'QUEUE_SCOPE_FAILED',
  );
  await expect(
    page.getByRole('link', { name: /Original_Subject_Name/ }),
  ).toHaveCount(0);
  expect(state.writes).toBe(0);
});

async function reviewFixture(page: Page) {
  const state = {
    reads: [] as string[],
    previews: 0,
    failPreview: false,
    previewRevision: 1,
    attempts: [] as {
      key: string | undefined;
      body: Record<string, unknown>;
    }[],
    loseFirst: false,
    self: false,
    status: 'PARTY_SUPPLIED',
    version: 7,
  };
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZQmcAAAAASUVORK5CYII=',
    'base64',
  );
  await page.route(
    'https://aqziacloliklfqxvtzjj.supabase.co/storage/**',
    (route) => {
      state.previews++;
      return state.failPreview
        ? route.fulfill({ status: 503, body: '' })
        : route.fulfill({ contentType: 'image/png', body: png });
    },
  );
  await page.route('**/api/**', (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const reply = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (request.method() !== 'GET') {
      state.attempts.push({
        key: request.headers()['idempotency-key'],
        body: request.postDataJSON(),
      });
      if (state.loseFirst && state.attempts.length === 1)
        return route.abort('failed');
      return reply({ data: { replayed: state.attempts.length > 1 } });
    }
    state.reads.push(path);
    if (path.endsWith('/me'))
      return reply({
        data: {
          userId: 'controlled-reviewer',
          email: 'original@example.test',
          role: 'ADMIN',
        },
      });
    const common = {
      id: caseId,
      consignment_id: caseId,
      consignment_ref: 'CARGO_Original_Ref',
      status: state.status,
    };
    if (path.endsWith(`/ratings/${caseId}`))
      return reply({
        data: {
          ...common,
          status: 'PUBLISHED',
          version: state.version,
          comment: 'Original_human_rating_comment',
          subject_name: 'Original_Subject_Name',
          reviewer_name: 'Original_Reviewer_Name',
          revisions: [
            {
              status: 'PUBLISHED',
              change_reason: 'Original_history_reason',
              created_at: '2026-12-13T20:00:00.000Z',
            },
          ],
        },
      });
    if (path.endsWith(`/eway/${caseId}`))
      return reply({
        data: {
          ...common,
          bill_number: 'BILL_Original_123',
          invoice_reference: 'INVOICE_Original_Ref',
          vehicle_number: 'Original_Plate_123',
          valid_until: '2030-12-15T00:00:00Z',
          submitted_by: state.self
            ? 'controlled-reviewer'
            : 'original-submitter',
          decision_version: 1,
          current_decision_version: 1,
          applicability: 'REQUIRED',
          signedReadUrl: `https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/controlled-language.png?revision=${state.previewRevision}`,
          evidence_mime: 'image/png',
          evidence_size: png.length,
          expiresInSeconds: 300,
          events: [
            {
              note: 'Original_history_note',
              created_at: '2026-12-13T20:00:00.000Z',
            },
          ],
        },
      });
    return reply({}, 404);
  });
  return state;
}

test('rating decision translation preserves original comment, reason, confirmation and exact uncertain replay version/key', async ({
  page,
}) => {
  const state = await reviewFixture(page);
  state.loseFirst = true;
  await page.goto(`/review-desk/ratings/${caseId}`);
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Original_private_moderation_reason');
  await page.getByRole('checkbox').check();
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('textbox', { name: 'कारण', exact: true }),
  ).toHaveValue('Original_private_moderation_reason');
  await expect(page.getByRole('checkbox')).toBeChecked();
  await expect(
    page.getByText('Original_human_rating_comment', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Original_history_reason', { exact: false }),
  ).toBeVisible();
  expect(state.reads.length).toBe(reads);
  expect(state.attempts).toHaveLength(0);
  await page
    .getByRole('button', { name: 'निर्णय की पुष्टि करें', exact: true })
    .click();
  await expect(
    page.getByText('परिणाम अज्ञात है', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: 'कारण', exact: true }),
  ).toBeDisabled();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByText('ಫಲಿತಾಂಶ ತಿಳಿದಿಲ್ಲ', { exact: false }).first(),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(1);
  expect(state.reads.length).toBe(reads);
  await page
    .getByRole('button', { name: 'ಅದೇ ನಿಖರ ನಿರ್ಧಾರ ಮತ್ತೆ ಮಾಡಿ', exact: true })
    .click();
  await expect(
    page.getByRole('status').filter({ hasText: 'ನಿರ್ಧಾರ ದಾಖಲಾಗಿದೆ' }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(2);
  expect(state.attempts[0]).toEqual(state.attempts[1]);
  expect(state.attempts[0].key).toBeTruthy();
  expect(state.attempts[0].body).toEqual({
    status: 'HIDDEN',
    reason: 'Original_private_moderation_reason',
    expectedVersion: 7,
  });
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain('Original_private_moderation_reason');
});

test('party evidence translation preserves loaded private preview and sends only the explicitly chosen raw decision', async ({
  page,
}) => {
  const state = await reviewFixture(page);
  await page.goto(`/review-desk/eway/${caseId}`);
  await expect(
    page.getByRole('img', { name: 'Submitted document evidence' }),
  ).toBeVisible();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Original_private_review_reason');
  await page.getByRole('checkbox').check();
  const reads = state.reads.length,
    previews = state.previews;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('img', { name: 'दिए गए दस्तावेज़ का साक्ष्य' }),
  ).toBeVisible();
  await expect(
    page.getByText('सरकारी सत्यापन या बिल जारी करना नहीं', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText('BILL_Original_123', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('INVOICE_Original_Ref', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('checkbox')).toBeChecked();
  expect(state.reads.length).toBe(reads);
  expect(state.previews).toBe(previews);
  expect(state.attempts).toHaveLength(0);
  await page.getByLabel('निर्णय', { exact: true }).selectOption('REJECTED');
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('checkbox').check();
  await page
    .getByRole('button', { name: 'निर्णय की पुष्टि करें', exact: true })
    .click();
  await expect(
    page.getByRole('status').filter({ hasText: 'निर्णय दर्ज हुआ' }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(1);
  expect(state.attempts[0].body).toEqual({
    decision: 'REJECTED',
    note: 'Original_private_review_reason',
  });
});

test('renewed private-preview failure hides old evidence and shows translated recovery without a language-triggered retry', async ({
  page,
}) => {
  const state = await reviewFixture(page);
  await page.goto(`/review-desk/eway/${caseId}`);
  await expect(
    page.getByRole('img', { name: 'Submitted document evidence' }),
  ).toBeVisible();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Original_private_review_reason');
  await page.getByRole('checkbox').check();
  state.previewRevision++;
  state.failPreview = true;
  await page
    .getByRole('button', { name: 'Reload current record', exact: true })
    .click();
  await expect(
    page.getByText(
      'Private preview unavailable. Reload the current record before reviewing.',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByRole('img')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Confirm decision', exact: true }),
  ).toBeDisabled();
  const reads = state.reads.length,
    previews = state.previews;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByText('ಖಾಸಗಿ ಪೂರ್ವವೀಕ್ಷಣೆ ಲಭ್ಯವಿಲ್ಲ', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: 'ಕಾರಣ', exact: true }),
  ).toHaveValue('Original_private_review_reason');
  expect(state.reads.length).toBe(reads);
  expect(state.previews).toBe(previews);
  expect(state.attempts).toHaveLength(0);
});

test('a translated party evidence screen still blocks the submitting reviewer from deciding', async ({
  page,
}) => {
  const state = await reviewFixture(page);
  state.self = true;
  await page.goto(`/review-desk/eway/${caseId}`);
  await expect(
    page.getByRole('heading', { name: 'Party e-way evidence', exact: true }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await page
    .getByRole('textbox', { name: 'ಕಾರಣ', exact: true })
    .fill('Original_self_review_reason');
  await page.getByRole('checkbox').check();
  await expect(
    page.getByRole('button', { name: 'ನಿರ್ಧಾರ ದೃಢೀಕರಿಸಿ', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole('alert').filter({ hasText: 'ಈ ಸಾಕ್ಷ್ಯವನ್ನು ನೀವೇ ಸಲ್ಲಿಸಿದ್ದೀರಿ.' }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(0);
});

async function recordFixture(page: Page) {
  const state = {
    reads: [] as string[],
    writes: 0,
    fail: false,
    hold: undefined as Promise<void> | undefined,
  };
  await page.route('**/api/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname;
    const reply = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (request.method() !== 'GET') {
      state.writes++;
      return reply({}, 405);
    }
    state.reads.push(path + url.search);
    if (path.endsWith('/me'))
      return reply({
        data: {
          userId: 'controlled-admin',
          email: 'original@example.test',
          role: 'ADMIN',
        },
      });
    if (state.hold) await state.hold;
    if (state.fail)
      return reply(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Raw record English must stay hidden',
          },
        },
        404,
      );
    const record = {
      id: caseId,
      public_ref: 'Original_Ref_A',
      name: 'Original_Business_Name',
      status: 'ACTIVE',
      kind: 'FLEET_OWNER',
      created_at: '2026-12-13T20:00:00.000Z',
      original_field: 'Original_Source_Value',
    };
    if (path.endsWith('/lookup'))
      return reply({
        data: {
          type: url.searchParams.get('type'),
          record: { ...record, public_ref: url.searchParams.get('ref') },
          timeline: [
            {
              kind: 'Original_Event_Code',
              created_at: '2026-12-13T20:00:00.000Z',
            },
          ],
        },
      });
    if (path.endsWith(`/records/business/${caseId}`))
      return reply({
        data: {
          record,
          businesses: [
            {
              id: caseId,
              name: 'Linked_Business_Name',
              public_ref: 'BUS_REF_1',
              status: 'ACTIVE',
            },
          ],
          orders: [],
          consignments: [],
          trips: [],
          cases: [
            {
              id: caseId,
              kind: 'SUPPORT',
              title: 'Original_Case_Title',
              status: 'ORIGINAL_STATUS',
            },
          ],
          bank: [
            {
              id: 'zero-bank',
              payment_reference: 'Original_Zero_Payment',
              purpose: 'ORIGINAL_PURPOSE',
              status: 'PENDING',
              amount_minor: 0,
            },
            {
              id: 'large-bank',
              payment_reference: 'Original_Large_Payment',
              purpose: 'ORIGINAL_PURPOSE',
              status: 'PARTY_CONFIRMED',
              amount_minor: '65000000000000',
            },
          ],
          timeline: [
            {
              kind: 'Original_Event_Code',
              created_at: '2026-12-13T20:00:00.000Z',
            },
          ],
          bounded: true,
          settlementVerified: false,
        },
      });
    return reply({}, 404);
  });
  return state;
}

test('exact record lookup keeps input, in-flight search and raw type/link values across languages without duplicate searches', async ({
  page,
}) => {
  const state = await recordFixture(page);
  await page.goto('/lookup?type=trip&ref=TRIP_A_1');
  await expect(page.getByLabel('Exact reference or ID')).toHaveValue(
    'TRIP_A_1',
  );
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(page.getByLabel('सटीक संदर्भ या ID')).toHaveValue('TRIP_A_1');
  expect(state.reads.length).toBe(reads);
  let finish!: () => void;
  state.hold = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.getByRole('button', { name: 'खोजें', exact: true }).click();
  await expect.poll(() => state.reads.length).toBe(reads + 1);
  expect(
    new URL(state.reads.at(-1)!, 'http://controlled.test').searchParams.get(
      'type',
    ),
  ).toBe('trip');
  expect(
    new URL(state.reads.at(-1)!, 'http://controlled.test').searchParams.get(
      'ref',
    ),
  ).toBe('TRIP_A_1');
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByRole('button', { name: 'ಹುಡುಕಲಾಗುತ್ತಿದೆ…', exact: true }),
  ).toBeDisabled();
  expect(state.reads.length).toBe(reads + 1);
  finish();
  state.hold = undefined;
  await page.getByText('ತಾಂತ್ರಿಕ ದಾಖಲೆ ವಿವರಗಳು', { exact: true }).click();
  await expect(
    page.getByText('Original_Business_Name', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Original_Source_Value', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Original_Event_Code', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'ಸಂಬಂಧಿತ ಕಾರ್ಯಕ್ಷೇತ್ರ ತೆರೆಯಿರಿ' }),
  ).toHaveAttribute(
    'href',
    `/records/trip/${caseId}?returnTo=${encodeURIComponent('/lookup?type=trip&ref=TRIP_A_1')}`,
  );
  const completeReads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('en');
  await expect(
    page.getByText('Original_Business_Name', { exact: true }),
  ).toBeVisible();
  expect(state.reads.length).toBe(completeReads);
  await page
    .getByLabel('Record type', { exact: true })
    .selectOption('business');
  await expect(
    page.getByText('Original_Business_Name', { exact: true }),
  ).toHaveCount(0);
  state.fail = true;
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'NOT_FOUND',
  );
  await expect(page.getByRole('main').getByRole('alert')).not.toContainText(
    'Raw record English',
  );
  expect(state.writes).toBe(0);
});

test('a late lookup reply cannot replace a newer reference after input changes', async ({
  page,
}) => {
  const state = await recordFixture(page);
  await page.goto('/lookup');
  await page.getByLabel('Exact reference or ID').fill('OLD_REF');
  let finish!: () => void;
  state.hold = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect
    .poll(() => state.reads.filter((x) => x.includes('/lookup?')).length)
    .toBe(1);
  await page.getByLabel('Exact reference or ID').fill('NEW_REF');
  state.hold = undefined;
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByText('NEW_REF', { exact: true })).toBeVisible();
  const oldResponse = page.waitForResponse((response) =>
    response.url().includes('ref=OLD_REF'),
  );
  finish();
  await oldResponse;
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await expect(page.getByText('NEW_REF', { exact: true })).toBeVisible();
  await expect(page.getByText('OLD_REF', { exact: true })).toHaveCount(0);
  expect(state.reads.filter((x) => x.includes('/lookup?'))).toHaveLength(2);
  expect(state.writes).toBe(0);
});

test('linked record context translates presentation while preserving source refs, bank paise and non-settlement warning', async ({
  page,
}) => {
  const state = await recordFixture(page);
  await page.goto(`/records/business/${caseId}`);
  await expect(
    page.getByRole('heading', { name: 'Original_Ref_A' }),
  ).toBeVisible();
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByText('Original_Business_Name', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Linked_Business_Name' }),
  ).toHaveAttribute('href', `/records/business/${caseId}`);
  await expect(
    page.getByRole('link', { name: 'Original_Case_Title' }),
  ).toHaveAttribute('href', `/cases/SUPPORT/${caseId}`);
  await expect(
    page.getByText('स्वतंत्र रूप से सत्यापित निपटान नहीं है', { exact: false }),
  ).toBeVisible();
  await expect(
    page.locator('article').filter({ hasText: 'Original_Zero_Payment' }),
  ).toContainText('0 पैसे');
  await expect(
    page.locator('article').filter({ hasText: 'Original_Large_Payment' }),
  ).toContainText('65000000000000 पैसे');
  await page.getByText('रिकॉर्ड का तकनीकी विवरण', { exact: true }).click();
  await expect(
    page.getByText('तकनीकी फ़ील्ड: original_field', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('स्थिति कोड: ORIGINAL_STATUS', { exact: true }),
  ).toBeVisible();
  expect(state.reads.length).toBe(reads);
  state.fail = true;
  await page
    .getByRole('button', { name: 'रिकॉर्ड फिर से लाएँ', exact: true })
    .click();
  const alert = page.getByRole('main').getByRole('alert');
  await expect(alert).toContainText('NOT_FOUND');
  await expect(alert).not.toContainText('Raw record English');
  await expect(
    page.getByRole('link', { name: 'Linked_Business_Name' }),
  ).toHaveCount(0);
  const failedReads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(alert).toContainText('ದಾಖಲೆ ಲಭ್ಯವಿಲ್ಲ');
  expect(state.reads.length).toBe(failedReads);
  expect(state.writes).toBe(0);
});

async function accessFixture(page: Page) {
  const state = {
    reads: [] as string[],
    attempts: [] as {
      key: string | undefined;
      body: Record<string, unknown>;
    }[],
    loseFirstReply: false,
    failAudit: false,
  };
  await page.route('**/api/**', (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname;
    const reply = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (request.method() !== 'GET') {
      if (!path.endsWith('/staff')) return reply({}, 405);
      state.attempts.push({
        key: request.headers()['idempotency-key'],
        body: request.postDataJSON(),
      });
      if (state.loseFirstReply && state.attempts.length === 1)
        return route.abort('failed');
      return reply({ data: { replayed: state.attempts.length > 1 } });
    }
    state.reads.push(path + url.search);
    if (path.endsWith('/me'))
      return reply({
        data: {
          userId: 'controlled-super-admin',
          email: 'lakshaygoyal5280@gmail.com',
          role: 'SUPER_ADMIN',
        },
      });
    if (path.endsWith('/staff'))
      return reply({
        data: url.searchParams.has('email')
          ? { user_id: 'original-rohan-id', email: '007rohanprasad@gmail.com' }
          : [
              {
                user_id: 'original-rohan-id',
                email: '007rohanprasad@gmail.com',
                staff_role: 'ADMIN',
                is_active: true,
              },
              {
                user_id: null,
                email: 'niyazumra3@gmail.com',
                staff_role: 'ADMIN',
                is_active: false,
              },
            ],
      });
    if (path.endsWith('/audit'))
      return state.failAudit
        ? reply(
            {
              error: {
                code: 'AUDIT_UNAVAILABLE',
                message: 'Raw audit server text',
              },
            },
            503,
          )
        : reply({
            data: [
              {
                id: 'original-event',
                actor_user_id: 'Original_Actor_ID',
                action: 'STAFF_ACCESS_CHANGE',
                target_kind: 'STAFF',
                target_id: 'Original_Target_ID',
                reason: 'Original_human_reason',
                request_id: 'Original_Request_ID',
                created_at: '2026-12-13T20:00:00.000Z',
              },
            ],
            nextOffset: 100,
          });
    return reply({}, 404);
  });
  return state;
}

test('translated staff access preserves confirmation/draft and retries an uncertain change with the exact original body/key', async ({
  page,
}) => {
  const state = await accessFixture(page);
  state.loseFirstReply = true;
  await page.goto('/staff');
  await page.getByLabel('Exact account email').fill('007rohanprasad@gmail.com');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await page.getByLabel('Access active', { exact: true }).uncheck();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Private_original_access_reason');
  await page.getByRole('checkbox', { name: /I confirm revoking/ }).check();
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(page.getByLabel('खाते का सटीक ईमेल')).toHaveValue(
    '007rohanprasad@gmail.com',
  );
  await expect(page.getByLabel('कारण', { exact: true })).toHaveValue(
    'Private_original_access_reason',
  );
  await expect(
    page.getByRole('checkbox', { name: /007rohanprasad@gmail.com/ }),
  ).toBeChecked();
  await expect(
    page.getByText('तय भूमिका: एडमिन', { exact: true }),
  ).toBeVisible();
  expect(state.reads.length).toBe(reads);
  expect(state.attempts).toHaveLength(0);
  await page
    .getByRole('button', { name: 'कर्मचारी पहुँच सहेजें', exact: true })
    .click();
  await expect(
    page.getByText('पहुँच बदलाव का परिणाम अज्ञात है', { exact: false }),
  ).toBeVisible();
  await expect(page.getByLabel('कारण', { exact: true })).toBeDisabled();
  const failedReads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByText('ಪ್ರವೇಶ ಬದಲಾವಣೆಯ ಫಲಿತಾಂಶ ತಿಳಿದಿಲ್ಲ', { exact: false }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(1);
  expect(state.reads.length).toBe(failedReads);
  await page
    .getByRole('button', { name: 'ಅದೇ ಪ್ರವೇಶ ಬದಲಾವಣೆಯನ್ನು ಮತ್ತೆ ಮಾಡಿ', exact: true })
    .click();
  await expect(
    page.getByRole('status').filter({ hasText: 'ಸಿಬ್ಬಂದಿ ಪ್ರವೇಶ ಹಿಂಪಡೆಯಲಾಗಿದೆ' }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(2);
  expect(state.attempts[0]).toEqual(state.attempts[1]);
  expect(state.attempts[0].key).toBeTruthy();
  expect(state.attempts[0].body).toEqual({
    userId: 'original-rohan-id',
    role: 'ADMIN',
    active: false,
    reason: 'Private_original_access_reason',
  });
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain('Private_original_access_reason');
});

test('translated access guard still rejects a non-roster email without lookup or mutation', async ({
  page,
}) => {
  const state = await accessFixture(page);
  await page.goto('/staff');
  await expect(
    page.getByRole('heading', { name: 'Current staff' }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  const reads = state.reads.length;
  await page.getByLabel('ಖಾತೆಯ ನಿಖರ ಇಮೇಲ್').fill('outsider@example.test');
  await page.getByRole('button', { name: 'ಹುಡುಕಿ', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'ಅನುಮೋದಿತ ನಾಲ್ಕು',
  );
  expect(state.reads.length).toBe(reads);
  expect(state.attempts).toHaveLength(0);
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'केवल चार स्वीकृत',
  );
  expect(state.reads.length).toBe(reads);
  await expect(page.getByLabel('खाते का सटीक ईमेल')).toHaveValue(
    'outsider@example.test',
  );
});

test('translated audit preserves raw event/reason/request records, pagination and failure scope', async ({
  page,
}) => {
  const state = await accessFixture(page);
  await page.goto('/audit?offset=50');
  await expect(
    page.getByText('Original_human_reason', { exact: true }),
  ).toBeVisible();
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'कर्मचारी ऑडिट' }),
  ).toBeVisible();
  await expect(
    page.getByText('STAFF_ACCESS_CHANGE', { exact: true }).first(),
  ).toBeVisible();
  await page.locator('summary').click();
  await expect(
    page.getByText('Original_Request_ID', { exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/offset=50/);
  expect(state.reads.length).toBe(reads);
  state.failAudit = true;
  await page.getByRole('button', { name: 'अगला', exact: true }).click();
  await expect.poll(() => state.reads.at(-1)).toContain('offset=100');
  const alert = page.getByRole('main').getByRole('alert');
  await expect(alert).toContainText('AUDIT_UNAVAILABLE');
  await expect(alert).not.toContainText('Raw audit server text');
  await expect(
    page.getByText('Original_human_reason', { exact: true }),
  ).toHaveCount(0);
  const failedReads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(alert).toContainText('ಸಿಬ್ಬಂದಿ ಆಡಿಟ್ ಲಭ್ಯವಿಲ್ಲ');
  expect(state.reads.length).toBe(failedReads);
  state.failAudit = false;
  await page
    .getByRole('button', { name: 'ಸರದಿಯನ್ನು ಮತ್ತೆ ಪಡೆಯಿರಿ', exact: true })
    .click();
  await expect(
    page.getByText('Original_human_reason', { exact: true }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(0);
});

async function caseFixture(page: Page) {
  const state = {
    reads: [] as string[],
    attempts: [] as {
      key: string | undefined;
      body: Record<string, unknown>;
    }[],
    failQueue: false,
    loseFirstReply: false,
  };
  await page.route('**/api/**', (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname;
    const reply = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (request.method() !== 'GET') {
      if (!path.endsWith('/triage')) return reply({}, 405);
      state.attempts.push({
        key: request.headers()['idempotency-key'],
        body: request.postDataJSON(),
      });
      if (state.loseFirstReply && state.attempts.length === 1)
        return route.abort('failed');
      return reply({ data: { replayed: state.attempts.length > 1 } });
    }
    state.reads.push(path + url.search);
    if (path.endsWith('/me'))
      return reply({
        data: {
          userId: 'controlled-admin',
          email: 'original@example.test',
          role: 'ADMIN',
        },
      });
    if (path.endsWith('/assignees'))
      return reply({
        data: [
          { user_id: 'original-staff-id', display_name: 'Original_Staff_Name' },
        ],
      });
    const row = {
      id: caseId,
      kind: 'SUPPORT',
      title: 'Original_case_title',
      status: 'OPEN',
      category: 'original_category',
      description: 'Original_customer_description',
      created_at: '2026-12-13T20:00:00.000Z',
      business_id: caseId,
      business_ref: 'BUS_A_1',
      assigned_to: null,
      assignedTo: null,
      internalState: 'OPEN',
      notes: [
        {
          id: 'original-note',
          body: 'Original_human_note',
          created_by: 'original_author',
          created_at: '2026-12-13T20:00:00.000Z',
        },
      ],
    };
    if (path.endsWith('/cases'))
      return state.failQueue
        ? reply(
            {
              error: {
                code: 'QUEUE_UNAVAILABLE',
                message: 'Raw server error must stay hidden',
              },
            },
            503,
          )
        : reply({ data: [row], nextOffset: 50 });
    if (path.endsWith(`/cases/SUPPORT/${caseId}`)) return reply({ data: row });
    return reply({}, 404);
  });
  return state;
}

test('case queue localizes filters without changing source titles, links, scope or machine values', async ({
  page,
}) => {
  const state = await caseFixture(page);
  await page.goto('/cases?kind=SUPPORT&status=OPEN&offset=25');
  await expect(
    page.getByRole('link', { name: 'Original_case_title' }),
  ).toHaveAttribute('href', `/cases/SUPPORT/${caseId}`);
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'मामलों की कतार' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Original_case_title' }),
  ).toHaveAttribute('href', `/cases/SUPPORT/${caseId}`);
  await expect(page.getByLabel('स्थिति', { exact: true })).toHaveValue('OPEN');
  await expect(
    page
      .getByRole('combobox', { name: 'स्थिति', exact: true })
      .getByRole('option', { name: 'खुला', exact: true }),
  ).toHaveAttribute('value', 'OPEN');
  await expect(
    page
      .getByRole('combobox', { name: 'स्थिति', exact: true })
      .getByRole('option', { name: 'आंतरिक रूप से बंद', exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText('BUS_A_1', { exact: true })).toBeVisible();
  expect(state.reads.length).toBe(reads);
  await page.getByLabel('प्रकार', { exact: true }).selectOption('INCIDENT');
  await expect.poll(() => state.reads.at(-1)).toContain('kind=INCIDENT');
  await expect(page).toHaveURL(/\/cases\?kind=INCIDENT&status=OPEN$/);
  expect(
    new URL(state.reads.at(-1)!, 'http://controlled.test').searchParams.get(
      'offset',
    ),
  ).toBe('0');
  await page.getByLabel('समय अवधि', { exact: true }).selectOption('48');
  await expect.poll(() => state.reads.at(-1)).toContain('olderThanHours=48');
  state.failQueue = true;
  await page.getByLabel('व्यवसाय ID', { exact: true }).fill(caseId);
  const alert = page.getByRole('main').getByRole('alert');
  await expect(alert).toContainText('QUEUE_UNAVAILABLE');
  await expect(alert).not.toContainText('Raw server error');
  await expect(
    page.getByRole('link', { name: 'Original_case_title' }),
  ).toHaveCount(0);
  const failedReads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(alert).toContainText('ಪ್ರಕರಣಗಳ ಸರದಿ ಲಭ್ಯವಿಲ್ಲ');
  expect(state.reads.length).toBe(failedReads);
  expect(state.attempts).toHaveLength(0);
});

test('translated case triage keeps exact drafts and uncertain replay body/key across language switches', async ({
  page,
}) => {
  const state = await caseFixture(page);
  state.loseFirstReply = true;
  await page.goto(`/cases/SUPPORT/${caseId}`);
  await page
    .getByLabel('Internal note', { exact: true })
    .fill('Private_original_note');
  await page.getByLabel('Reason for this change').fill('Original_reason');
  await page
    .getByLabel('Assign to active staff')
    .selectOption('original-staff-id');
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('textbox', { name: 'आंतरिक नोट', exact: true }),
  ).toHaveValue('Private_original_note');
  await expect(page.getByLabel('इस बदलाव का कारण')).toHaveValue(
    'Original_reason',
  );
  await expect(page.getByLabel('सक्रिय कर्मचारी को आवंटित करें')).toHaveValue(
    'original-staff-id',
  );
  await expect(
    page.getByText('Original_customer_description', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Original_human_note', { exact: true }),
  ).toBeVisible();
  expect(state.reads.length).toBe(reads);
  expect(state.attempts).toHaveLength(0);
  await page.getByRole('button', { name: 'नोट जोड़ें', exact: true }).click();
  await expect(
    page.getByText('पिछले बदलाव का परिणाम अज्ञात है', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: 'आंतरिक नोट', exact: true }),
  ).toBeDisabled();
  const failedReads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByText('ಹಿಂದಿನ ಬದಲಾವಣೆಯ ಫಲಿತಾಂಶ ತಿಳಿದಿಲ್ಲ', { exact: false }),
  ).toBeVisible();
  expect(state.reads.length).toBe(failedReads);
  expect(state.attempts).toHaveLength(1);
  await page.getByRole('button', { name: 'ಟಿಪ್ಪಣಿ ಸೇರಿಸಿ', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'ಆಂತರಿಕ ಟಿಪ್ಪಣಿ ಸೇರಿಸಲಾಗಿದೆ' }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(2);
  expect(state.attempts[0]).toEqual(state.attempts[1]);
  expect(state.attempts[0].key).toBeTruthy();
  expect(state.attempts[0].body).toEqual({
    action: 'NOTE',
    body: 'Private_original_note',
    reason: 'Original_reason',
  });
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain('Private_original_note');
  const completedReads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('en');
  await expect(
    page.getByRole('status').filter({ hasText: 'Internal note added' }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(2);
  expect(state.reads.length).toBe(completedReads);
});

test('translated internal state and assignment retain raw protocol values and customer-outcome warning', async ({
  page,
}) => {
  const state = await caseFixture(page);
  await page.goto(`/cases/SUPPORT/${caseId}`);
  await expect(
    page.getByLabel('Internal work state', { exact: true }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await page
    .getByLabel('ಆಂತರಿಕ ಕೆಲಸದ ಸ್ಥಿತಿ', { exact: true })
    .selectOption('CLOSED_INTERNAL');
  await page.getByLabel('ಈ ಬದಲಾವಣೆಗೆ ಕಾರಣ').fill('Original_state_reason');
  await expect(
    page.getByText('ಬ್ಯಾಂಕ್ ಜಮೆ ದೃಢವಾಗುವುದಿಲ್ಲ', { exact: false }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'ಆಂತರಿಕ ಸ್ಥಿತಿ ಉಳಿಸಿ', exact: true })
    .click();
  await expect(
    page.getByRole('status').filter({ hasText: 'ಗ್ರಾಹಕರ ಫಲಿತಾಂಶ ಬದಲಾಗಿಲ್ಲ' }),
  ).toBeVisible();
  expect(state.attempts[0].body).toEqual({
    action: 'STATE',
    state: 'CLOSED_INTERNAL',
    reason: 'Original_state_reason',
  });
  await page.getByLabel('ಸಕ್ರಿಯ ಸಿಬ್ಬಂದಿಗೆ ನಿಯೋಜಿಸಿ').selectOption('original-staff-id');
  await page.getByLabel('ಈ ಬದಲಾವಣೆಗೆ ಕಾರಣ').fill('Original_assign_reason');
  await page.getByRole('button', { name: 'ನಿಯೋಜನೆ ಉಳಿಸಿ', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'ನಿಯೋಜನೆ ಉಳಿಸಲಾಗಿದೆ' }),
  ).toBeVisible();
  expect(state.attempts[1].body).toEqual({
    action: 'ASSIGN',
    assignedTo: 'original-staff-id',
    reason: 'Original_assign_reason',
  });
  expect(state.attempts[0].key).not.toBe(state.attempts[1].key);
});

async function queueFixture(page: Page) {
  const state = { reads: [] as string[], writes: 0, fail: false };
  await page.route('**/api/**', (route) => {
    const request = route.request(),
      url = new URL(request.url());
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });
    if (request.method() !== 'GET') {
      state.writes++;
      return reply({}, 405);
    }
    if (url.pathname.endsWith('/me'))
      return reply({
        data: {
          userId: 'controlled-admin',
          email: 'original@example.test',
          role: 'SUPER_ADMIN',
        },
      });
    state.reads.push(url.pathname + url.search);
    if (state.fail)
      return reply(
        {
          error: {
            code: 'PROVIDER_UNAVAILABLE',
            message:
              'Raw English error must not override the selected language',
          },
        },
        503,
      );
    const common = { id: caseId, created_at: '2026-12-13T20:00:00.000Z' };
    if (url.pathname.endsWith('/records'))
      return reply({
        data: [
          {
            ...common,
            public_ref: 'BUS_A_01',
            label: 'A_B_Transport',
            status: 'ACTIVE',
          },
        ],
        nextOffset: 50,
      });
    if (url.pathname.endsWith('/operations'))
      return reply({
        data: [
          {
            ...common,
            related_resource_type: 'ORDER',
            related_resource_id: caseId,
            last_error_code: 'PROVIDER_DOWN_CODE',
            status: 'FAILED',
            attempts: 2,
          },
        ],
        nextOffset: null,
      });
    if (url.pathname.endsWith('/eway'))
      return reply({
        data: [
          {
            ...common,
            consignment_ref: 'CON_A_01',
            business_name: 'Seller_Name_1',
            bill_number: 'BILL_12345',
            status: 'PARTY_SUPPLIED',
            valid_until: '2026-12-15T20:00:00.000Z',
            current_decision: true,
          },
        ],
        nextOffset: null,
      });
    if (url.pathname.endsWith('/ratings'))
      return reply({
        data: [
          {
            ...common,
            consignment_ref: 'CON_A_01',
            reviewer_name: 'Seller_Name_1',
            subject_name: 'Buyer_Name_2',
            comment: 'Original_review_text_Must_stay',
            status: 'PUBLISHED',
            overall: 4,
            version: 1,
          },
        ],
        nextOffset: null,
      });
    return reply({}, 404);
  });
  return state;
}

test('localized record filters preserve protocol values, query/offset and original underscore-bearing identities', async ({
  page,
}) => {
  const state = await queueFixture(page);
  await page.goto('/records?type=business&q=A_B&offset=25');
  await expect(page.getByRole('heading', { name: 'BUS_A_01' })).toBeVisible();
  await expect(page.getByText('A_B_Transport', { exact: true })).toBeVisible();
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByRole('heading', { name: 'ಕಾರ್ಯಾಚರಣೆಯ ದಾಖಲೆಗಳು' }),
  ).toBeVisible();
  await expect(page.getByLabel('ಉಲ್ಲೇಖ ಅಥವಾ ವ್ಯವಹಾರದ ಹೆಸರು')).toHaveValue('A_B');
  await expect(page.getByLabel('ದಾಖಲೆಯ ಪ್ರಕಾರ')).toHaveValue('business');
  expect(new URL(page.url()).searchParams.get('offset')).toBe('25');
  expect(state.reads.length).toBe(reads);
  await page.getByLabel('ದಾಖಲೆಯ ಪ್ರಕಾರ').selectOption('trip');
  await expect
    .poll(() => new URL(page.url()).searchParams.get('type'))
    .toBe('trip');
  await expect.poll(() => state.reads.length).toBe(reads + 1);
  const request = new URL(state.reads.at(-1)!, 'http://controlled.test');
  expect(request.searchParams.get('type')).toBe('trip');
  expect(request.searchParams.get('q')).toBe('A_B');
  expect(request.searchParams.get('offset')).toBe('0');
  expect(state.writes).toBe(0);
});

test('localized work filters send raw JOBS/OUTBOX and status codes while failures hide previous rows', async ({
  page,
}) => {
  const state = await queueFixture(page);
  await page.goto('/operations');
  await expect(
    page.getByText('PROVIDER_DOWN_CODE', { exact: true }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await page.getByLabel('कार्य का प्रकार').selectOption('OUTBOX');
  await expect
    .poll(() =>
      new URL(state.reads.at(-1)!, 'http://controlled.test').searchParams.get(
        'type',
      ),
    )
    .toBe('OUTBOX');
  await page.getByLabel('स्थिति', { exact: true }).selectOption('PENDING');
  await expect
    .poll(() =>
      new URL(state.reads.at(-1)!, 'http://controlled.test').searchParams.get(
        'status',
      ),
    )
    .toBe('PENDING');
  await expect(
    page.getByText('PROVIDER_DOWN_CODE', { exact: true }),
  ).toBeVisible();
  state.fail = true;
  await page
    .getByRole('button', { name: 'सूची फिर से लोड करें', exact: true })
    .click();
  const alert = page.getByRole('main').getByRole('alert');
  await expect(alert).toContainText('PROVIDER_UNAVAILABLE');
  await expect(alert).toContainText('पिछले दायरे के परिणाम छिपाए गए हैं');
  await expect(alert).not.toContainText('Raw English error');
  await expect(
    page.getByText('PROVIDER_DOWN_CODE', { exact: true }),
  ).toHaveCount(0);
  expect(state.writes).toBe(0);
});

test('review landing and party e-way queue retain manual-only provenance and original names/bill references', async ({
  page,
}) => {
  const state = await queueFixture(page);
  await page.goto('/review-desk');
  await expect(
    page.getByRole('heading', { name: 'Review Desk', exact: true }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await page
    .getByRole('link', { name: 'ಪಕ್ಷದ ಇ-ವೇ ಸಾಕ್ಷ್ಯ ಪರಿಶೀಲನೆ', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'ಪಕ್ಷದ ಇ-ವೇ ಸಾಕ್ಷ್ಯ ಪರಿಶೀಲನೆ' }),
  ).toBeVisible();
  await expect(page.getByText('Seller_Name_1', { exact: true })).toBeVisible();
  await expect(page.getByText('BILL_12345', { exact: true })).toBeVisible();
  await expect(
    page.getByText('VT ಸರ್ಕಾರಿ ಬಿಲ್‌ಗಳನ್ನು ನೀಡುವುದಿಲ್ಲ', { exact: false }),
  ).toBeVisible();
  expect(
    new URL(state.reads.at(-1)!, 'http://controlled.test').searchParams.get(
      'status',
    ),
  ).toBe('NEEDS_REVIEW');
  expect(state.writes).toBe(0);
});

test('rating queue translates controls while preserving original review text and counterpart names', async ({
  page,
}) => {
  const state = await queueFixture(page);
  await page.goto('/review-desk/ratings');
  await expect(
    page.getByText('Original_review_text_Must_stay', { exact: true }),
  ).toBeVisible();
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'रेटिंग मॉडरेशन' }),
  ).toBeVisible();
  await expect(
    page.getByText('Original_review_text_Must_stay', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Buyer_Name_2', { exact: true })).toBeVisible();
  expect(state.reads.length).toBe(reads);
  await page.getByLabel('स्थिति', { exact: true }).selectOption('HIDDEN');
  await expect
    .poll(() =>
      new URL(state.reads.at(-1)!, 'http://controlled.test').searchParams.get(
        'status',
      ),
    )
    .toBe('HIDDEN');
  expect(state.writes).toBe(0);
});
async function shellFixture(
  page: Page,
  role: 'ADMIN' | 'SUPER_ADMIN' = 'SUPER_ADMIN',
) {
  const state = {
    me: 0,
    overview: 0,
    staff: 0,
    signOut: 0,
    cases: 0,
    mutations: 0,
    failMe: false,
  };
  await page.route('**/api/**', (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });
    if (path === '/api/auth/sign-out') {
      state.signOut++;
      return reply({ success: false }, 503);
    }
    if (request.method() !== 'GET') {
      state.mutations++;
      return reply({}, 405);
    }
    if (path.endsWith('/me')) {
      state.me++;
      return state.failMe
        ? reply({ error: { code: 'UNAVAILABLE' } }, 503)
        : reply({
            data: {
              userId: 'controlled-admin',
              email: 'original@example.test',
              role,
            },
          });
    }
    if (path.endsWith('/staff')) {
      state.staff++;
      return reply({ data: [] });
    }
    if (path.endsWith('/overview')) {
      state.overview++;
      return reply({
        data: {
          checkedAt: new Date().toISOString(),
          worker: { stale: false, lastCompletedAt: new Date().toISOString() },
          jobs: { pending: 0, failed: 0 },
          outbox: { pending: 0, dead_lettered: 0 },
          cases: { support_open: 0, dispute_open: 0, incident_open: 0 },
        },
      });
    }
    if (path.endsWith('/assignees')) return reply({ data: [] });
    if (path.endsWith(`/cases/SUPPORT/${caseId}`)) {
      state.cases++;
      return reply({
        data: {
          kind: 'SUPPORT',
          id: caseId,
          title: 'Original customer statement',
          status: 'OPEN',
          category: 'general',
          description: 'Original unmodified business text',
          created_at: new Date().toISOString(),
          business_id: '22222222-2222-4222-8222-222222222222',
          business_ref: 'ORIGINAL-BUSINESS',
          assignedTo: null,
          notes: [],
        },
      });
    }
    return reply({}, 404);
  });
  return state;
}

test('localized navigation preserves ADMIN restrictions and cannot read super-admin staff data', async ({
  page,
}) => {
  const state = await shellFixture(page, 'ADMIN');
  await page.goto('/dashboard');
  await expect(
    page.getByRole('heading', { name: 'Platform overview' }),
  ).toBeVisible();
  const reads = state.me;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  const nav = page.getByRole('navigation', { name: 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ನ್ಯಾವಿಗೇಶನ್' });
  await expect(nav.getByRole('link', { name: 'ದಾಖಲೆಗಳು' })).toHaveAttribute(
    'href',
    '/records',
  );
  await expect(nav.getByRole('link', { name: 'ಆಡಿಟ್' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'ಸಿಬ್ಬಂದಿ' })).toHaveCount(0);
  expect(state.me).toBe(reads);
  await page.goto('/staff');
  await expect(
    page.getByRole('heading', { name: 'ಮುಖ್ಯ ನಿರ್ವಾಹಕ ಪ್ರವೇಶ ಅಗತ್ಯವಿದೆ' }),
  ).toBeVisible();
  expect(state.staff).toBe(0);
});

test('switching language in an uncertain logout keeps private content hidden without automatic revocation replay', async ({
  page,
}) => {
  const state = await shellFixture(page);
  await page.goto('/dashboard');
  await expect(
    page.getByRole('heading', { name: 'Platform overview' }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await page.getByRole('button', { name: 'ಸೈನ್ ಔಟ್ ಮಾಡಿ', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'ಈ ಸಾಧನದಲ್ಲಿ ನಿರ್ವಾಹಕ ಸೆಷನ್ ಮುಚ್ಚಲಾಗಿದೆ' }),
  ).toBeVisible();
  await expect(
    page.getByText('original@example.test', { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'ಸೈನ್ ಔಟ್ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' }),
  ).toBeVisible();
  const reads = state.me;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', {
      name: 'एडमिन सत्र इस डिवाइस पर बंद कर दिया गया है',
    }),
  ).toBeVisible();
  expect(state.signOut).toBe(1);
  expect(state.me).toBe(reads);
  await page.getByRole('button', { name: 'साइन आउट फिर से करें' }).click();
  await expect.poll(() => state.signOut).toBe(2);
});

test('localized staff error retries only on explicit action', async ({
  page,
}) => {
  const state = await shellFixture(page);
  state.failMe = true;
  await page.goto('/dashboard');
  await expect(
    page.getByText(
      'The staff service is unavailable. Private content is hidden.',
      { exact: true },
    ),
  ).toBeVisible();
  const reads = state.me;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByText('ಸಿಬ್ಬಂದಿ ಸೇವೆ ಲಭ್ಯವಿಲ್ಲ. ಖಾಸಗಿ ವಿಷಯವನ್ನು ಮರೆಮಾಡಲಾಗಿದೆ.', {
      exact: true,
    }),
  ).toBeVisible();
  expect(state.me).toBe(reads);
  state.failMe = false;
  await page.getByRole('button', { name: 'ಸಿಬ್ಬಂದಿ ಪ್ರವೇಶ ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ' }).click();
  await expect(
    page.getByRole('heading', { name: 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಅವಲೋಕನ' }),
  ).toBeVisible();
  expect(state.me).toBe(reads + 1);
});

test('shell language switching preserves an untouched case note draft and never submits or refetches it', async ({
  page,
}) => {
  const state = await shellFixture(page);
  await page.goto(`/cases/SUPPORT/${caseId}`);
  await page
    .getByLabel('Internal note', { exact: true })
    .fill('Original draft: do not translate or submit');
  const reads = { me: state.me, cases: state.cases };
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('textbox', { name: 'आंतरिक नोट', exact: true }),
  ).toHaveValue('Original draft: do not translate or submit');
  await expect(
    page.getByRole('navigation', { name: 'प्लेटफ़ॉर्म नेविगेशन' }),
  ).toBeVisible();
  expect({ me: state.me, cases: state.cases }).toEqual(reads);
  expect(state.mutations).toBe(0);
  await expect(
    page.getByText('Original unmodified business text', { exact: true }),
  ).toBeVisible();
});

test('localized overview switches without refetching identity or work and preserves links/counts on a small screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  let identityReads = 0,
    overviewReads = 0;
  await page.route('**/api/v1/platform/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/me')) {
      identityReads++;
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            userId: 'controlled-admin',
            email: 'original@example.test',
            role: 'SUPER_ADMIN',
          },
        }),
      });
    }
    if (path.endsWith('/overview')) {
      overviewReads++;
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            checkedAt: new Date().toISOString(),
            worker: { stale: true, lastCompletedAt: null },
            jobs: { pending: 1234, failed: 2 },
            outbox: { pending: 3, dead_lettered: 4 },
            cases: { support_open: 1, dispute_open: 2, incident_open: 3 },
          },
        }),
      });
    }
    return route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: '{}',
    });
  });
  await page.goto('/dashboard');
  await expect(
    page.getByRole('heading', { name: 'Platform overview' }),
  ).toBeVisible();
  await expect(page.getByText('1,234', { exact: true })).toBeVisible();
  const reads = { identityReads, overviewReads };
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'प्लेटफ़ॉर्म का अवलोकन' }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByRole('heading', { name: 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಅವಲೋಕನ' }),
  ).toBeVisible();
  await expect(page.getByText('ಹಳೆಯದು', { exact: true })).toBeVisible();
  expect(
    await page
      .locator('body')
      .evaluate(
        (element) =>
          element.scrollWidth <= document.documentElement.clientWidth + 1,
      ),
  ).toBe(true);
  await expect(
    page.getByRole('link', { name: 'ಬಾಕಿ ಪರಿಶೀಲನೆಗಳನ್ನು ತೆರೆಯಿರಿ' }),
  ).toHaveAttribute('href', '/review-desk');
  await expect(
    page.getByText('original@example.test', { exact: true }),
  ).toBeVisible();
  expect({ identityReads, overviewReads }).toEqual(reads);
  await expect(
    page
      .getByRole('heading', { name: 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಅವಲೋಕನ' })
      .locator('..')
      .locator('..'),
  ).toHaveAttribute('lang', 'kn-IN');
  await page.getByRole('button', { name: 'ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ', exact: true }).click();
  await expect.poll(() => overviewReads).toBe(reads.overviewReads + 1);
  expect(identityReads).toBe(reads.identityReads);
});

async function controlledChallenge(page: Page) {
  await page.route('https://challenges.cloudflare.com/turnstile/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: "window.turnstile={render:(_target,options)=>options.callback('controlled-token'),reset:()=>{}};",
    }),
  );
}

test('switching all three languages preserves email/OTP drafts and never sends another code', async ({
  page,
}) => {
  await controlledChallenge(page);
  let sends = 0;
  await page.route('**/api/auth/email-otp/send-verification-otp', (route) => {
    sends++;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"success":true}',
    });
  });
  await page.goto('/login');
  const selector = page.getByTestId('vt-language-selector');
  await page.getByLabel('Email', { exact: true }).fill('approved@example.test');
  await selector.selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'वापसी पर स्वागत है' }),
  ).toBeVisible();
  await expect(page.locator('input[type=email]')).toHaveValue(
    'approved@example.test',
  );
  await selector.selectOption('kn');
  await expect(page.getByRole('heading', { name: 'ಮತ್ತೆ ಸ್ವಾಗತ' })).toBeVisible();
  expect(sends).toBe(0);
  await page.getByRole('button', { name: 'ಕೋಡ್ ಕಳುಹಿಸಿ', exact: true }).click();
  await page.locator('input[autocomplete=one-time-code]').fill('654321');
  await selector.selectOption('en');
  await expect(page.getByLabel('Verification code')).toHaveValue('654321');
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(
    'approved@example.test',
  );
  expect(sends).toBe(1);
  await page.reload();
  await expect(page.getByLabel('Verification code')).toHaveValue('');
  await expect(selector).toHaveValue('en');
  expect(sends).toBe(1);
});

test('saved Kannada restores after reload with matching document locale and unchanged original email', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('vt_language', 'kn');
    sessionStorage.setItem('vt:admin:pending-email', 'original@example.test');
  });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'ಮತ್ತೆ ಸ್ವಾಗತ' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'kn-IN');
  await expect(page.locator('input[type=email]')).toHaveValue(
    'original@example.test',
  );
  await expect(page.locator('input[autocomplete=one-time-code]')).toBeVisible();
});

test('actual local roster denial remains enforced and is localized with a stable diagnostic code', async ({
  page,
}) => {
  await controlledChallenge(page);
  await page.goto('/login');
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await page.locator('input[type=email]').fill('outsider@example.test');
  await page.getByRole('button', { name: 'कोड भेजें', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'ADMIN_EMAIL_NOT_APPROVED',
  );
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'स्वीकृत नहीं है',
  );
  await expect(page.locator('input[autocomplete=one-time-code]')).toHaveCount(
    0,
  );
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'ಅನುಮತಿ ಇಲ್ಲ',
  );
  await expect(page.locator('input[type=email]')).toHaveValue(
    'outsider@example.test',
  );
});

test('unavailable locale storage keeps the selected text and exposes a localized retry without auth requests', async ({
  page,
}) => {
  let authCalls = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/auth/')) authCalls++;
  });
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'vt_language')
        throw new Error('Controlled preference write failure');
      return original.call(this, key, value);
    };
  });
  await page.goto('/login');
  await page
    .getByLabel('Email', { exact: true })
    .fill('preserved@example.test');
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.getByRole('heading', { name: 'ಮತ್ತೆ ಸ್ವಾಗತ' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'ಭಾಷೆಯನ್ನು ಉಳಿಸಲಾಗಲಿಲ್ಲ',
  );
  await expect(page.locator('input[type=email]')).toHaveValue(
    'preserved@example.test',
  );
  expect(authCalls).toBe(0);
});
