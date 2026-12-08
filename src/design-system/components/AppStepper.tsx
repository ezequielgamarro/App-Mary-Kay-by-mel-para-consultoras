import { StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, radius, spacing } from '../tokens/spacing';
import { fontFamilies } from '../tokens/typography';
import { AppIconButton } from './AppIconButton';
import { AppText } from './AppText';

type AppStepperProps = {
  label: string;
  /** Cantidad como texto, tal cual la escribe la usuaria (la validación la hace la pantalla). */
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  /** Nombre para el lector de pantalla si la etiqueta visible es corta. */
  accessibilityLabel?: string;
};

/**
 * Cantidad con botones − y + (Nucleus «Steppers»). El número también se puede escribir; los
 * botones respetan el mínimo y el máximo.
 */
export function AppStepper({
  label,
  value,
  onChange,
  min = 0,
  max,
  disabled = false,
  accessibilityLabel,
}: AppStepperProps) {
  const { colors } = useTheme();
  const name = accessibilityLabel ?? label;
  const parsed = Number.parseInt(value, 10);
  const current = Number.isNaN(parsed) ? min : parsed;
  const canDecrease = !disabled && current > min;
  const canIncrease = !disabled && (max === undefined || current < max);

  function step(delta: number) {
    const next = current + delta;
    const bounded = Math.max(min, max === undefined ? next : Math.min(max, next));
    onChange(String(bounded));
  }

  return (
    <View style={styles.wrapper}>
      <AppText variant="label" color="onSurfaceVariant">
        {label}
      </AppText>
      <View style={[styles.row, { borderColor: colors.outline }]}>
        <AppIconButton
          icon="remove"
          accessibilityLabel={`Restar uno a ${name}`}
          onPress={() => step(-1)}
          disabled={!canDecrease}
        />
        <TextInput
          value={value}
          onChangeText={(text) => onChange(text.replace(/\D/g, ''))}
          keyboardType="number-pad"
          maxLength={6}
          editable={!disabled}
          selectTextOnFocus
          accessibilityLabel={name}
          // La etiqueta visible puede traer datos extra (por ejemplo, el stock): se lee como pista.
          accessibilityHint={label === name ? undefined : label}
          style={[styles.input, { color: colors.onSurface }]}
        />
        <AppIconButton
          icon="add"
          accessibilityLabel={`Sumar uno a ${name}`}
          onPress={() => step(1)}
          disabled={!canIncrease}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  row: {
    minHeight: minTouchTarget + 8,
    borderWidth: 1,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    textAlign: 'center',
    fontSize: 18,
    fontFamily: fontFamilies.semibold,
    fontVariant: ['tabular-nums'],
  },
});
