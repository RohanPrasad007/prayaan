import appConfig from '../../app.json';
import configure from '../../app.config';
import type { ConfigContext } from 'expo/config';

const previous = process.env.EXPO_PUBLIC_APP_NAME;
afterEach(() => {
  if (previous === undefined) delete process.env.EXPO_PUBLIC_APP_NAME;
  else process.env.EXPO_PUBLIC_APP_NAME = previous;
});
it('brands the native app and permission prompts without changing its linked EAS project', () => {
  process.env.EXPO_PUBLIC_APP_NAME = 'Prayaan Driver';
  const base = appConfig.expo;
  const result = configure({ config: base } as unknown as ConfigContext);
  expect(result.name).toBe('Prayaan Driver');
  expect(result.scheme).toBe('prayaan');
  expect(result.android?.package).toBe('com.prayaan.drivers');
  expect(result.ios?.bundleIdentifier).toBe('com.prayaan.drivers');
  expect(result.extra?.eas.projectId).toBe(base.extra.eas.projectId);
  expect(result.extra?.eas.projectId).toBe(
    '8c33a3ea-db96-4233-b618-6110e81cd7c3',
  );
  expect(result.owner).toBe('lakshay52800');
  expect(result.slug).toBe('vt-driver');
  expect(result.plugins).toContainEqual([
    'expo-location',
    expect.objectContaining({
      locationWhenInUsePermission: expect.stringContaining('Prayaan Driver'),
    }),
  ]);
  delete process.env.EXPO_PUBLIC_APP_NAME;
  expect(configure({ config: base } as unknown as ConfigContext).name).toBe(
    'VT Driver',
  );
});
