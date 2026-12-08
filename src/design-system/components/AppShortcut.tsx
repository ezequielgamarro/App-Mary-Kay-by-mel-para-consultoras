import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { spacing } from '../tokens/spacing';
import { AppText } from './AppText';

type AppShortcutProps = {
  label: string;
  icon: ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
};

/** Acceso rápido: círculo rosa claro con un ícono y el nombre debajo (grilla del inicio). */
export function AppShortcut({ label, icon, onPress }: AppShortcutProps) {
  const { colors } = useTheme();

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
              { backgroundColor: pressed ? colors.outlineVariant : colors.primaryContainer },
            ]}
          >
            <MaterialIcons name={icon} size={28} color={colors.primary} />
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
});
