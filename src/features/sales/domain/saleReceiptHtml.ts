import { formatDateAr } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { escapeHtml, pdfDocument } from '@/core/share/sharePdf';

import { mediumLabel, type SaleDetail } from './sale';

const e = escapeHtml;

const SECTION = 'color:#D6006E;font-size:15px;margin:20px 0 4px';

/** Número del comprobante: los primeros 8 caracteres del id de la venta, en mayúscula. */
export function receiptNumber(saleId: string): string {
  return saleId.slice(0, 8).toUpperCase();
}

function itemsTable(sale: SaleDetail): string {
  const rows = sale.items
    .map((item) => {
      const list = item.precioListaCentavos;
      const discounted = list !== null && list > item.precioCentavos;
      const unit = discounted
        ? `<s>${e(formatArs(list))}</s> ${e(formatArs(item.precioCentavos))}`
        : e(formatArs(item.precioCentavos));
      return `<tr>
  <td>${e(item.nombreProducto)}</td>
  <td class="num">${item.cantidad}</td>
  <td class="num">${unit}</td>
  <td class="num">${e(formatArs(item.cantidad * item.precioCentavos))}</td>
</tr>`;
    })
    .join('\n');
  return `<table>
<thead><tr><th style="width:44%">Producto</th><th class="num">Cant.</th><th class="num">Precio c/u</th><th class="num">Subtotal</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
}

function paymentsSection(sale: SaleDetail): string {
  if (sale.payments.length === 0) return '<p>Todavía no hay pagos registrados.</p>';
  const rows = sale.payments
    .map(
      (p) =>
        `<tr><td>${e(formatDateAr(p.pagadoEl))}</td><td>${e(mediumLabel(p.medio))}</td><td class="num">${e(formatArs(p.montoCentavos))}</td></tr>`,
    )
    .join('\n');
  return `<table>
<thead><tr><th>Fecha</th><th>Medio</th><th class="num">Monto</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
}

/**
 * HTML del comprobante de venta (no es una factura). `sellerName` es el nombre de la consultora;
 * si no se conoce, el encabezado muestra solo «Bella Gestión».
 */
export function saleReceiptHtml(sale: SaleDetail, sellerName: string | null): string {
  const seller = sellerName?.trim() ? sellerName.trim() : 'Bella Gestión';
  const cancelled = sale.estado === 'anulada';
  const paid = !cancelled && sale.saldoCentavos === 0;

  const cancelledMark = cancelled
    ? '<p style="text-align:center;font-size:32px;font-weight:700;color:#b3261e;border:3px solid #b3261e;padding:8px;margin:12px 0">ANULADA</p>'
    : '';

  const balance = paid
    ? '<p style="font-size:16px;font-weight:700;color:#1b7f3b">Pagada</p>'
    : `<p>Pagado: ${e(formatArs(sale.pagadoCentavos))}</p>
<p style="font-size:16px;font-weight:700">Saldo pendiente: ${e(formatArs(sale.saldoCentavos))}${sale.venceEl ? ` · vence el ${e(formatDateAr(sale.venceEl))}` : ''}</p>`;

  const notes = sale.notas
    ? `<h2 style="${SECTION}">Notas</h2>
<p>${e(sale.notas).replace(/\r?\n/g, '<br />')}</p>`
    : '';

  const body = `<p style="font-size:14px;font-weight:700;margin:0">${e(seller)}</p>
<h1>Comprobante de venta N° ${e(receiptNumber(sale.id))}</h1>
<p class="sub">Fecha: ${e(formatDateAr(sale.vendidaEl))} · Clienta: ${e(sale.clientName ?? 'Consumidor final')}</p>
${cancelledMark}
${itemsTable(sale)}
<p class="total" style="font-size:18px;color:#D6006E">Total: ${e(formatArs(sale.totalCentavos))}</p>
<h2 style="${SECTION}">Pagos realizados</h2>
${paymentsSection(sale)}
${balance}
${notes}
<p style="margin-top:24px;font-weight:700">Documento no válido como factura.</p>`;
  return pdfDocument(`Comprobante de venta ${receiptNumber(sale.id)}`, body);
}
