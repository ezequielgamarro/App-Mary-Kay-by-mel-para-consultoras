import { useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDateShort, todayIso } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { useGoBack } from '@/core/navigation/useGoBack';
import { confirmAction } from '@/core/ui/confirm';
import {
  AppButton,
  AppCard,
  AppChipGroup,
  AppText,
  AppTextField,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';

import { useAdminActions, useAdminRequests, useMyPlan } from '../application/usePlans';
import { dayAndMonth, periodLabel, planLabel, type AdminPaymentRequest } from '../domain/plan';

const FILTERS = [
  { value: 'pendiente', label: 'Pendientes' },
  { value: 'todos', label: 'Todos' },
] as const;

/** Panel de administración: revisar avisos de pago y aprobarlos o rechazarlos. */
export function AdminPaymentsScreen() {
  const goBack = useGoBack('/plan');
  const { colors } = useTheme();
  const plan = useMyPlan();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Revisar pagos" onBack={goBack} />
      {plan.state.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando" />
        </View>
      ) : null}
      {plan.state.status === 'error' ? (
        <View style={styles.center}>
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {plan.state.message}
          </AppText>
          <AppButton label="Reintentar" variant="tonal" onPress={plan.retry} />
        </View>
      ) : null}
      {plan.state.status === 'ready' && !plan.state.data.esAdmin ? (
        <View style={styles.center}>
          <AppText variant="body">Esta sección es solo para administración.</AppText>
        </View>
      ) : null}
      {plan.state.status === 'ready' && plan.state.data.esAdmin ? <AdminList /> : null}
    </SafeAreaView>
  );
}

function AdminList() {
  const { colors } = useTheme();
  const [filter, setFilter] = useState<'pendiente' | 'todos'>('pendiente');
  const { state, retry, refresh } = useAdminRequests(filter === 'pendiente' ? 'pendiente' : null);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <AppChipGroup label="Mostrar" options={FILTERS} value={filter} onChange={setFilter} />
      {state.status === 'loading' ? (
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando" />
      ) : null}
      {state.status === 'error' ? (
        <View style={styles.centerInline}>
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {state.message}
          </AppText>
          <AppButton label="Reintentar" variant="tonal" onPress={retry} />
        </View>
      ) : null}
      {state.status === 'ready' && state.data.length === 0 ? (
        <AppText variant="body" color="onSurfaceVariant">
          {filter === 'pendiente' ? 'No hay avisos pendientes.' : 'Todavía no hay avisos.'}
        </AppText>
      ) : null}
      {state.status === 'ready'
        ? state.data.map((request) => (
            <RequestCard key={request.id} request={request} onResolved={refresh} />
          ))
        : null}
    </ScrollView>
  );
}

type CardProps = { request: AdminPaymentRequest; onResolved: () => void };

function RequestCard({ request, onResolved }: CardProps) {
  const { resolve, receiptUrl } = useAdminActions();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = request.estado === 'pendiente';

  async function run(aprobar: boolean, dias: 30 | 365 | null, motivo: string | null) {
    setBusy(true);
    setError(null);
    const result = await resolve(request.id, aprobar, dias, motivo);
    setBusy(false);
    if (result.ok) {
      onResolved();
      return;
    }
    setError(result.message);
  }

  async function onApprove(dias: 30 | 365) {
    const confirmed = await confirmAction(
      'Aprobar pago',
      `Se le suman ${dias} días de ${planLabel(request.plan)} a ${request.nombre}.`,
      'Aprobar',
    );
    if (confirmed) await run(true, dias, null);
  }

  async function onReceipt() {
    if (!request.comprobantePath) return;
    setError(null);
    const url = await receiptUrl(request.comprobantePath);
    if (!url.ok) {
      setError(url.message);
      return;
    }
    try {
      await Linking.openURL(url.data);
    } catch {
      setError('No pudimos abrir el comprobante en este dispositivo.');
    }
  }

  return (
    <AppCard tone="tonal" style={styles.card}>
      <AppText variant="bodyStrong">{request.nombre || 'Sin nombre'}</AppText>
      <AppText variant="body" selectable>
        {request.referencia}
      </AppText>
      <AppText variant="body">
        {`${planLabel(request.plan)} ${periodLabel(request.periodo)} · ${formatArs(request.montoCentavos)}`}
      </AppText>
      <AppText variant="label" color="onSurfaceVariant">
        {`Avisó el ${formatDateShort(todayIso(new Date(request.createdAt)))}`}
      </AppText>
      {request.planHasta ? (
        <AppText variant="label" color="onSurfaceVariant">
          {`Pro hasta el ${dayAndMonth(request.planHasta, todayIso())}`}
        </AppText>
      ) : null}
      {request.nota ? <AppText variant="body">{`Nota: ${request.nota}`}</AppText> : null}
      {!pending ? (
        <AppText variant="label" color="onSurfaceVariant">
          {request.estado === 'aprobado'
            ? `Aprobado por ${request.diasOtorgados ?? ''} días`
            : `Rechazado${request.motivoRechazo ? `: ${request.motivoRechazo}` : ''}`}
        </AppText>
      ) : null}

      {request.comprobantePath ? (
        <AppButton label="Ver comprobante" variant="outlined" onPress={onReceipt} />
      ) : null}

      {pending && !rejecting ? (
        <View style={styles.actions}>
          {/* El botón destacado es el del período que pagó, para no aprobar de menos por error. */}
          <AppButton
            label="Aprobar 30 días"
            variant={request.periodo === 'mes' ? 'filled' : 'tonal'}
            onPress={() => onApprove(30)}
            disabled={busy}
          />
          <AppButton
            label="Aprobar 365 días"
            variant={request.periodo === 'anio' ? 'filled' : 'tonal'}
            onPress={() => onApprove(365)}
            disabled={busy}
          />
          <AppButton
            label="Rechazar"
            variant="outlined"
            onPress={() => setRejecting(true)}
            disabled={busy}
          />
        </View>
      ) : null}

      {pending && rejecting ? (
        <View style={styles.actions}>
          <AppTextField
            label="Motivo (opcional)"
            value={reason}
            onChangeText={setReason}
            maxLength={300}
            multiline
          />
          <AppButton
            label="Confirmar rechazo"
            onPress={() => run(false, null, reason.trim() || null)}
            disabled={busy}
          />
          <AppButton label="Cancelar" variant="text" onPress={() => setRejecting(false)} />
        </View>
      ) : null}

      {error ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  card: { gap: spacing.xs },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerInline: { alignItems: 'center', gap: spacing.md },
});
