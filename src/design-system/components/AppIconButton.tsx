import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, radius } from '../tokens/spacing';

export type IconName = ComponentProps<typeof MaterialIcons>['name'];

type AppIconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  icon: IconName;
  /** Obligatorio: un botón que es solo un dibujo necesita un nombre para el lector de pantalla. */
  accessibilityLabel: string;
  /** `tonal` lleva fondo rosa claro; `plain` es solo el ícono. */
  variant?: 'plain' | 'tonal';
  size?: number;
};

/** Botón de ícono redondo con área táctil de 48 dp (Nucleus «Buttons: Icon»). */
export function AppIconButton({
  icon,
  variant = 'plain',
  size = 24,
  disabled,
  ...rest
}: AppIconButtonProps) {
  const { colors } = useTheme();
  const tonal = variant === 'tonal';

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      android_ripple={{ color: `${colors.primary}22`, borderless: !tonal }}
      hitSlop={4}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: tonal ? colors.primaryContainer : 'transparent' },
        { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      <MaterialIcons
        name={icon}
        size={size}
        color={tonal ? colors.onPrimaryContainer : colors.onSurfaceVariant}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
