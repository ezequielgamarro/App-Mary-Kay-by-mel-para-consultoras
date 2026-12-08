import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, radius, spacing } from '../tokens/spacing';
import { AppText } from './AppText';

type AppChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** Texto para el lector de pantalla cuando la etiqueta sola no alcanza. */
  accessibilityLabel?: string;
};

/**
 * Chip de selección en forma de píldora (Nucleus «Chips: Pill»). Elegido: fondo rosa claro,
 * borde rosa y tilde; así se distingue también sin ver el color.
 */
export function AppChip({ label, selected, onPress, disabled, accessibilityLabel }: AppChipProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked: selected, selected, disabled: !!disabled }}
      android_ripple={{ color: `${colors.primary}22` }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primaryContainer : colors.surface,
          borderColor: selected ? colors.primary : colors.outline,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      {selected ? <MaterialIcons name="check" size={18} color={colors.onPrimaryContainer} /> : null}
      <AppText variant="bodyStrong" color={selected ? 'onPrimaryContainer' : 'onSurface'}>
        {label}
      </AppText>
    </Pressable>
  );
}

type ChipOption<T extends string | number> = {
  value: T;
  label: string;
  accessibilityLabel?: string;
};

type AppChipGroupProps<T extends string | number> = {
  /** Nombre del grupo para el lector de pantalla. */
  label: string;
  /** Si es verdadero, el nombre del grupo también se muestra arriba de los chips. */
  showLabel?: boolean;
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
};

/** Grupo de chips de selección única: se comporta como un grupo de radios. */
export function AppChipGroup<T extends string | number>({
  label,
  showLabel = false,
  options,
  value,
  onChange,
  disabled,
}: AppChipGroupProps<T>) {
  return (
    <View style={styles.group}>
      {showLabel ? (
        <AppText variant="label" color="onSurfaceVariant">
          {label}
        </AppText>
      ) : null}
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => (
          <AppChip
            key={String(option.value)}
            label={option.label}
            accessibilityLabel={option.accessibilityLabel}
            selected={option.value === value}
            onPress={() => onChange(option.value)}
            disabled={disabled}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    overflow: 'hidden',
  },
});
