import storage from '@react-native-async-storage/async-storage';

export const previousAppKey = (key: string): string | null =>
  /^(?:@prayaan:|prayaan_)/.test(key) ? key.replace('prayaan', 'vt') : null;

// Serialize the namespace copy with writes/logout for this key. Otherwise a
// delayed upgrade read can restore a credential or Driver hint after removal.
const pendingKeys = new Map<string, Promise<void>>();
async function withKey<T>(
  key: string,
  operation: () => Promise<T>,
): Promise<T> {
  const previous = pendingKeys.get(key) ?? Promise.resolve();
  const result = previous.then(operation);
  const finished = result.then(
    () => {},
    () => {},
  );
  pendingKeys.set(key, finished);
  try {
    return await result;
  } finally {
    if (pendingKeys.get(key) === finished) pendingKeys.delete(key);
  }
}

// Copy on read, retire only after persistence succeeds. This does not authorize
// identity or replay; those still require the server-validated Driver context.
export async function readCompatibleValue(key: string): Promise<string | null> {
  return withKey(key, () => readValue(key));
}
async function readValue(key: string): Promise<string | null> {
  const value = await storage.getItem(key);
  const old = previousAppKey(key);
  if (value !== null || !old) return value;
  const legacy = await storage.getItem(old);
  if (legacy !== null) {
    try {
      await storage.setItem(key, legacy);
      await storage.removeItem(old);
    } catch {
      // The original queue/partition remains usable with its original keys.
    }
  }
  return legacy;
}
const compatibleStorage = {
  ...storage,
  getItem: readCompatibleValue,
  async setItem(key: string, value: string): Promise<void> {
    await withKey(key, async () => {
      await storage.setItem(key, value);
      const old = previousAppKey(key);
      if (old) {
        try {
          await storage.removeItem(old);
        } catch {
          /* Current copy is durable. */
        }
      }
    });
  },
  async removeItem(key: string): Promise<void> {
    await withKey(key, async () => {
      let failure: unknown;
      for (const candidate of [key, previousAppKey(key)]) {
        if (!candidate) continue;
        try {
          await storage.removeItem(candidate);
        } catch (error) {
          failure = error;
        }
      }
      if (failure) throw failure;
    });
  },
};
export default compatibleStorage;
