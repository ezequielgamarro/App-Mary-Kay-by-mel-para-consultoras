export type Preferences = {
  avisosActivos: boolean;
  /** Hora del aviso diario, de 0 a 23. */
  horaAviso: number;
  bloqueoBiometrico: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  avisosActivos: false,
  horaAviso: 9,
  bloqueoBiometrico: false,
};

export function isValidHour(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 23;
}

/** Arma preferencias válidas desde cualquier valor guardado; lo que falte o esté mal va por defecto. */
export function normalizePreferences(raw: unknown): Preferences {
  const source = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    avisosActivos:
      typeof source.avisosActivos === 'boolean'
        ? source.avisosActivos
        : DEFAULT_PREFERENCES.avisosActivos,
    horaAviso: isValidHour(source.horaAviso) ? source.horaAviso : DEFAULT_PREFERENCES.horaAviso,
    bloqueoBiometrico:
      typeof source.bloqueoBiometrico === 'boolean'
        ? source.bloqueoBiometrico
        : DEFAULT_PREFERENCES.bloqueoBiometrico,
  };
}

/** 9 -> «09:00». */
export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}
