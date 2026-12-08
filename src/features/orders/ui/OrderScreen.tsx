import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDateAr, todayIso } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import {
  AppButton,
  AppCard,
  AppText,
  AppStepper,
  AppTextField,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useOrderActions } from '../application/useOrders';
import { useOrderSuggestion } from '../application/useOrderSuggestion';
import { orderMessage, simulateOrder, type SuggestionLine } from '../domain/order';

/** Sin stock: sugiere qué reponer, deja ajustar las cantidades y simula el costo y la ganancia. */
export function OrderScreen() {
  const goBack = useGoBack('/');
  const { colors } = useTheme();
  const { state, retry } = useOrderSuggestion();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Sin stock" onBack={goBack} />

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

      {state.status === 'ready' ? <OrderBody lines={state.data} /> : null}
    </SafeAreaView>
  );
}

function OrderBody({ lines }: { lines: SuggestionLine[] }) {
  const router = useRouter();
  const { save } = useOrderActions();
  // Solo se guarda lo que la usuaria cambió; el resto toma la cantidad sugerida.
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [notas, setNotas] = useState('');
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const totals = simulateOrder(lines, quantities);

  async function onSave() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await save(lines, quantities, {
      notas,
      puntos: '',
      fecha: formatDateAr(todayIso()),
    });
    if (result.ok) {
      router.replace(`/pedidos/${result.orderId}`);
      return;
    }
    setError({ field: result.field, message: result.message });
    setBusy(false);
  }

  if (lines.length === 0) {
    return (
      <View style={styles.center}>
        <AppText variant="title" style={styles.centerText}>
          No hay nada agotado por ahora.
        </AppText>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <AppText variant="body" color="onSurfaceVariant">
        Estos productos se agotaron o se están agotando. Te sugerimos cuánto comprar según lo que
        vendés.
      </AppText>
      <AppText variant="bodyStrong">
        Costo {formatArs(totals.costoCentavos)} · ganancia estimada{' '}
        {formatArs(totals.gananciaCentavos)}
      </AppText>

      {lines.map((line) => (
        <AppCard key={line.productId} style={styles.line}>
          <AppText variant="bodyStrong">{line.nombre}</AppText>
          <AppText variant="label" color={line.stock === 0 ? 'error' : 'onSurfaceVariant'}>
            {line.motivo}
          </AppText>
          <AppStepper
            label="Cantidad"
            accessibilityLabel={`Cantidad de ${line.nombre}`}
            value={quantities[line.productId] ?? String(line.sugerido)}
            onChange={(text) =>
              setQuantities((current) => ({ ...current, [line.productId]: text }))
            }
            min={0}
            disabled={busy}
          />
          <AppText variant="label" color="onSurfaceVariant">
            Costo {formatArs(line.costoCentavos)} · precio {formatArs(line.precioCentavos)} por
            unidad
          </AppText>
        </AppCard>
      ))}

      <AppTextField
        label="Notas (opcional)"
        value={notas}
        onChangeText={setNotas}
        placeholder="Por ejemplo: pedido del ciclo de noviembre"
        editable={!busy}
      />

      {error && !error.field ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error.message}
        </AppText>
      ) : null}

      <AppButton
        label="Compartir lista"
        disabled={busy || totals.unidades === 0}
        onPress={() => void Share.share({ message: orderMessage(lines, quantities) })}
      />
      <AppButton
        label={busy ? 'Guardando…' : 'Guardar como pedido'}
        variant="tonal"
        disabled={busy || totals.unidades === 0}
        onPress={onSave}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  center: { alignItems: 'center', padding: spacing.lg, gap: spacing.md },
  centerText: { textAlign: 'center' },
  line: { gap: spacing.sm },
});
