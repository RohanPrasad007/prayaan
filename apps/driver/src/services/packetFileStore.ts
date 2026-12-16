import { Platform } from 'react-native';
import { driverCopy } from '@/src/i18n/copy';
// Load native modules only when documents are used, never during app startup.
async function nativeFiles() {
  if (Platform.OS === 'web')
    throw new Error(
      'Open documents in the Android or iOS Driver app. Web preview supports the manifest only.',
    );
  try {
    return await import('expo-file-system');
  } catch {
    throw new Error(
      'Install the latest Driver development build to save offline documents.',
    );
  }
}
async function root() {
  const { Directory, Paths } = await nativeFiles();
  return new Directory(Paths.cache, 'vt-trip-documents');
}
export async function savePacketFile(name: string, bytes: Uint8Array) {
  const { File } = await nativeFiles();
  const directory = await root();
  directory.create({ idempotent: true, intermediates: true });
  const file = new File(directory, name);
  try {
    file.create({ overwrite: true });
    await file.write(bytes);
    return file.uri;
  } catch (error) {
    if (file.exists) file.delete();
    throw error;
  }
}
export async function packetFileExists(uri: string) {
  const { File } = await nativeFiles();
  return new File(uri).exists;
}
export async function deletePacketFile(uri: string) {
  const { File } = await nativeFiles();
  const f = new File(uri);
  if (f.exists) f.delete();
}
export async function deleteAllPacketFiles() {
  const directory = await root();
  if (directory.exists) directory.delete();
}
export async function sharePacketFile(
  uri: string,
  authorize: () => Promise<void>,
  mimeType: string = 'application/pdf',
) {
  const sharing = await import('expo-sharing').catch(() => {
    throw new Error(
      'Install the latest Driver development build to open documents.',
    );
  });
  if (!(await sharing.isAvailableAsync()))
    throw new Error('Document opening/sharing is unavailable on this device.');
  await authorize();
  await sharing.shareAsync(uri, {
    mimeType,
    UTI:
      mimeType === 'image/png'
        ? 'public.png'
        : mimeType === 'image/jpeg'
          ? 'public.jpeg'
          : 'com.adobe.pdf',
    dialogTitle: driverCopy('Open or share trip document'),
  });
}
