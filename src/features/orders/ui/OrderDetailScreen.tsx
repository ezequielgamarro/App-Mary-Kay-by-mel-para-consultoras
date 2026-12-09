import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDateAr } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { confirmDestructive } from '@/core/ui/confirm';
import {
  AppButton,
  AppCard,
  AppListItem,
  AppText,
  AppTextField,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useOrderActions, useOrderDetail } from '../application/useOrders';
import { DiscountPicker } from './DiscountPicker';
import { discountLabel, type DiscountPct } from '../domain/discount';
import {
  itemPointsText,
  orderSummaryText,
  recordMessage,
  type OrderRecordDetail,
} from '../domain/orderRecord';

/**
 * Detalle de un pedido guardado: renglones, totales, edición de puntos, fecha y descuento,
 * recibirlo o cancelarlo si está pendiente, y eliminarlo.
 */
export function OrderDetailScreen({ id }: { id: string | undefined }) {
  const goBack = useGoBack('/pedidos');
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useOrderDetail(id);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Pedido" onBack={goBack} />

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

      {state.status === 'ready' && state.data === null ? (
        <View style={styles.center}>
          <AppText variant="title">No encontramos este pedido</AppText>
          <AppButton label="Volver" variant="tonal" onPress={() => router.back()} />
        </View>
      ) : null}

      {state.status === 'ready' && state.data ? (
        <DetailBody order={state.data} onChanged={refresh} />
      ) : null}
    </SafeAreaView>
  );
}

function deleteMessage(order: OrderRecordDetail): string {
  if (order.estado === 'recibido' && order.items.length > 0) {
    return 'Se borra el pedido del historial y se descuentan del stock las unidades que sumó al recibirlo (sin bajar de 0). Esta acción no se puede deshacer.';
  }
  return 'Se borra el pedido del historial. El stock no cambia. Esta acción no se puede deshacer.';
}

