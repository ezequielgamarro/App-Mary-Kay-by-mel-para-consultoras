import * as LocalAuthentication from 'expo-local-authentication';

import type { BiometricAuth, BiometricAvailability } from '../domain/biometricAuth';

/** Huella o rostro con expo-local-authentication; permite el PIN del teléfono como alternativa. */
export const expoBiometricAuth: BiometricAuth = {
  async availability(): Promise<BiometricAvailability> {
    try {
      if (!(await LocalAuthentication.hasHardwareAsync())) return 'sin_hardware';
      if (!(await LocalAuthentication.isEnrolledAsync())) return 'sin_huella';
      return 'ok';
    } catch {
      return 'sin_hardware';
    }
  },

  async authenticate(message: string): Promise<boolean> {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: message,
        cancelLabel: 'Cancelar',
        disableDeviceFallback: false,
      });
      return result.success;
    } catch {
      return false;
    }
  },
};
