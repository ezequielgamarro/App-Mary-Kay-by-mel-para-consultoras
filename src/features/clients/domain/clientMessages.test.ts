import type { SaleDetail } from '@/features/sales/domain/sale';

import {
  accountDetailMessage,
  birthdayMessage,
  genericMessage,
  paymentReminderMessage,
} from './clientMessages';

const detail = (over: Partial<SaleDetail> = {}): SaleDetail => ({
  id: 's1',
  clientId: 'c1',
  clientName: 'Marta',
  vendidaEl: '2026-11-12',
  venceEl: '2026-12-20',
  notas: null,
  estado: 'activa',
  totalCentavos: 5600000,
  pagadoCentavos: 1000000,
  saldoCentavos: 4600000,
  createdAt: '',
  items: [
    {
      id: 'i1',
      productId: 'p1',
      nombreProducto: 'Labial Gel Semi-Mate – Rojo',
      cantidad: 2,
      precioCentavos: 1800000,
      costoCentavos: 0,
      precioListaCentavos: 2000000,
    },
    {
      id: 'i2',
      productId: 'p2',
      nombreProducto: 'Crema de manos',
      cantidad: 1,
      precioCentavos: 2000000,
      costoCentavos: 0,
      precioListaCentavos: null,
    },
  ],
  payments: [
    { id: 'p1', montoCentavos: 1000000, medio: 'efectivo', pagadoEl: '2026-11-15', createdAt: '' },
  ],
  ...over,
});

describe('clientMessages', () => {
  it('saluda por el primer nombre', () => {
    expect(genericMessage('Marta Giménez')).toBe('Hola Marta, ¿cómo estás?');
  });

  it('si no hay nombre, saluda sin nombre', () => {
    expect(genericMessage('   ')).toBe('Hola, ¿cómo estás?');
    expect(birthdayMessage('')).toContain('¡Feliz cumple! ');
    expect(paymentReminderMessage({ name: '', saldoCentavos: 100000 })).toContain(
      'Hola, ¿cómo estás? Te escribo',
    );
  });

  it('saluda el cumpleaños', () => {
    expect(birthdayMessage('Lucía Paz')).toContain('¡Feliz cumple, Lucía!');
  });

  it('recuerda el saldo sin vencimiento', () => {
    const msg = paymentReminderMessage({ name: 'Marta Giménez', saldoCentavos: 600000 });
    expect(msg).toContain('Hola Marta');
    expect(msg).toContain('$ 6.000');
    expect(msg).not.toContain('vencimiento');
  });

  it('incluye el vencimiento futuro y avisa si ya venció', () => {
    const base = { name: 'Ana', saldoCentavos: 100000, venceEl: '2026-11-20' };
    expect(paymentReminderMessage({ ...base, today: '2026-11-10' })).toContain(
      'con vencimiento el 20/11/2026',
    );
    expect(paymentReminderMessage({ ...base, today: '2026-11-25' })).toContain(
      'que venció el 20/11/2026',
    );
  });
});

describe('accountDetailMessage', () => {
  it('detalla productos, cobros y saldo de cada compra con deuda', () => {
    const paid = detail({ id: 's2', saldoCentavos: 0, pagadoCentavos: 5600000 });
    const message = accountDetailMessage('Marta Giménez', [detail(), paid], '2026-12-01');
    expect(message).toBe(
      [
        'Hola Marta, ¿cómo estás? Te paso el detalle de tu cuenta:',
        [
          'Compra del 12/11/2026:',
          '• 2 × Labial Gel Semi-Mate – Rojo — c/u $ 20.000, con desc. $ 18.000 → $ 36.000',
          '• 1 × Crema de manos — $ 20.000 c/u → $ 20.000',
          'Total: $ 56.000 · Pagaste: $ 10.000 ($ 10.000 el 15/11/2026) · Te queda: $ 46.000',
          'Vence el 20/12/2026',
        ].join('\n'),
        'Saldo total pendiente: $ 46.000',
        'Cualquier duda me avisás. ¡Gracias!',
      ].join('\n\n'),
    );
  });

  it('sin cobros ni vencimiento omite esos datos y avisa si ya venció', () => {
    const none = accountDetailMessage(
      'Ana',
      [detail({ payments: [], pagadoCentavos: 0, saldoCentavos: 5600000, venceEl: null })],
      '2026-12-01',
    );
    expect(none).toContain('Pagaste: $ 0 · Te queda: $ 56.000');
    expect(none).not.toContain('Vence');
    expect(accountDetailMessage('Ana', [detail()], '2027-01-01')).toContain('Venció el 20/12/2026');
  });
});
