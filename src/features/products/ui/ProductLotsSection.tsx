import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { formatArs } from '@/core/money/formatArs';
import { centsToInput, parseArs } from '@/core/money/parseArs';
import { AppButton, AppCard, AppText, AppTextField, spacing, useTheme } from '@/design-system';
import type { DiscountPct } from '@/features/orders/domain/discount';

import { usePurchaseDiscount } from '../application/usePurchaseDiscount';
import type { useStockLots } from '../application/useStockLots';
import { MAX_STOCK, type Product } from '../domain/product';
import type { StockCost, StockLot } from '../domain/stockLot';
import { lotOriginLabel, lotSummary } from '../domain/stockLot';
import { PurchaseDiscountField } from './PurchaseDiscountField';

type Props = {
  product: Product;
  lots: ReturnType<typeof useStockLots>;
  /** Avisa que cambió el stock o el costo, para recargar el producto. */
  onChanged: () => void;
};

/** «Tus lotes»: cada compra con su costo y su descuento, para corregirlos o sumar unidades. */
export function ProductLotsSection({ product, lots, onChanged }: Props) {
  const { colors } = useTheme();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <View style={styles.section}>
      <AppText variant="title">Tus lotes</AppText>
      <AppText variant="body" color="onSurfaceVariant">
        Cada lote guarda lo que pagaste, con el descuento de esa compra. No se mezclan.
      </AppText>

      {lots.state.status === 'loading' ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando los lotes" />
      ) : null}

      {lots.state.status === 'error' ? (
        <View style={styles.section}>
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {lots.state.message}
          </AppText>
          <AppButton label="Reintentar" variant="tonal" onPress={lots.retry} />
        </View>
      ) : null}

      {lots.state.status === 'ready' && lots.state.data.length === 0 ? (
        <AppText variant="body">Todavía no tenés unidades de este producto.</AppText>
      ) : null}

      {lots.state.status === 'ready'
        ? lots.state.data.map((lot) =>
            editingId === lot.id ? (
              <LotEditor
                key={lot.id}
                lot={lot}
                onSave={async (cost) => {
                  const result = await lots.setLotCost(lot.id, cost);
                  if (result.ok) {
                    setEditingId(null);
                    onChanged();
                  }
                  return result;
                }}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <AppCard key={lot.id} tone="surface" style={styles.lot}>
                <AppText variant="bodyStrong">{lotSummary(lot)}</AppText>
                <AppText variant="body" color="onSurfaceVariant">
                  {lotOriginLabel(lot)}
                </AppText>
                <AppButton
                  label="Corregir el descuento o el costo"
                  variant="tonal"
                  accessibilityLabel={`Corregir el lote: ${lotSummary(lot)}`}
                  onPress={() => {
                    setAdding(false);
                    setEditingId(lot.id);
                  }}
                />
              </AppCard>
            ),
          )
        : null}

      {adding ? (
        <AddUnitsForm
          onSave={async (cantidad, cost) => {
            const result = await lots.addStock(cantidad, cost);
            if (result.ok) {
              setAdding(false);
              onChanged();
            }
            return result;
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <AppButton
          label="Sumar unidades"
          variant="tonal"
          onPress={() => {
            setEditingId(null);
            setAdding(true);
          }}
        />
      )}

      <AppText variant="bodyStrong">
        Valor total al costo: {formatArs(product.valorCostoCentavos)}
      </AppText>
    </View>
  );
}

type SaveResult = { ok: true } | { ok: false; message: string };

/** Corrige un lote: otro tramo de descuento o, si prefiere, el costo por unidad escrito. */
function LotEditor({
  lot,
  onSave,
  onCancel,
}: {
  lot: StockLot;
  onSave: (cost: StockCost) => Promise<SaveResult>;
  onCancel: () => void;
}) {
  const initial = usePurchaseDiscount(lot.descuentoPct ?? undefined);
  const [costo, setCosto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setError(null);
    let cost: StockCost = { descuentoPct: initial.descuento };
    if (costo.trim() !== '') {
      const cents = parseArs(costo);
      if (cents === null || cents <= 0) {
        setError('Costo: ingresá un importe válido, por ejemplo 24.500.');
        return;
      }
      cost = { costoCentavos: cents };
    }
    setBusy(true);
    const result = await onSave(cost);
    setBusy(false);
    if (!result.ok) setError(result.message);
  }

  return (
    <AppCard tone="surface" style={styles.lot}>
      <AppText variant="bodyStrong">{lotSummary(lot)}</AppText>
      <PurchaseDiscountField
        value={initial.descuento}
        onChange={(pct: DiscountPct) => {
          initial.setDescuento(pct);
          setCosto('');
        }}
        disabled={busy}
      />
      <AppTextField
        label="O escribí el costo de cada unidad ($)"
        value={costo}
        onChangeText={setCosto}
        keyboardType="decimal-pad"
        placeholder={centsToInput(lot.costoCentavos)}
        helper="Si escribís el costo, vale ese y no el descuento."
        editable={!busy}
      />
      {error ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <AppButton label={busy ? 'Guardando…' : 'Guardar'} onPress={submit} disabled={busy} />
      <AppButton label="Cancelar" variant="text" onPress={onCancel} disabled={busy} />
    </AppCard>
  );
}

/** Suma unidades en un lote nuevo: cantidad y descuento con que las compró. */
function AddUnitsForm({
  onSave,
  onCancel,
}: {
  onSave: (cantidad: number, cost: StockCost) => Promise<SaveResult>;
  onCancel: () => void;
}) {
  const { descuento, setDescuento } = usePurchaseDiscount();
  const [cantidad, setCantidad] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    const text = cantidad.trim();
    const units = /^\d+$/.test(text) ? Number(text) : NaN;
    if (!Number.isSafeInteger(units) || units < 1 || units > MAX_STOCK) {
      setError(
        `Cantidad: ingresá un número entero entre 1 y ${MAX_STOCK.toLocaleString('es-AR')}.`,
      );
      return;
    }
    setError(null);
    setBusy(true);
    const result = await onSave(units, { descuentoPct: descuento });
    setBusy(false);
    if (!result.ok) setError(result.message);
  }

  return (
    <AppCard tone="surface" style={styles.lot}>
      <AppText variant="bodyStrong">Sumar unidades</AppText>
      <AppTextField
        label="¿Cuántas unidades?"
        value={cantidad}
        onChangeText={setCantidad}
        keyboardType="number-pad"
        maxLength={7}
        editable={!busy}
      />
      <PurchaseDiscountField value={descuento} onChange={setDescuento} disabled={busy} />
      {error ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <AppButton label={busy ? 'Sumando…' : 'Sumar'} onPress={submit} disabled={busy} />
      <AppButton label="Cancelar" variant="text" onPress={onCancel} disabled={busy} />
    </AppCard>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  lot: { gap: spacing.sm },
});
