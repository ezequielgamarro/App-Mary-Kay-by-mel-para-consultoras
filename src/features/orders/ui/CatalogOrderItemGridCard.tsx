import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatArs } from '@/core/money/formatArs';
import { formatPoints } from '@/core/number/formatPoints';
import { AppButton, AppCard, AppText, radius, spacing, useTheme } from '@/design-system';
import { catalogProductName } from '@/features/products/domain/catalog';

import type { CatalogOrderItemRowProps } from './CatalogOrderItemRow';
import { QuantityControl } from './QuantityControl';

/** Las fotos de Mary Kay vienen sobre fondo blanco: el marco blanco las deja prolijas en tema oscuro. */
const PHOTO_BACKGROUND = '#FFFFFF';

/** Un producto del catálogo para el pedido en «Cuadritos»: foto grande, nombre, precio, puntos y «Agregar» o − / +. */
export const CatalogOrderItemGridCard = memo(function CatalogOrderItemGridCard({
  item,
  cantidad,
  onChange,
}: CatalogOrderItemRowProps) {
  const { colors } = useTheme();
  const name = catalogProductName(item);

  return (
    <AppCard
      tone={cantidad > 0 ? 'primary' : 'surface'}
      style={styles.card}
      testID="catalog-order-grid-card"
    >
      <View
        style={[
          styles.photo,
          { backgroundColor: PHOTO_BACKGROUND, borderColor: colors.outlineVariant },
        ]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {item.imagenUrl ? (
          <Image
            source={{ uri: item.imagenUrl }}
            style={styles.image}
            contentFit="contain"
            cachePolicy="disk"
            recyclingKey={item.sku}
            transition={150}
          />
        ) : (
          <MaterialIcons name="image-not-supported" size={40} color={colors.onSurfaceVariant} />
        )}
      </View>
      <AppText variant="bodyStrong" numberOfLines={2}>
        {item.nombre}
      </AppText>
      {item.tono ? (
        <AppText variant="label" color="onSurfaceVariant" numberOfLines={1}>
          Tono: {item.tono}
        </AppText>
      ) : null}
      <AppText variant="body" color="onSurfaceVariant">
        {formatArs(item.precioCentavos)}
      </AppText>
      <AppText variant="bodyStrong" color="primary">
        {item.puntos === null ? 'Sin puntos cargados' : formatPoints(item.puntos)}
      </AppText>

      <View style={styles.action}>
        {cantidad > 0 ? (
          <QuantityControl
            name={name}
            cantidad={cantidad}
            onChange={(delta) => onChange(item.sku, delta)}
          />
        ) : (
          <AppButton
            label="Agregar"
            variant="tonal"
            accessibilityLabel={`Agregar ${name}`}
            onPress={() => onChange(item.sku, 1)}
          />
        )}
      </View>
    </AppCard>
  );
});

const styles = StyleSheet.create({
  card: { flex: 1, maxWidth: '50%', gap: spacing.xs, padding: spacing.sm },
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
  action: { marginTop: 'auto', paddingTop: spacing.xs },
});
