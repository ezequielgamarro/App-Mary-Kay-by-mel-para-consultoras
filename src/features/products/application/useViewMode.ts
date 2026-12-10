import { useCallback, useEffect, useRef, useState } from 'react';

import { localViewModeRepository } from '../data/localViewModeRepository';
import { DEFAULT_VIEW_MODE, type ViewMode, type ViewModeKey } from '../domain/viewMode';
import type { ViewModeRepository } from '../domain/viewModeRepository';

/**
 * La vista (lista o cuadritos) de una pantalla, recordada en el teléfono. Arranca en «Lista» y, si
 * no se puede leer lo guardado, se queda en «Lista».
 */
export function useViewMode(
  key: ViewModeKey,
  repository: ViewModeRepository = localViewModeRepository,
) {
  const [mode, setModeState] = useState<ViewMode>(DEFAULT_VIEW_MODE);
  // Si eligió antes de que termine la lectura, la lectura no pisa su elección.
  const chosen = useRef(false);

  useEffect(() => {
    let active = true;
    repository
      .get(key)
      .then((saved) => {
        if (active && saved && !chosen.current) setModeState(saved);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [key, repository]);

  const setMode = useCallback(
    (next: ViewMode) => {
      chosen.current = true;
      setModeState(next);
      void repository.save(key, next).catch(() => undefined);
    },
    [key, repository],
  );

  return { mode, setMode };
}
