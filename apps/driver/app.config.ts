import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const name = process.env.EXPO_PUBLIC_APP_NAME?.trim() || 'VT Driver';
  return {
    ...config,
    name,
    slug: config.slug ?? 'vt-driver',
    plugins: (config.plugins ?? []).map((plugin) => {
      if (!Array.isArray(plugin)) return plugin;
      if (plugin[0] === 'expo-location')
        return [
          plugin[0],
          {
            ...plugin[1],
            locationWhenInUsePermission: `Allow ${name} to share live trip location updates and attach GPS fixes to SOS alerts.`,
          },
        ];
      if (plugin[0] === 'expo-image-picker')
        return [
          plugin[0],
          {
            ...plugin[1],
            cameraPermission: `Allow ${name} to capture pickup, delivery, KYC, and incident photos.`,
          },
        ];
      return plugin;
    }),
  };
};
