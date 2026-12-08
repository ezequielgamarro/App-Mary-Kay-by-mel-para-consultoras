import type { Preferences } from './preferences';

/**
 * Resultado de leer las preferencias. «No hay nada guardado» es un éxito con los valores por
 * defecto; `ok: false` significa que no se pudo leer (almacenamiento roto o dato dañado).
 */
export type PreferencesRead = { ok: true; data: Preferences } | { ok: false };

/** Contrato de las preferencias guardadas en este teléfono. */
export interface PreferencesRepository {
  /** Nunca lanza: distingue «sin valor guardado» (defaults) de «falló la lectura». */
  get(): Promise<PreferencesRead>;
  /** Devuelve false si no se pudo guardar. */
  save(preferences: Preferences): Promise<boolean>;
  /** Avisa cada vez que se guardan preferencias nuevas; devuelve la función para dejar de escuchar. */
  subscribe(listener: (preferences: Preferences) => void): () => void;
}
