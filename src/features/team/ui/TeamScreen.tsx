import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { monthLabel } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { formatPoints } from '@/core/number/formatPoints';
import { confirmDestructive } from '@/core/ui/confirm';
import {
  AppKeyboardAvoider,
  AppButton,
  AppCard,
  AppNotice,
  AppSwitchRow,
  AppText,
  AppTextField,
  AppTopBar,
  minTouchTarget,
  spacing,
  useTheme,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';
import { useMyPlan } from '@/features/plans/application/usePlans';
import { hasLeaderTools, teamLevelsFor, type TeamLevels } from '@/features/plans/domain/plan';

import { useMyTeam, useTeamActions, useTeamMembers } from '../application/useTeam';
import { useTeamFollowUp } from '../application/useTeamFollowUp';
import {
  inviteMessage,
  orderTeamTree,
  teamHasData,
  teamOrderSummary,
  teamSalesTotal,
  type MyTeam,
  type TeamMember,
} from '../domain/team';
import { TeamActivitySection } from './TeamActivitySection';
import { TeamMemberCard } from './TeamMemberCard';

/**
 * Equipo: mi código, mi directora (con el permiso de compartir), mi equipo (los niveles que da mi
 * plan: gratis ninguno, Pro 2, Pro Líder todos) y sus novedades.
 */
export function TeamScreen() {
  const goBack = useGoBack();
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useMyTeam();
  const plan = useMyPlan();
  // Mientras el plan carga (o si falla) se muestra lo de siempre: la base ya limita lo que devuelve.
  const levels = plan.state.status === 'ready' ? teamLevelsFor(plan.state.data) : null;
  const leaderTools = plan.state.status === 'ready' && hasLeaderTools(plan.state.data);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Equipo" onBack={goBack} />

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

      {state.status === 'ready' ? (
        <AppKeyboardAvoider>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <InviteSection team={state.data} />
            <DirectorSection team={state.data} onChanged={refresh} />
            {levels === 0 ? <TeamLockedCard /> : null}
            {levels !== 0 && state.data.integrantes > 0 ? (
              <TeamShortcuts leaderTools={leaderTools} />
            ) : null}
            {levels !== 0 && state.data.integrantes > 0 ? (
              <MembersSection key={state.data.integrantes} levels={levels} onChanged={refresh} />
            ) : null}
          </ScrollView>
        </AppKeyboardAvoider>
      ) : null}
    </SafeAreaView>
  );
}

function InviteSection({ team }: { team: MyTeam }) {
  return (
    <AppCard tone="tonal" style={styles.block}>
      <AppText variant="label" color="onSurfaceVariant">
        Tu código de invitación
      </AppText>
      <AppText variant="numeric" selectable>
        {team.codigo}
      </AppText>
      <AppText variant="label" color="onSurfaceVariant">
        Pasáselo a quien quieras sumar a tu equipo. Solo podrás ver sus ventas del mes, la cantidad,
        su meta y los puntos de sus pedidos, y únicamente si ella acepta compartirlos.
      </AppText>
      <AppButton
        label="Compartir código"
        variant="tonal"
        onPress={() => void Share.share({ message: inviteMessage(team.codigo) })}
      />
    </AppCard>
  );
}

/** Plan gratis: ver al equipo es de Pro. Lo demás de la pantalla (código, directora) sigue igual. */
function TeamLockedCard() {
  const router = useRouter();
  return (
    <AppCard tone="tonal" style={styles.block}>
      <AppText variant="title">Ver tu equipo es parte de Pro</AppText>
      <AppText variant="body">
        Con Pro ves a tu primera y segunda línea; con Pro Líder, todo tu equipo.
      </AppText>
      <AppButton label="Ver planes" onPress={() => router.push('/plan')} />
    </AppCard>
  );
}

/** Accesos de la directora: reuniones, metas para su equipo y, con Pro Líder, sus herramientas. */
function TeamShortcuts({ leaderTools }: { leaderTools: boolean }) {
  const router = useRouter();
  return (
    <AppCard tone="surface" style={styles.block}>
      <AppText variant="title">Para tu equipo</AppText>
      {leaderTools ? (
        <AppButton
          label="Herramientas de directora"
          onPress={() => router.push('/equipo/directora')}
        />
      ) : null}
      <AppButton
        label="Reuniones del equipo"
        variant="tonal"
        onPress={() => router.push('/reuniones')}
      />
      <AppButton
        label="Ponerle una meta al equipo"
        variant="tonal"
        onPress={() => router.push('/objetivos/nueva')}
      />
    </AppCard>
  );
}

