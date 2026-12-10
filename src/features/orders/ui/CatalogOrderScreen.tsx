import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGoBack } from '@/core/navigation/useGoBack';
import {
  AppButton,
  AppChipGroup,
  AppDateField,
  AppNotice,
  AppSearchField,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';
import { useCatalogList } from '@/features/products/application/useCatalog';
import { useViewMode } from '@/features/products/application/useViewMode';
import {
  CATALOG_CATEGORIES,
  filterCatalog,
  type CatalogCategory,
  type CatalogProduct,
} from '@/features/products/domain/catalog';
import { ViewModeToggle } from '@/features/products/ui/ViewModeToggle';

import { useCatalogOrder } from '../application/useCatalogOrder';
import { discountLabel } from '../domain/discount';
import { CatalogOrderFooter } from './CatalogOrderFooter';
import { CatalogOrderItemGridCard } from './CatalogOrderItemGridCard';
import { CatalogOrderItemRow } from './CatalogOrderItemRow';
import { CatalogOrderSummary } from './CatalogOrderSummary';
import { OrderDiscountBanner } from './OrderDiscountBanner';

type CategoryOption = CatalogCategory | 'todas';

const CATEGORY_OPTIONS = [
  { value: 'todas' as CategoryOption, label: 'Todas' },
  ...CATALOG_CATEGORIES.map((categoria) => ({
    value: categoria as CategoryOption,
    label: categoria,
  })),
];

const NO_OWNED: ReadonlySet<string> = new Set();

/**
 * Armar pedido: la consultora elige productos del catálogo y el pie calcula puntos, lo que paga y
 * su ganancia al instante, con el descuento que le toca al total. Después revisa el resumen y lo guarda.
 */
export function CatalogOrderScreen() {
  const goBack = useGoBack('/pedidos');
  const { colors } = useTheme();
  const catalog = useCatalogList();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      {catalog.state.status === 'ready' ? (
        <OrderBuilder
          items={catalog.state.data}
          offline={Boolean(catalog.state.stale)}
          onExit={goBack}
        />
      ) : (
        <>
          <AppTopBar title="Armar pedido" onBack={goBack} />
          {catalog.state.status === 'loading' ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={colors.primary} />
              <AppText variant="body" color="onSurfaceVariant" accessibilityLiveRegion="polite">
                Cargando el catálogo…
              </AppText>
            </View>
          ) : (
            <View style={styles.center}>
              <AppText variant="body" color="error" accessibilityLiveRegion="polite">
                {catalog.state.message}
              </AppText>
              <AppButton label="Reintentar" variant="tonal" onPress={catalog.retry} />
            </View>
          )}
        </>
      )}
    </SafeAreaView>
  );
}

function OrderBuilder({
  items,
  offline,
  onExit,
}: {
  items: CatalogProduct[];
  offline: boolean;
  onExit: () => void;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const order = useCatalogOrder(items);
  const { cart, lines, totals, descuentoPct, change, setQuantity } = order;
  const [reviewing, setReviewing] = useState(false);
  const [query, setQuery] = useState('');
  const [categoria, setCategoria] = useState<CategoryOption>('todas');
  const { mode, setMode } = useViewMode('pedido-catalogo');
  const grid = mode === 'grid';

  const visible = useMemo(
    () =>
      filterCatalog(
        items,
        { query, categoria: categoria === 'todas' ? null : categoria, soloMios: false },
        NO_OWNED,
      ),
    [items, query, categoria],
  );

  const onSave = useCallback(async () => {
    const result = await order.save();
    if (result.ok) router.replace(`/pedidos/${result.orderId}`);
  }, [order, router]);

  const onRemove = useCallback((sku: string) => setQuantity(sku, 0), [setQuantity]);

  return (
    <>
      <AppTopBar
        title={reviewing ? 'Mi pedido' : 'Armar pedido'}
        onBack={reviewing ? () => setReviewing(false) : onExit}
      />

      {reviewing ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AppText variant="body" color="onSurfaceVariant">
            Descuento de este pedido: {discountLabel(descuentoPct)}. Revisá los productos y
            guardalo.
          </AppText>
          <CatalogOrderSummary
            lines={lines}
            descuentoPct={descuentoPct}
            onChange={change}
            onRemove={onRemove}
          />
          <AppDateField
            label="Fecha del pedido"
            value={order.fecha}
            onChangeText={order.setFecha}
            editable={!order.saving}
          />
          {order.error ? <AppNotice message={order.error} /> : null}
          <AppButton label="Seguir agregando" variant="tonal" onPress={() => setReviewing(false)} />
        </ScrollView>
      ) : (
        <View style={styles.screen}>
          <View style={[styles.fixed, { borderBottomColor: colors.outlineVariant }]}>
            <AppSearchField
              label="Buscar en el catálogo"
              value={query}
              onChangeText={setQuery}
              placeholder="Nombre, tono o código"
            />
            <ViewModeToggle value={mode} onChange={setMode} />
          </View>
          <FlatList
            key={mode}
            data={visible}
            keyExtractor={(item) => item.sku}
            numColumns={grid ? 2 : 1}
            columnWrapperStyle={grid ? styles.gridRow : undefined}
            testID={grid ? 'catalog-order-grid' : 'catalog-order-list'}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={8}
            windowSize={7}
            ListHeaderComponent={
              <View style={styles.header}>
                {offline ? (
                  <AppNotice message="Sin conexión: no vas a poder guardar el pedido hasta que vuelva." />
                ) : null}
                <AppText variant="body" color="onSurfaceVariant">
                  Tocá «Agregar» en cada producto. El descuento se calcula solo según el total del
                  pedido; abajo ves los puntos y lo que pagás, siempre al día.
                </AppText>
                <OrderDiscountBanner descuentoPct={descuentoPct} nextTier={order.nextTier} />
                <AppChipGroup
                  label="Categoría"
                  options={CATEGORY_OPTIONS}
                  value={categoria}
                  onChange={setCategoria}
                />
                <AppText variant="label" color="onSurfaceVariant" accessibilityLiveRegion="polite">
                  {visible.length === 1 ? '1 producto' : `${visible.length} productos`}
                </AppText>
              </View>
            }
            ListEmptyComponent={
              <AppText variant="body" color="onSurfaceVariant" style={styles.centerText}>
                No hay productos con esa búsqueda.
              </AppText>
            }
            renderItem={({ item }) => {
              const Card = grid ? CatalogOrderItemGridCard : CatalogOrderItemRow;
              return <Card item={item} cantidad={cart.get(item.sku) ?? 0} onChange={change} />;
            }}
          />
        </View>
      )}

      <CatalogOrderFooter
        totals={totals}
        descuentoPct={descuentoPct}
        actionLabel={
          reviewing
            ? order.saving
              ? 'Guardando…'
              : 'Guardar pedido'
            : `Ver mi pedido (${totals.unidades})`
        }
        actionDisabled={reviewing ? order.saving || lines.length === 0 : lines.length === 0}
        onAction={reviewing ? onSave : () => setReviewing(true)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.lg },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  gridRow: { gap: spacing.sm },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerText: { textAlign: 'center', paddingVertical: spacing.lg },
  fixed: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
