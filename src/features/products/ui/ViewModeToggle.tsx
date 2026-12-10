import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, minTouchTarget, radius, spacing, useTheme } from '@/design-system';

import type { ViewMode } from '../domain/viewMode';

type Option = {
  value: ViewMode;
  label: string;
  accessibilityLabel: string;
  icon: ComponentProps<typeof MaterialIcons>['name'];
};

const OPTIONS: readonly Option[] = [
  { value: 'list', label: 'Lista', accessibilityLabel: 'Ver en lista', icon: 'view-list' },
  { value: 'grid', label: 'Cuadritos', accessibilityLabel: 'Ver en cuadritos', icon: 'grid-view' },
];

type Props = {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
};

/** Dos botones grandes para elegir cómo ver la lista: «Lista» o «Cuadritos». */
export function ViewModeToggle({ value, onChange }: Props) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Cómo ver los productos"
      style={styles.row}
    >
      {OPTIONS.map((option) => {
        const selected = option.value === value;
        const foreground = selected ? colors.onPrimaryContainer : colors.onSurface;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.accessibilityLabel}
            accessibilityState={{ checked: selected, selected }}
            android_ripple={{ color: `${colors.primary}22` }}
            style={[
              styles.option,
              {
                backgroundColor: selected ? colors.primaryContainer : colors.surface,
                borderColor: selected ? colors.primary : colors.outline,
              },
            ]}
          >
            <MaterialIcons name={option.icon} size={22} color={foreground} />
            <AppText variant="bodyStrong" color={selected ? 'onPrimaryContainer' : 'onSurface'}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  option: {
    flex: 1,
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
  },
});
