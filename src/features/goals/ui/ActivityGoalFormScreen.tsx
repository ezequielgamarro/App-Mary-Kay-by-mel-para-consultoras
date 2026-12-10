import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGoBack } from '@/core/navigation/useGoBack';
import { confirmAction } from '@/core/ui/confirm';
import { useMyTeam } from '@/features/team/application/useTeam';
import { useTeamDirectory } from '@/features/team/application/useTeamDirectory';
import { firstLine } from '@/features/team/domain/teamDirectory';
import {
  AppButton,
  AppChipGroup,
  AppKeyboardAvoider,
  AppText,
  AppTextField,
  AppTopBar,
  minTouchTarget,
  radius,
  spacing,
  useTheme,
} from '@/design-system';

import { useActivityGoalActions, useMyActivityGoal } from '../application/useActivityGoals';
import {
  buildActivityGoalInput,
  canEditGoal,
  GOAL_KINDS,
  GOAL_PERIODS,
  goalToForm,
  type ActivityGoal,
  type ActivityGoalForm,
  type GoalKind,
  type GoalPeriod,
  type GoalTarget,
} from '../domain/activityGoal';

type TargetKind = GoalTarget['kind'];
type ErrorField = 'titulo' | 'objetivo' | 'consultora';

/** Hasta esta cantidad, la lista de consultoras son chips; con más, filas verticales. */
const MAX_CHIPS = 6;

const TARGET_OPTIONS: { value: TargetKind; label: string }[] = [
  { value: 'yo', label: 'Para mí' },
  { value: 'una', label: 'Una consultora' },
  { value: 'primera_linea', label: 'Mi primera línea' },
  { value: 'todo', label: 'Todo mi equipo' },
];

const KIND_OPTIONS = GOAL_KINDS.map(({ kind, label }) => ({ value: kind, label }));
const PERIOD_OPTIONS = GOAL_PERIODS.map(({ period, label }) => ({ value: period, label }));

type ActivityGoalFormScreenProps = {
  /** Con id, edita esa meta; sin id, crea una nueva. */
  goalId?: string;
};

/** Nueva meta de actividad o edición de una que me puse yo. */
export function ActivityGoalFormScreen({ goalId }: ActivityGoalFormScreenProps) {
  return goalId ? <EditGoalLoader goalId={goalId} /> : <GoalForm goal={null} />;
}

