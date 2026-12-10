import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatArs } from '@/core/money/formatArs';
import { formatPoints } from '@/core/number/formatPoints';
import { AppButton, AppCard, AppText, radius, spacing, useTheme } from '@/design-system';
import { catalogProductName, type CatalogProduct } from '@/features/products/domain/catalog';

import { QuantityControl } from './QuantityControl';

export type CatalogOrderItemRowProps = {
  item: CatalogProduct;
  /** Cuántas lleva en el pedido (0 = todavía no lo agregó). */
  cantidad: number;
  onChange: (sku: string, delta: number) => void;
};

const PHOTO = 88;
/** Las fotos de Mary Kay vienen sobre fondo blanco: el marco blanco las deja prolijas en tema oscuro. */
const PHOTO_BACKGROUND = '#FFFFFF';

/** Un producto del catálogo para el pedido: foto, nombre, tono, precio, puntos y «Agregar» o − / +. */
export const CatalogOrderItemRow = memo(function CatalogOrderItemRow({
  item,
  cantidad,
  onChange,
}: CatalogOrderItemRowProps) {
  const { colors } = useTheme();
  const name = catalogProductName(item);

  return (
    <AppCard tone={cantidad > 0 ? 'primary' : 'surface'} style={styles.card}>
      <View style={styles.row}>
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
            <MaterialIcons name="image-not-supported" size={32} color={colors.onSurfaceVariant} />
          )}
        </View>
        <View style={styles.texts}>
          <AppText variant="bodyStrong" numberOfLines={3}>
            {item.nombre}
          </AppText>
          {item.tono ? (
            <AppText variant="body" color="onSurfaceVariant" numberOfLines={2}>
              Tono: {item.tono}
            </AppText>
          ) : null}
          <AppText variant="body" color="onSurfaceVariant">
            {formatArs(item.precioCentavos)} al público
          </AppText>
          <AppText variant="bodyStrong" color="primary">
            {item.puntos === null ? 'Sin puntos cargados' : formatPoints(item.puntos)}
          </AppText>
        </View>
      </View>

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
    </AppCard>
  );
});

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  photo: {
    width: PHOTO,
    height: PHOTO,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: PHOTO, height: PHOTO },
  texts: { flex: 1, gap: 2 },
});
