import { formatPoints } from './formatPoints';

describe('formatPoints', () => {
  it('usa separador de miles y singular/plural', () => {
    expect(formatPoints(12500)).toBe('12.500 puntos');
    expect(formatPoints(1)).toBe('1 punto');
    expect(formatPoints(0)).toBe('0 puntos');
  });
});
