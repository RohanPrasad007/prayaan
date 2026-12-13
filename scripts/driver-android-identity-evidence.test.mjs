import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  captureIdentity,
  driverPackages,
  installedIdentity,
} from './driver-android-identity-evidence.mjs';

test('records exact installed versions and explicit absent packages without private dumps', () => {
  assert.deepEqual(
    installedIdentity(
      driverPackages[0],
      `Package [${driverPackages[0]}] (abcdef):\n versionCode=17 minSdk=24\n versionName=1.2.3\n dataDir=/private/secret\n`,
    ),
    {
      packageId: driverPackages[0],
      installed: true,
      versionCode: 17,
      versionName: '1.2.3',
    },
  );
  assert.deepEqual(
    installedIdentity(
      driverPackages[0],
      `Unable to find package: ${driverPackages[0]}`,
    ),
    { packageId: driverPackages[0], installed: false },
  );
  for (const dump of [
    '',
    'device unauthorized',
    `Package [${driverPackages[0]}]\n versionName=1.0`,
  ])
    assert.throws(() => installedIdentity(driverPackages[0], dump));
});

test('uses only read-only commands on an explicit device and never calls metadata acceptance', () => {
  const commands = [];
  const run = (_adb, args) => {
    commands.push(args);
    if (args.at(-1) === 'get-state') return 'device';
    if (args.at(-1) === 'ro.kernel.qemu') return '1';
    return `Package [${args.at(-1)}]\n versionCode=22\n versionName=1.0.1`;
  };
  const evidence = captureIdentity({ serial: 'emulator-5554', run });
  assert.equal(evidence.deviceKind, 'emulator');
  assert.equal(evidence.acceptance, 'NOT_VERIFIED');
  assert.equal(evidence.packages.length, 1);
  assert.deepEqual(
    commands.map((c) => c.slice(2)),
    [
      ['get-state'],
      ['shell', 'getprop', 'ro.kernel.qemu'],
      ...driverPackages.map((p) => ['shell', 'dumpsys', 'package', p]),
    ],
  );
  assert.throws(() => captureIdentity({ serial: '', run }));
  assert.throws(() => captureIdentity({ serial: '--all', run }));
  assert.throws(() =>
    captureIdentity({ serial: 'device', run: () => 'unauthorized' }),
  );
});
