import { buildPaymentEdit, type PaymentEditContext } from './paymentEdit';

const context: PaymentEditContext = {
  totalCentavos: 1000000,
  pagadoCentavos: 600000,
  montoActualCentavos: 400000,
  vendidaEl: '2026-11-02',
  today: '2026-11-10',
};

describe('buildPaymentEdit', () => {
  it('acepta monto y fecha válidos y devuelve centavos y fecha ISO', () => {
    expect(buildPaymentEdit('3.500,50', '05/11/2026', context)).toEqual({
      ok: true,
      montoCentavos: 350050,
      pagadoEl: '2026-11-05',
    });
  });

  it('permite subir el monto hasta completar el total', () => {
    const r = buildPaymentEdit('8000', '10/11/2026', context);
    expect(r).toEqual({ ok: true, montoCentavos: 800000, pagadoEl: '2026-11-10' });
  });

  it('permite la fecha de la venta', () => {
    expect(buildPaymentEdit('10', '02/11/2026', context).ok).toBe(true);
  });

  it.each(['', 'abc', '0', '0,00'])('rechaza el monto %p', (text) => {
    const r = buildPaymentEdit(text, '05/11/2026', context);
    expect(r).toMatchObject({ ok: false, field: 'monto' });
  });

  it('rechaza un monto que haría pasar el total', () => {
    const r = buildPaymentEdit('8000,01', '05/11/2026', context);
    expect(r).toMatchObject({ ok: false, field: 'monto' });
  });

  it('rechaza una fecha mal escrita o inexistente', () => {
    expect(buildPaymentEdit('10', '2026-11-05', context)).toMatchObject({
      ok: false,
      field: 'fecha',
    });
    expect(buildPaymentEdit('10', '31/02/2026', context)).toMatchObject({
      ok: false,
      field: 'fecha',
    });
  });

  it('rechaza una fecha futura', () => {
    expect(buildPaymentEdit('10', '11/11/2026', context)).toEqual({
      ok: false,
      field: 'fecha',
      message: 'La fecha del cobro no puede ser futura.',
    });
  });

  it('rechaza una fecha anterior a la venta', () => {
    expect(buildPaymentEdit('10', '01/11/2026', context)).toMatchObject({
      ok: false,
      field: 'fecha',
    });
  });
});
