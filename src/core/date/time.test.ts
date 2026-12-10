import { formatHour, maskHourInput, parseHour } from './time';

describe('parseHour', () => {
  it('acepta formatos comunes', () => {
    expect(parseHour('1930')).toBe('19:30');
    expect(parseHour('9')).toBe('09:00');
    expect(parseHour('19.30')).toBe('19:30');
  });

  it('rechaza horas inválidas', () => {
    expect(parseHour('25:00')).toBeNull();
    expect(parseHour('1960')).toBeNull();
    expect(parseHour('')).toBeNull();
  });
});

describe('maskHourInput', () => {
  it('pone los dos puntos mientras se escribe', () => {
    expect(maskHourInput('1')).toBe('1');
    expect(maskHourInput('193')).toBe('19:3');
    expect(maskHourInput('19305')).toBe('19:30');
  });
});

describe('formatHour', () => {
  it('completa con ceros', () => {
    expect(formatHour(7, 5)).toBe('07:05');
    expect(formatHour(19, 30)).toBe('19:30');
  });
});
