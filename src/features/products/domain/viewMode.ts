/** Cómo se muestra una lista de productos: filas (`list`) o tarjetas de dos columnas (`grid`). */
export type ViewMode = 'list' | 'grid';

/** Pantallas que recuerdan su vista; cada una guarda la suya. */
export type ViewModeKey = 'catalogo' | 'pedido-catalogo' | 'productos';

export const DEFAULT_VIEW_MODE: ViewMode = 'list';

/** Cualquier valor que no sea una vista conocida (dato viejo, dañado o vacío) vuelve a «Lista». */
export function normalizeViewMode(value: unknown): ViewMode {
  return value === 'grid' || value === 'list' ? value : DEFAULT_VIEW_MODE;
}