function DetailBody({ order, onChanged }: { order: OrderRecordDetail; onChanged: () => void }) {
  const router = useRouter();
  const { receive, cancel, savePoints, remove } = useOrderActions();
  const [error, setError] = useState<string | null>(null);
  const [puntos, setPuntos] = useState(order.puntos === null ? '' : String(order.puntos));
  const [fecha, setFecha] = useState(formatDateAr(order.pedidoEl));
  const [descuento, setDescuento] = useState<DiscountPct | null>(order.descuentoPct);
  const [pointsError, setPointsError] = useState<{ field?: string; message: string } | null>(null);
  const [pointsSaved, setPointsSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const hasItems = order.items.length > 0;
  const fromCatalog = order.items.some((item) => item.puntos !== null);

  async function run(action: () => Promise<{ ok: true } | { ok: false; message: string }>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await action();
    if (result.ok) onChanged();
    else setError(result.message);
    setBusy(false);
  }

  async function onSavePoints() {
    if (busy) return;
    setBusy(true);
    setPointsError(null);
    setPointsSaved(false);
    const result = await savePoints(order.id, puntos, fecha, descuento);
    if (result.ok) {
      setPointsSaved(true);
      onChanged();
    } else {
      setPointsError({ field: result.field, message: result.message });
    }
    setBusy(false);
  }

  async function onReceive() {
    const confirmed = await confirmDestructive(
      'Marcar como recibido',
      'Se suman las unidades del pedido al stock de tus productos. Esto no se puede deshacer.',
      'Recibido',
    );
    if (confirmed) await run(() => receive(order.id));
  }

  async function onCancel() {
    const confirmed = await confirmDestructive(
      'Cancelar pedido',
      'El pedido queda como cancelado en el historial. El stock no cambia.',
      'Cancelar pedido',
    );
    if (confirmed) await run(() => cancel(order.id));
  }

  async function onDelete() {
    if (busy) return;
    const confirmed = await confirmDestructive('Eliminar pedido', deleteMessage(order), 'Eliminar');
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    const result = await remove(order.id);
    if (result.ok) {
      router.back();
      return;
    }
    setError(result.message);
    setBusy(false);
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {hasItems ? (
        <AppCard tone="primary" style={styles.summary}>
          <AppText variant="label" color="onPrimaryContainer">
            Pedido del {formatDateAr(order.pedidoEl)}
          </AppText>
          <AppText
            variant="numeric"
            color="onPrimaryContainer"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatArs(order.costoCentavos)}
          </AppText>
          <AppText variant="body" color="onPrimaryContainer">
            {orderSummaryText(order)} · al venderlo recaudás {formatArs(order.ventaCentavos)}
          </AppText>
        </AppCard>
      ) : (
        <AppText variant="title">Pedido del {formatDateAr(order.pedidoEl)}</AppText>
      )}

      {order.notas ? (
        <AppText variant="body" color="onSurfaceVariant">
          {order.notas}
        </AppText>
      ) : null}

      <AppText variant="title">Editar pedido</AppText>
      <AppTextField
        label="Puntos de este pedido"
        value={puntos}
        onChangeText={setPuntos}
        keyboardType="number-pad"
        placeholder="Los que te muestra la página de tu empresa"
        editable={!busy}
        error={pointsError?.field === 'puntos' ? pointsError.message : null}
      />
      <DiscountPicker value={descuento} onChange={setDescuento} disabled={busy} />
      <AppTextField
        label="Fecha del pedido"
        value={fecha}
        onChangeText={setFecha}
        placeholder="DD/MM/AAAA"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        editable={!busy}
        error={pointsError?.field === 'fecha' ? pointsError.message : null}
      />
      {pointsError && !pointsError.field ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {pointsError.message}
        </AppText>
      ) : null}
      {pointsSaved ? (
        <AppText variant="label" color="onSurfaceVariant" accessibilityLiveRegion="polite">
          Datos del pedido guardados.
        </AppText>
      ) : null}
      <AppButton label="Guardar cambios" variant="tonal" onPress={onSavePoints} disabled={busy} />

      {hasItems ? (
        <>
          <AppText variant="title">Productos</AppText>
          {fromCatalog && order.descuentoPct !== null ? (
            <AppText variant="body" color="onSurfaceVariant">
              Descuento de este pedido: {discountLabel(order.descuentoPct)}.
            </AppText>
          ) : null}
          {order.items.map((item) => {
            const points = itemPointsText(item);
            return (
              <AppListItem
                key={item.id}
                title={item.nombreProducto}
                supporting={`${item.cantidad} × ${formatArs(item.costoCentavos)}${points ? ` · ${points}` : ''}`}
                trailing={formatArs(item.cantidad * item.costoCentavos)}
              />
            );
          })}
          {fromCatalog && order.estado === 'pendiente' ? (
            <AppText variant="body" color="onSurfaceVariant">
              Cuando lo marques como recibido, estos productos entran a tu stock con el costo de
              este pedido.
            </AppText>
          ) : null}
        </>
      ) : null}

      {error ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}

      {order.estado === 'pendiente' ? (
        <>
          {hasItems ? (
            <AppButton label="Marcar como recibido" onPress={onReceive} disabled={busy} />
          ) : null}
          <AppButton
            label="Cancelar pedido"
            variant="outlined"
            onPress={onCancel}
            disabled={busy}
          />
        </>
      ) : null}
      {hasItems ? (
        <AppButton
          label="Compartir pedido"
          variant={order.estado === 'pendiente' ? 'text' : 'tonal'}
          onPress={() => void Share.share({ message: recordMessage(order) })}
        />
      ) : null}
      <AppButton label="Eliminar pedido" variant="outlined" onPress={onDelete} disabled={busy} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  center: { alignItems: 'center', padding: spacing.lg, gap: spacing.md },
  summary: { gap: spacing.sm },
});
