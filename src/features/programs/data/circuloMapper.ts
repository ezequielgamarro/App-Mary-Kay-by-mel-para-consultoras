import type { CirculoBase } from '../domain/programs';

/** Columnas de `profiles` con lo que anotó la consultora. */
export type CirculoRow = {
  circulo_rosa_mes: number | null;
  /** Fecha AAAA-MM-DD: primer día del mes en que lo anotó. */
  circulo_rosa_ref: string | null;
};

export function toCirculoBase(row: CirculoRow | null): CirculoBase | null {
  if (!row || row.circulo_rosa_mes === null || row.circulo_rosa_ref === null) return null;
  return { mes: row.circulo_rosa_mes, ref: row.circulo_rosa_ref };
}

export const GENERIC_ERROR = 'No pudimos guardar el cambio. Revisá tu conexión y probá de nuevo.';

/** La base manda con código BR001 un texto ya redactado en español; el resto es técnico y se oculta. */
export function circuloErrorMessage(error: object): string {
  const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
  const message = 'message' in error && typeof error.message === 'string' ? error.message : '';
  return code === 'BR001' && message.trim() !== '' ? message.trim() : GENERIC_ERROR;
}
