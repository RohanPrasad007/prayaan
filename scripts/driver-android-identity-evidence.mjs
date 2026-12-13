import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const driverPackages = ['com.prayaan.drivers'];

export function installedIdentity(packageId, dump) {
  if (!driverPackages.includes(packageId))
    throw Error('Unexpected Driver package');
  if (!dump.includes(`Package [${packageId}]`)) {
    if (/Unable to find package|Unknown package|not found/i.test(dump))
      return { packageId, installed: false };
    throw Error(`Could not establish installed identity for ${packageId}`);
  }
  const versionCode = Number(dump.match(/\bversionCode=(\d+)\b/)?.[1]);
  const versionName = dump.match(/\bversionName=([^\r\n]+)/)?.[1]?.trim();
  if (
    !Number.isSafeInteger(versionCode) ||
    versionCode <= 0 ||
    !versionName ||
    versionName === 'null'
  )
    throw Error(`Missing installed build version for ${packageId}`);
  return { packageId, installed: true, versionCode, versionName };
}

export function captureIdentity({ serial, adb = 'adb', run = execFileSync }) {
  if (!serial || !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(serial))
    throw Error('Supply an explicit --serial from adb devices -l');
  const read = (...args) =>
    run(adb, ['-s', serial, ...args], {
      encoding: 'utf8',
      timeout: 15000,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    }).trim();
  if (read('get-state') !== 'device')
    throw Error('Device is not connected and authorized');
  const deviceKind =
    read('shell', 'getprop', 'ro.kernel.qemu') === '1' ? 'emulator' : 'device';
  const packages = driverPackages.map((id) =>
    installedIdentity(id, read('shell', 'dumpsys', 'package', id)),
  );
  return {
    capturedAt: new Date().toISOString(),
    deviceKind,
    packages,
    acceptance: 'NOT_VERIFIED',
    note: 'Read-only installed metadata. This does not prove storage, signing, push, links or server reconciliation. Attach the completed QA matrix separately.',
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 2 || args[0] !== '--serial')
      throw Error(
        'Usage: node scripts/driver-android-identity-evidence.mjs --serial DEVICE_SERIAL',
      );
    process.stdout.write(
      JSON.stringify(captureIdentity({ serial: args[1] }), null, 2) + '\n',
    );
  } catch (error) {
    // Never dump adb stderr: it can contain unrelated device or host details.
    process.stderr.write(
      (error instanceof Error && !('stderr' in error)
        ? error.message
        : 'Cannot read the selected Android device; check adb authorization and connection.') +
        '\n',
    );
    process.exitCode = 1;
  }
}
