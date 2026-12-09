import { formatDateAr, parseDateAr } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { formatPoints } from '@/core/number/formatPoints';

import type { DiscountPct } from './discount';
import { chosenQuantity, type SuggestionLine } from './order';

export type OrderStatus = 'pendiente' | 'recibido' | 'cancelado';

export type OrderRecordItem = {
  id: string;
  productId: string | null;
  nombreProducto: string;
  cantidad: number;
  costoCentavos: number;
  precioCentavos: number;
  /** SKU del catálogo; null en los pedidos viejos o armados a mano. */
  catalogoSku: string | null;
  /** Puntos por unidad; null en los pedidos viejos. */
  puntos: number | null;
};

/** Pedido guardado en el historial. */
export type OrderRecord = {
  id: string;
  /** Fecha ISO (AAAA-MM-DD) en que se hizo el pedido. */
  pedidoEl: string;
  estado: OrderStatus;
  notas: string | null;
  /** Puntos que la consultora cargó a mano; null si todavía no los cargó. */
  puntos: number | null;
  /** Descuento con que se liquidó el pedido; null si todavía no lo anotó. */
  descuentoPct: DiscountPct | null;
  unidades: number;
  costoCentavos: number;
  ventaCentavos: number;
  createdAt: string;
};

export type OrderRecordDetail = OrderRecord & { items: OrderRecordItem[] };

/** Lo que se envía a la base para guardar un pedido (`pedidoEl` null = hoy). */
export type OrderInput = {
  notas: string | null;
  puntos: number | null;
  pedidoEl: string | null;
  items: { productId: string; cantidad: number }[];
};

/** Lo que se envía a la base para guardar un pedido armado con el catálogo (`pedidoEl` null = hoy). */
export type CatalogOrderInput = {
  items: { sku: string; cantidad: number }[];
  descuentoPct: DiscountPct;
  pedidoEl?: string | null;
  notas?: string | null;
};

/** Lo que escribe la usuaria al guardar un pedido: todo texto. */
export type OrderForm = { notas: string; puntos: string; fecha: string };

export const MAX_ORDER_NOTES = 2000;
export const MAX_ORDER_POINTS = 10_000_000;

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pendiente: 'Pendiente',
  recibido: 'Recibido',
  cancelado: 'Cancelado',
};

export type PointsInput = { puntos: number | null; pedidoEl: string };

/** Corrección de un pedido guardado: puntos, fecha y descuento (null = no cambiarlo). */
export type OrderPointsUpdate = PointsInput & { descuentoPct: DiscountPct | null };

export type BuildPointsResult =
  { ok: true; input: PointsInput } | { ok: false; field: 'puntos' | 'fecha'; message: string };

/** Valida puntos (entero 0 a 10.000.000, vacío = sin cargar) y fecha (DD/MM/AAAA, no futura). */
export function buildPointsInput(
  puntosText: string,
  fechaText: string,
  today: string,
): BuildPointsResult {
  const text = puntosText.trim().replace(/\./g, '');
  let puntos: number | null = null;
  if (text !== '') {
    puntos = /^\d+$/.test(text) ? Number(text) : NaN;
    if (!Number.isSafeInteger(puntos) || puntos > MAX_ORDER_POINTS) {
      return {
        ok: false,
        field: 'puntos',
        message: 'Ingresá los puntos como un número entero, por ejemplo 120.',
      };
    }
  }
  const pedidoEl = parseDateAr(fechaText);
  if (pedidoEl === null) {
    return { ok: false, field: 'fecha', message: 'Ingresá la fecha como DD/MM/AAAA.' };
  }
  if (pedidoEl > today) {
    return { ok: false, field: 'fecha', message: 'La fecha del pedido no puede ser futura.' };
  }
  return { ok: true, input: { puntos, pedidoEl } };
}

/** Lo que se envía a la base para anotar un pedido solo con puntos (sin productos). */
export type PointsOrderInput = {
  puntos: number;
  pedidoEl: string | null;
  notas: string | null;
  descuentoPct: DiscountPct | null;
};

/** La carga rápida suma el descuento elegido con los chips (null = no lo eligió). */
export type QuickOrderForm = OrderForm & { descuento?: DiscountPct | null };

export type BuildPointsOrderResult =
  | { ok: true; input: PointsOrderInput }
  | { ok: false; field: 'puntos' | 'fecha' | 'notas'; message: string };

