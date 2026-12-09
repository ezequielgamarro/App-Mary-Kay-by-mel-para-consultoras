import { addDays } from '@/core/date/dates';
import { nextBirthday } from '@/features/agenda/domain/agenda';
import type { Client } from '@/features/clients/domain/client';
import { stockStatus, type Product } from '@/features/products/domain/product';
import {
  recordatoriosDelDia,
  type CirculoBase,
  type ProgramOrder,
} from '@/features/programs/domain/programs';
import type { Sale } from '@/features/sales/domain/sale';

/** Días hacia adelante en que un cobro cuenta como «por vencer». */
export const DUE_SOON_DAYS = 3;

export type SummaryData = {
  sales: Sale[];
  clients: Client[];
  products: Product[];
  /** Pedidos para los recordatorios de Círculo Rosa y Consultora Estrella (opcional). */
  orders?: ProgramOrder[];
  /** «En tal mes iba por el mes N» del Círculo Rosa; null o ausente = contar solo con pedidos. */
  circuloBase?: CirculoBase | null;
};

export type DailySummary = { title: string; body: string };

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** «a, b y c»: separa con comas y cierra con «y». */
function joinParts(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
}

/**
 * Resumen del día para el aviso: cobros vencidos o por vencer (próximos 3 días), cumpleaños de
 * hoy y productos con stock bajo o sin stock (mismo criterio que `stockStatus`). Solo lleva
 * conteos, sin nombres de clientas, porque el aviso puede verse con el teléfono bloqueado.
 * Devuelve null si no hay nada.
 */
export function buildDailySummary(data: SummaryData, today: string): DailySummary | null {
  const limit = addDays(today, DUE_SOON_DAYS);

  let vencidos = 0;
  let porVencer = 0;
  for (const sale of data.sales) {
    if (sale.estado !== 'activa' || sale.saldoCentavos <= 0 || sale.venceEl === null) continue;
    if (sale.venceEl < today) vencidos++;
    else if (sale.venceEl <= limit) porVencer++;
  }

  const cumples = data.clients.filter(
    (c) => c.cumpleanos !== null && nextBirthday(c.cumpleanos, today) === today,
  ).length;

  let stockBajo = 0;
  let sinStock = 0;
  for (const product of data.products) {
    const status = stockStatus(product);
    if (status === 'bajo') stockBajo++;
    else if (status === 'sin_stock') sinStock++;
  }

  const parts: string[] = [];
  if (vencidos > 0) parts.push(plural(vencidos, 'cobro vencido', 'cobros vencidos'));
  if (porVencer > 0) parts.push(plural(porVencer, 'cobro por vencer', 'cobros por vencer'));
  if (cumples === 1) parts.push('hoy cumple años 1 clienta');
  if (cumples > 1) parts.push(`hoy cumplen años ${cumples} clientas`);
  if (stockBajo > 0)
    parts.push(plural(stockBajo, 'producto con stock bajo', 'productos con stock bajo'));
  if (sinStock > 0) parts.push(plural(sinStock, 'producto sin stock', 'productos sin stock'));
  parts.push(...recordatoriosDelDia(data.orders ?? [], today, data.circuloBase ?? null));

  if (parts.length === 0) return null;
  const body = joinParts(parts);
  return { title: 'Tu resumen de hoy', body: body.charAt(0).toUpperCase() + body.slice(1) };
}

export type PlannedNotice = { date: string; hour: number; title: string; body: string };

/** Días que se programan por adelantado; se recalcula cada vez que la app abre. */
export const NOTICE_WINDOW_DAYS = 7;

/**
 * Avisos de los próximos 7 días a la hora elegida. Si hoy ya pasó la hora, hoy no se agenda.
 * `currentHour` es la hora local actual (0-23).
 */
export function planNotices(
  data: SummaryData,
  today: string,
  hour: number,
  currentHour: number,
): PlannedNotice[] {
  const notices: PlannedNotice[] = [];
  for (let offset = 0; offset < NOTICE_WINDOW_DAYS; offset++) {
    if (offset === 0 && currentHour >= hour) continue;
    const date = addDays(today, offset);
    const summary = buildDailySummary(data, date);
    if (summary) notices.push({ date, hour, ...summary });
  }
  return notices;
}
