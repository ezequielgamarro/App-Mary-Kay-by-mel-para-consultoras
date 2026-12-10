import kvStore from 'expo-sqlite/kv-store';

import { normalizeViewMode, type ViewMode, type ViewModeKey } from '../domain/viewMode';
import type { ViewModeRepository } from '../domain/viewModeRepository';

const storageKey = (key: ViewModeKey) => `viewMode:v1:${key}`;

/** La vista elegida en cada pantalla, guardada en el teléfono (expo-sqlite/kv-store). */
export const localViewModeRepository: ViewModeRepository = {
  async get(key: ViewModeKey): Promise<ViewMode | null> {
    try {
      const raw = await kvStore.getItem(storageKey(key));
      return raw == null ? null : normalizeViewMode(raw);
    } catch {
      return null;
    }
  },

  async save(key: ViewModeKey, mode: ViewMode): Promise<boolean> {
    try {
      await kvStore.setItem(storageKey(key), mode);
      return true;
    } catch {
      return false;
    }
  },
};
