import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  collectFleetFindings,
  inspectFleetSource,
  checkFleetFindings,
  fleetCatalogues,
  fleetExceptions,
} from './check-fleet-localization.mjs';
const inspect = (source, file) =>
  inspectFleetSource(source, file).map((finding) => ({ file, ...finding }));

test('new auth, onboarding, shell and metadata copy fails without allowing technical-key lookalikes', () => {
  for (const file of [
    'apps/fleet-owner/src/app/(auth)/new/page.tsx',
    'apps/fleet-owner/src/app/(onboarding)/new/page.tsx',
    'apps/fleet-owner/src/components/navigation/Header.tsx',
    'apps/fleet-owner/src/app/language-provider.tsx',
  ])
    assert.ok(
      checkFleetFindings(
        inspect(
          '<><h1>FLEET_SESSION_UNAVAILABLE</h1><Widget description="New raw guidance" /></>',
          file,
        ),
        [],
      ).length,
    );
});
test('only exact registered resource objects are data; helper returns remain guarded', () => {
  for (const file of fleetCatalogues) {
    assert.deepEqual(
      inspect(
        `const en={title:'Resource'}; const hi={title:'Resource'}; const kn={title:'Resource'};`,
        file,
      ),
      [],
    );
    assert.ok(
      inspect(
        `const en={title:'Resource'}; function bypass(){return 'New raw helper';}`,
        file,
      ).some((row) => row.text === 'New raw helper'),
    );
  }
  assert.ok(
    inspect(
      `const en={title:'Unknown catalogue'};`,
      'apps/fleet-owner/src/i18n/new.ts',
    ).length,
  );
});
test('all current converted files match exact policy, while stale/duplicate/wrong-kind entries fail', () => {
  const { files, findings } = collectFleetFindings();
  assert.ok(files.length >= 31);
  assert.ok(
    files.includes('apps/fleet-owner/src/app/(portal)/notifications/page.tsx'),
  );
  assert.ok(
    files.includes('apps/fleet-owner/src/app/(portal)/profile/page.tsx'),
  );
  assert.ok(
    files.includes(
      'apps/fleet-owner/src/features/ratings/FleetReliability.tsx',
    ),
  );
  assert.ok(files.includes('apps/fleet-owner/src/app/(auth)/login/page.tsx'));
  assert.ok(
    files.includes('apps/fleet-owner/src/app/(onboarding)/onboarding/page.tsx'),
  );
  assert.ok(
    files.includes('apps/fleet-owner/src/components/navigation/Header.tsx'),
  );
  assert.equal(new Set(files).size, files.length);
  assert.equal(findings.length, 26);
  assert.deepEqual(checkFleetFindings(findings), []);
  assert.ok(checkFleetFindings(findings.slice(1)).length);
  assert.ok(checkFleetFindings([...findings, findings[0]]).length);
  assert.ok(
    checkFleetFindings(findings, [...fleetExceptions, fleetExceptions[0]])
      .length,
  );
  assert.ok(
    checkFleetFindings(findings.map((row) => ({ ...row, kind: 'wrong-kind' })))
      .length,
  );
});
test('original business/email/record data stays opaque and translated controls keep protocol values', () => {
  assert.deepEqual(
    inspect(
      `<><p>{business.name}</p><p>{email}</p><p>{t('recovery')}</p><button value="FLEET_OPERATOR">{t('continue')}</button></>`,
      'apps/fleet-owner/src/components/navigation/Header.tsx',
    ),
    [],
  );
});
