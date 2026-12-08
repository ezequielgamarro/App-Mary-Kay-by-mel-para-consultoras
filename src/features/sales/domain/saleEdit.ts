import { formatDateAr, parseDateAr } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { centsToInput } from '@/core/money/parseArs';

import {
  buildSaleItems,
  MAX_NOTES,
  type DraftField,
  type DraftLine,
  type SaleDetail,
  type SaleDraft,
  type SaleInput,
} from './sale';

/** Lo que se envía a la base para editar una venta activa (los cobros no se tocan). */
export type SaleUpdateInput = {
  clientId: string | null;
  /** Fecha ISO (AAAA-MM-DD). */
  vendidaEl: string;
  venceEl: string | null;
  notas: string | null;
  items: SaleInput['items'];
};

/** Datos de la venta original que necesita la validación de la edición. */
export type SaleEditContext = {
  pagadoCentavos: number;
  /** Vencimiento guardado: se puede conservar aunque ya haya pasado. */
  originalVenceEl: string | null;
};

/** Borrador listo para editar una venta, con las unidades que vuelven al stock al guardar. */
export type SaleEditDraft = {
  draft: SaleDraft;
  /** Fecha de la venta como DD/MM/AAAA. */
  vendidaEl: string;
  /** Unidades vendidas por producto: al editar vuelven al stock, así que se pueden volver a usar. */
  soldUnits: Record<string, number>;
};

export type SaleEditPrepareResult =
  { ok: true; edit: SaleEditDraft } | { ok: false; message: string };

export const NOT_EDITABLE_DELETED_PRODUCT =
  'Esta venta tiene productos que ya borraste del catálogo, así que no se puede editar. Si hace falta, borrala y cargala de nuevo.';

/**
 * Arma el borrador de edición a partir de la venta guardada y el stock actual del catálogo.
 * El tope de cada renglón es el stock actual más lo que ya vendió esta venta (vuelve al guardar).
 */
export function draftFromSale(
  sale: SaleDetail,
  stockById: Record<string, number>,
): SaleEditPrepareResult {
  if (sale.estado !== 'activa') {
    return { ok: false, message: 'Una venta anulada no se puede editar.' };
  }
  const soldUnits: Record<string, number> = {};
  const lines: DraftLine[] = [];
  for (const item of sale.items) {
    if (item.productId === null || stockById[item.productId] === undefined) {
      return { ok: false, message: NOT_EDITABLE_DELETED_PRODUCT };
    }
    const productId = item.productId;
    soldUnits[productId] = (soldUnits[productId] ?? 0) + item.cantidad;
    const existing = lines.find((line) => line.productId === productId);
    if (existing) {
      existing.cantidad = String(Number(existing.cantidad) + item.cantidad);
    } else {
      lines.push({
        productId,
        nombre: item.nombreProducto,
        stock: 0,
        cantidad: String(item.cantidad),
        precio: centsToInput(item.precioCentavos),
      });
    }
  }
  for (const line of lines) {
    line.stock = (stockById[line.productId] ?? 0) + (soldUnits[line.productId] ?? 0);
  }
  return {
    ok: true,
    edit: {
      draft: {
        clientId: sale.clientId,
        lines,
        venceEl: formatDateAr(sale.venceEl),
        notas: sale.notas ?? '',
        pago: '',
        medio: 'efectivo',
      },
      vendidaEl: formatDateAr(sale.vendidaEl),
      soldUnits,
    },
  };
}

export type UpdateBuildResult =
  | { ok: true; input: SaleUpdateInput; totalCentavos: number; saldoCentavos: number }
  | { ok: false; message: string; field: DraftField };

/** Valida la edición con las mismas reglas que la base (`update_sale`) y arma lo que se envía. */
export function buildSaleUpdateInput(
  draft: SaleDraft,
  vendidaElText: string,
  context: SaleEditContext,
  today: string,
): UpdateBuildResult {
  const fail = (field: DraftField, message: string): UpdateBuildResult => ({
    ok: false,
    field,
    message,
  });

  const lines = buildSaleItems(draft.lines);
  if (!lines.ok) return lines;
  const { items, totalCentavos } = lines;
  if (totalCentavos < context.pagadoCentavos) {
    return fail(
      'lines',
      `El total no puede quedar por debajo de lo ya cobrado (${formatArs(context.pagadoCentavos)}). Borrá un cobro primero.`,
    );
  }

  const vendidaEl = parseDateAr(vendidaElText);
  if (vendidaEl === null) return fail('vendidaEl', 'Ingresá la fecha como DD/MM/AAAA.');
  if (vendidaEl > today) return fail('vendidaEl', 'La fecha de la venta no puede ser futura.');

  const saldoCentavos = totalCentavos - context.pagadoCentavos;
  if (saldoCentavos > 0 && draft.clientId === null) {
    return fail('cliente', 'Para dejar saldo pendiente elegí una clienta.');
  }

  let venceEl: string | null = null;
  if (saldoCentavos > 0 && draft.venceEl.trim() !== '') {
    venceEl = parseDateAr(draft.venceEl);
    if (venceEl === null) return fail('venceEl', 'Ingresá la fecha como DD/MM/AAAA.');
    if (venceEl < today && venceEl !== context.originalVenceEl) {
      return fail('venceEl', 'La fecha de vencimiento ya pasó.');
    }
  }

  const notas = draft.notas.trim();
  if (notas.length > MAX_NOTES) {
    return fail('notas', `Las notas son muy largas (máximo ${MAX_NOTES} caracteres).`);
  }

  return {
    ok: true,
    totalCentavos,
    saldoCentavos,
    input: {
      clientId: draft.clientId,
      vendidaEl,
      venceEl,
      notas: notas === '' ? null : notas,
      items,
    },
  };
}
