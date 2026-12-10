import type { SaleDetail } from './sale';
import { saleReceiptHtml } from './saleReceiptHtml';

const base: SaleDetail = {
  id: 'abcdef12-3456-7890',
  clientId: 'c1',
  clientName: 'Marta <b>Gómez</b>',
  vendidaEl: '2026-11-02',
  venceEl: '2026-12-01',
  notas: 'Entrega <script>x</script>',
  estado: 'activa',
  totalCentavos: 1200000,
  pagadoCentavos: 400000,
  saldoCentavos: 800000,
  createdAt: '',
  items: [
    {
      id: 'i1',
      productId: 'p1',
      nombreProducto: 'Crema <i>& co</i>',
      cantidad: 2,
      precioCentavos: 600000,
      precioListaCentavos: 700000,
      costoCentavos: 0,
    },
  ],
  payments: [
    {
      id: 'p',
      montoCentavos: 400000,
      medio: 'transferencia',
      pagadoEl: '2026-11-03',
      createdAt: '',
    },
  ],
};

describe('saleReceiptHtml', () => {
  it('arma encabezado, número, total, pagos, saldo y leyenda', () => {
    const html = saleReceiptHtml(base, 'Mel <Mary Kay>');
    expect(html).toContain('Mel &lt;Mary Kay&gt;');
    expect(html).toContain('Comprobante de venta N° ABCDEF12');
    expect(html).toContain('02/11/2026');
    expect(html).toContain('Total: $ 12.000');
    expect(html).toContain('Transferencia');
    expect(html).toContain('Saldo pendiente: $ 8.000');
    expect(html).toContain('vence el 01/12/2026');
    expect(html).toContain('Documento no válido como factura.');
    expect(html).toContain('Generado con Bella Gestión');
    expect(html).not.toContain('ANULADA');
  });

  it('escapa los textos de la usuaria', () => {
    const html = saleReceiptHtml(base, null);
    expect(html).toContain('Marta &lt;b&gt;Gómez&lt;/b&gt;');
    expect(html).toContain('Crema &lt;i&gt;&amp; co&lt;/i&gt;');
    expect(html).toContain('Entrega &lt;script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('sin clienta dice Consumidor final y sin nombre de vendedora usa Bella Gestión', () => {
    const html = saleReceiptHtml({ ...base, clientName: null }, '  ');
    expect(html).toContain('Consumidor final');
    expect(html).toContain('>Bella Gestión</p>');
  });

  it('muestra Pagada cuando no hay saldo', () => {
    const html = saleReceiptHtml(
      { ...base, saldoCentavos: 0, pagadoCentavos: 1200000, venceEl: null },
      null,
    );
    expect(html).toContain('Pagada');
    expect(html).not.toContain('Saldo pendiente');
  });

  it('marca ANULADA en ventas anuladas', () => {
    expect(saleReceiptHtml({ ...base, estado: 'anulada' }, null)).toContain('ANULADA');
  });
});
