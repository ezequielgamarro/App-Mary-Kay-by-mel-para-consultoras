import { formatDateAr, todayIso } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { escapeHtml, pdfDocument } from '@/core/share/pdfHtml';

import { stockStatus, valorStockCentavos, type Product } from './product';

/** HTML del PDF de stock: una fila por producto, valor a costo y total, con el stock bajo marcado. */
export function buildStockPdf(products: Product[], today: string = todayIso()): string {
  const rows = products
    .map((p) => {
      const status = stockStatus(p);
      const flag = status === 'ok' ? '' : status === 'sin_stock' ? ' (sin stock)' : ' (stock bajo)';
      const style = status === 'ok' ? '' : ' style="color:#B3261E;font-weight:700"';
      return `<tr>
<td>${escapeHtml(p.nombre)}${p.codigo ? ` <small>${escapeHtml(p.codigo)}</small>` : ''}</td>
<td class="num"${style}>${p.stock}${flag}</td>
<td class="num">${p.stockMinimo}</td>
<td class="num">${formatArs(p.costoCentavos)}</td>
<td class="num">${formatArs(p.precioCentavos)}</td>
<td class="num">${formatArs(p.costoCentavos * p.stock)}</td>
</tr>`;
    })
    .join('\n');

  const body = `<h1>Stock de productos</h1>
<p class="sub">${escapeHtml(formatDateAr(today))} · ${products.length} productos</p>
<table>
<thead><tr><th>Producto</th><th class="num">Stock</th><th class="num">Mínimo</th><th class="num">Costo</th><th class="num">Precio</th><th class="num">Valor a costo</th></tr></thead>
<tbody>
${rows}
<tr class="total"><td colspan="5">Valor total del stock a costo</td><td class="num">${formatArs(valorStockCentavos(products))}</td></tr>
</tbody>
</table>`;
  return pdfDocument('Stock de productos', body);
}
