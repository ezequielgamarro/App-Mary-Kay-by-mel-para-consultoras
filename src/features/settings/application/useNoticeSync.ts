import { useEffect } from 'react';

import { localPreferencesRepository } from '../data/localPreferencesRepository';
import type { Preferences } from '../domain/preferences';
import type { PreferencesRepository } from '../domain/preferencesRepository';
import { syncNotices } from './syncNotices';

/** Al abrir la app (con sesión) recalcula los avisos de los próximos 7 días si están activos. */
export function useNoticeSync(
  enabled: boolean,
  repository: PreferencesRepository = localPreferencesRepository,
  sync: (preferences: Preferences) => Promise<boolean> = syncNotices,
) {
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    repository.get().then((result) => {
      if (active && result.ok && result.data.avisosActivos) void sync(result.data);
    });
    return () => {
      active = false;
    };
  }, [enabled, repository, sync]);
}
