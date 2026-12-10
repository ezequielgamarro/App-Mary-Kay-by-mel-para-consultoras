import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSession } from '@/core/auth/session';
import { formatDateAr, todayIso } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { centsToInput } from '@/core/money/parseArs';
import { sharePdf } from '@/core/share/sharePdf';
import { confirmDestructive } from '@/core/ui/confirm';
import {
  AppNotice,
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

import { useSale, useSaleActions } from '../application/useSales';
import {
  gananciaVenta,
  mediumLabel,
  saleStatus,
  saleStatusText,
  type Payment,
  type PaymentMedium,
  type SaleDetail,
} from '../domain/sale';
import { saleReceiptHtml } from '../domain/saleReceiptHtml';
import { PaymentEditForm } from './PaymentEditForm';
import { PaymentMediumPicker } from './PaymentMediumPicker';

type Props = { saleId: string };

/** Detalle de una venta: productos, cobros, saldo, nuevo cobro, edición, anulación y borrado. */
export function SaleDetailScreen({ saleId }: Props) {
  const goBack = useGoBack('/ventas');
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useSale(saleId);

  // Al volver de editar la venta, el detalle se actualiza sin parpadeo.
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

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Venta" onBack={goBack} />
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
          <AppButton label="Volver" variant="text" onPress={() => router.back()} />
        </View>
      ) : null}

      {state.status === 'ready' && state.data === null ? (
        <View style={styles.center}>
          <AppText variant="title">No encontramos esta venta</AppText>
          <AppButton label="Volver" variant="tonal" onPress={() => router.back()} />
        </View>
      ) : null}

      {state.status === 'ready' && state.data !== null ? (
        <DetailBody sale={state.data} onChanged={refresh} />
      ) : null}
    </SafeAreaView>
  );
}

/** Nombre de la consultora: el que dio al registrarse (`nombre`) o el de su cuenta de Google. */
function sellerName(meta: Record<string, unknown> | undefined): string | null {
  for (const key of ['nombre', 'full_name', 'name']) {
    const value = meta?.[key];
    if (typeof value === 'string' && value.trim() !== '') return value;
  }
  return null;
}

