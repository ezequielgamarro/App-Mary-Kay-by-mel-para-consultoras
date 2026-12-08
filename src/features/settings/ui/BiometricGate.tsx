import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton, AppText, spacing, useTheme } from '@/design-system';

import {
  LOGOUT_FAILED,
  PREFERENCES_UNREADABLE,
  UNLOCK_FAILED,
  UNLOCK_UNAVAILABLE,
  useBiometricLock,
  type BiometricLockDeps,
} from '../application/useBiometricLock';

type BiometricGateProps = {
  children: ReactNode;
  /** Falso cuando no hay sesión iniciada: no se bloquea nada. */
  enabled?: boolean;
  deps?: BiometricLockDeps;
};

/**
 * Bloquea la app con huella, rostro o PIN del teléfono si la usuaria lo activó en Ajustes.
 * Los hijos quedan montados debajo (no se pierde la navegación), pero ocultos y sin foco.
 */
export function BiometricGate({ children, enabled = true, deps }: BiometricGateProps) {
  const { colors } = useTheme();
  const { locked, failed, unavailable, readFailed, logoutFailed, unlock, logout } =
    useBiometricLock(enabled, deps);

  return (
    <View style={styles.root}>
      <View
        style={styles.root}
        importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={locked}
      >
        {children}
      </View>
      {locked ? (
        <SafeAreaView style={[styles.lock, { backgroundColor: colors.background }]}>
          <AppText variant="headline" accessibilityRole="header">
            Bella Gestión
          </AppText>
          <AppText variant="body" color="onSurfaceVariant" style={styles.center}>
            La app está bloqueada. Confirmá que sos vos para entrar.
          </AppText>
          {readFailed ? <LockMessage text={PREFERENCES_UNREADABLE} /> : null}
          {unavailable ? <LockMessage text={UNLOCK_UNAVAILABLE} /> : null}
          {failed ? <LockMessage text={UNLOCK_FAILED} /> : null}
          {logoutFailed ? <LockMessage text={LOGOUT_FAILED} /> : null}
          <AppButton
            label={readFailed ? 'Reintentar' : 'Desbloquear'}
            onPress={() => void unlock()}
          />
          <AppButton label="Cerrar sesión" variant="text" onPress={() => void logout()} />
        </SafeAreaView>
      ) : null}
    </View>
  );
}

function LockMessage({ text }: { text: string }) {
  return (
    <AppText variant="body" color="error" style={styles.center} accessibilityLiveRegion="polite">
      {text}
    </AppText>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  lock: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  center: { textAlign: 'center' },
});