/** Valida la carga rápida: los puntos son obligatorios; la fecha y la nota siguen las reglas de siempre. */
export function buildPointsOrderInput(form: QuickOrderForm, today: string): BuildPointsOrderResult {
  if (form.puntos.trim() === '') {
    return { ok: false, field: 'puntos', message: 'Ingresá los puntos del pedido.' };
  }
  const notas = form.notas.trim();
  if (notas.length > MAX_ORDER_NOTES) {
    return {
      ok: false,
      field: 'notas',
      message: `La nota es muy larga (máximo ${MAX_ORDER_NOTES}).`,
    };
  }
  const points = buildPointsInput(form.puntos, form.fecha, today);
  if (!points.ok) return points;
  if (points.input.puntos === null) {
    return { ok: false, field: 'puntos', message: 'Ingresá los puntos del pedido.' };
  }
  return {
    ok: true,
    input: {
      puntos: points.input.puntos,
      pedidoEl: points.input.pedidoEl,
      notas: notas === '' ? null : notas,
      descuentoPct: form.descuento ?? null,
    },
  };
}

export type BuildOrderResult =
  { ok: true; input: OrderInput } | { ok: false; field?: keyof OrderForm; message: string };

/** Arma lo que se guarda: líneas con cantidad mayor a 0, notas recortadas, puntos y fecha validados. */
export function buildOrderInput(
  lines: SuggestionLine[],
  quantities: Record<string, string>,
  form: OrderForm,
  today: string,
): BuildOrderResult {
  const items = lines
    .map((line) => ({ productId: line.productId, cantidad: chosenQuantity(line, quantities) }))
    .filter((item) => item.cantidad > 0);
  if (items.length === 0) return { ok: false, message: 'Elegí al menos un producto para pedir.' };
  const notas = form.notas.trim();
  if (notas.length > MAX_ORDER_NOTES) {
    return {
      ok: false,
      field: 'notas',
      message: `Las notas son muy largas (máximo ${MAX_ORDER_NOTES}).`,
    };
  }
  const points = buildPointsInput(form.puntos, form.fecha, today);
  if (!points.ok) return points;
  return {
    ok: true,
    input: {
      notas: notas === '' ? null : notas,
      puntos: points.input.puntos,
      pedidoEl: points.input.pedidoEl,
      items,
    },
  };
}

/** Puntos de los pedidos que cuentan (los cancelados no suman). */
export function totalPoints(orders: OrderRecord[]): number {
  return orders.reduce(
    (sum, order) => (order.estado === 'cancelado' ? sum : sum + (order.puntos ?? 0)),
    0,
  );
}

/** Puntos de los pedidos hechos en el mes de `today` (mismo año y mes). */
export function monthPoints(orders: OrderRecord[], today: string): number {
  const month = today.slice(0, 7);
  return totalPoints(orders.filter((order) => order.pedidoEl.slice(0, 7) === month));
}

/** Línea de resumen de un pedido guardado. */
export function orderSummaryText(order: OrderRecord): string {
  const unidades = order.unidades === 1 ? '1 unidad' : `${order.unidades} unidades`;
  const base = `${STATUS_LABEL[order.estado]} · ${unidades}`;
  return order.puntos === null ? base : `${base} · ${formatPoints(order.puntos)}`;
}

/** Línea de una fila del historial: estado y, si tiene productos, unidades y costo. */
export function orderRowText(order: OrderRecord): string {
  const estado = STATUS_LABEL[order.estado];
  if (order.unidades === 0) return estado;
  const unidades = order.unidades === 1 ? '1 unidad' : `${order.unidades} unidades`;
  return `${estado} · ${unidades} · costo ${formatArs(order.costoCentavos)}`;
}

/** Puntos de un renglón con puntos por unidad («2 × 32 = 64 puntos»); null si no los tiene. */
export function itemPointsText(item: OrderRecordItem): string | null {
  if (item.puntos === null) return null;
  return formatPoints(item.cantidad * item.puntos);
}

/** Texto del pedido guardado, listo para mandar. */
export function recordMessage(order: OrderRecordDetail): string {
  const rows = order.items.map((item) => `• ${item.cantidad} × ${item.nombreProducto}`);
  const unidades = order.unidades === 1 ? '1 unidad' : `${order.unidades} unidades`;
  return [
    `Pedido del ${formatDateAr(order.pedidoEl)}`,
    ...rows,
    `Total: ${unidades} · costo ${formatArs(order.costoCentavos)}`,
  ].join('\n');
}
