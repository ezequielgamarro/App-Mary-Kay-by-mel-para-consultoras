import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '../theme';
import { elevation } from '../tokens/elevation';
import { radius, spacing } from '../tokens/spacing';

type AppCardProps = ViewProps & {
  /**
   * `primary` destaca la cifra principal (rosa claro); `tonal` es la tarjeta común (blanca con
   * sombra, estilo Nucleus UI); `surface` es blanca y plana, para tarjetas dentro de otra.
   */
  tone?: 'primary' | 'tonal' | 'surface';
};

export function AppCard({ tone = 'tonal', style, ...rest }: AppCardProps) {
  const { colors } = useTheme();
  const background = {
    primary: colors.primaryContainer,
    tonal: colors.surface,
    surface: colors.surface,
  }[tone];

  return (
    <View
      {...rest}
      style={[
        styles.card,
        { backgroundColor: background },
        tone === 'surface'
          ? { borderWidth: 1, borderColor: colors.outlineVariant }
          : elevation.medium,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    borderRadius: radius.md,
  },
});
