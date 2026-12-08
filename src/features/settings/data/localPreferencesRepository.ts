import kvStore from 'expo-sqlite/kv-store';

import { DEFAULT_PREFERENCES, normalizePreferences, type Preferences } from '../domain/preferences';
import type { PreferencesRead, PreferencesRepository } from '../domain/preferencesRepository';

const KEY = 'settings:v1';

const listeners = new Set<(preferences: Preferences) => void>();

/** Preferencias guardadas en el teléfono (expo-sqlite/kv-store). */
export const localPreferencesRepository: PreferencesRepository = {
  async get(): Promise<PreferencesRead> {
    try {
      const raw = await kvStore.getItem(KEY);
      if (raw == null) return { ok: true, data: DEFAULT_PREFERENCES };
      return { ok: true, data: normalizePreferences(JSON.parse(raw)) };
    } catch {
      return { ok: false };
    }
  },

  async save(preferences: Preferences): Promise<boolean> {
    try {
      const normalized = normalizePreferences(preferences);
      await kvStore.setItem(KEY, JSON.stringify(normalized));
      listeners.forEach((listener) => listener(normalized));
      return true;
    } catch {
      return false;
    }
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
