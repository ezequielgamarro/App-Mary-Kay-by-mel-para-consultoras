import { useEffect, useState } from 'react';

import { DEFAULT_DESCUENTO_PCT } from '../domain/descuento';

import { localPreferencesRepository } from '../data/localPreferencesRepository';
import type { PreferencesRepository } from '../domain/preferencesRepository';

/**
 * Descuento con el que la consultora compra a Mary Kay (%), elegido en Ajustes. Mientras se lee,
 * o si no se puede leer, vale el de por defecto. Se actualiza solo si lo cambia en Ajustes.
 */
export function useDescuentoPct(
  repository: PreferencesRepository = localPreferencesRepository,
): number {
  const [pct, setPct] = useState(DEFAULT_DESCUENTO_PCT);

  useEffect(() => {
    let active = true;
    repository.get().then((result) => {
      if (active && result.ok) setPct(result.data.descuentoPct);
    });
    const unsubscribe = repository.subscribe((preferences) => setPct(preferences.descuentoPct));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [repository]);

  return pct;
}
