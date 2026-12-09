import { DEFAULT_PREFERENCES, formatHour, normalizePreferences } from './preferences';

describe('normalizePreferences', () => {
  it('usa los valores por defecto si no hay nada o es inválido', () => {
    expect(normalizePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(normalizePreferences({ horaAviso: 25, avisosActivos: 'si' })).toEqual(
      DEFAULT_PREFERENCES,
    );
  });

  it('conserva los valores válidos', () => {
    const prefs = { avisosActivos: true, horaAviso: 18, bloqueoBiometrico: true, descuentoPct: 40 };
    expect(normalizePreferences(prefs)).toEqual(prefs);
  });
});

it('el descuento inválido vuelve a 30 %', () => {
  expect(normalizePreferences({ descuentoPct: 90 }).descuentoPct).toBe(30);
  expect(normalizePreferences({ descuentoPct: '45' }).descuentoPct).toBe(30);
  expect(normalizePreferences({ descuentoPct: 0 }).descuentoPct).toBe(0);
});

it('formatHour completa con ceros', () => {
  expect(formatHour(9)).toBe('09:00');
  expect(formatHour(18)).toBe('18:00');
});