function DirectorSection({ team, onChanged }: { team: MyTeam; onChanged: () => void }) {
  const { join, leave, setSharing } = useTeamActions();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inTeam = team.patrocinadoraNombre !== null;

  async function run(action: () => Promise<{ ok: true } | { ok: false; message: string }>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (result.ok) {
      setCode('');
      onChanged();
    } else {
      setError(result.message);
    }
  }

  async function onLeave() {
    const confirmed = await confirmDestructive(
      'Salir del equipo',
      'Tu directora deja de ver tus números. Podés volver a unirte con su código.',
      'Salir',
    );
    if (confirmed) await run(leave);
  }

  return (
    <View style={styles.block}>
      <AppText variant="title">Mi directora</AppText>

      {inTeam ? (
        <>
          <AppText variant="body">
            Estás en el equipo de{' '}
            <AppText variant="bodyStrong">{team.patrocinadoraNombre || 'tu directora'}</AppText>.
          </AppText>
          <AppSwitchRow
            title="Compartir con mi directora mis ventas del mes, mi meta y los puntos de mis pedidos"
            accessibilityLabel="Compartir mis ventas del mes, mi meta y mis puntos con mi directora"
            value={team.comparte}
            busy={busy}
            disabled={busy}
            onChange={(value) => void run(() => setSharing(value))}
          />
          <AppText variant="label" color="onSurfaceVariant">
            Tu directora nunca ve tus clientas, tus deudas, tus productos ni tus cobros.
          </AppText>
          <AppButton
            label="Salir del equipo"
            variant="outlined"
            onPress={onLeave}
            disabled={busy}
          />
        </>
      ) : (
        <>
          <AppText variant="body" color="onSurfaceVariant">
            Si tu directora te pasó un código, ingresalo para sumarte a su equipo. Al unirte aceptás
            compartir con ella tus ventas del mes, tu meta y los puntos de tus pedidos; podés dejar
            de compartir o salir cuando quieras.
          </AppText>
          <AppTextField
            label="Código de tu directora"
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={14}
            editable={!busy}
          />
          <AppButton
            label={busy ? 'Uniéndome…' : 'Unirme al equipo'}
            onPress={() => void run(() => join(code))}
            disabled={busy}
          />
        </>
      )}

      {error ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

type MonthSelectorProps = {
  label: string;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
};

/** «‹ Diciembre 2026 ›»: el botón de siguiente se apaga en el mes actual. */
function MonthSelector({ label, canGoNext, onPrev, onNext }: MonthSelectorProps) {
  const { colors } = useTheme();
  const tonal = { backgroundColor: colors.primaryContainer };
  return (
    <View style={styles.monthRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ver mes anterior"
        onPress={onPrev}
        style={[styles.monthButton, tonal]}
      >
        <MaterialIcons name="chevron-left" size={28} color={colors.onPrimaryContainer} />
      </Pressable>
      <AppText variant="title" style={styles.monthLabel} accessibilityLiveRegion="polite">
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ver mes siguiente"
        accessibilityState={{ disabled: !canGoNext }}
        disabled={!canGoNext}
        onPress={onNext}
        style={[styles.monthButton, tonal, !canGoNext && styles.monthButtonOff]}
      >
        <MaterialIcons name="chevron-right" size={28} color={colors.onPrimaryContainer} />
      </Pressable>
    </View>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function MembersSection({
  levels,
  onChanged,
}: {
  levels: TeamLevels | null;
  onChanged: () => void;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh, mes, canGoNext, prevMonth, nextMonth } = useTeamMembers(true);
  const followUp = useTeamFollowUp(true);
  const followUps = followUp.state.status === 'ready' ? followUp.state.data : null;
  const { removeMember } = useTeamActions();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isCurrentMonth = !canGoNext;

  async function onRemove(member: TeamMember) {
    if (busy) return;
    const confirmed = await confirmDestructive(
      'Sacar del equipo',
      `${member.nombre} deja de ser parte de tu equipo y dejás de ver sus números.`,
      'Sacar',
    );
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    const result = await removeMember(member.id);
    setBusy(false);
    if (result.ok) {
      refresh();
      onChanged();
    } else {
      setError(result.message);
    }
  }

  return (
    <>
      <View style={styles.block}>
        <AppText variant="title">Mi equipo</AppText>
        <MonthSelector
          label={capitalize(monthLabel(mes))}
          canGoNext={canGoNext}
          onPrev={prevMonth}
          onNext={nextMonth}
        />
        <AppText variant="label" color="onSurfaceVariant">
          Tus consultoras y, debajo de cada una, las que sumó ella.
        </AppText>
        {levels === 2 ? (
          <>
            <AppNotice message="Ves 2 niveles de tu equipo. Con Pro Líder ves a todas." />
            <AppButton label="Ver planes" variant="text" onPress={() => router.push('/plan')} />
          </>
        ) : null}

        {state.status === 'loading' ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando equipo" />
        ) : null}
        {state.status === 'error' ? (
          <>
            <AppText variant="body" color="error">
              {state.message}
            </AppText>
            <AppButton label="Reintentar" variant="tonal" onPress={retry} />
          </>
        ) : null}

        {state.status === 'ready' ? (
          <>
            <TeamSummary members={state.data} isCurrentMonth={isCurrentMonth} />
            {isCurrentMonth && followUps && followUps.conAtraso > 0 ? (
              <AppText variant="bodyStrong" color="error">
                {followUps.conAtraso === 1
                  ? '1 consultora va atrasada en sus metas.'
                  : `${followUps.conAtraso} consultoras van atrasadas en sus metas.`}
              </AppText>
            ) : null}
            {orderTeamTree(state.data).map((member) => (
              <TeamMemberCard
                key={member.id}
                member={member}
                isCurrentMonth={isCurrentMonth}
                followUp={isCurrentMonth ? (followUps?.byMember.get(member.id) ?? null) : null}
                busy={busy}
                onRemove={member.nivel === 1 ? () => void onRemove(member) : undefined}
              />
            ))}
          </>
        ) : null}

        {error ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
      </View>

      {state.status === 'ready' ? <TeamActivitySection members={state.data} /> : null}
    </>
  );
}

/** Resumen del mes: integrantes, cuántas ya pidieron, cuántas faltan y los puntos del equipo. */
function TeamSummary({
  members,
  isCurrentMonth,
}: {
  members: TeamMember[];
  isCurrentMonth: boolean;
}) {
  const summary = teamOrderSummary(members);
  return (
    <AppCard tone="primary" style={styles.block}>
      <AppText variant="label" color="onPrimaryContainer">
        {summary.integrantes === 1 ? '1 integrante' : `${summary.integrantes} integrantes`}
      </AppText>
      <AppText variant="bodyStrong" color="onPrimaryContainer">
        {isCurrentMonth
          ? `Ya pidieron este mes: ${summary.pidieron} · Todavía no: ${summary.faltan}`
          : `Pidieron en este mes: ${summary.pidieron} · No pidieron: ${summary.faltan}`}
      </AppText>
      {summary.sinDatos > 0 ? (
        <AppText variant="label" color="onPrimaryContainer">
          {summary.sinDatos === 1
            ? '1 no comparte sus números o no tiene datos del mes.'
            : `${summary.sinDatos} no comparten sus números o no tienen datos del mes.`}
        </AppText>
      ) : null}
      {teamHasData(members) ? (
        <>
          <AppText variant="label" color="onPrimaryContainer">
            Puntos del equipo (solo quienes comparten)
          </AppText>
          <AppText
            variant="numeric"
            color="onPrimaryContainer"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatPoints(summary.puntos)}
          </AppText>
          <AppText variant="bodyStrong" color="onPrimaryContainer">
            Ventas: {formatArs(teamSalesTotal(members))}
          </AppText>
        </>
      ) : (
        <AppText variant="label" color="onPrimaryContainer">
          Nadie compartió números de este mes.
        </AppText>
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xl },
  block: { gap: spacing.sm },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  monthButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: minTouchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: { minWidth: 160, textAlign: 'center' },
  monthButtonOff: { opacity: 0.38 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
