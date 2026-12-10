import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatArs } from '@/core/money/formatArs';
import { useGoBack } from '@/core/navigation/useGoBack';
import { confirmDestructive } from '@/core/ui/confirm';
import {
  AppButton,
  AppCard,
  AppFab,
  AppNotice,
  AppProgress,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';

import { useActivityGoalActions, useMyActivityGoals } from '../application/useActivityGoals';
import {
  canEditGoal,
  GOAL_PERIODS,
  goalName,
  goalPct,
  goalProgressText,
  goalTargetText,
  isGoalMet,
  isLoggable,
  missingToday,
  periodHeading,
  type ActivityGoal,
  type GoalKind,
} from '../domain/activityGoal';

const PLUS_LABEL: Partial<Record<GoalKind, string>> = {
  faciales: '+1 facial',
  reuniones: '+1 reunión',
  otra: '+1',
};

const LOGGED_TEXT: Partial<Record<GoalKind, string>> = {
  faciales: 'Sumaste 1 facial',
  reuniones: 'Sumaste 1 reunión',
  otra: 'Sumaste 1',
};

const LOG_HELP: Partial<Record<GoalKind, string>> = {
  faciales: 'Cada +1 se suma a todas tus metas de faciales.',
  reuniones: 'Las reuniones donde tu directora marca que fuiste se suman solas.',
};

const AUTO_TEXT: Partial<Record<GoalKind, string>> = {
  productos: 'Se cuenta sola con tus ventas.',
  ventas: 'Se cuenta sola con tus ventas.',
  monto: 'Se cuenta sola con tus ventas.',
  clientas: 'Se cuenta sola con tus clientas.',
  pedidos: 'Se cuenta sola con tus pedidos.',
};

/** Mis metas de actividad (por día, semana o mes) con su avance. */
export function ActivityGoalsScreen() {
  const goBack = useGoBack();
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh, today } = useMyActivityGoals();
  const { remove, log, undo } = useActivityGoalActions();
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  // Al volver de crear una meta, la lista se actualiza sin parpadeo.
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

  async function run(
    goal: ActivityGoal,
    action: () => Promise<{ ok: boolean; message?: string }>,
    successMessage: string | null = null,
  ) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setDone(null);
    const result = await action();
    setBusy(false);
    if (result.ok) {
      setDone(successMessage);
      refresh();
    } else setError({ id: goal.id, message: result.message ?? 'No se pudo completar la acción.' });
  }

  async function onRemove(goal: ActivityGoal) {
    if (busy) return;
    const confirmed = await confirmDestructive(
      'Quitar meta',
      `Se va a quitar la meta «${goalName(goal)}». Tus ventas y registros no se tocan.`,
      'Quitar',
    );
    if (!confirmed) return;
    await run(goal, () => remove(goal.id));
  }

  const goals = state.status === 'ready' ? state.data : [];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Mis metas" onBack={goBack} />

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

      {state.status === 'ready' && goals.length === 0 ? (
        <View style={styles.center}>
          <AppText variant="title">Todavía no tenés metas</AppText>
          <AppText variant="body" color="onSurfaceVariant">
            Una meta es algo que querés lograr por día, por semana o por mes: faciales, reuniones,
            ventas y más. Acá vas viendo cuánto llevás.
          </AppText>
          <AppButton
            label="Crear mi primera meta"
            onPress={() => router.push('/objetivos/nueva')}
          />
        </View>
      ) : null}

      {state.status === 'ready' && goals.length > 0 ? (
        <ScrollView contentContainerStyle={styles.content}>
          <AppText variant="body" color="onSurfaceVariant">
            Acá seguís tus metas de actividad. La meta de ventas en pesos del mes está en «Meta del
            mes».
          </AppText>
          <View accessibilityLiveRegion="polite">
            {done ? (
              <AppText variant="bodyStrong" color="primary">
                {done}
              </AppText>
            ) : null}
          </View>
          {GOAL_PERIODS.map(({ period }) => {
            const group = goals.filter((goal) => goal.periodo === period);
            if (group.length === 0) return null;
            return (
              <View key={period} style={styles.group}>
                <AppText variant="title" accessibilityRole="header">
                  {periodHeading(period)}
                </AppText>
                {group.map((goal) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    today={today}
                    busy={busy}
                    error={error?.id === goal.id ? error.message : null}
                    onLog={() => run(goal, () => log(goal), LOGGED_TEXT[goal.tipo] ?? 'Sumaste 1')}
                    onUndo={() => run(goal, () => undo(goal), 'Listo, lo deshiciste')}
                    onRemove={() => onRemove(goal)}
                    onEdit={() =>
                      router.push({ pathname: '/objetivos/[id]/editar', params: { id: goal.id } })
                    }
                  />
                ))}
              </View>
            );
          })}
        </ScrollView>
      ) : null}

      {state.status === 'ready' && goals.length > 0 ? (
        <AppFab label="Nueva meta" icon="add" onPress={() => router.push('/objetivos/nueva')} />
      ) : null}
    </SafeAreaView>
  );
}

