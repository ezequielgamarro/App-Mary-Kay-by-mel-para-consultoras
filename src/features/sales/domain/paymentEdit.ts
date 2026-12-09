import { parseDateAr } from '@/core/date/dates';
import { parseArs } from '@/core/money/parseArs';

export type PaymentEditField = 'monto' | 'fecha';

/** Datos de la venta y del cobro que hacen falta para validar la edición (igual que la base). */
export type PaymentEditContext = {
  totalCentavos: number;
  pagadoCentavos: number;
  /** Monto que tiene hoy el cobro que se está editando. */
  montoActualCentavos: number;
  /** Fecha de la venta (AAAA-MM-DD): el cobro no puede ser anterior. */
  vendidaEl: string;
  /** Hoy (AAAA-MM-DD): el cobro no puede ser futuro. */
  today: string;
};

export type PaymentEditResult =
  | { ok: true; montoCentavos: number; pagadoEl: string }
  | { ok: false; message: string; field: PaymentEditField };

/** Valida monto y fecha (DD/MM/AAAA) al corregir un cobro, con las mismas reglas que la base. */
export function buildPaymentEdit(
  montoText: string,
  fechaText: string,
  context: PaymentEditContext,
): PaymentEditResult {
  const monto = parseArs(montoText);
  if (monto === null || monto < 1) {
    return {
      ok: false,
      field: 'monto',
      message: 'Ingresá un importe válido, por ejemplo 2.500.',
    };
  }
  const pagadoSinEste = context.pagadoCentavos - context.montoActualCentavos;
  if (pagadoSinEste + monto > context.totalCentavos) {
    return {
      ok: false,
      field: 'monto',
      message: 'El cobro no puede superar lo que falta pagar de la venta.',
    };
  }

  const pagadoEl = parseDateAr(fechaText);
  if (pagadoEl === null) {
    return { ok: false, field: 'fecha', message: 'Escribí la fecha así: DD/MM/AAAA.' };
  }
  if (pagadoEl > context.today) {
    return { ok: false, field: 'fecha', message: 'La fecha del cobro no puede ser futura.' };
  }
  if (pagadoEl < context.vendidaEl) {
    return {
      ok: false,
      field: 'fecha',
      message: 'El cobro no puede ser anterior a la fecha de la venta.',
    };
  }
  return { ok: true, montoCentavos: monto, pagadoEl };
}
