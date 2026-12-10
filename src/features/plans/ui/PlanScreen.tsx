import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { todayIso, formatDateShort } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { useGoBack } from '@/core/navigation/useGoBack';
import { openWhatsapp } from '@/core/share/whatsapp';
import { confirmDestructive } from '@/core/ui/confirm';
import {
  AppButton,
  AppCard,
  AppChipGroup,
  AppNotice,
  AppText,
  AppTopBar,
  heroGradient,
  spacing,
  useTheme,
} from '@/design-system';

import { useMyPlan, useMyRequests, usePaySettings, usePlanActions } from '../application/usePlans';
import {
  LEADER_ACTIVE_GOAL,
  PLAN_CARDS,
  SUPPORT_WHATSAPP,
  currentPlanCard,
  daysLeft,
  freeMonthsOnYearly,
  periodLabel,
  planLabel,
  planSummary,
  priceFor,
  priceHint,
  yearlySavingsCents,
  type MyPlan,
  type PaidPlan,
  type PayPeriod,
  type PaymentRequest,
  type PaySettings,
  type PlanCardInfo,
} from '../domain/plan';
import { PlanCard, type PlanCardAction } from './PlanCard';

const PERIOD_OPTIONS = [
  { value: 'mes', label: 'Por mes' },
  { value: 'anio', label: 'Por año' },
] as const;

const TRUST_POINTS = [
  'Pagás por transferencia, sin tarjeta',
  'Sin permanencia: si no renovás, volvés a Gratis y no perdés nada de lo cargado',
  'Te activamos el plan apenas vemos la transferencia',
];

/** «Tu plan»: qué plan tengo, si hay un pago en revisión y cómo pasarme a Pro. */
export function PlanScreen() {
  const goBack = useGoBack();
  const router = useRouter();
  const { colors } = useTheme();
  const plan = useMyPlan();
  const requests = useMyRequests();
  const settings = usePaySettings();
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
            settings={settings.state.status === 'ready' ? settings.state.data : null}
            onPay={(plan, periodo) => router.push(`/plan/pagar?plan=${plan}&periodo=${periodo}`)}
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
  settings: PaySettings | null;
  actionError: string | null;
  onWithdraw: (request: PaymentRequest) => void;
  onPay: (plan: PaidPlan, periodo: PayPeriod) => void;
  onAdmin: () => void;
};

type CardView = {
  price: string | null;
  priceSuffix: string;
  highlights: string[];
  notes: string[];
  currentBadge: string | null;
  action: PlanCardAction | null;
};

type CardContext = {
  myPlan: MyPlan;
  settings: PaySettings | null;
  periodo: PayPeriod;
  blocked: boolean;
  onPay: (plan: PaidPlan, periodo: PayPeriod) => void;
};

function activeTeamNote(myPlan: MyPlan): string | null {
  if (myPlan.liderPorEquipo)
    return `Es gratis para vos: tenés ${myPlan.activas} consultoras activas`;
  if (myPlan.activas > 0)
    return `Tenés ${myPlan.activas} de ${LEADER_ACTIVE_GOAL} consultoras activas`;
  return null;
}

/** Arma lo que cambia en cada tarjeta según mi plan, el período elegido y los precios. */
function buildCardView(info: PlanCardInfo, ctx: CardContext): CardView {
  const { myPlan, settings, periodo, blocked, onPay } = ctx;
  const current = currentPlanCard(myPlan) === info.id;
  const view: CardView = {
    price: null,
    priceSuffix: '',
    highlights: [],
    notes: [],
    currentBadge: current ? 'Tu plan' : null,
    action: null,
  };

  if (info.id === 'gratis') {
    view.price = formatArs(0);
    if (current) view.action = { label: 'Tu plan actual', onPress: () => {}, disabled: true };
    return view;
  }

  const plan = info.id;
  view.priceSuffix = periodLabel(periodo);
  if (settings) {
    view.price = formatArs(priceFor(settings, plan, periodo));
    view.highlights.push(priceHint(settings, plan, periodo));
    if (periodo === 'anio') {
      const months = freeMonthsOnYearly(settings, plan);
      const saved = yearlySavingsCents(settings, plan);
      if (saved > 0) {
        view.highlights.unshift(
          months > 0
            ? `${months} meses gratis: ahorrás ${formatArs(saved)}`
            : `Ahorrás ${formatArs(saved)}`,
        );
      }
    }
  }

  if (plan === 'pro_lider') {
    view.notes.push(`Gratis con ${LEADER_ACTIVE_GOAL} consultoras activas en tu equipo`);
    const team = activeTeamNote(myPlan);
    if (team) view.notes.push(team);
    if (myPlan.plan === 'prueba' && myPlan.hasta) {
      const days = daysLeft(myPlan.hasta, todayIso());
      view.currentBadge = 'Tu prueba';
      view.notes.push(
        `Estás probando Pro Líder: ${days === 1 ? 'te queda 1 día' : `te quedan ${days} días`}`,
      );
    }
  }

  if (myPlan.liderPorEquipo || blocked) return view;
  // Quien ya paga Pro Líder no baja a Pro desde acá.
  if (plan === 'pro' && myPlan.plan === 'pro_lider') return view;
  const label = current ? 'Renovar' : `Elegir ${info.name}`;
  view.action = { label, onPress: () => onPay(plan, periodo) };
  return view;
}

function PlanBody({
  myPlan,
  requests,
  settings,
  actionError,
  onWithdraw,
  onPay,
  onAdmin,
}: BodyProps) {
  const { colors } = useTheme();
  const [periodo, setPeriodo] = useState<PayPeriod>('mes');
  const [whatsappError, setWhatsappError] = useState<string | null>(null);
  const pending = requests.find((request) => request.estado === 'pendiente');
  const lastRejected = requests[0]?.estado === 'rechazado' ? requests[0] : null;
  async function onAsk() {
    setWhatsappError(null);
    const result = await openWhatsapp(
      SUPPORT_WHATSAPP,
      `Hola! Tengo una duda sobre los planes de Bella. Mi código es ${myPlan.referencia}.`,
    );
    if (!result.ok) setWhatsappError(result.message);
  }
  const context: CardContext = { myPlan, settings, periodo, blocked: !!pending, onPay };

  return (
    <>
      <AppCard tone="primary" style={[styles.card, { backgroundImage: heroGradient }]}>
        <AppText variant="headline" color="onPrimary">
          Hacé crecer tu negocio
        </AppText>
        <AppText variant="bodyStrong" color="onPrimary">
          {`Tu plan: ${planLabel(myPlan.plan)}`}
        </AppText>
        <AppText variant="body" color="onPrimary">
          {planSummary(myPlan, todayIso())}
        </AppText>
      </AppCard>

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

      <AppChipGroup
        label="Período de pago"
        options={PERIOD_OPTIONS}
        value={periodo}
        onChange={setPeriodo}
      />

      {PLAN_CARDS.map((info) => (
        <PlanCard key={info.id} info={info} {...buildCardView(info, context)} />
      ))}

      <AppCard tone="surface" style={styles.card}>
        {TRUST_POINTS.map((point) => (
          <View key={point} style={styles.trust} accessible accessibilityLabel={point}>
            <MaterialIcons name="verified-user" size={22} color={colors.primary} />
            <AppText variant="body" style={styles.trustText}>
              {point}
            </AppText>
          </View>
        ))}
        <AppButton label="¿Dudas? Escribinos por WhatsApp" variant="text" onPress={onAsk} />
        {whatsappError ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {whatsappError}
          </AppText>
        ) : null}
      </AppCard>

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
  trust: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  trustText: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