function DetailBody({ sale, onChanged }: { sale: SaleDetail; onChanged: () => void }) {
  const router = useRouter();
  const { addPayment, removePayment, updatePayment, cancel, remove } = useSaleActions();
  const [amount, setAmount] = useState('');
  const [medium, setMedium] = useState<PaymentMedium>('efectivo');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const { session } = useSession();

  const today = todayIso();
  const kind = saleStatus(sale, today);
  const active = sale.estado === 'activa';

  async function onCollect() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await addPayment(sale.id, amount, medium, sale.saldoCentavos);
    setBusy(false);
    if (result.ok) {
      setAmount('');
      onChanged();
    } else {
      setError(result.message);
    }
  }

  async function onSavePayment(payment: Payment, montoText: string, fechaText: string) {
    const result = await updatePayment(payment.id, montoText, fechaText, {
      totalCentavos: sale.totalCentavos,
      pagadoCentavos: sale.pagadoCentavos,
      montoActualCentavos: payment.montoCentavos,
      vendidaEl: sale.vendidaEl,
    });
    if (result.ok) {
      setEditingId(null);
      setNotice('Listo, el cobro se actualizó.');
      onChanged();
    }
    return result;
  }

  async function onRemovePayment(paymentId: string, monto: number) {
    if (busy) return;
    const confirmed = await confirmDestructive(
      'Borrar cobro',
      `Se va a borrar el cobro de ${formatArs(monto)} y el saldo de la venta vuelve a subir.`,
      'Borrar',
    );
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const result = await removePayment(paymentId);
    setBusy(false);
    if (result.ok) onChanged();
    else setError(result.message);
  }

  async function onDownloadReceipt() {
    if (sharing) return;
    setSharing(true);
    setError(null);
    try {
      const result = await sharePdf(
        saleReceiptHtml(sale, sellerName(session?.user.user_metadata)),
        'Comprobante de venta',
      );
      if (!result.ok) setError(result.message);
    } finally {
      setSharing(false);
    }
  }

  async function onCancel() {
    if (busy) return;
    const confirmed = await confirmDestructive(
      'Anular venta',
      'Se devuelve el stock de los productos y la venta deja de contar como deuda. Una venta anulada no se puede volver a activar.',
      'Anular',
    );
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    const result = await cancel(sale.id);
    setBusy(false);
    if (result.ok) onChanged();
    else setError(result.message);
  }

  async function onDelete() {
    if (busy) return;
    const confirmed = await confirmDestructive(
      'Eliminar venta',
      active
        ? 'Se borra la venta con sus cobros y el stock de sus productos vuelve al catálogo. Esta acción no se puede deshacer.'
        : 'Se borra la venta anulada con sus cobros. El stock ya se había devuelto al anularla. Esta acción no se puede deshacer.',
      'Eliminar',
    );
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    const result = await remove(sale.id);
    if (result.ok) {
      router.back();
      return;
    }
    setBusy(false);
    setError(result.message);
  }

  return (
    <AppKeyboardAvoider>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppCard tone={active ? 'primary' : 'tonal'} style={styles.summary}>
          <AppText variant="label" color={active ? 'onPrimaryContainer' : 'onSurfaceVariant'}>
            {sale.clientName ?? 'Venta de mostrador'} · {formatDateAr(sale.vendidaEl)}
          </AppText>
          <AppText
            variant="numeric"
            color={active ? 'onPrimaryContainer' : 'onSurface'}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatArs(sale.totalCentavos)}
          </AppText>
          <AppText variant="body" color={active ? 'onPrimaryContainer' : 'onSurface'}>
            Pagado {formatArs(sale.pagadoCentavos)} · Saldo {formatArs(sale.saldoCentavos)}
          </AppText>
          <AppText variant="bodyStrong" color={active ? 'onPrimaryContainer' : 'error'}>
            {saleStatusText(sale, today)}
            {sale.venceEl && kind !== 'pagada' && kind !== 'anulada'
              ? ` · vence el ${formatDateAr(sale.venceEl)}`
              : ''}
          </AppText>
        </AppCard>

        <AppText variant="title">Productos</AppText>
        {sale.items.map((item) => (
          <View key={item.id} style={styles.row}>
            <View style={styles.rowText}>
              <AppText variant="body">{item.nombreProducto}</AppText>
              <AppText variant="label" color="onSurfaceVariant">
                {item.cantidad} × {formatArs(item.precioCentavos)}
              </AppText>
            </View>
            <AppText variant="bodyStrong">{formatArs(item.cantidad * item.precioCentavos)}</AppText>
          </View>
        ))}
        <AppText variant="label" color="onSurfaceVariant">
          Ganancia de esta venta: {formatArs(gananciaVenta(sale.items))}
        </AppText>

        <AppText variant="title">Cobros</AppText>
        {sale.payments.length === 0 ? (
          <AppText variant="body" color="onSurfaceVariant">
            Todavía no hay cobros registrados.
          </AppText>
        ) : null}
        {notice ? (
          <AppText variant="bodyStrong" color="success" accessibilityLiveRegion="polite">
            {notice}
          </AppText>
        ) : null}
        {sale.payments.map((payment) =>
          editingId === payment.id ? (
            <PaymentEditForm
              key={payment.id}
              payment={payment}
              onSave={(montoText, fechaText) => onSavePayment(payment, montoText, fechaText)}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <View key={payment.id} style={styles.row}>
              <View style={styles.rowText}>
                <AppText variant="body">{formatArs(payment.montoCentavos)}</AppText>
                <AppText variant="label" color="onSurfaceVariant">
                  {formatDateAr(payment.pagadoEl)} · {mediumLabel(payment.medio)}
                </AppText>
              </View>
              {active ? (
                <>
                  <AppButton
                    label="Editar"
                    variant="text"
                    onPress={() => {
                      setNotice(null);
                      setEditingId(payment.id);
                    }}
                    disabled={busy}
                  />
                  <AppButton
                    label="Borrar"
                    variant="text"
                    onPress={() => void onRemovePayment(payment.id, payment.montoCentavos)}
                    disabled={busy}
                  />
                </>
              ) : null}
            </View>
          ),
        )}

        {active && sale.saldoCentavos > 0 ? (
          <AppCard tone="surface" style={styles.collect}>
            <AppText variant="bodyStrong">Registrar un cobro</AppText>
            <AppTextField
              label="Importe cobrado ($)"
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              editable={!busy}
            />
            <AppButton
              label={`Cobrar el saldo completo (${formatArs(sale.saldoCentavos)})`}
              variant="tonal"
              onPress={() => setAmount(centsToInput(sale.saldoCentavos))}
              disabled={busy}
            />
            <PaymentMediumPicker value={medium} onChange={setMedium} disabled={busy} />
            <AppButton
              label={busy ? 'Guardando…' : 'Registrar cobro'}
              onPress={() => void onCollect()}
              disabled={busy}
            />
          </AppCard>
        ) : null}

        {sale.notas ? (
          <>
            <AppText variant="title">Notas</AppText>
            <AppText variant="body">{sale.notas}</AppText>
          </>
        ) : null}

        {error ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}

        <AppButton
          label="Descargar comprobante"
          variant="tonal"
          loading={sharing}
          onPress={() => void onDownloadReceipt()}
        />
        {active ? (
          <AppButton
            label="Editar venta"
            variant="tonal"
            onPress={() => router.push(`/ventas/${sale.id}/editar`)}
            disabled={busy}
          />
        ) : null}
        {active ? (
          <AppButton
            label="Anular venta"
            variant="outlined"
            onPress={() => void onCancel()}
            disabled={busy}
          />
        ) : null}
        <AppButton
          label="Eliminar venta"
          variant="outlined"
          onPress={() => void onDelete()}
          disabled={busy}
        />
        <AppButton label="Volver" variant="text" onPress={() => router.back()} />
      </ScrollView>
    </AppKeyboardAvoider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  summary: { gap: spacing.xs },
  collect: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowText: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
