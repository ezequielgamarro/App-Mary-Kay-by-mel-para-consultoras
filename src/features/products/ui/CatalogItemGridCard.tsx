import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatArs } from '@/core/money/formatArs';
import {
  AppBadge,
  AppButton,
  AppCard,
  AppIconButton,
  AppText,
  radius,
  spacing,
  useTheme,
} from '@/design-system';

import { catalogProductName } from '../domain/catalog';
import { MAX_STOCK, stockStatus } from '../domain/product';
import { STATUS_BADGE } from './CatalogItemCard';
import type { CatalogItemCardProps } from './CatalogItemCard';
import { useFocusCounter } from './useFocusCounter';

/** Las fotos de Mary Kay vienen sobre fondo blanco: el marco blanco las deja prolijas en tema oscuro. */
const PHOTO_BACKGROUND = '#FFFFFF';

/** Ficha del catálogo en «Cuadritos»: foto grande, nombre, precio; «Lo tengo» o la cantidad con − y +. */
export const CatalogItemGridCard = memo(function CatalogItemGridCard({
  item,
  owned,
  busy,
  offline,
  onAdd,
  onChange,
}: CatalogItemCardProps) {
  const locked = busy || offline;
  const { colors } = useTheme();
  const name = catalogProductName(item);
  const badge = owned ? STATUS_BADGE[stockStatus(owned)] : undefined;
  const { countRef, focusNext } = useFocusCounter();

  return (
    <AppCard tone={owned ? 'primary' : 'surface'} style={styles.card} testID="catalog-grid-card">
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
      {item.nuevo || badge ? (
        <View style={styles.badges}>
          {item.nuevo ? <AppBadge label="Nuevo" tone="info" /> : null}
          {badge ? <AppBadge label={badge.label} tone={badge.tone} /> : null}
        </View>
      ) : null}

      <View style={styles.action}>
        {owned ? (
          <View style={styles.quantity}>
            <AppIconButton
              icon="remove"
              variant="tonal"
              accessibilityLabel={`Tengo uno menos de ${name}`}
              onPress={() => onChange(item.sku, -1)}
              disabled={locked || owned.stock === 0}
            />
            <View
              ref={countRef}
              style={styles.count}
              accessible
              accessibilityLiveRegion="polite"
              accessibilityLabel={`Tenés ${owned.stock} de ${name}`}
            >
              <AppText variant="title" style={styles.countText}>
                {owned.stock}
              </AppText>
            </View>
            <AppIconButton
              icon="add"
              variant="tonal"
              accessibilityLabel={`Tengo uno más de ${name}`}
              onPress={() => onChange(item.sku, 1)}
              disabled={locked || owned.stock >= MAX_STOCK}
            />
          </View>
        ) : (
          <AppButton
            label={busy ? 'Guardando…' : 'Lo tengo'}
            variant="tonal"
            accessibilityLabel={`Lo tengo: ${name}`}
            onPress={() => {
              focusNext();
              onAdd(item);
            }}
            disabled={locked}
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
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  action: { marginTop: 'auto', paddingTop: spacing.xs },
  quantity: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { flex: 1 },
  countText: { textAlign: 'center' },
});
