import type { Sale } from '@/features/sales/domain/sale';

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
});
