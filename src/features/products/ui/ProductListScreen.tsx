import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { sharePdf } from '@/core/share/sharePdf';
import { formatArs } from '@/core/money/formatArs';
import {
  AppNotice,
  AppButton,
  AppCard,
  AppFab,
  AppListItem,
  AppSearchField,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
  type BadgeTone,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useProductImageUrls, useProductList } from '../application/useProducts';
import { useViewMode } from '../application/useViewMode';
import { buildStockPdf } from '../domain/buildStockPdf';
import {
  filterProducts,
  stockStatus,
  valorStockCentavos,
  type Product,
  type StockStatus,
} from '../domain/product';
import { ProductGridCard } from './ProductGridCard';
import { ViewModeToggle } from './ViewModeToggle';

const STATUS_BADGE: Record<StockStatus, { label: string; tone: BadgeTone } | undefined> = {
  sin_stock: { label: 'Sin stock', tone: 'error' },
  bajo: { label: 'Stock bajo', tone: 'warning' },
  ok: undefined,
};

export function ProductListScreen() {
  const goBack = useGoBack();
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useProductList();
  const [query, setQuery] = useState('');
  const { mode, setMode } = useViewMode('productos');
  const grid = mode === 'grid';
  const imageUrls = useProductImageUrls(
    state.status === 'ready' ? state.data.flatMap((p) => (p.imagenPath ? [p.imagenPath] : [])) : [],
  );

  // Al volver de crear o editar, se actualiza la lista sin parpadeo (la primera carga ya la hace el hook).
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );

  const [exportError, setExportError] = useState<string | null>(null);
  const goToNew = () => router.push('/productos/nuevo');
  const goToImport = () => router.push('/productos/importar');
  const openProduct = (product: Product) => router.push(`/productos/${product.id}`);
  const goToCatalog = () => router.push('/productos/catalogo');
  const [exporting, setExporting] = useState(false);
  const exportPdf = async () => {
    if (state.status !== 'ready' || exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      const result = await sharePdf(buildStockPdf(state.data), 'Stock de productos');
      if (!result.ok) setExportError(result.message);
    } catch (error) {
      console.warn('[products] no se pudo preparar el PDF de stock', error);
      setExportError('No pudimos generar el PDF. Probá de nuevo.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Productos" onBack={goBack} />
      {state.status === 'ready' && state.stale ? (
        <AppNotice message="Sin conexión: ves lo último que se guardó en este teléfono." />
      ) : null}

      {state.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando" />
        </View>
      ) : null}

      {state.status === 'error' ? (
        <View style={styles.center}>
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {state.message}
          </AppText>
          <AppButton label="Reintentar" variant="tonal" onPress={retry} />
        </View>
      ) : null}

      {state.status === 'ready' && state.data.length === 0 ? (
        <View style={styles.center}>
          <AppText variant="title">Todavía no cargaste productos</AppText>
          <AppText variant="body" color="onSurfaceVariant" style={styles.centerText}>
            Elegí del catálogo Mary Kay los productos que tenés y cuántos. Ya vienen con foto y
            precio.
          </AppText>
          <AppButton label="Elegir del catálogo Mary Kay" onPress={goToCatalog} />
          <AppButton label="Agregar un producto a mano" variant="tonal" onPress={goToNew} />
          <AppButton label="Importar desde Excel" variant="tonal" onPress={goToImport} />
        </View>
      ) : null}

      {state.status === 'ready' && state.data.length > 0 ? (
        <FlatList
          key={mode}
          data={filterProducts(state.data, query)}
          keyExtractor={(product) => product.id}
          numColumns={grid ? 2 : 1}
          columnWrapperStyle={grid ? styles.gridRow : undefined}
          testID={grid ? 'products-grid' : 'products-list'}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={styles.header}>
              <AppButton label="Elegir del catálogo Mary Kay" onPress={goToCatalog} />
              <AppCard tone="tonal" style={styles.summary}>
                <AppText variant="label" color="onSurfaceVariant">
                  Valor del stock al costo
                </AppText>
                <AppText variant="numeric">{formatArs(valorStockCentavos(state.data))}</AppText>
              </AppCard>
              <View style={styles.actions}>
                <AppButton label="Importar desde Excel" variant="tonal" onPress={goToImport} />
                <AppButton
                  label={exporting ? 'Preparando…' : 'Compartir stock en PDF'}
                  variant="tonal"
                  onPress={exportPdf}
                  disabled={exporting}
                />
              </View>
              {exportError ? <AppNotice message={exportError} /> : null}
              <AppSearchField
                label="Buscar productos"
                value={query}
                onChangeText={setQuery}
                placeholder="Nombre o código"
              />
              <ViewModeToggle value={mode} onChange={setMode} />
            </View>
          }
          ListEmptyComponent={
            <AppText variant="body" color="onSurfaceVariant" style={styles.centerText}>
              No hay productos que coincidan con la búsqueda.
            </AppText>
          }
          renderItem={({ item }) => {
            const status = stockStatus(item);
            const imageUri =
              (item.imagenPath ? imageUrls[item.imagenPath] : undefined) ??
              item.imagenUrl ??
              undefined;
            if (grid) {
              return (
                <ProductGridCard
                  product={item}
                  imageUri={imageUri}
                  badge={STATUS_BADGE[status]}
                  onPress={openProduct}
                />
              );
            }
            return (
              <AppListItem
                title={item.nombre}
                supporting={`Stock: ${item.stock}`}
                supportingColor="onSurfaceVariant"
                badge={STATUS_BADGE[status]}
                trailing={formatArs(item.precioCentavos)}
                imageUri={imageUri}
                onPress={() => openProduct(item)}
              />
            );
          }}
        />
      ) : null}

      {state.status === 'ready' && state.data.length > 0 ? (
        <AppFab label="Nuevo producto" icon="add" onPress={goToNew} />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.xs, paddingBottom: 120 },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  gridRow: { gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  summary: { gap: spacing.xs },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerText: { textAlign: 'center' },
});
