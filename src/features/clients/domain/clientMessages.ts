import { formatDateAr } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import type { SaleDetail } from '@/features/sales/domain/sale';

import { hasDiscount, listPriceCentavos } from './itemPricing';

/** Primer nombre de la clienta, para que el mensaje suene cercano. */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}

/** Mensaje genérico para empezar una conversación. */
export function genericMessage(name: string): string {
  const first = firstName(name);
  return first ? `Hola ${first}, ¿cómo estás?` : 'Hola, ¿cómo estás?';
}

/** Saludo de cumpleaños. */
export function birthdayMessage(name: string): string {
  const first = firstName(name);
  return `¡Feliz cumple${first ? `, ${first}` : ''}! Te mando un abrazo grande y espero que tengas un día hermoso. 🎂`;
}

export type PaymentReminderInput = {
  name: string;
  saldoCentavos: number;
  /** Fecha ISO de vencimiento, si la venta tiene una. */
  venceEl?: string | null;
  /** Hoy (ISO): permite decir «venció» si la fecha ya pasó. */
  today?: string;
};

/** Recordatorio amable de cobro con el saldo pendiente y, si hay, el vencimiento. */
export function paymentReminderMessage({
  name,
  saldoCentavos,
  venceEl,
  today,
}: PaymentReminderInput): string {
  const saldo = formatArs(saldoCentavos);
  let due = '';
  if (venceEl) {
    const vencida = today !== undefined && venceEl < today;
    due = vencida
      ? `, que venció el ${formatDateAr(venceEl)}`
      : `, con vencimiento el ${formatDateAr(venceEl)}`;
  }
  const first = firstName(name);
  return `Hola${first ? ` ${first}` : ''}, ¿cómo estás? Te escribo para recordarte que tenés un saldo pendiente de ${saldo}${due}. Cualquier duda me avisás. ¡Gracias!`;
}

/** Resumen de cuenta para WhatsApp: cada compra con sus productos, cobros y saldo. */
export function accountDetailMessage(name: string, sales: SaleDetail[], today: string): string {
  const owed = sales.filter((sale) => sale.estado === 'activa' && sale.saldoCentavos > 0);
  const first = firstName(name);
  const blocks = owed.map((sale) => {
    const lines = [`Compra del ${formatDateAr(sale.vendidaEl)}:`];
    for (const item of sale.items) {
      const subtotal = formatArs(item.cantidad * item.precioCentavos);
      lines.push(
        hasDiscount(item)
          ? `• ${item.cantidad} × ${item.nombreProducto} — c/u ${formatArs(listPriceCentavos(item))}, con desc. ${formatArs(item.precioCentavos)} → ${subtotal}`
          : `• ${item.cantidad} × ${item.nombreProducto} — ${formatArs(item.precioCentavos)} c/u → ${subtotal}`,
      );
    }
    const pagos =
      sale.payments.length > 0
        ? ` (${sale.payments.map((p) => `${formatArs(p.montoCentavos)} el ${formatDateAr(p.pagadoEl)}`).join(', ')})`
        : '';
    lines.push(
      `Total: ${formatArs(sale.totalCentavos)} · Pagaste: ${formatArs(sale.pagadoCentavos)}${pagos} · Te queda: ${formatArs(sale.saldoCentavos)}`,
    );
    if (sale.venceEl) {
      lines.push(`${sale.venceEl < today ? 'Venció' : 'Vence'} el ${formatDateAr(sale.venceEl)}`);
    }
    return lines.join('\n');
  });
  const total = owed.reduce((sum, sale) => sum + sale.saldoCentavos, 0);
  return [
    `Hola${first ? ` ${first}` : ''}, ¿cómo estás? Te paso el detalle de tu cuenta:`,
    ...blocks,
    `Saldo total pendiente: ${formatArs(total)}`,
    'Cualquier duda me avisás. ¡Gracias!',
  ].join('\n\n');
}
