import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatArs } from '@/core/money/formatArs';
import { centsToInput, parseArs } from '@/core/money/parseArs';
import { pickImage, type ImageSource } from '@/core/media/pickImage';
import { confirmDestructive } from '@/core/ui/confirm';
import {
  AppButton,
  AppCard,
  AppText,
  AppTextField,
  AppTopBar,
  spacing,
  useTheme,
  AppKeyboardAvoider,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { usePurchaseDiscount } from '../application/usePurchaseDiscount';
import { useProduct, useProductActions, useProductImageUrls } from '../application/useProducts';
import { useStockLots } from '../application/useStockLots';
import {
  gananciaCentavos,
  margenSobreCostoPct,
  type ImageChange,
  type Product,
  type ProductForm,
} from '../domain/product';
import { costoConDescuento, withDefaultCosto } from '../domain/cost';
import { ProductImageField } from './ProductImageField';
import { ProductLotsSection } from './ProductLotsSection';
import { PurchaseDiscountField } from './PurchaseDiscountField';

type Props = { productId?: string };

/** Alta (sin `productId`) o edición de un producto. */
export function ProductFormScreen({ productId }: Props) {
  const goBack = useGoBack('/productos');
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useProduct(productId);
  const lots = useStockLots(productId);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title={productId ? 'Editar producto' : 'Nuevo producto'} onBack={goBack} />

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
          <AppButton label="Volver" variant="text" onPress={() => router.back()} />
        </View>
      ) : null}

      {state.status === 'ready' && productId && state.data === null ? (
        <View style={styles.center}>
          <AppText variant="title">No encontramos este producto</AppText>
          <AppButton label="Volver" variant="tonal" onPress={() => router.back()} />
        </View>
      ) : null}

      {state.status === 'ready' && (!productId || state.data !== null) ? (
        <FormBody
          // Al sumar unidades o corregir un lote cambian el stock y el costo: el formulario se rearma.
          key={
            state.data
              ? `${state.data.id}:${state.data.stock}:${state.data.costoCentavos}:${state.data.valorCostoCentavos}`
              : 'nuevo'
          }
          product={state.data}
          lots={lots}
          onLotsChanged={refresh}
        />
      ) : null}
    </SafeAreaView>
  );
}

function toForm(product: Product | null): ProductForm {
  return {
    nombre: product?.nombre ?? '',
    codigo: product?.codigo ?? '',
    costoCentavos: product ? centsToInput(product.costoCentavos) : '',
    precioCentavos: product ? centsToInput(product.precioCentavos) : '',
    stock: product ? String(product.stock) : '',
    // El aviso de stock bajo arranca en 1: avisa cuando queda la última unidad.
    stockMinimo: product ? String(product.stockMinimo) : '1',
  };
}

/**
 * Ganancia por unidad con lo que se está escribiendo (con el costo calculado si lo dejó vacío);
 * null si algún importe aún no es válido.
 */
function previewProfit(
  input: ProductForm,
  descuentoPct: number,
): { ganancia: number; margen: number | null } | null {
  const form = withDefaultCosto(input, descuentoPct);
  const costo = form.costoCentavos.trim() === '' ? 0 : parseArs(form.costoCentavos);
  const precio = form.precioCentavos.trim() === '' ? 0 : parseArs(form.precioCentavos);
  if (costo === null || precio === null || (costo === 0 && precio === 0)) return null;
  const parts = { costoCentavos: costo, precioCentavos: precio };
  return { ganancia: gananciaCentavos(parts), margen: margenSobreCostoPct(parts) };
}

