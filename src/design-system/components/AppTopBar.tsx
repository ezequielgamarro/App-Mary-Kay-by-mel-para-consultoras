import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, spacing } from '../tokens/spacing';
import { AppText } from './AppText';

type AppTopBarAction = {
  icon: ComponentProps<typeof MaterialIcons>['name'];
  /** Texto para lectores de pantalla: el botón solo muestra el ícono. */
  label: string;
  onPress: () => void;
};

type AppTopBarProps = {
  title: string;
  /** Botón de ícono a la derecha (por ejemplo, Ajustes). */
  action?: AppTopBarAction;
  /** Eleva la barra con un tono de superficie cuando el contenido se desplaza por debajo. */
  elevated?: boolean;
  /** Muestra la flecha «Volver» a la izquierda (todas las pantallas salvo Inicio). */
  onBack?: () => void;
};

/** Barra superior de Material 3: 64 dp de alto, flecha «Volver» opcional y título de 22 sp. */
export function AppTopBar({ title, action, elevated = false, onBack }: AppTopBarProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: elevated ? colors.surfaceVariant : colors.background },
      ]}
    >
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          android_ripple={{ color: `${colors.primary}22`, borderless: true }}
          hitSlop={4}
          style={styles.back}
        >
          <MaterialIcons name="arrow-back" size={24} color={colors.onSurface} />
        </Pressable>
      ) : null}
      <AppText
        variant="headline"
        accessibilityRole="header"
        numberOfLines={1}
        style={[styles.title, onBack ? styles.titleWithBack : null]}
      >
        {title}
      </AppText>
      {action ? (
        <Pressable
          onPress={action.onPress}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          android_ripple={{ color: `${colors.primary}22`, borderless: true }}
          style={styles.action}
        >
          <MaterialIcons name={action.icon} size={24} color={colors.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 64,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  back: {
    width: minTouchTarget,
    height: minTouchTarget,
    marginLeft: -spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 22, lineHeight: 28, flex: 1 },
  titleWithBack: { marginLeft: spacing.xs },
  action: {
    width: minTouchTarget,
    height: minTouchTarget,
    marginRight: -spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