/** Busca la meta a editar y muestra el formulario cuando llega. */
function EditGoalLoader({ goalId }: { goalId: string }) {
  const goBack = useGoBack('/objetivos');
  const { colors } = useTheme();
  const { state, retry } = useMyActivityGoal(goalId);

  if (state.status === 'ready' && state.data && canEditGoal(state.data)) {
    return <GoalForm goal={state.data} />;
  }
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Editar meta" onBack={goBack} />
      <View style={styles.center}>
        {state.status === 'loading' ? (
          <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando" />
        ) : null}
        {state.status === 'error' ? (
          <>
            <AppText variant="body" color="error" accessibilityLiveRegion="polite">
              {state.message}
            </AppText>
            <AppButton label="Reintentar" variant="tonal" onPress={retry} />
          </>
        ) : null}
        {state.status === 'ready' ? (
          <>
            <AppText variant="body">
              {state.data
                ? 'Esta meta te la puso tu directora: solo ella puede cambiarla.'
                : 'Esta meta ya no existe.'}
            </AppText>
            <AppButton label="Volver a mis metas" variant="tonal" onPress={goBack} />
          </>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

/** Qué medir, cada cuánto, cuántos y, si tengo equipo y es nueva, para quién. */
function GoalForm({ goal }: { goal: ActivityGoal | null }) {
  const goBack = useGoBack('/objetivos');
  const router = useRouter();
  const { colors } = useTheme();
  const editing = goal !== null;
  const team = useMyTeam();
  const hasTeam = !editing && team.state.status === 'ready' && team.state.data.integrantes > 0;
  const { create, update } = useActivityGoalActions();

  const [form, setForm] = useState<ActivityGoalForm>(() =>
    goal ? goalToForm(goal) : { tipo: 'faciales', titulo: '', periodo: 'semana', objetivo: '' },
  );
  const [targetKind, setTargetKind] = useState<TargetKind>('yo');
  const [memberId, setMemberId] = useState<string | null>(null);
  const [error, setError] = useState<{ field?: ErrorField; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const directory = useTeamDirectory(hasTeam && targetKind !== 'yo');

  const errorFor = (field: ErrorField) => (error?.field === field ? error.message : null);
  const isMoney = form.tipo === 'monto';
  const isAuto = GOAL_KINDS.find((item) => item.kind === form.tipo)?.auto ?? false;

  async function onSave() {
    if (busy) return;
    if (goal) {
      setBusy(true);
      setError(null);
      const result = await update(goal, form);
      if (result.ok) {
        router.back();
        return;
      }
      setError({ field: result.field, message: result.message });
      setBusy(false);
      return;
    }
    const target: GoalTarget =
      targetKind === 'una'
        ? { kind: 'una', memberId: memberId ?? '' }
        : ({ kind: targetKind } as GoalTarget);
    if (targetKind === 'una' && !memberId) {
      setError({ field: 'consultora', message: 'Elegí a qué consultora le ponés la meta.' });
      return;
    }
    const built = buildActivityGoalInput(form);
    if (!built.ok) {
      setError({ field: built.field, message: built.message });
      return;
    }
    if (targetKind !== 'yo') {
      const people = directory.state.status === 'ready' ? directory.state.data : null;
      const count =
        targetKind === 'una'
          ? 1
          : people
            ? (targetKind === 'primera_linea' ? firstLine(people) : people).length
            : null;
      const message =
        count === null
          ? 'Le vas a poner esta meta a tu equipo. ¿Seguimos?'
          : `Le vas a poner esta meta a ${count} ${count === 1 ? 'consultora' : 'consultoras'}. ¿Seguimos?`;
      const confirmed = await confirmAction('Poner meta al equipo', message, 'Sí, seguir');
      if (!confirmed) return;
    }
    setBusy(true);
    setError(null);
    const result = await create(form, target);
    if (result.ok) {
      router.back();
      return;
    }
    setError({ field: result.field, message: result.message });
    setBusy(false);
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title={editing ? 'Editar meta' : 'Nueva meta'} onBack={goBack} />
      <AppKeyboardAvoider>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {goal ? (
            <View style={styles.block}>
              <AppText variant="label" color="onSurfaceVariant">
                Qué medís (no se cambia)
              </AppText>
              <AppText variant="bodyStrong">
                {goal.tipo === 'otra'
                  ? 'Otra meta'
                  : GOAL_KINDS.find((item) => item.kind === goal.tipo)?.label}
              </AppText>
            </View>
          ) : (
            <AppChipGroup<GoalKind>
              label="¿Qué querés medir?"
              showLabel
              options={KIND_OPTIONS}
              value={form.tipo}
              onChange={(tipo) => setForm((current) => ({ ...current, tipo }))}
              disabled={busy}
            />
          )}
          <AppText variant="label" color="onSurfaceVariant">
            {isAuto
              ? 'Se cuenta sola con lo que cargás en la app.'
              : 'La vas sumando vos con el botón +1.'}
          </AppText>

          {form.tipo === 'otra' ? (
            <AppTextField
              label="¿Qué vas a hacer?"
              value={form.titulo}
              onChangeText={(titulo) => setForm((current) => ({ ...current, titulo }))}
              placeholder="Llamar clientas"
              maxLength={60}
              editable={!busy}
              error={errorFor('titulo')}
            />
          ) : null}

          <AppChipGroup<GoalPeriod>
            label="¿Cada cuánto?"
            showLabel
            options={PERIOD_OPTIONS}
            value={form.periodo}
            onChange={(periodo) => setForm((current) => ({ ...current, periodo }))}
            disabled={busy}
          />

          <AppTextField
            label={isMoney ? '¿Cuántos pesos?' : '¿Cuántos?'}
            value={form.objetivo}
            onChangeText={(objetivo) => setForm((current) => ({ ...current, objetivo }))}
            keyboardType={isMoney ? 'decimal-pad' : 'number-pad'}
            helper={isMoney ? 'Por ejemplo: 100.000' : 'Por ejemplo: 3'}
            editable={!busy}
            error={errorFor('objetivo')}
          />

          {hasTeam ? (
            <View style={styles.block}>
              <AppChipGroup<TargetKind>
                label="¿Para quién es?"
                showLabel
                options={TARGET_OPTIONS}
                value={targetKind}
                onChange={setTargetKind}
                disabled={busy}
              />
              {targetKind === 'una' ? (
                <MemberPicker
                  directory={directory}
                  value={memberId}
                  onChange={setMemberId}
                  error={errorFor('consultora')}
                  disabled={busy}
                />
              ) : null}
              <AppText variant="label" color="onSurfaceVariant">
                Las metas que les ponés a tu equipo no las pueden borrar ellas.
              </AppText>
            </View>
          ) : null}

          {error && !error.field ? (
            <AppText variant="body" color="error" accessibilityLiveRegion="polite">
              {error.message}
            </AppText>
          ) : null}

          <AppButton
            label={busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Guardar meta'}
            onPress={onSave}
            disabled={busy}
          />
          <AppButton label="Cancelar" variant="text" onPress={() => router.back()} />
        </ScrollView>
      </AppKeyboardAvoider>
    </SafeAreaView>
  );
}

type MemberPickerProps = {
  directory: ReturnType<typeof useTeamDirectory>;
  value: string | null;
  onChange: (id: string) => void;
  error: string | null;
  disabled: boolean;
};

function MemberPicker({ directory, value, onChange, error, disabled }: MemberPickerProps) {
  const { colors } = useTheme();
  const { state, retry } = directory;
  if (state.status === 'loading') return <AppText variant="body">Cargando tu equipo…</AppText>;
  if (state.status === 'error') {
    return (
      <View style={styles.block}>
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {state.message}
        </AppText>
        <AppButton label="Reintentar" variant="tonal" onPress={retry} />
      </View>
    );
  }
  if (state.data.length === 0) {
    return (
      <AppText variant="body" color="onSurfaceVariant">
        Todavía no tenés consultoras en tu equipo.
      </AppText>
    );
  }
  const errorText = error ? (
    <AppText variant="body" color="error" accessibilityLiveRegion="polite">
      {error}
    </AppText>
  ) : null;
  if (state.data.length > MAX_CHIPS) {
    return (
      <View style={styles.block}>
        <AppText variant="bodyStrong">Elegí la consultora</AppText>
        {state.data.map((person) => {
          const selected = person.id === value;
          return (
            <Pressable
              key={person.id}
              onPress={() => onChange(person.id)}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityLabel={person.nombre}
              accessibilityState={{ checked: selected, selected, disabled }}
              style={[
                styles.row,
                {
                  borderColor: selected ? colors.primary : colors.outline,
                  backgroundColor: selected ? colors.primaryContainer : 'transparent',
                },
              ]}
            >
              <AppText variant={selected ? 'bodyStrong' : 'body'}>{person.nombre}</AppText>
            </Pressable>
          );
        })}
        {errorText}
      </View>
    );
  }
  return (
    <View style={styles.block}>
      <AppChipGroup<string>
        label="Elegí la consultora"
        showLabel
        options={state.data.map((person) => ({ value: person.id, label: person.nombre }))}
        value={value ?? ''}
        onChange={onChange}
        disabled={disabled}
      />
      {errorText}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  block: { gap: spacing.sm },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  row: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
});
