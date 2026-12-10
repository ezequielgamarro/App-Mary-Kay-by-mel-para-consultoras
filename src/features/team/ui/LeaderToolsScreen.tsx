import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { monthLabel } from '@/core/date/dates';
import { useToday } from '@/core/date/useToday';
import { formatArs } from '@/core/money/formatArs';
import { useGoBack } from '@/core/navigation/useGoBack';
import { formatPoints } from '@/core/number/formatPoints';
import { sharePdf } from '@/core/share/sharePdf';
import { shareOnWhatsapp } from '@/core/share/whatsapp';
import { AppButton, AppCard, AppText, AppTopBar, spacing, useTheme } from '@/design-system';
import { useMyPlan } from '@/features/plans/application/usePlans';
import { activesToLeader, hasLeaderTools, type MyPlan } from '@/features/plans/domain/plan';

import { useTeamMembers } from '../application/useTeam';
import {
  countWithoutData,
  lastOrderText,
  membersToReactivate,
  reactivationMessage,
  teamReportHtml,
  topByPoints,
  topBySales,
  type RankingEntry,
} from '../domain/leaderTools';
import type { TeamMember } from '../domain/team';

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Herramientas de directora (Pro Líder): consultoras a reactivar, ranking del mes e informe PDF. */
export function LeaderToolsScreen() {
  const goBack = useGoBack('/equipo');
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry } = useMyPlan();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Herramientas de directora" onBack={goBack} />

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

      {state.status === 'ready' && !hasLeaderTools(state.data) ? (
        <ScrollView contentContainerStyle={styles.content}>
          <AppCard tone="tonal" style={styles.block}>
            <AppText variant="title">Estas herramientas son de Pro Líder</AppText>
            <AppText variant="body">
              Te muestran a quién escribirle para que vuelva a pedir, el ranking del mes y un
              informe en PDF de todo tu equipo.
            </AppText>
            <AppButton label="Ver planes" onPress={() => router.push('/plan')} />
          </AppCard>
        </ScrollView>
      ) : null}

      {state.status === 'ready' && hasLeaderTools(state.data) ? (
        <LeaderContent myPlan={state.data} />
      ) : null}
    </SafeAreaView>
  );
}

function LeaderContent({ myPlan }: { myPlan: MyPlan }) {
  const { colors } = useTheme();
  const today = useToday();
  const { state, retry, mes } = useTeamMembers(true);

  if (state.status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando" />
      </View>
    );
  }
  if (state.status === 'error') {
    return (
      <View style={styles.center}>
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {state.message}
        </AppText>
        <AppButton label="Reintentar" variant="tonal" onPress={retry} />
      </View>
    );
  }

  const members = state.data;
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <ActivesCard activas={myPlan.activas} />
      <ReactivateSection members={members} today={today} />
      <RankingSection members={members} />
      <ReportSection members={members} activas={myPlan.activas} mes={mes} />
    </ScrollView>
  );
}

function ActivesCard({ activas }: { activas: number }) {
  const missing = activesToLeader(activas);
  return (
    <AppCard tone="primary" style={styles.block}>
      <AppText variant="title" color="onPrimaryContainer">
        {`Tenés ${activas} consultoras activas`}
      </AppText>
      {missing > 0 ? (
        <AppText variant="body" color="onPrimaryContainer">
          {`Te faltan ${missing} para Pro Líder gratis`}
        </AppText>
      ) : null}
    </AppCard>
  );
}

function ReactivateSection({ members, today }: { members: TeamMember[]; today: string }) {
  const [error, setError] = useState<string | null>(null);
  const toReactivate = membersToReactivate(members, today);
  const withoutData = countWithoutData(members);

  async function onWrite(member: TeamMember) {
    setError(null);
    const result = await shareOnWhatsapp(reactivationMessage(member.nombre));
    if (!result.ok) setError(result.message);
  }

  return (
    <View style={styles.block}>
      <AppText variant="title">Consultoras a reactivar</AppText>
      <AppText variant="label" color="onSurfaceVariant">
        Las que no pidieron este mes ni el anterior. Primero las que hace más que no piden.
      </AppText>

      {members.length === 0 ? (
        <AppText variant="body">
          Todavía no tenés consultoras en tu equipo. Pasales tu código de invitación.
        </AppText>
      ) : toReactivate.length === 0 ? (
        <AppText variant="body">Todas las que comparten sus números pidieron hace poco.</AppText>
      ) : (
        toReactivate.map((member) => (
          <AppCard key={member.id} tone="surface" style={styles.block}>
            <AppText variant="bodyStrong">{member.nombre}</AppText>
            <AppText variant="label" color="onSurfaceVariant">
              {`Nivel ${member.nivel}`}
            </AppText>
            <AppText variant="body">{lastOrderText(member)}</AppText>
            <AppButton
              label="Escribirle"
              variant="tonal"
              accessibilityLabel={`Escribirle a ${member.nombre}`}
              onPress={() => void onWrite(member)}
            />
          </AppCard>
        ))
      )}

      {withoutData > 0 ? (
        <AppText variant="label" color="onSurfaceVariant">
          {`${withoutData} no ${withoutData === 1 ? 'comparte sus números' : 'comparten sus números'}, por eso no sabemos si pidieron.`}
        </AppText>
      ) : null}

      {error ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

function RankingList({
  title,
  entries,
  format,
}: {
  title: string;
  entries: RankingEntry[];
  format: (value: number) => string;
}) {
  return (
    <AppCard tone="surface" style={styles.block}>
      <AppText variant="bodyStrong">{title}</AppText>
      {entries.map((entry) => (
        <View key={entry.id} style={styles.rankRow}>
          <AppText variant="body" style={styles.rankName}>
            {`${entry.puesto}. ${entry.nombre}`}
          </AppText>
          <AppText variant="bodyStrong">{format(entry.valor)}</AppText>
        </View>
      ))}
    </AppCard>
  );
}

function RankingSection({ members }: { members: TeamMember[] }) {
  const sales = topBySales(members);
  const points = topByPoints(members);
  const empty = sales.length === 0 && points.length === 0;
  return (
    <View style={styles.block}>
      <AppText variant="title">Ranking del mes</AppText>
      {empty ? (
        <AppText variant="body">Todavía no hay ventas cargadas este mes.</AppText>
      ) : (
        <>
          <RankingList title="Más plata vendida" entries={sales} format={formatArs} />
          <RankingList title="Más puntos en pedidos" entries={points} format={formatPoints} />
        </>
      )}
    </View>
  );
}

function ReportSection({
  members,
  activas,
  mes,
}: {
  members: TeamMember[];
  activas: number;
  mes: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onShare() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await sharePdf(
        teamReportHtml(members, activas, mes),
        `Informe de mi equipo - ${capitalize(monthLabel(mes))}`,
      );
      if (!result.ok) setError(result.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.block}>
      <AppText variant="title">Informe del equipo</AppText>
      <AppText variant="label" color="onSurfaceVariant">
        Un PDF con los números del mes de todo tu equipo, para guardar o mandar por WhatsApp.
      </AppText>
      <AppButton
        label="Compartir informe del mes"
        loading={busy}
        disabled={busy}
        onPress={() => void onShare()}
      />
      {error ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xl },
  block: { gap: spacing.sm },
  rankRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  rankName: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
