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
test('guards native alert actions and share captions without translating phone/data values', () => {
  assert.equal(
    untranslatedUiCopy(
      `Alert.alert(driverCopy('Confirm'), driverCopy('Ready'), [{text: 'New action'}]);`,
    ).length,
    1,
  );
  assert.equal(
    untranslatedUiCopy(
      `sharing.shareAsync(uri, { dialogTitle: 'New share caption' });`,
    ).length,
    1,
  );
  assert.deepEqual(
    untranslatedUiCopy(
      `Alert.alert(driverCopy('Confirm'), customer.name, [{text: driverCopy('Cancel'), onPress: callback}]);`,
    ),
    [],
  );
  assert.deepEqual(
    untranslatedUiCopy(
      `sharing.shareAsync(uri, { dialogTitle: driverCopy('Open or share trip document') });`,
    ),
    [],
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
