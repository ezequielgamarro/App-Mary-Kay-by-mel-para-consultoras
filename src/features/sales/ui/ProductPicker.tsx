import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatArs } from '@/core/money/formatArs';
import { AppButton, AppListItem, AppNotice, AppText, AppTextField, spacing } from '@/design-system';
import { useProductList } from '@/features/products/application/useProducts';
import { filterProducts } from '@/features/products/domain/product';

import type { SellableProduct } from '../domain/sale';

const MAX_RESULTS = 6;

type Props = {
  disabled?: boolean;
  /** Unidades que la venta ya lleva de cada producto (por id): esos se ven marcados. */
  addedQuantities?: Record<string, number>;
  /**
   * Unidades que se suman al stock del catálogo. Al editar, lo que la venta ya había vendido
   * vuelve al stock: sin esto el picker mostraría (y topearía) menos de lo que se puede usar.
   */
  extraStock?: Record<string, number>;
  onPick: (product: SellableProduct) => void;
};

/** Texto que confirma el toque: se ve en pantalla y lo lee el lector de pantalla. */
export function addedMessage(nombre: string, cantidad: number, atLimit = false): string {
  if (atLimit) return `Ya llevás todo lo que hay de ${nombre} (${cantidad}).`;
  return cantidad > 1
    ? `Listo: ahora llevás ${cantidad} de ${nombre}.`
    : `Listo: agregaste ${nombre} a la venta.`;
}

/** Busca en el catálogo y agrega productos con stock a la venta, confirmando cada toque. */
export function ProductPicker({ disabled, addedQuantities = {}, extraStock = {}, onPick }: Props) {
  const { state, retry } = useProductList();
  const [query, setQuery] = useState('');
  const [lastAdded, setLastAdded] = useState<{ productId: string; message: string } | null>(null);

  if (state.status === 'loading') {
    return (
      <AppText variant="body" color="onSurfaceVariant">
        Cargando productos…
      </AppText>
    );
  }
  if (state.status === 'error') {
    return (
      <View style={styles.block}>
        <AppText variant="body" color="error">
          {state.message}
        </AppText>
        <AppButton label="Reintentar" variant="tonal" onPress={retry} />
      </View>
    );
  }
  if (state.data.length === 0) {
    return (
      <AppText variant="body" color="onSurfaceVariant">
        Todavía no cargaste productos. Cargalos desde «Productos» para poder venderlos.
      </AppText>
    );
  }

  const available = state.data.map((product) => ({
    ...product,
    stock: product.stock + (extraStock[product.id] ?? 0),
  }));
  const withStock = available.filter((product) => product.stock > 0);
  const matches = filterProducts(withStock, query).slice(0, MAX_RESULTS);

  function pick(product: SellableProduct) {
    if (disabled) return;
    onPick(product);
    // La cantidad nueva se calcula acá: el padre todavía no re-renderizó con la línea sumada.
    const before = addedQuantities[product.id] ?? 0;
    const cantidad = Math.min(before + 1, product.stock);
    const message = addedMessage(product.nombre, cantidad, before >= product.stock);
    setLastAdded({ productId: product.id, message });
    setQuery('');
  }

  return (
    <View style={styles.block}>
      <AppTextField
        label="Buscar producto"
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setLastAdded(null);
        }}
        placeholder="Escribí el nombre o el código"
        leadingIcon="search"
        autoCapitalize="none"
        editable={!disabled}
        helper="Tocá un producto para sumarlo a la venta."
      />
      {/* Si después quitó ese producto de la venta, el aviso ya no es cierto: no se muestra. */}
      {lastAdded && (addedQuantities[lastAdded.productId] ?? 0) > 0 ? (
        <AppNotice tone="success" message={lastAdded.message} />
      ) : null}
      {matches.map((product) => {
        const added = addedQuantities[product.id] ?? 0;
        return (
          <AppListItem
            key={product.id}
            title={product.nombre}
            supporting={
              added > 0
                ? `En la venta: ${added} · Quedan ${product.stock}`
                : `Quedan ${product.stock}`
            }
            supportingColor={added > 0 ? 'primary' : 'onSurfaceVariant'}
            trailing={formatArs(product.precioCentavos)}
            selected={added > 0}
            onPress={() =>
              pick({
                id: product.id,
                nombre: product.nombre,
                precioCentavos: product.precioCentavos,
                stock: product.stock,
              })
            }
          />
        );
      })}
      {matches.length === 0 ? (
        <AppText variant="label" color="onSurfaceVariant">
          {withStock.length === 0
            ? 'No hay productos con stock para vender.'
            : 'No hay productos que coincidan con la búsqueda.'}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ block: { gap: spacing.sm } });
