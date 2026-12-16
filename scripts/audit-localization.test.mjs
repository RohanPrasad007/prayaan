import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  inspectLocalizationSource,
  collectLocalizationInventory,
} from './audit-localization.mjs';

test('discovers visible conditional, template, accessibility and notice copy', () => {
  const source = `const status = 'PAYMENT_PENDING';
    const item = { label: 'Current delivery', route: '/orders', id: 'ROW_PENDING' };
    toast.error('Refresh before trying again');
    const view = <><h1>Current shipments</h1><Button aria-label={'Confirm receipt'} className="flex-row p-2" />
    <p>{ready ? 'Ready to load' : 'Review required'}</p><p>{\`Next delivery for \${business.name}\`}</p></>;`;
  const findings = inspectLocalizationSource(source);
  assert.equal(findings.length, 7);
  assert.ok(
    findings.some((row) => row.text === 'Next delivery for {expression}'),
  );
  assert.ok(findings.every((row) => row.line > 0 && row.column > 0));
  assert.ok(
    !findings.some(
      (row) =>
        row.text.includes('PAYMENT_PENDING') || row.text.includes('/orders'),
    ),
  );
});

test('does not inventory translated keys or business data as app-owned copy', () => {
  assert.deepEqual(
    inspectLocalizationSource(
      `<><Text>{driverCopy('Confirm pickup')}</Text><p>{t('receipt.confirm')}</p><p>{business.name}</p><p>{order.reference}</p><img src="/logo.png" /></>`,
    ),
    [],
  );
});

test('keeps short and capitalized display labels for review', () => {
  assert.deepEqual(
    inspectLocalizationSource(
      '<><button>Save</button><label>email</label><button>CONTINUE</button></>',
    ).map((row) => row.text),
    ['Save', 'email', 'CONTINUE'],
  );
});

test('supports API template candidates and non-Latin human copy without changing source', () => {
  const source = `const email = { subject: 'Confirm your receipt', html: \`<h1>Delivery ready</h1>\${name}\` }; const x = <p>डिलीवरी की पुष्टि करें</p>;`;
  const findings = inspectLocalizationSource(source);
  assert.equal(findings.length, 3);
  assert.equal(findings[2].text, 'डिलीवरी की पुष्टि करें');
});

test('inventory includes all apps, route modules and shared UI without test fixtures/catalogue debt', () => {
  const inventory = collectLocalizationInventory();
  assert.equal(inventory.length, 7);
  assert.ok(inventory.every((entry) => entry.files.length > 0));
  assert.ok(inventory.slice(0, 4).every((entry) => entry.routes > 0));
  for (const surface of inventory)
    for (const file of surface.files) {
      assert.ok(!/\.(test|spec|stories)\./.test(file.file));
      if (file.catalog) assert.equal(file.candidates.length, 0);
    }
});
