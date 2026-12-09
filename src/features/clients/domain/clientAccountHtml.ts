import { formatDateAr } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { escapeHtml, pdfDocument } from '@/core/share/pdfHtml';
import {
  mediumLabel,
  totalPorCobrar,
  type Sale,
  type SaleDetail,
} from '@/features/sales/domain/sale';

import type { Client } from './client';
import { listPriceCentavos } from './itemPricing';

const e = escapeHtml;

function detailSection(sale: SaleDetail): string {
  const items = sale.items
    .map(
      (item) => `<tr>
  <td>${e(item.nombreProducto)}</td>
  <td class="num">${item.cantidad}</td>
  <td class="num">${e(formatArs(listPriceCentavos(item)))}</td>
  <td class="num">${e(formatArs(item.precioCentavos))}</td>
  <td class="num">${e(formatArs(item.cantidad * item.precioCentavos))}</td>
</tr>`,
    )
    .join('\n');
  const payments =
    sale.payments.length === 0
      ? '<p>Todavía no hay cobros.</p>'
      : `<table>
<thead><tr><th>Cobro</th><th>Medio</th><th class="num">Monto</th></tr></thead>
<tbody>
${sale.payments
  .map(
    (p) =>
      `<tr><td>${e(formatDateAr(p.pagadoEl))}</td><td>${e(mediumLabel(p.medio))}</td><td class="num">${e(formatArs(p.montoCentavos))}</td></tr>`,
  )
  .join('\n')}
</tbody>
</table>`;
  return `<h2 style="color:#D6006E;font-size:15px;margin:20px 0 4px">Compra del ${e(formatDateAr(sale.vendidaEl))}${sale.venceEl ? ` · vence el ${e(formatDateAr(sale.venceEl))}` : ''}</h2>
<table>
<thead><tr><th style="width:38%">Producto</th><th class="num">Cant.</th><th class="num">Precio c/u</th><th class="num">Precio c/desc.</th><th class="num">Subtotal</th></tr></thead>
<tbody>
${items}
</tbody>
</table>
<p class="total">Total: ${e(formatArs(sale.totalCentavos))}</p>
${payments}
<p>Pagado: ${e(formatArs(sale.pagadoCentavos))} · <strong>Saldo: ${e(formatArs(sale.saldoCentavos))}</strong></p>`;
}

/**
 * HTML de la cuenta corriente de una clienta. Con `details` (ventas activas con saldo, con sus
 * productos y cobros) muestra cada compra completa; las ya pagadas quedan en una lista resumida.
 */
export function clientAccountHtml(
  client: Client,
  sales: Sale[],
  today: string,
  details: SaleDetail[] = [],
): string {
  const active = sales.filter((sale) => sale.estado === 'activa');
  const head = `<h1>Cuenta corriente</h1>
<p class="sub">${e(client.nombre)} · al ${e(formatDateAr(today))}</p>`;
  const saldo = totalPorCobrar(sales);

  if (details.length > 0) {
    const paid = active.filter((sale) => sale.saldoCentavos === 0);
    const paidList =
      paid.length === 0
        ? ''
        : `<h2 style="color:#D6006E;font-size:15px;margin:20px 0 4px">Compras pagadas</h2>
<table>
<thead><tr><th>Compra</th><th class="num">Total</th></tr></thead>
<tbody>
${paid.map((s) => `<tr><td>${e(formatDateAr(s.vendidaEl))}</td><td class="num">${e(formatArs(s.totalCentavos))}</td></tr>`).join('\n')}
</tbody>
</table>`;
    const body = `${head}
${details.map(detailSection).join('\n')}
${paidList}
<p style="font-size:20px;font-weight:700;color:#D6006E;margin-top:24px">Saldo total pendiente: ${e(formatArs(saldo))}</p>`;
    return pdfDocument(`Cuenta corriente - ${client.nombre}`, body);
  }

  const rows = active
    .map(
      (sale) => `<tr>
  <td>${e(formatDateAr(sale.vendidaEl))}</td>
  <td>${e(sale.venceEl ? formatDateAr(sale.venceEl) : '-')}</td>
  <td class="num">${e(formatArs(sale.totalCentavos))}</td>
  <td class="num">${e(formatArs(sale.pagadoCentavos))}</td>
  <td class="num">${e(formatArs(sale.saldoCentavos))}</td>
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
  const body = `${head}
${table}
<p><strong>Saldo pendiente: ${e(formatArs(saldo))}</strong></p>`;
  return pdfDocument(`Cuenta corriente - ${client.nombre}`, body);
}
