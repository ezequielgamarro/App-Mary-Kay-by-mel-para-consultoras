import { StyleSheet, View } from 'react-native';

import { formatArs } from '@/core/money/formatArs';
import { formatPoints } from '@/core/number/formatPoints';
import { AppButton, AppCard, AppText, spacing } from '@/design-system';
import { catalogProductName } from '@/features/products/domain/catalog';
import { costoConDescuento } from '@/features/products/domain/cost';

import type { CatalogOrderLine } from '../domain/catalogOrder';
import { QuantityControl } from './QuantityControl';

type Props = {
  lines: CatalogOrderLine[];
  descuentoPct: number;
  onChange: (sku: string, delta: number) => void;
  onRemove: (sku: string) => void;
};

/** Resumen del pedido: cada renglón con sus puntos y su costo; se puede cambiar la cantidad o quitarlo. */
export function CatalogOrderSummary({ lines, descuentoPct, onChange, onRemove }: Props) {
  if (lines.length === 0) {
    return (
      <AppText variant="body" color="onSurfaceVariant">
        Todavía no elegiste productos. Volvé al catálogo y tocá «Agregar».
      </AppText>
    );
  }
  return (
    <View style={styles.list}>
      {lines.map(({ item, cantidad }) => {
        const name = catalogProductName(item);
        const costo = cantidad * costoConDescuento(item.precioCentavos, descuentoPct);
        return (
          <AppCard key={item.sku} tone="surface" style={styles.card}>
            <AppText variant="bodyStrong">{name}</AppText>
            <AppText variant="body" color="onSurfaceVariant">
              {cantidad} × {formatArs(item.precioCentavos)} al público · pagás {formatArs(costo)}
            </AppText>
            <AppText variant="bodyStrong" color="primary">
              {item.puntos === null ? 'Sin puntos cargados' : formatPoints(cantidad * item.puntos)}
            </AppText>
            <QuantityControl
              name={name}
              cantidad={cantidad}
              onChange={(d) => onChange(item.sku, d)}
            />
            <AppButton
              label="Quitar"
              variant="text"
              accessibilityLabel={`Quitar ${name} del pedido`}
              onPress={() => onRemove(item.sku)}
            />
          </AppCard>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  card: { gap: spacing.xs },
});
