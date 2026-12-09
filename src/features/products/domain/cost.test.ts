import { costoConDescuento, fieldsWithDefaultCosto, withDefaultCosto } from './cost';

const form = {
  nombre: 'Gel',
  codigo: '',
  costoCentavos: '',
  precioCentavos: '35.000',
  stock: '1',
  stockMinimo: '1',
};

describe('costo con descuento', () => {
  it('calcula el costo como precio al público menos el descuento', () => {
    expect(costoConDescuento(3_500_000, 30)).toBe(2_450_000);
    expect(costoConDescuento(3_500_000, 0)).toBe(3_500_000);
    expect(costoConDescuento(999, 45)).toBe(549);
  });

  it('completa el costo vacío con el precio y el descuento', () => {
    expect(withDefaultCosto(form, 30).costoCentavos).toBe('24500');
  });

  it('respeta el costo que escribió la consultora', () => {
    expect(withDefaultCosto({ ...form, costoCentavos: '20.000' }, 30).costoCentavos).toBe('20.000');
  });

  it('no inventa un costo si el precio está vacío o es inválido', () => {
    expect(withDefaultCosto({ ...form, precioCentavos: '' }, 30).costoCentavos).toBe('');
    expect(withDefaultCosto({ ...form, precioCentavos: 'abc' }, 30).costoCentavos).toBe('');
  });

  it('en filas importadas, costo 0 se calcula desde el precio', () => {
    const fields = {
      nombre: 'Gel',
      codigo: null,
      costoCentavos: 0,
      precioCentavos: 1_000_000,
      stock: 1,
      stockMinimo: 1,
    };
    expect(fieldsWithDefaultCosto(fields, 40).costoCentavos).toBe(600_000);
    expect(fieldsWithDefaultCosto({ ...fields, costoCentavos: 5 }, 40).costoCentavos).toBe(5);
    expect(fieldsWithDefaultCosto({ ...fields, precioCentavos: 0 }, 40).costoCentavos).toBe(0);
  });
});
