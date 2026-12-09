import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { memo, useRef, type ComponentRef } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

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
  type BadgeTone,
} from '@/design-system';

import { catalogProductName, type CatalogProduct } from '../domain/catalog';
import { MAX_STOCK, stockStatus, type Product, type StockStatus } from '../domain/product';

const STATUS_BADGE: Record<StockStatus, { label: string; tone: BadgeTone } | undefined> = {
  sin_stock: { label: 'Sin stock', tone: 'error' },
  bajo: { label: 'Te queda poco', tone: 'warning' },
  ok: undefined,
};

type Props = {
  item: CatalogProduct;
  /** El producto propio vinculado a esta ficha, si ya dijo «Lo tengo». */
  owned: Product | undefined;
  /** Guardando un cambio de esta ficha. */
  busy: boolean;
  /** Sin conexión: se ve, pero no se puede cambiar. */
  offline: boolean;
  onAdd: (item: CatalogProduct) => void;
  onChange: (sku: string, delta: number) => void;
};

const PHOTO = 88;
/** Espera a que el contador se dibuje antes de llevarle el foco (TalkBack lo ignora si es inmediato). */
const FOCUS_DELAY_MS = 150;
/** Las fotos de Mary Kay vienen sobre fondo blanco: el marco blanco las deja prolijas en tema oscuro. */
const PHOTO_BACKGROUND = '#FFFFFF';

/** Una ficha del catálogo: foto, nombre, tono y precio; «Lo tengo» o la cantidad con − y +. */
export const CatalogItemCard = memo(function CatalogItemCard({
  item,
  owned,
  busy,
  offline,
  onAdd,
  onChange,
}: Props) {
  const locked = busy || offline;
  const { colors } = useTheme();
  const name = catalogProductName(item);
  const badge = owned ? STATUS_BADGE[stockStatus(owned)] : undefined;
  // Al tocar «Lo tengo» el botón desaparece y aparece el contador: el foco del lector de pantalla
  // pasa al contador en vez de perderse.
  const focusCount = useRef(false);
  const countRef = (node: ComponentRef<typeof View> | null) => {
    if (!node || !focusCount.current) return;
    focusCount.current = false;
    setTimeout(() => AccessibilityInfo.sendAccessibilityEvent(node, 'focus'), FOCUS_DELAY_MS);
  };

  return (
    <AppCard tone={owned ? 'primary' : 'surface'} style={styles.card}>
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
          {item.nuevo || badge ? (
            <View style={styles.badges}>
              {item.nuevo ? <AppBadge label="Nuevo" tone="info" /> : null}
              {badge ? <AppBadge label={badge.label} tone={badge.tone} /> : null}
            </View>
          ) : null}
        </View>
      </View>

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
              Tenés {owned.stock}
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
            focusCount.current = true;
            onAdd(item);
          }}
          disabled={locked}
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
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  quantity: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  count: { flex: 1 },
  countText: { textAlign: 'center' },
});
