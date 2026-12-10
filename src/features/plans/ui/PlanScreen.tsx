import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { todayIso, formatDateShort } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { useGoBack } from '@/core/navigation/useGoBack';
import { confirmDestructive } from '@/core/ui/confirm';
import {
  AppButton,
  AppCard,
  AppNotice,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';

import { useMyPlan, useMyRequests, usePlanActions } from '../application/usePlans';
import {
  LEADER_ACTIVE_GOAL,
  activesToLeader,
  periodLabel,
  planLabel,
  planSummary,
  type MyPlan,
  type PaymentRequest,
} from '../domain/plan';

const INCLUDED = [
  { title: 'Gratis', text: 'Hasta 7 clientas. No incluye ver a tu equipo.' },
  { title: 'Pro', text: 'Clientas sin límite y tu equipo hasta 2 niveles.' },
  {
    title: 'Pro Líder',
    text: `Todo tu equipo, las consultoras a reactivar, el ranking del mes y el informe en PDF del equipo. Es gratis cuando tenés ${LEADER_ACTIVE_GOAL} consultoras activas.`,
  },
];

/** «Tu plan»: qué plan tengo, si hay un pago en revisión y cómo pasarme a Pro. */
export function PlanScreen() {
  const goBack = useGoBack();
  const router = useRouter();
  const { colors } = useTheme();
  const plan = useMyPlan();
  const requests = useMyRequests();
  const { cancel } = usePlanActions();
  const [actionError, setActionError] = useState<string | null>(null);

  const refreshPlan = plan.refresh;
  const refreshRequests = requests.refresh;
  // Al volver de avisar un pago, todo se actualiza sin parpadeo.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refreshPlan();
      refreshRequests();
    }, [refreshPlan, refreshRequests]),
  );

  async function onWithdraw(request: PaymentRequest) {
    const confirmed = await confirmDestructive(
      'Retirar aviso',
      'Se va a retirar tu aviso de pago. Podés avisar de nuevo cuando quieras.',
      'Retirar',
    );
    if (!confirmed) return;
    setActionError(null);
    const result = await cancel(request.id);
    if (!result.ok) {
      setActionError(result.message);
      return;
    }
    refreshRequests();
  }

  const loading = plan.state.status === 'loading' || requests.state.status === 'loading';
  const failed =
    plan.state.status === 'error'
      ? plan.state
      : requests.state.status === 'error'
        ? requests.state
        : null;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Tu plan" onBack={goBack} />

      {loading && !failed ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando" />
        </View>
      ) : null}

      {failed ? (
        <View style={styles.center}>
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {failed.message}
          </AppText>
          <AppButton
            label="Reintentar"
            variant="tonal"
            onPress={() => {
              plan.retry();
              requests.retry();
            }}
          />
        </View>
      ) : null}

      {plan.state.status === 'ready' && requests.state.status === 'ready' ? (
        <ScrollView contentContainerStyle={styles.content}>
          <PlanBody
            myPlan={plan.state.data}
            requests={requests.state.data}
            actionError={actionError}
            onWithdraw={onWithdraw}
            onPay={() => router.push('/plan/pagar')}
            onAdmin={() => router.push('/plan/admin')}
          />
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

type BodyProps = {
  myPlan: MyPlan;
  requests: PaymentRequest[];
  actionError: string | null;
  onWithdraw: (request: PaymentRequest) => void;
  onPay: () => void;
  onAdmin: () => void;
};

function PlanBody({ myPlan, requests, actionError, onWithdraw, onPay, onAdmin }: BodyProps) {
  const pending = requests.find((request) => request.estado === 'pendiente');
  const lastRejected = requests[0]?.estado === 'rechazado' ? requests[0] : null;
  const isPaid = myPlan.plan === 'pro' || myPlan.plan === 'pro_lider';
  const missing = activesToLeader(myPlan.activas);

  return (
    <>
      <AppCard tone="primary" style={styles.card}>
        <AppText variant="label" color="onPrimaryContainer">
          Tu plan
        </AppText>
        <AppText variant="headline" color="onPrimaryContainer">
          {planLabel(myPlan.plan)}
        </AppText>
        <AppText variant="body" color="onPrimaryContainer">
          {planSummary(myPlan, todayIso())}
        </AppText>
      </AppCard>

      {myPlan.activas > 0 && !myPlan.liderPorEquipo ? (
        <AppCard tone="tonal" style={styles.card}>
          <AppText variant="body">
            {`Tenés ${myPlan.activas} consultoras activas. Con ${LEADER_ACTIVE_GOAL} tenés Pro Líder gratis.`}
          </AppText>
          <AppText variant="label" color="onSurfaceVariant">
            {missing === 1
              ? 'Te falta 1 consultora activa para Pro Líder gratis.'
              : `Te faltan ${missing} consultoras activas para Pro Líder gratis.`}
          </AppText>
        </AppCard>
      ) : null}

      {pending ? (
        <AppCard tone="tonal" style={styles.card}>
          <AppText variant="title">Estamos revisando tu transferencia</AppText>
          <AppText variant="body">
            {`${planLabel(pending.plan)} ${periodLabel(pending.periodo)} · ${formatArs(pending.montoCentavos)}`}
          </AppText>
          <AppText variant="label" color="onSurfaceVariant">
            {`Avisaste el ${formatDateShort(todayIso(new Date(pending.createdAt)))}`}
          </AppText>
          <AppButton label="Retirar aviso" variant="outlined" onPress={() => onWithdraw(pending)} />
        </AppCard>
      ) : null}

      {actionError ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {actionError}
        </AppText>
      ) : null}

      {!pending && lastRejected ? (
        <AppNotice
          message={
            lastRejected.motivoRechazo
              ? `No pudimos confirmar tu último pago: ${lastRejected.motivoRechazo}`
              : 'No pudimos confirmar tu último pago. Escribinos si tenés dudas.'
          }
        />
      ) : null}

      {!pending && !myPlan.liderPorEquipo ? (
        <AppButton label={isPaid ? 'Renovar' : 'Pasate a Pro'} onPress={onPay} />
      ) : null}

      <View style={styles.section}>
        <AppText variant="title">Qué incluye cada plan</AppText>
        {INCLUDED.map((item) => (
          <View key={item.title} style={styles.included}>
            <AppText variant="bodyStrong">{item.title}</AppText>
            <AppText variant="body" color="onSurfaceVariant">
              {item.text}
            </AppText>
          </View>
        ))}
      </View>

      {myPlan.esAdmin ? (
        <AppButton label="Revisar pagos" variant="tonal" onPress={onAdmin} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  card: { gap: spacing.xs },
  section: { gap: spacing.sm, marginTop: spacing.sm },
  included: { gap: spacing.xs },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
