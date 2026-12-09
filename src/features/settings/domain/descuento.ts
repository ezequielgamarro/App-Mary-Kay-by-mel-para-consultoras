/**
 * Descuento con el que la consultora le compra a Mary Kay, en %. Varía según el pedido; si no
 * eligió uno, se usa un valor intermedio entre los tramos (0 a 45 %).
 */
export const DEFAULT_DESCUENTO_PCT = 30;
export const MAX_DESCUENTO_PCT = 60;

export function isValidDescuento(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_DESCUENTO_PCT
  );
}
