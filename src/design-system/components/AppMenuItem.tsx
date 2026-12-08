import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, spacing } from '../tokens/spacing';
import { AppText, type AppTextColor } from './AppText';

type AppMenuItemProps = {
  label: string;
  icon: ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
  /** Color del texto y del ícono; `error` para acciones como «Cerrar sesión». */
  tone?: Extract<AppTextColor, 'onSurface' | 'error'>;
};

/** Fila de menú: ícono en círculo rosa claro, nombre y flecha a la derecha. */
export function AppMenuItem({ label, icon, onPress, tone = 'onSurface' }: AppMenuItemProps) {
  const { colors } = useTheme();
  const iconColor = tone === 'error' ? colors.error : colors.primary;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={{ color: `${colors.primary}22` }}
      style={styles.row}
    >
      <View style={[styles.icon, { backgroundColor: colors.primaryContainer }]}>
        <MaterialIcons name={icon} size={22} color={iconColor} />
      </View>
      <AppText variant="body" color={tone} style={styles.label}>
        {label}
      </AppText>
      {tone === 'onSurface' ? (
        <MaterialIcons name="chevron-right" size={24} color={colors.onSurfaceVariant} />
      ) : null}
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
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1 },
});