function FormBody({
  product,
  lots,
  onLotsChanged,
}: {
  product: Product | null;
  lots: ReturnType<typeof useStockLots>;
  onLotsChanged: () => void;
}) {
  const router = useRouter();
  const { save, remove, descuentoPct: ajustesPct } = useProductActions();
  const purchase = usePurchaseDiscount();
  // Alta: el costo sugerido usa el descuento elegido acá. Edición: el de Ajustes, como antes.
  const descuentoPct = product ? ajustesPct : purchase.descuento;
  // Con lotes con unidades, cada lote guarda su costo: el campo de costo no se edita.
  const hasLots = lots.state.status === 'ready' && lots.state.data.length > 0;
  const [form, setForm] = useState<ProductForm>(() => toForm(product));
  const [error, setError] = useState<{ field?: keyof ProductForm; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [imageChange, setImageChange] = useState<ImageChange>({ type: 'keep' });
  const [imageError, setImageError] = useState<string | null>(null);
  const currentPath = product?.imagenPath ?? null;
  const imageUrls = useProductImageUrls(currentPath ? [currentPath] : []);

  async function onPickImage(source: ImageSource) {
    setImageError(null);
    const picked = await pickImage(source);
    if (picked.ok) setImageChange({ type: 'replace', localUri: picked.uri });
    else if (picked.reason !== 'cancelled') setImageError(picked.message);
  }

  const set = (field: keyof ProductForm) => (value: string) =>
    setForm((current) => ({ ...current, [field]: value }));
  const errorFor = (field: keyof ProductForm) => (error?.field === field ? error.message : null);
  const profit = previewProfit(form, descuentoPct);
  const precio = parseArs(form.precioCentavos);
  const costoSugerido = precio ? costoConDescuento(precio, descuentoPct) : null;

  async function onSave() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await save(
      product?.id ?? null,
      form,
      {
        previousPath: currentPath,
        change: imageChange,
      },
      product ? undefined : purchase.descuento,
    );
    if (result.ok && result.notice) {
      // El producto quedó creado sin unidades: se abre para que las sume desde «Sumar unidades».
      Alert.alert('Falta sumar las unidades', result.notice);
      router.replace(`/productos/${result.product.id}`);
      return;
    }
    if (result.ok) {
      router.back();
      return;
    }
    setError({ field: result.field, message: result.message });
    setBusy(false);
  }

  async function onDelete() {
    if (!product || busy) return;
    const confirmed = await confirmDestructive(
      'Eliminar producto',
      `Se va a eliminar «${product.nombre}». Esta acción no se puede deshacer.`,
      'Eliminar',
    );
    if (!confirmed) return;
    setBusy(true);
    const result = await remove(product);
    if (result.ok) {
      router.back();
      return;
    }
    setError({ message: result.message });
    setBusy(false);
  }

  return (
    <AppKeyboardAvoider>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ProductImageField
          currentUrl={currentPath ? (imageUrls[currentPath] ?? null) : (product?.imagenUrl ?? null)}
          change={imageChange}
          error={imageError}
          disabled={busy}
          onPickGallery={() => void onPickImage('gallery')}
          onPickCamera={() => void onPickImage('camera')}
          onRemove={() => setImageChange({ type: 'remove' })}
        />
        <AppTextField
          label="Nombre"
          value={form.nombre}
          onChangeText={set('nombre')}
          maxLength={120}
          error={errorFor('nombre')}
        />
        <AppTextField
          label="Código (opcional)"
          value={form.codigo}
          onChangeText={set('codigo')}
          autoCapitalize="characters"
          maxLength={40}
          error={errorFor('codigo')}
        />
        <AppTextField
          label="Precio de venta ($)"
          value={form.precioCentavos}
          onChangeText={set('precioCentavos')}
          keyboardType="decimal-pad"
          placeholder="6.000"
          error={errorFor('precioCentavos')}
          helper="El precio al que se lo vendés a tus clientas."
        />
        {product === null ? (
          <PurchaseDiscountField
            value={purchase.descuento}
            onChange={purchase.setDescuento}
            disabled={busy}
            helper="Con este descuento calculamos el costo y se guardan las unidades que cargues."
          />
        ) : null}
        {hasLots && product ? (
          <View style={styles.cost}>
            <AppText variant="bodyStrong">
              Costo de la próxima que vendas: {formatArs(product.costoCentavos)}
            </AppText>
            <AppText variant="label" color="onSurfaceVariant">
              Cada lote guarda su costo, con el descuento de esa compra. Si querés cambiarlo, tocá
              el lote en «Tus lotes».
            </AppText>
          </View>
        ) : (
          <AppTextField
            label="Costo ($, opcional)"
            value={form.costoCentavos}
            onChangeText={set('costoCentavos')}
            keyboardType="decimal-pad"
            placeholder={costoSugerido !== null ? centsToInput(costoSugerido) : undefined}
            helper={
              costoSugerido !== null
                ? `Si lo dejás vacío, usamos ${formatArs(costoSugerido)}: el precio con tu ${descuentoPct} % de descuento.`
                : `Si lo dejás vacío, lo calculamos con tu ${descuentoPct} % de descuento.`
            }
            error={errorFor('costoCentavos')}
          />
        )}

        {profit ? (
          <AppCard tone="tonal" style={styles.profit}>
            <AppText variant="label" color="onSurfaceVariant">
              Ganancia por unidad
            </AppText>
            <AppText variant="title" color={profit.ganancia < 0 ? 'error' : 'onSurface'}>
              {formatArs(profit.ganancia)}
              {profit.margen !== null ? ` · ${profit.margen} % sobre el costo` : ''}
            </AppText>
          </AppCard>
        ) : null}

        <AppTextField
          label="Stock (unidades)"
          value={form.stock}
          onChangeText={set('stock')}
          keyboardType="number-pad"
          maxLength={7}
          error={errorFor('stock')}
        />
        <AppTextField
          label="Avisarme cuando queden (unidades)"
          helper="Te avisamos cuando te queden estas unidades o menos."
          value={form.stockMinimo}
          onChangeText={set('stockMinimo')}
          keyboardType="number-pad"
          maxLength={7}
          error={errorFor('stockMinimo')}
        />

        {product ? (
          <ProductLotsSection product={product} lots={lots} onChanged={onLotsChanged} />
        ) : null}

        {error && !error.field ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {error.message}
          </AppText>
        ) : null}

        <AppButton label={busy ? 'Guardando…' : 'Guardar'} onPress={onSave} disabled={busy} />
        {product ? (
          <AppButton
            label="Eliminar producto"
            variant="outlined"
            onPress={onDelete}
            disabled={busy}
          />
        ) : null}
        <AppButton label="Cancelar" variant="text" onPress={() => router.back()} />
      </ScrollView>
    </AppKeyboardAvoider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  profit: { gap: spacing.xs },
  cost: { gap: spacing.xs },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
