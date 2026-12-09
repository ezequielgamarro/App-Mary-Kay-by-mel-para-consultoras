export const GENERIC_ERROR = 'No pudimos completar la acción. Revisá tu conexión y probá de nuevo.';

/**
 * Códigos propios de las reglas de la base: BG001 a BG006 (migración de ventas), BG007 total
 * editado por debajo de lo cobrado BG008 fecha de la venta inválida (borrar y editar ventas) y BG009 fecha de cobro inválida.
 */
const BUSINESS_CODE = /^BG00[1-9]$/;

/**
 * Mensaje para la usuaria a partir de un error de Supabase. Las reglas de negocio
 * (stock insuficiente, saldo sin clienta, pago de más, venta anulada…) llegan de la base
 * con un texto ya redactado en español; cualquier otro error es técnico y se oculta.
 */
export function saleErrorMessage(error: object): string {
  const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
  const message = 'message' in error && typeof error.message === 'string' ? error.message : '';
  if (BUSINESS_CODE.test(code) && message.trim() !== '') return message.trim();
  return GENERIC_ERROR;
}
