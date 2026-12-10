import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSession } from '@/core/auth/session';
import { todayIso } from '@/core/date/dates';
import { useGoBack } from '@/core/navigation/useGoBack';
import {
  AppButton,
  AppCard,
  AppFab,
  AppNotice,
  AppText,
  AppTopBar,
  minTouchTarget,
  spacing,
  useTheme,
} from '@/design-system';
import { useTeamDirectory } from '@/features/team/application/useTeamDirectory';

import { useMeetings } from '../application/useMeetings';
import { meetingWhen, pastMeetings, upcomingMeetings, type Meeting } from '../domain/meeting';

/** Reuniones: las que organizo y las de mi directora, separadas en próximas y pasadas. */
export function MeetingsScreen() {
  const goBack = useGoBack();
  const { colors } = useTheme();
  const router = useRouter();
  const { session } = useSession();
  const myId = session?.user.id ?? null;
  const { state, retry, refresh } = useMeetings();
  const team = useTeamDirectory(true);

  // Al volver de crear o editar, la lista se actualiza sin parpadeo.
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

  const hasNoTeam = team.state.status === 'ready' && team.state.data.length === 0;
  const today = todayIso();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Reuniones" onBack={goBack} />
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
        </View>
      ) : null}

      {state.status === 'ready' ? (
        <ScrollView contentContainerStyle={styles.content}>
          {state.data.length === 0 ? (
            <View style={styles.empty}>
              <AppText variant="title">Todavía no hay reuniones</AppText>
              <AppText variant="body" color="onSurfaceVariant" style={styles.centerText}>
                {hasNoTeam
                  ? 'Cuando tu directora arme una reunión, la vas a ver acá.'
                  : 'Acá vas a ver las reuniones que organices y las que tu directora arme para el equipo. Después las podés agregar a tu agenda.'}
              </AppText>
            </View>
          ) : null}
          <MeetingSection
            title="Próximas"
            meetings={upcomingMeetings(state.data, today)}
            myId={myId}
            onOpen={(id) => router.push(`/reuniones/${id}`)}
          />
          <MeetingSection
            title="Pasadas"
            meetings={pastMeetings(state.data, today)}
            myId={myId}
            onOpen={(id) => router.push(`/reuniones/${id}`)}
          />
        </ScrollView>
      ) : null}

      {hasNoTeam ? null : (
        <AppFab label="Nueva reunión" icon="add" onPress={() => router.push('/reuniones/nueva')} />
      )}
    </SafeAreaView>
  );
}

type SectionProps = {
  title: string;
  meetings: Meeting[];
  myId: string | null;
  onOpen: (id: string) => void;
};

function MeetingSection({ title, meetings, myId, onOpen }: SectionProps) {
  if (meetings.length === 0) return null;
  return (
    <View style={styles.section}>
      <AppText variant="title">{title}</AppText>
      {meetings.map((meeting) => {
        const mine = meeting.userId === myId;
        return (
          <AppCard key={meeting.id} tone="tonal">
            <Pressable
              onPress={() => onOpen(meeting.id)}
              accessibilityRole="button"
              accessibilityLabel={`${meeting.titulo}, ${meetingWhen(meeting)}`}
              style={styles.cardBody}
            >
              <AppText variant="label" color="onSurfaceVariant">
                {mine ? 'La organizás vos' : 'De tu directora'}
              </AppText>
              <AppText variant="bodyStrong">{meeting.titulo}</AppText>
              <AppText variant="body">{meetingWhen(meeting)}</AppText>
              {meeting.lugar ? (
                <AppText variant="label" color="onSurfaceVariant">
                  {meeting.lugar}
                </AppText>
              ) : null}
            </Pressable>
          </AppCard>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: 120 },
  section: { gap: spacing.sm },
  cardBody: { minHeight: minTouchTarget, justifyContent: 'center', gap: spacing.xs },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerText: { textAlign: 'center' },
});
