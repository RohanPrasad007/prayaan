import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  untranslatedUiCopy,
  checkDriverLocalization,
} from './check-driver-localization.mjs';
test('flags new visible static copy and accessibility labels', () => {
  assert.equal(
    untranslatedUiCopy('<Text>New dispatch warning</Text>').length,
    1,
  );
  assert.equal(
    untranslatedUiCopy('<Button accessibilityLabel="Confirm the new load" />')
      .length,
    1,
  );
});
test('allows typed translations, verbatim business expressions and explicit unit/language tokens', () => {
  assert.deepEqual(
    untranslatedUiCopy(
      `<><Text>{driverCopy('Save')}</Text><Text>{customer.name}</Text><Text>KG</Text><Text>English</Text><View className="flex-row p-3" /></>`,
    ),
    [],
  );
});
test('rejects translated machine conditions without preventing translated display labels', () => {
  assert.equal(
    untranslatedUiCopy(`const valid = status === driverCopy('DELIVERED');`)
      .length,
    1,
  );
  assert.equal(
    untranslatedUiCopy(`switch(status){case driverStatus('PICKUP'):break;}`)
      .length,
    1,
  );
  assert.deepEqual(
    untranslatedUiCopy(`<Badge label={driverStatus(status)} />`),
    [],
  );
});
test('all current routes/components and fixed checklist/help/permission metadata are registered', () => {
  const result = checkDriverLocalization();
  assert.ok(result.sources >= 33);
  assert.deepEqual(result.findings, []);
});
