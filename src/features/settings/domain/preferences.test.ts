import { DEFAULT_PREFERENCES, formatHour, normalizePreferences } from './preferences';

describe('normalizePreferences', () => {
  it('usa los valores por defecto si no hay nada o es inválido', () => {
    expect(normalizePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(normalizePreferences({ horaAviso: 25, avisosActivos: 'si' })).toEqual(
      DEFAULT_PREFERENCES,
    );
  });

  it('conserva los valores válidos', () => {
    const prefs = { avisosActivos: true, horaAviso: 18, bloqueoBiometrico: true };
    expect(normalizePreferences(prefs)).toEqual(prefs);
  });
});

it('formatHour completa con ceros', () => {
  expect(formatHour(9)).toBe('09:00');
  expect(formatHour(18)).toBe('18:00');
});
