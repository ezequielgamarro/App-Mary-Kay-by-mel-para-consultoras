import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, radius, spacing } from '../tokens/spacing';
import { AppText, type AppTextColor } from './AppText';

type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text';

type AppButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: ButtonVariant;
  /** Muestra una ruedita al lado del texto y bloquea el botón mientras dura la acción. */
  loading?: boolean;
};

export function AppButton({
  label,
  variant = 'filled',
  disabled,
  loading = false,
  ...rest
}: AppButtonProps) {
  const { colors } = useTheme();

  const look: Record<
    ButtonVariant,
    { background: string; border: string; text: AppTextColor; ripple: string }
  > = {
    filled: {
      background: colors.primary,
      border: 'transparent',
      text: 'onPrimary',
      ripple: `${colors.onPrimary}33`,
    },
    tonal: {
      background: colors.primaryContainer,
      border: 'transparent',
      text: 'onPrimaryContainer',
      ripple: `${colors.onPrimaryContainer}22`,
    },
    outlined: {
      background: 'transparent',
      border: colors.outline,
      text: 'primary',
      ripple: `${colors.primary}22`,
    },
    text: {
      background: 'transparent',
      border: 'transparent',
      text: 'primary',
      ripple: `${colors.primary}22`,
    },
  };
  const current = look[variant];
  const blocked = !!disabled || loading;

  return (
    <Pressable
      {...rest}
      disabled={blocked}
      accessibilityRole="button"
      accessibilityState={{ disabled: blocked, busy: loading }}
      android_ripple={{ color: current.ripple }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: current.background, borderColor: current.border },
        { opacity: disabled ? 0.5 : pressed ? 0.9 : 1 },
      ]}
    >
      {loading ? <ActivityIndicator color={colors[current.text]} size="small" /> : null}
      <AppText variant="button" color={current.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
