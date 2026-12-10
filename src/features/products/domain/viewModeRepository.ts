import type { ViewMode, ViewModeKey } from './viewMode';

export interface ViewModeRepository {
  /** La vista guardada para la pantalla, o `null` si nunca eligió o la lectura falló. */
  get(key: ViewModeKey): Promise<ViewMode | null>;
  /** Devuelve `false` si no se pudo guardar. */
  save(key: ViewModeKey, mode: ViewMode): Promise<boolean>;
}
