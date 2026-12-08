import { ActivityIndicator, Pressable, StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, spacing } from '../tokens/spacing';
import { AppText } from './AppText';

type AppSwitchRowProps = {
  title: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  /** Muestra una ruedita mientras se guarda el cambio. */
  busy?: boolean;
  /** Nombre para el lector de pantalla si el título visible no alcanza. */
  accessibilityLabel?: string;
};

/**
 * Fila con interruptor (Nucleus «Switches»). Toda la fila es el control: más fácil de tocar y
 * el lector de pantalla la anuncia como un solo interruptor con su estado.
 */
export function AppSwitchRow({
  title,
  description,
  value,
  onChange,
  disabled = false,
  busy = false,
  accessibilityLabel,
}: AppSwitchRowProps) {
  const { colors } = useTheme();
  const locked = disabled || busy;

  return (
    <Pressable
      disabled={locked}
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={description}
      accessibilityState={{ checked: value, disabled: locked, busy }}
      android_ripple={{ color: `${colors.primary}22` }}
      style={[styles.row, { opacity: disabled && !busy ? 0.5 : 1 }]}
    >
      <View style={styles.texts}>
        <AppText variant="bodyStrong">{title}</AppText>
        {description ? (
          <AppText variant="label" color="onSurfaceVariant">
            {description}
          </AppText>
        ) : null}
      </View>
      {busy ? <ActivityIndicator color={colors.primary} /> : null}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch
          value={value}
          disabled={locked}
          trackColor={{ true: colors.primary, false: colors.outline }}
          thumbColor={colors.surface}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  texts: { flex: 1, gap: 2 },
});
