import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, radius, spacing } from '../tokens/spacing';
import { AppAvatar } from './AppAvatar';
import { AppBadge, type BadgeTone } from './AppBadge';
import { AppText, type AppTextColor } from './AppText';

type AppListItemProps = {
  title: string;
  supporting: string;
  trailing?: string;
  supportingColor?: AppTextColor;
  trailingColor?: AppTextColor;
  /** Foto que reemplaza a las iniciales en el avatar (por ejemplo, la de un producto). */
  imageUri?: string;
  /** Etiqueta de estado debajo del texto secundario (por ejemplo, «Stock bajo»). */
  badge?: { label: string; tone: BadgeTone };
  onPress?: () => void;
  /**
   * Marca la fila como elegida: fondo de color y tilde (por ejemplo, un producto ya agregado).
   * Si se pasa (aunque sea `false`), la fila reserva el borde para no moverse al marcarse.
   */
  selected?: boolean;
};

/** Fila de lista de Material 3 con avatar de iniciales, dos líneas de texto y un valor a la derecha. */
export function AppListItem({
  title,
  supporting,
  trailing,
  supportingColor = 'onSurfaceVariant',
  trailingColor = 'onSurface',
  imageUri,
  badge,
  onPress,
  selected,
}: AppListItemProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress && selected !== undefined ? { selected } : undefined}
      accessibilityLabel={[title, supporting, badge?.label, trailing].filter(Boolean).join(', ')}
      android_ripple={{ color: `${colors.primary}22` }}
      style={[
        styles.row,
        selected !== undefined && styles.selectable,
        selected && { backgroundColor: colors.primaryContainer, borderColor: colors.primary },
      ]}
    >
      <AppAvatar name={title} imageUri={imageUri} size={minTouchTarget - 8} />
      <View style={styles.texts}>
        <AppText variant="body" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="label" color={supportingColor} numberOfLines={1}>
          {supporting}
        </AppText>
        {badge ? <AppBadge label={badge.label} tone={badge.tone} /> : null}
      </View>
      {trailing ? (
        <AppText
          variant="bodyStrong"
          color={trailingColor}
          numberOfLines={1}
          style={styles.trailing}
        >
          {trailing}
        </AppText>
      ) : null}
      {selected ? (
        <MaterialIcons
          name="check-circle"
          size={28}
          color={colors.primary}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  // Relleno lateral para que el color de fondo no quede pegado al avatar ni al texto.
  selectable: {
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
  },
  texts: { flex: 1, gap: 2 },
  trailing: { fontVariant: ['tabular-nums'] },
});