type GoalCardProps = {
  goal: ActivityGoal;
  today: string;
  busy: boolean;
  error: string | null;
  onLog: () => void;
  onUndo: () => void;
  onRemove: () => void;
  onEdit: () => void;
};

function GoalCard({ goal, today, busy, error, onLog, onUndo, onRemove, onEdit }: GoalCardProps) {
  const met = isGoalMet(goal);
  const missing = missingToday(goal, today);
  return (
    <AppCard>
      <View style={styles.card}>
        <AppText variant="bodyStrong">{goalName(goal)}</AppText>
        <AppText variant="body" color="onSurfaceVariant">
          {goalTargetText(goal)}
        </AppText>
        <AppProgress value={goalPct(goal)} />
        <AppText variant="body">{goalProgressText(goal)}</AppText>

        {met ? (
          <AppText variant="bodyStrong" color="primary">
            ¡Cumplida!
          </AppText>
        ) : null}
        {missing > 0 ? (
          <AppNotice
            message={`${missing === 1 && goal.tipo !== 'monto' ? 'Te falta' : 'Te faltan'} ${goal.tipo === 'monto' ? formatArs(missing) : missing} para ir al día.`}
          />
        ) : null}
        {goal.creadaPorNombre ? (
          <AppText variant="label" color="onSurfaceVariant">
            {`Te la puso ${goal.creadaPorNombre}`}
          </AppText>
        ) : null}

        {isLoggable(goal.tipo) ? (
          <View style={styles.actions}>
            <AppButton label={PLUS_LABEL[goal.tipo] ?? '+1'} onPress={onLog} disabled={busy} />
            <AppButton label="Deshacer" variant="text" onPress={onUndo} disabled={busy} />
          </View>
        ) : (
          <AppText variant="label" color="onSurfaceVariant">
            {AUTO_TEXT[goal.tipo] ?? 'Se cuenta sola.'}
          </AppText>
        )}
        {LOG_HELP[goal.tipo] ? (
          <AppText variant="label" color="onSurfaceVariant">
            {LOG_HELP[goal.tipo]}
          </AppText>
        ) : null}

        {error ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}

        {canEditGoal(goal) || goal.puedeQuitar ? (
          <View style={styles.remove}>
            {canEditGoal(goal) ? (
              <AppButton label="Editar" variant="tonal" onPress={onEdit} disabled={busy} />
            ) : null}
            {goal.puedeQuitar ? (
              <AppButton label="Quitar" variant="outlined" onPress={onRemove} disabled={busy} />
            ) : null}
          </View>
        ) : null}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: 120 },
  group: { gap: spacing.md },
  card: { gap: spacing.sm },
  actions: { gap: spacing.xs },
  remove: { marginTop: spacing.lg, gap: spacing.sm },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
