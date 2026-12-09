import type { Sale, SaleDetail } from '@/features/sales/domain/sale';

import type { Client } from './client';
import { clientAccountHtml } from './clientAccountHtml';

const client: Client = {
  id: 'c1',
  nombre: 'Marta <Gim>',
  telefono: null,
  cumpleanos: null,
  notas: null,
  createdAt: '',
  updatedAt: '',
};

const sale = (id: string, saldo: number, estado: Sale['estado'] = 'activa'): Sale => ({
  id,
  clientId: 'c1',
  clientName: 'Marta',
  vendidaEl: '2026-11-01',
  venceEl: '2026-11-20',
  notas: null,
  estado,
  totalCentavos: 1000000,
  pagadoCentavos: 1000000 - saldo,
  saldoCentavos: saldo,
  createdAt: '',
});

describe('clientAccountHtml', () => {
  it('lista las ventas activas, escapa el nombre y muestra el saldo', () => {
    const html = clientAccountHtml(
      client,
      [sale('a', 600000), sale('b', 400000, 'anulada')],
      '2026-11-10',
    );
    expect(html).toContain('Marta &lt;Gim&gt;');
    expect(html).not.toContain('Marta <Gim>');
    expect(html).toContain('01/11/2026');
    expect(html).toContain('Saldo pendiente: $ 6.000');
    expect(html.match(/<tr>/g)).toHaveLength(2); // encabezado + una venta activa
  });

  it('avisa si no hay ventas', () => {
    expect(clientAccountHtml(client, [], '2026-11-10')).toContain('Sin ventas registradas.');
  });

  it('con detalle: productos, cobros, saldo por compra, pagadas resumidas y saldo total', () => {
    const owed: SaleDetail = {
      ...sale('a', 600000),
      items: [
        {
          id: 'i',
          productId: 'p',
          nombreProducto: 'Labial <Rojo>',
          cantidad: 2,
          precioCentavos: 300000,
          costoCentavos: 0,
          precioListaCentavos: 350000,
        },
        {
          id: 'j',
          productId: 'q',
          nombreProducto: 'Crema',
          cantidad: 1,
          precioCentavos: 100000,
          costoCentavos: 0,
          precioListaCentavos: null,
        },
      ],
      payments: [
        {
          id: 'p1',
          montoCentavos: 400000,
          medio: 'transferencia',
          pagadoEl: '2026-11-05',
          createdAt: '',
        },
      ],
    };
    const html = clientAccountHtml(
      client,
      [sale('a', 600000), { ...sale('b', 0), vendidaEl: '2026-10-01' }],
      '2026-11-10',
      [owed],
    );
    expect(html).toContain('Labial &lt;Rojo&gt;');
    expect(html).not.toContain('Labial <Rojo>');
    expect(html).toContain('Precio c/u');
    expect(html).toContain('Precio c/desc.');
    // con descuento: lista $ 3.500, cobrado $ 3.000, subtotal 2 x $ 3.000
    expect(html).toContain(
      '<td class="num">2</td>\n  <td class="num">$ 3.500</td>\n  <td class="num">$ 3.000</td>\n  <td class="num">$ 6.000</td>',
    );
    // lista null: repite el mismo precio en ambas columnas
    expect(html).toContain(
      '<td class="num">1</td>\n  <td class="num">$ 1.000</td>\n  <td class="num">$ 1.000</td>\n  <td class="num">$ 1.000</td>',
    );
    expect(html).toContain('Transferencia');
    expect(html).toContain('05/11/2026');
    expect(html).toContain('Saldo: $ 6.000');
    expect(html).toContain('Compras pagadas');
    expect(html).toContain('01/10/2026');
    expect(html).toContain('Saldo total pendiente: $ 6.000');
  });
});
