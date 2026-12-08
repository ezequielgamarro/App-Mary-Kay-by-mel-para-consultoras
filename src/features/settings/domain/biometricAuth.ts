export type BiometricAvailability = 'ok' | 'sin_hardware' | 'sin_huella';

/** Contrato del desbloqueo con huella o rostro; la UI no conoce el módulo nativo. */
export interface BiometricAuth {
  availability(): Promise<BiometricAvailability>;
  /** true si la persona se verificó (huella, rostro o PIN del teléfono). Nunca lanza. */
  authenticate(message: string): Promise<boolean>;
}
