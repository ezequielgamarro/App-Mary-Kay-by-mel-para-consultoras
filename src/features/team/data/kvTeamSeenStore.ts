import kvStore from 'expo-sqlite/kv-store';

import type { TeamSeenStore } from '../domain/teamRepository';

const KEY = 'team:seen:v1';

/** «Última vez que vio las novedades del equipo», guardada en este teléfono (kv-store). */
export const kvTeamSeenStore: TeamSeenStore = {
  async get() {
    try {
      return await kvStore.getItem(KEY);
    } catch {
      return null;
    }
  },
  async set(seenAt) {
    try {
      await kvStore.setItem(KEY, seenAt);
    } catch {
      // Sin esto el aviso del inicio puede repetirse, pero la app sigue andando.
    }
  },
};
