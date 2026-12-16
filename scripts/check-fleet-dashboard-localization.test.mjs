import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  collectFleetDashboardFindings,
  inspectFleetDashboardSource,
  checkFleetDashboardFindings,
  dashboardSurface,
  dashboardCatalogue,
  dashboardExceptions,
} from './check-fleet-dashboard-localization.mjs';

const view = `${dashboardSurface}/view.tsx`;
const inspect = (source, file = view) =>
  inspectFleetDashboardSource(source, file).map((finding) => ({
    file,
    ...finding,
  }));

test('new direct, indirect, accessible and event copy fails, including the stale Retry regression', () => {
  const findings = inspect(
    `const warning='New stale warning'; const view=<><p>{warning}</p><button aria-label="Retry now" onClick={()=>setError('Private failure')}>Retry</button></>`,
  );
  assert.deepEqual(
    new Set(findings.map((row) => row.text)),
    new Set(['New stale warning', 'Retry now', 'Private failure', 'Retry']),
  );
  assert.equal(checkFleetDashboardFindings(findings, []).length, 4);
});

test('source names and registered translations are preserved; presenters are not an implementation escape', () => {
  assert.deepEqual(
    inspect(
      `<><p>{business.name}</p><p>{t('welcome',{name: business.name})}</p><p>{status(record.status)}</p><p>{number(record.weight)}</p></>`,
    ),
    [],
  );
  assert.ok(
    inspect(
      `function status(){return 'Unsafe raw status';} const view=<p>{status(record.status)}</p>`,
    ).some((row) => row.text === 'Unsafe raw status'),
  );
  assert.ok(
    inspect(
      `<p>{status('Raw guidance')}</p>`,
      `${dashboardSurface}/new-view.tsx`,
    ).length,
  );
});

test('only registered catalogue objects are exempt; extra helpers and new catalogue files are scanned', () => {
  assert.deepEqual(
    inspect(
      `const en={title:'Catalogue text'}; const hi={title:'Resource'}; const kn={title:'Resource'};`,
      dashboardCatalogue,
    ),
    [],
  );
  assert.ok(
    inspect(
      `const en={title:'Unregistered English'};`,
      'apps/fleet-owner/src/i18n/new-dashboard.ts',
    ).length,
  );
  assert.ok(
    inspect(
      `const en={title:'Catalogue'}; function bypass(){return 'Hidden raw guidance';}`,
      dashboardCatalogue,
    ).some((row) => row.text === 'Hidden raw guidance'),
  );
});

test('technical exceptions cannot permit new text, duplicate occurrences, wrong files or stale entries', () => {
  const { findings } = collectFleetDashboardFindings();
  assert.deepEqual(checkFleetDashboardFindings(findings), []);
  assert.ok(
    checkFleetDashboardFindings([
      ...findings,
      ...inspect('<p>New raw guidance</p>'),
    ]).length,
  );
  assert.ok(checkFleetDashboardFindings([...findings, findings[0]]).length);
  assert.ok(checkFleetDashboardFindings(findings.slice(1)).length);
  assert.ok(
    checkFleetDashboardFindings(findings, [
      ...dashboardExceptions,
      dashboardExceptions[0],
    ]).length,
  );
  assert.ok(
    checkFleetDashboardFindings(
      findings.map((row) => ({ ...row, file: 'wrong.tsx' })),
    ).length,
  );
});

test('the real route directory and exact catalogue are guarded without claiming all Fleet files', () => {
  const { files, findings } = collectFleetDashboardFindings();
  assert.ok(files.includes(view));
  assert.ok(files.includes(`${dashboardSurface}/page.tsx`));
  assert.ok(files.includes(dashboardCatalogue));
  assert.ok(
    files.every(
      (file) =>
        file.startsWith(`${dashboardSurface}/`) || file === dashboardCatalogue,
    ),
  );
  assert.equal(findings.length, 3);
  assert.deepEqual(checkFleetDashboardFindings(findings), []);
});
