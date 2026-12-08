import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, spacing } from '../tokens/spacing';
import { AppText } from './AppText';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

export type AppTabBarItem = {
  key: string;
  label: string;
  icon: IconName;
  focused: boolean;
  onPress: () => void;
};

export type AppTabBarAction = {
  label: string;
  /** Qué hace, para el lector de pantalla (por ejemplo, «Abre el registro de una venta»). */
  hint?: string;
  icon: IconName;
  onPress: () => void;
};

type AppTabBarProps = {
  items: AppTabBarItem[];
  /** Acción destacada que va en el centro, en un círculo rosa (por ejemplo, «Vender»). */
  centerAction: AppTabBarAction;
  /** Alto de la barra de gestos o botones del sistema, para no quedar debajo. */
  bottomInset?: number;
};

/**
 * Barra de navegación inferior: pestañas con ícono y nombre, y una acción principal
 * en el centro. Solo dibuja: qué pestaña está activa y qué hace cada toque lo decide quien la usa.
 */
export function AppTabBar({ items, centerAction, bottomInset = 0 }: AppTabBarProps) {
  const { colors } = useTheme();
  const half = Math.ceil(items.length / 2);

  const renderItem = (item: AppTabBarItem) => {
    const color = item.focused ? colors.primary : colors.onSurfaceVariant;
    return (
      <Pressable
        key={item.key}
        onPress={item.onPress}
        accessibilityRole="tab"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: item.focused }}
        android_ripple={{ color: `${colors.primary}22`, borderless: true }}
        style={styles.tab}
      >
        <View
          style={[
            styles.indicator,
            item.focused ? { backgroundColor: colors.primaryContainer } : null,
          ]}
        >
          <MaterialIcons name={item.icon} size={24} color={color} />
        </View>
        <AppText variant="label" numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ color }}>
          {item.label}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { paddingBottom: Math.max(bottomInset, spacing.sm) }]}
    >
      {/* El fondo empieza más abajo: el círculo central sobresale, pero queda dentro de la barra
          y así toda su superficie recibe toques en Android. */}
      <View
        pointerEvents="none"
        style={[
          styles.background,
          { backgroundColor: colors.surface, borderTopColor: colors.outlineVariant },
        ]}
      />
      {items.slice(0, half).map(renderItem)}
      <Pressable
        onPress={centerAction.onPress}
        accessibilityRole="button"
        accessibilityLabel={centerAction.label}
        accessibilityHint={centerAction.hint}
        style={styles.tab}
      >
        <View style={[styles.center, { backgroundColor: colors.primary }]}>
          <MaterialIcons name={centerAction.icon} size={30} color={colors.onPrimary} />
        </View>
        <AppText variant="label" color="primary" numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {centerAction.label}
        </AppText>
      </Pressable>
      {items.slice(half).map(renderItem)}
    </View>
  );
}

const CENTER_SIZE = 60;

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  background: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: CENTER_SIZE / 2 - spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    minHeight: minTouchTarget + 8,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  indicator: {
    width: 56,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: CENTER_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
});
