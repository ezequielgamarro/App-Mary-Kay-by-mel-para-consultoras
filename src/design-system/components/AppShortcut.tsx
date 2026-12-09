import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { shortcutTints, type ShortcutTint } from '../tokens/colors';
import { elevation } from '../tokens/elevation';
import { spacing } from '../tokens/spacing';
import { AppText } from './AppText';

type AppShortcutProps = {
  label: string;
  icon: ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
  /** Color del círculo y del ícono; rosa si no se indica. */
  tint?: ShortcutTint;
};

/** Acceso rápido: círculo de color con un ícono y el nombre debajo (grilla del inicio). */
export function AppShortcut({ label, icon, onPress, tint = 'pink' }: AppShortcutProps) {
  const { colors } = useTheme();
  const colorsTint = shortcutTints[tint];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={{ color: `${colors.primary}33`, borderless: true, radius: CIRCLE / 2 + 8 }}
      style={styles.item}
    >
      {({ pressed }) => (
        <>
          <View
            style={[
              styles.circle,
              elevation.small,
              { backgroundColor: colorsTint.background },
              pressed && styles.pressed,
            ]}
          >
            <MaterialIcons name={icon} size={28} color={colorsTint.icon} />
          </View>
          <AppText
            variant="label"
            numberOfLines={2}
            maxFontSizeMultiplier={1.6}
            style={styles.label}
          >
            {label}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const CIRCLE = 60;

const styles = StyleSheet.create({
  item: { width: '25%', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { textAlign: 'center' },
  pressed: { opacity: 0.7, transform: [{ scale: 0.94 }] },
});
