import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppButton,
  AppChipGroup,
  AppNotice,
  AppSearchField,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useCatalogList, useCatalogStock } from '../application/useCatalog';
import { useProductList } from '../application/useProducts';
import { useViewMode } from '../application/useViewMode';
import {
  CATALOG_CATEGORIES,
  catalogProductName,
  filterCatalog,
  type CatalogCategory,
  type CatalogProduct,
} from '../domain/catalog';
import type { Product } from '../domain/product';
import { CatalogItemCard } from './CatalogItemCard';
import { CatalogItemGridCard } from './CatalogItemGridCard';
import { PurchaseDiscountField } from './PurchaseDiscountField';
import { ViewModeToggle } from './ViewModeToggle';

type CategoryOption = CatalogCategory | 'todas';

const CATEGORY_OPTIONS = [
  { value: 'todas' as CategoryOption, label: 'Todas' },
  ...CATALOG_CATEGORIES.map((categoria) => ({
    value: categoria as CategoryOption,
    label: categoria,
  })),
];

/**
 * Catálogo Mary Kay: la consultora busca, toca «Lo tengo» en lo que tiene y ajusta cuántos con
 * − y +. Cada cambio se guarda al momento en «Productos».
 */
export function CatalogScreen() {
  const goBack = useGoBack('/productos');
  const { colors } = useTheme();
  const catalog = useCatalogList();
  const products = useProductList();
  const refreshProducts = products.refresh;

  // Al volver a la pantalla se traen los cambios hechos en otro lado (otro teléfono, «Productos»).
  // La primera carga ya la hace el hook.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refreshProducts();
    }, [refreshProducts]),
  );

  const loading = catalog.state.status === 'loading' || products.state.status === 'loading';
  const failure =
    catalog.state.status === 'error'
      ? catalog.state.message
      : products.state.status === 'error'
        ? products.state.message
        : null;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Catálogo Mary Kay" onBack={goBack} />

      {loading && !failure ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <AppText variant="body" color="onSurfaceVariant" accessibilityLiveRegion="polite">
            Cargando el catálogo…
          </AppText>
        </View>
      ) : null}

      {failure ? (
        <View style={styles.center}>
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {failure}
          </AppText>
          <AppButton
            label="Reintentar"
            variant="tonal"
            onPress={() => {
              catalog.retry();
              products.retry();
            }}
          />
        </View>
      ) : null}

      {catalog.state.status === 'ready' && products.state.status === 'ready' ? (
        <CatalogBody
          items={catalog.state.data}
          products={products.state.data}
          offline={Boolean(catalog.state.stale || products.state.stale)}
          onRefresh={refreshProducts}
        />
      ) : null}
    </SafeAreaView>
  );
}

function CatalogBody({
  items,
  products,
  offline,
  onRefresh,
}: {
  items: CatalogProduct[];
  products: Product[];
  offline: boolean;
  /** Recarga los productos sin parpadeo (para traer cambios de otro teléfono). */
  onRefresh: () => void;
}) {
  const { colors } = useTheme();
  const { owned, busy, message, add, change, descuento, setDescuento } = useCatalogStock(products);
  const [query, setQuery] = useState('');
  const [categoria, setCategoria] = useState<CategoryOption>('todas');
  const [soloMios, setSoloMios] = useState(false);
  const { mode, setMode } = useViewMode('catalogo');
  const grid = mode === 'grid';

  const ownedSkus = useMemo(() => new Set(owned.keys()), [owned]);
  const visible = useMemo(
    () =>
      filterCatalog(
        items,
        { query, categoria: categoria === 'todas' ? null : categoria, soloMios },
        ownedSkus,
      ),
    [items, query, categoria, soloMios, ownedSkus],
  );

  const onAdd = useCallback(
    async (item: CatalogProduct) => {
      if (await add(item)) {
        AccessibilityInfo.announceForAccessibility(
          `Listo: agregaste ${catalogProductName(item)} con 1 unidad.`,
        );
        return true;
      }
      // Si falló porque ya lo había marcado en otro teléfono, la recarga lo trae.
      onRefresh();
      return false;
    },
    [add, onRefresh],
  );
  const onChange = useCallback(
    async (sku: string, delta: number) => {
      if (!(await change(sku, delta))) onRefresh();
    },
    [change, onRefresh],
  );
  const filtered = query.trim() !== '' || categoria !== 'todas' || soloMios;
  const clearFilters = () => {
    setQuery('');
    setCategoria('todas');
    setSoloMios(false);
  };

  return (
    <View style={styles.screen}>
      {/* Fuera de la lista: se ve aunque esté abajo de todo cuando falla un guardado. */}
      {/* Fijo arriba: la búsqueda queda a mano aunque se baje en la lista, y el aviso de error se ve
          aunque esté abajo de todo. */}
      <View style={[styles.fixed, { borderBottomColor: colors.outlineVariant }]}>
        {message ? <AppNotice message={`${message} Probá de nuevo.`} /> : null}
        <PurchaseDiscountField
          value={descuento}
          onChange={setDescuento}
          helper="Vale para «Lo tengo» y para el +. Cada compra guarda su costo."
        />
        <AppSearchField
          label="Buscar en el catálogo"
          value={query}
          onChangeText={setQuery}
          placeholder="Nombre, tono o código"
        />
        <AppText variant="label" color="onSurfaceVariant" accessibilityLiveRegion="polite">
          {visible.length === 1 ? '1 producto' : `${visible.length} productos`}
        </AppText>
        <ViewModeToggle value={mode} onChange={setMode} />
      </View>
      <FlatList
        key={mode}
        data={visible}
        keyExtractor={(item) => item.sku}
        numColumns={grid ? 2 : 1}
        columnWrapperStyle={grid ? styles.gridRow : undefined}
        testID={grid ? 'catalog-grid' : 'catalog-list'}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={7}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={onRefresh} colors={[colors.primary]} />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            {offline ? (
              <AppNotice message="Sin conexión: ves lo último que se guardó y no se pueden hacer cambios." />
            ) : null}
            <AppText variant="body" color="onSurfaceVariant">
              Elegí arriba con qué descuento lo compraste. Después tocá «Lo tengo» en los productos
              que tenés y ajustá cuántos con − y +.
            </AppText>
            <AppChipGroup
              label="Categoría"
              options={CATEGORY_OPTIONS}
              value={categoria}
              onChange={setCategoria}
            />
            <AppChipGroup
              label="Qué mostrar"
              options={[
                { value: 'todos', label: 'Todo el catálogo' },
                { value: 'mios', label: `Los que tengo (${ownedSkus.size})` },
              ]}
              value={soloMios ? 'mios' : 'todos'}
              onChange={(value) => setSoloMios(value === 'mios')}
            />
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <AppText variant="body" color="onSurfaceVariant" style={styles.centerText}>
              {soloMios && ownedSkus.size === 0
                ? 'Todavía no marcaste ningún producto. Tocá «Ver todo el catálogo» y elegí los que tenés.'
                : 'No hay productos con esos filtros.'}
            </AppText>
            {filtered ? (
              <AppButton label="Ver todo el catálogo" variant="tonal" onPress={clearFilters} />
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const Card = grid ? CatalogItemGridCard : CatalogItemCard;
          return (
            <Card
              item={item}
              owned={owned.get(item.sku)}
              busy={busy.has(item.sku)}
              offline={offline}
              onAdd={onAdd}
              onChange={onChange}
            />
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xl * 2 },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  gridRow: { gap: spacing.sm },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerText: { textAlign: 'center' },
  empty: { gap: spacing.md, paddingVertical: spacing.lg },
  fixed: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
