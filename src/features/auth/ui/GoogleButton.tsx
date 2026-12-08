import { StyleSheet, View } from 'react-native';

import { AppButton, AppText, spacing, useTheme } from '@/design-system';

type Props = { pending: boolean; disabled?: boolean; onPress: () => void };

/** Separador "o" y botón "Continuar con Google", compartidos por ingreso y registro. */
export function GoogleButton({ pending, disabled, onPress }: Props) {
  const { colors } = useTheme();
  const label = pending ? 'Abriendo Google…' : 'Continuar con Google';
  return (
    <View style={styles.wrap}>
      <View style={styles.divider}>
        <View style={[styles.line, { backgroundColor: colors.outlineVariant }]} />
        <AppText variant="body" color="onSurfaceVariant">
          o
        </AppText>
        <View style={[styles.line, { backgroundColor: colors.outlineVariant }]} />
      </View>
      <AppButton
        label={label}
        variant="outlined"
        onPress={onPress}
        loading={pending}
        disabled={disabled || pending}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
});
