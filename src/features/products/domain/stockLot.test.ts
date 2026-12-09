import { nearestDiscount } from './cost';
import { lotOriginLabel, lotSummary } from './stockLot';

describe('lotSummary', () => {
  it('muestra unidades, costo y descuento', () => {
    expect(lotSummary({ restante: 3, costoCentavos: 2_450_000, descuentoPct: 35 })).toBe(
      '3 u. · $ 24.500 c/u · 35 %',
    );
  });
  it('avisa si no quedó anotado el descuento', () => {
    expect(lotSummary({ restante: 1, costoCentavos: 2_450_000, descuentoPct: null })).toBe(
      '1 u. · $ 24.500 c/u · sin descuento anotado',
    );
  });
});

describe('lotOriginLabel', () => {
  it('nombra el origen en palabras de la consultora', () => {
    const createdAt = '2026-11-12T15:00:00';
    expect(lotOriginLabel({ origen: 'pedido', createdAt })).toBe('Del pedido del 12/11');
    expect(lotOriginLabel({ origen: 'manual', createdAt })).toBe('Cargado a mano');
    expect(lotOriginLabel({ origen: 'inicial', createdAt })).toBe('Lo que ya tenías');
    expect(lotOriginLabel({ origen: 'ajuste', createdAt })).toBe('Ajuste');
  });
});

describe('nearestDiscount', () => {
  it('elige el tramo más cercano y, en empate, el menor', () => {
    expect(nearestDiscount(35)).toBe(35);
    expect(nearestDiscount(42)).toBe(40);
    expect(nearestDiscount(30)).toBe(25);
    expect(nearestDiscount(60)).toBe(45);
    expect(nearestDiscount(3)).toBe(0);
  });
});
