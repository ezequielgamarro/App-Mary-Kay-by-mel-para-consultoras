import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatArs } from '@/core/money/formatArs';
import {
  AppBadge,
  AppCard,
  AppText,
  radius,
  spacing,
  useTheme,
  type BadgeTone,
} from '@/design-system';

import type { Product } from '../domain/product';

type Props = {
  product: Product;
  /** Foto ya resuelta (la subida por la consultora o la del catálogo), si hay. */
  imageUri?: string;
  badge?: { label: string; tone: BadgeTone };
  onPress: (product: Product) => void;
};

/** Las fotos vienen sobre fondo blanco: el marco blanco las deja prolijas en tema oscuro. */
const PHOTO_BACKGROUND = '#FFFFFF';

/** Un producto propio en «Cuadritos»: foto grande, nombre, stock y precio. Se toca para abrirlo. */
export const ProductGridCard = memo(function ProductGridCard({
  product,
  imageUri,
  badge,
  onPress,
}: Props) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={() => onPress(product)}
      accessibilityRole="button"
      accessibilityLabel={[
        product.nombre,
        `Stock: ${product.stock}`,
        badge?.label,
        formatArs(product.precioCentavos),
      ]
        .filter(Boolean)
        .join(', ')}
      android_ripple={{ color: `${colors.primary}22` }}
      style={styles.pressable}
    >
      <AppCard tone="surface" style={styles.card} testID="product-grid-card">
        <View
          style={[
            styles.photo,
            { backgroundColor: PHOTO_BACKGROUND, borderColor: colors.outlineVariant },
          ]}
        >
          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={styles.image}
              contentFit="contain"
              cachePolicy="disk"
              recyclingKey={product.id}
              transition={150}
            />
          ) : (
            <MaterialIcons name="image-not-supported" size={40} color={colors.onSurfaceVariant} />
          )}
        </View>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {product.nombre}
        </AppText>
        <AppText variant="body" color="onSurfaceVariant">
          {formatArs(product.precioCentavos)}
        </AppText>
        <AppText variant="label" color="onSurfaceVariant">
          Stock: {product.stock}
        </AppText>
        {badge ? <AppBadge label={badge.label} tone={badge.tone} /> : null}
      </AppCard>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pressable: { flex: 1, maxWidth: '50%' },
  card: { flex: 1, gap: spacing.xs, padding: spacing.sm },
  photo: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
});
