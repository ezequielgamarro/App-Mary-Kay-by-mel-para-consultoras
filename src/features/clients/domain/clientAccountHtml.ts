import { formatDateAr } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { escapeHtml, pdfDocument } from '@/core/share/pdfHtml';
import { totalPorCobrar, type Sale } from '@/features/sales/domain/sale';

import type { Client } from './client';

/** HTML de la cuenta corriente de una clienta: sus ventas activas, lo pagado y el saldo. */
export function clientAccountHtml(client: Client, sales: Sale[], today: string): string {
  const active = sales.filter((sale) => sale.estado === 'activa');
  const rows = active
    .map(
      (sale) => `<tr>
  <td>${escapeHtml(formatDateAr(sale.vendidaEl))}</td>
  <td>${escapeHtml(sale.venceEl ? formatDateAr(sale.venceEl) : '-')}</td>
  <td class="num">${escapeHtml(formatArs(sale.totalCentavos))}</td>
  <td class="num">${escapeHtml(formatArs(sale.pagadoCentavos))}</td>
  <td class="num">${escapeHtml(formatArs(sale.saldoCentavos))}</td>
</tr>`,
    )
    .join('\n');
  const table =
    active.length === 0
      ? '<p>Sin ventas registradas.</p>'
      : `<table>
<thead><tr><th>Venta</th><th>Vence</th><th class="num">Total</th><th class="num">Pagado</th><th class="num">Saldo</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  const body = `<h1>Cuenta corriente</h1>
<p class="sub">${escapeHtml(client.nombre)} · al ${escapeHtml(formatDateAr(today))}</p>
${table}
<p><strong>Saldo pendiente: ${escapeHtml(formatArs(totalPorCobrar(sales)))}</strong></p>`;
  return pdfDocument(`Cuenta corriente - ${client.nombre}`, body);
}
