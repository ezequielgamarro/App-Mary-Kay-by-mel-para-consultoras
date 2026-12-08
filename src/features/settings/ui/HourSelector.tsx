import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, minTouchTarget, radius, spacing, useTheme } from '@/design-system';

import { formatHour } from '../domain/preferences';

const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // de 7 a 20

type HourSelectorProps = {
  hour: number;
  disabled?: boolean;
  onChange: (hour: number) => void;
};

/** Selector simple de hora en punto: chips de 7:00 a 20:00; la elegida lleva tilde y borde grueso. */
export function HourSelector({ hour, disabled = false, onChange }: HourSelectorProps) {
  const { colors } = useTheme();
  // Si la hora guardada no está en la lista, igual se muestra para poder ver cuál es.
  const options = HOURS.includes(hour) ? HOURS : [...HOURS, hour].sort((a, b) => a - b);

  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Hora del aviso">
      {options.map((option) => {
        const selected = option === hour;
        return (
          <Pressable
            key={option}
            disabled={disabled}
            onPress={() => onChange(option)}
            accessibilityRole="radio"
            accessibilityLabel={`Avisar a las ${formatHour(option)}`}
            accessibilityState={{ selected, disabled }}
            android_ripple={{ color: `${colors.primary}22` }}
            style={[
              styles.chip,
              {
                backgroundColor: selected ? colors.primaryContainer : 'transparent',
                borderColor: selected ? colors.primary : colors.outline,
                borderWidth: selected ? 2 : 1,
                opacity: disabled ? 0.5 : 1,
              },
            ]}
          >
            <AppText variant="bodyStrong" color={selected ? 'onPrimaryContainer' : 'onSurface'}>
              {selected ? '✓ ' : ''}
              {formatHour(option)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
