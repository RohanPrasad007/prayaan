/**
 * Resilient Local Storage Client (PRD 0.13)
 *
 * Capabilities:
 * - Persistent browser storage surviving page refreshes.
 * - In-memory fallback if localStorage is disabled, full, or blocked in private mode.
 * - Automatic recovery & repair of corrupted JSON entries without breaking rendering.
 * - Validated reads ensuring expected data shapes (e.g. arrays).
 * - Full export/import & reset utilities for predictable QA demos.
 */

export interface StorageHealth {
  available: boolean;
  mode: 'localStorage' | 'memory-fallback';
  itemCount: number;
  corruptedKeysRepaired: string[];
}

export class LocalStorageClient {
  private prefix: string;
  private memoryStore: Map<string, string> = new Map();
  private corruptedKeys: string[] = [];
  private forcedStorageAvailable: boolean | null = null;

  constructor(prefix: string = 'fleetown_') {
    this.prefix = prefix;
  }

  private getKey(key: string): string {
    if (key.startsWith(this.prefix)) {
      return key;
    }
    return `${this.prefix}${key}`;
  }

  /**
   * For testing purposes: allows overriding storage availability probe.
   */
  setStorageAvailableForTesting(available: boolean | null): void {
    this.forcedStorageAvailable = available;
  }

  /**
   * Clears recorded corrupted key entries.
   */
  clearCorruptedKeyLog(): void {
    this.corruptedKeys = [];
  }

  /**
   * Probes whether localStorage is fully operational and writable.
   */
  isStorageAvailable(): boolean {
    if (this.forcedStorageAvailable !== null) {
      return this.forcedStorageAvailable;
    }
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    try {
      const probeKey = `__prayaan_probe_${Date.now()}__`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Retrieves an item with schema validation and auto-repair if corrupted.
   */
  get<T>(
    key: string,
    defaultValue: T,
    validator?: (val: unknown) => boolean,
  ): T {
    const fullKey = this.getKey(key);

    try {
      let raw: string | null = null;

      if (this.isStorageAvailable()) {
        raw = window.localStorage.getItem(fullKey);
      } else {
        raw = this.memoryStore.get(fullKey) || null;
      }

      if (raw === null || raw === undefined) {
        return defaultValue;
      }

      const parsed = JSON.parse(raw) as T;

      // Validate shape if a validator is supplied
      if (validator && !validator(parsed)) {
        console.warn(
          `[LocalStorageClient] Corrupt data shape detected for key "${key}". Auto-repairing with default state.`,
        );
        this.corruptedKeys.push(key);
        this.set(key, defaultValue);
        return defaultValue;
      }

      return parsed;
    } catch (err) {
      // JSON syntax error or storage corruption
      console.warn(
        `[LocalStorageClient] Corrupt JSON detected for key "${key}". Auto-repairing with default state:`,
        err,
      );
      this.corruptedKeys.push(key);
      this.set(key, defaultValue);
      return defaultValue;
    }
  }

  /**
   * Saves an item to localStorage with in-memory fallback.
   */
  set<T>(key: string, value: T): void {
    const fullKey = this.getKey(key);
    const serialized = JSON.stringify(value);

    try {
      if (this.isStorageAvailable()) {
        window.localStorage.setItem(fullKey, serialized);
      } else {
        this.memoryStore.set(fullKey, serialized);
      }
    } catch (err) {
      console.warn(
        `[LocalStorageClient] Failed writing to localStorage, falling back to memory:`,
        err,
      );
      this.memoryStore.set(fullKey, serialized);
    }
  }

  /**
   * Removes a specific key.
   */
  remove(key: string): void {
    const fullKey = this.getKey(key);

    try {
      if (this.isStorageAvailable()) {
        window.localStorage.removeItem(fullKey);
      }
    } catch {
      // Ignore
    }
    this.memoryStore.delete(fullKey);
  }

  /**
   * Clears all keys with this client's prefix.
   */
  clear(): void {
    try {
      if (this.isStorageAvailable()) {
        const keysToRemove: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && k.startsWith(this.prefix)) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach((k) => window.localStorage.removeItem(k));
      }
    } catch {
      // Ignore
    }
    this.memoryStore.clear();
    this.corruptedKeys = [];
  }

  /**
   * Diagnoses storage health and records recovered corruption events.
   */
  getStorageHealth(): StorageHealth {
    const available = this.isStorageAvailable();
    let count = this.memoryStore.size;

    if (available) {
      count = 0;
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(this.prefix)) {
          count++;
        }
      }
    }

    return {
      available,
      mode: available ? 'localStorage' : 'memory-fallback',
      itemCount: count,
      corruptedKeysRepaired: [...new Set(this.corruptedKeys)],
    };
  }

  /**
   * Exports a full snapshot of all persisted records.
   */
  exportSnapshot(): Record<string, unknown> {
    const snapshot: Record<string, unknown> = {};

    if (this.isStorageAvailable()) {
      for (let i = 0; i < window.localStorage.length; i++) {
        const fullKey = window.localStorage.key(i);
        if (fullKey && fullKey.startsWith(this.prefix)) {
          const rawKey = fullKey.slice(this.prefix.length);
          try {
            snapshot[rawKey] = JSON.parse(
              window.localStorage.getItem(fullKey) || '',
            );
          } catch {
            snapshot[rawKey] = window.localStorage.getItem(fullKey);
          }
        }
      }
    } else {
      this.memoryStore.forEach((value, fullKey) => {
        if (fullKey.startsWith(this.prefix)) {
          const rawKey = fullKey.slice(this.prefix.length);
          try {
            snapshot[rawKey] = JSON.parse(value);
          } catch {
            snapshot[rawKey] = value;
          }
        }
      });
    }

    return snapshot;
  }

  /**
   * Helper to simulate network/disk latency in milliseconds
   */
  async simulateLatency(ms: number = 30): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const localStore = new LocalStorageClient();
