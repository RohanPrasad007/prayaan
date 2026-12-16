import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectLocalizationInventory } from './audit-localization.mjs';
import {
  inspectAdminSource,
  checkAdminFindings,
  adminExceptions,
} from './check-admin-localization.mjs';

const file = 'apps/admin-web/src/components/new-view.tsx';
const inspect = (source, filename = file) =>
  inspectAdminSource(source, filename).map((finding) => ({
    file: filename,
    ...finding,
  }));

test('new copy fails for visible text, accessibility, indirect constants, helper arguments and event notices', () => {
  const findings = inspect(
    `const headline='New headline'; const view=<><h1>{headline}</h1><Widget eyebrow="Urgent work" aria-label="Review safely" /><button onClick={()=>setError('New failure')}>CONTINUE</button><p>{formatLabel('Wrapped text')}</p></>`,
  );
  assert.deepEqual(
    new Set(findings.map((row) => row.text)),
    new Set([
      'New headline',
      'Urgent work',
      'Review safely',
      'New failure',
      'CONTINUE',
      'Wrapped text',
    ]),
  );
  assert.equal(checkAdminFindings(findings, []).length, 6);
});

test('literal array items rendered by map are guarded but translated raw machine options are not copy', () => {
  assert.deepEqual(
    inspect(
      `const labels=['New choice']; const view=<>{labels.map(label => <p>{label}</p>)}</>`,
    ).map((row) => row.text),
    ['New choice'],
  );
  assert.deepEqual(
    inspect(
      `const view=<>{['OPEN','CLOSED'].map(code => <option value={code}>{t('knownStatus', {code})}</option>)}</>`,
    ),
    [],
  );
});

test('business records, technical attributes, comparisons and registered translation calls stay opaque', () => {
  assert.deepEqual(inspect('<p>{`${business.name}`}</p>'), []);
  assert.deepEqual(
    inspect(
      `const view=<><p>{business.name}</p><p>{verification.documentLabel(doc.kind)}</p><p>{queueText('title')}</p><p>{status === 'OPEN' && t('ready')}</p><a href={'/record/'+id} className={ready ? 'bold' : 'dim'}>{t('open')}</a></>`,
    ),
    [],
  );
  assert.deepEqual(
    inspect(
      `<p>{presentation.field('status')}</p>`,
      'apps/admin-web/src/components/workspace-review.tsx',
    ),
    [],
  );
  assert.ok(inspect(`<p>{field('New untranslated field')}</p>`).length);
});

test('lexical shadowing does not reinterpret original props as outer app copy', () => {
  assert.deepEqual(
    inspect(
      `function View(){const [message,setMessage]=useState('Initial untranslated state'); return <p>{message}</p>}`,
    ).map((row) => row.text),
    ['Initial untranslated state'],
  );
  assert.deepEqual(
    inspect(
      `const label='Outer copy'; function Record({label}) {return <p>{label}</p>}`,
    ),
    [],
  );
  assert.deepEqual(
    inspect(
      `function View(label='Default guidance') {return <p>{label}</p>}`,
    ).map((row) => row.text),
    ['Default guidance'],
  );
});

test('only top-level resource objects in exact registered catalogue files are exempt', () => {
  const registered = 'apps/admin-web/src/i18n/shell.ts';
  assert.deepEqual(
    inspect(
      `const en={title:'Catalogue text'} as const; const hi={title:'Resource data'};`,
      registered,
    ),
    [],
  );
  assert.ok(
    inspect(
      `const en={title:'Unregistered copy'};`,
      'apps/admin-web/src/i18n/new.ts',
    ).length,
  );
  assert.deepEqual(
    inspect(
      `const en={title:'Catalogue text'}; function unsafe(){return 'Untranslated helper'}; const extra={title:'Extra raw metadata'};`,
      registered,
    ).map((row) => row.text),
    ['Untranslated helper', 'Extra raw metadata'],
  );
  assert.ok(
    inspect(`const en=()=>{return 'Hidden function copy'};`, registered).length,
  );
});

test('exceptions require exact file, kind, text, occurrence count and rationale, with stale entries rejected', () => {
  const exception = { ...adminExceptions[0] };
  const finding = { ...exception, line: 1, column: 1 };
  assert.deepEqual(checkAdminFindings([finding], [exception]), []);
  assert.ok(checkAdminFindings([finding, finding], [exception]).length);
  assert.ok(
    checkAdminFindings([{ ...finding, file: file }], [exception]).length,
  );
  assert.ok(
    checkAdminFindings([{ ...finding, kind: 'jsx' }], [exception]).length,
  );
  assert.ok(checkAdminFindings([], [exception]).length);
  assert.ok(
    checkAdminFindings([finding], [{ ...exception, reason: '' }]).length,
  );
  assert.ok(checkAdminFindings([finding], [exception, exception]).length);
});

test('current entire Admin source tree matches reviewed technical policy without blanket i18n exclusion', () => {
  const [inventory] = collectLocalizationInventory({
    surfaces: ['apps/admin-web/src'],
    inspect: inspectAdminSource,
  });
  assert.ok(inventory.files.length > 40);
  assert.ok(
    inventory.files.some((row) =>
      row.file.endsWith('/i18n/use-record-presentation.ts'),
    ),
  );
  const findings = inventory.files.flatMap((row) =>
    row.candidates.map((finding) => ({ file: row.file, ...finding })),
  );
  assert.deepEqual(checkAdminFindings(findings), []);
  assert.ok(
    checkAdminFindings([
      ...findings,
      ...inspect('<p>New untranslated copy</p>'),
    ]).length,
  );
});
