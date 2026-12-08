import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppButton,
  AppCard,
  AppNotice,
  AppSwitchRow,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useSettings, type SettingsDeps } from '../application/useSettings';
import { formatHour } from '../domain/preferences';
import { HourSelector } from './HourSelector';

/** Ajustes: avisos diarios en el teléfono, bloqueo con huella o rostro y cierre de sesión. */
export function AjustesScreen({ deps }: { deps?: SettingsDeps }) {
  const goBack = useGoBack();
  const { colors } = useTheme();
  const {
    preferences,
    loaded,
    loadFailed,
    busy,
    signingOut,
    message,
    permissionBlocked,
    setAvisos,
    setHora,
    setBloqueo,
    logout,
  } = useSettings(deps);
  const disabled = !loaded || busy || loadFailed || signingOut;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Ajustes" onBack={goBack} />
      {message ? <AppNotice message={message} /> : null}
      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.card}>
          <AppSwitchRow
            title="Avisos del día"
            description="Un resumen con cobros, cumpleaños y stock bajo, a la hora que elijas."
            value={preferences.avisosActivos}
            disabled={disabled}
            busy={busy}
            onChange={(value) => void setAvisos(value)}
          />
          {preferences.avisosActivos ? (
            <View style={styles.hourBlock}>
              <AppText variant="label" color="onSurfaceVariant">
                Hora del aviso: {formatHour(preferences.horaAviso)}
              </AppText>
              <HourSelector
                hour={preferences.horaAviso}
                disabled={disabled}
                onChange={(hour) => void setHora(hour)}
              />
            </View>
          ) : null}
        </AppCard>

        <AppCard style={styles.card}>
          <AppSwitchRow
            title="Bloqueo con huella o rostro"
            description="Te pide confirmar que sos vos al abrir la app y al volver a ella."
            value={preferences.bloqueoBiometrico}
            disabled={disabled}
            busy={busy}
            onChange={(value) => void setBloqueo(value)}
          />
        </AppCard>

        {permissionBlocked ? (
          <AppButton
            label="Abrir ajustes del teléfono"
            variant="tonal"
            onPress={() => void Linking.openSettings()}
          />
        ) : null}

        <AppButton
          label={signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
          variant="outlined"
          disabled={signingOut}
          onPress={() => void logout()}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
  card: { gap: spacing.md },
  hourBlock: { gap: spacing.sm },
});
