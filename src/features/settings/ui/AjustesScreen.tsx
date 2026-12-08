import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppButton,
  AppCard,
  AppNotice,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useSettings, type SettingsDeps } from '../application/useSettings';
import { formatHour } from '../domain/preferences';
import { HourSelector } from './HourSelector';

type SettingRowProps = {
  title: string;
  description: string;
  value: boolean;
  disabled: boolean;
  busy: boolean;
  onChange: (value: boolean) => void;
};

/** Fila completa tocable: el interruptor es solo el dibujo, el control es la fila. */
function SettingRow({ title, description, value, disabled, busy, onChange }: SettingRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityState={{ checked: value, disabled }}
      android_ripple={{ color: `${colors.primary}22` }}
      style={[styles.settingRow, { opacity: disabled && !busy ? 0.5 : 1 }]}
    >
      <View style={styles.settingTexts}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="label" color="onSurfaceVariant">
          {description}
        </AppText>
      </View>
      {busy ? <ActivityIndicator color={colors.primary} /> : null}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch
          value={value}
          disabled={disabled}
          trackColor={{ true: colors.primary, false: colors.outlineVariant }}
          thumbColor={colors.surface}
          style={styles.switch}
        />
      </View>
    </Pressable>
  );
}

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
          <SettingRow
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
          <SettingRow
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
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  settingTexts: { flex: 1, gap: spacing.xs },
  switch: { minWidth: 48, minHeight: 48 },
  hourBlock: { gap: spacing.sm },
});
