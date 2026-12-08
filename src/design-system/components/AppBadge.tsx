import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import type { ThemeColors } from '../tokens/colors';
import { radius, spacing } from '../tokens/spacing';
import { AppText, type AppTextColor } from './AppText';

export type BadgeTone = 'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'error';

type AppBadgeProps = { label: string; tone?: BadgeTone };

const TONES: Record<BadgeTone, { background: keyof ThemeColors; text: AppTextColor }> = {
  neutral: { background: 'surfaceVariant', text: 'onSurfaceVariant' },
  primary: { background: 'primaryContainer', text: 'onPrimaryContainer' },
  info: { background: 'secondaryContainer', text: 'onSecondaryContainer' },
  success: { background: 'successContainer', text: 'success' },
  warning: { background: 'warningContainer', text: 'warning' },
  error: { background: 'errorContainer', text: 'error' },
};

/** Etiqueta de estado en píldora (Nucleus «Badges: Status: Pill»). El texto dice el estado. */
export function AppBadge({ label, tone = 'neutral' }: AppBadgeProps) {
  const { colors } = useTheme();
  const look = TONES[tone];

  return (
    <View style={[styles.badge, { backgroundColor: colors[look.background] }]}>
      <AppText variant="label" color={look.text}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
});
