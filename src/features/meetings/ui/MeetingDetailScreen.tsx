import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSession } from '@/core/auth/session';
import { formatDateAr, todayIso } from '@/core/date/dates';
import { useGoBack } from '@/core/navigation/useGoBack';
import { confirmDestructive } from '@/core/ui/confirm';
import { useTaskActions } from '@/features/agenda/application/useAgenda';
import { useTeamDirectory } from '@/features/team/application/useTeamDirectory';
import { firstLine, type TeamPerson } from '@/features/team/domain/teamDirectory';
import {
  AppButton,
  AppCard,
  AppNotice,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';

import { useMeeting, useMeetingActions, useMeetingAttendance } from '../application/useMeetings';
import {
  MEETING_SCOPES,
  meetingTaskTitle,
  meetingWhen,
  type Attendance,
  type Meeting,
} from '../domain/meeting';

/** Detalle de una reunión: datos, agregar a la agenda y, si es mía, editar y pasar lista. */
export function MeetingDetailScreen({ id }: { id: string }) {
  const goBack = useGoBack('/reuniones');
  const { colors } = useTheme();
  const router = useRouter();
  const { session } = useSession();
  const myId = session?.user.id ?? null;
  const { state, retry, refresh } = useMeeting(id);

  // Al volver de editar, los datos se actualizan sin parpadeo.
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
      <AppTopBar title="Reunión" onBack={goBack} />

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

      {state.status === 'ready' && state.data === null ? (
        <View style={styles.center}>
          <AppText variant="title">No encontramos esta reunión</AppText>
          <AppButton label="Volver" variant="tonal" onPress={() => router.back()} />
        </View>
      ) : null}

      {state.status === 'ready' && state.data ? (
        <DetailBody meeting={state.data} myId={myId} />
      ) : null}
    </SafeAreaView>
  );
}

function DetailBody({ meeting, myId }: { meeting: Meeting; myId: string | null }) {
  const router = useRouter();
  const { create } = useTaskActions();
  const { remove } = useMeetingActions();
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = meeting.userId === myId;
  const isPast = meeting.fecha < todayIso();
  const scope = MEETING_SCOPES.find((item) => item.scope === meeting.alcance);

  async function onAddToAgenda() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await create({
      titulo: meetingTaskTitle(meeting),
      fecha: formatDateAr(meeting.fecha),
    });
    setBusy(false);
    if (result.ok) setAdded(true);
    else setError(result.message);
  }

  async function onRemove() {
    if (busy) return;
    const confirmed = await confirmDestructive(
      'Borrar reunión',
      `Se va a borrar «${meeting.titulo}». Las consultoras dejan de verla y se pierde la asistencia que marcaste.`,
      'Borrar',
    );
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    const result = await remove(meeting.id);
    if (result.ok) {
      router.back();
      return;
    }
    setError(result.message);
    setBusy(false);
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <AppCard tone="tonal" style={styles.card}>
        <AppText variant="label" color="onSurfaceVariant">
          {mine ? 'La organizás vos' : 'De tu directora'}
        </AppText>
        <AppText variant="title">{meeting.titulo}</AppText>
        <AppText variant="bodyStrong">{meetingWhen(meeting)}</AppText>
        {meeting.lugar ? <AppText variant="body">Lugar: {meeting.lugar}</AppText> : null}
        {meeting.descripcion ? <AppText variant="body">{meeting.descripcion}</AppText> : null}
        {mine && scope ? (
          <AppText variant="label" color="onSurfaceVariant">
            La ven: {scope.label.toLowerCase()}
          </AppText>
        ) : null}
      </AppCard>

      {added ? (
        <View style={styles.section}>
          <AppNotice tone="success" message="Listo, la agregaste a tu agenda." />
          <AppButton label="Ver mi agenda" variant="tonal" onPress={() => router.push('/agenda')} />
        </View>
      ) : !isPast ? (
        <AppButton
          label={busy ? 'Agregando…' : 'Agregar a mi agenda'}
          onPress={onAddToAgenda}
          disabled={busy}
        />
      ) : null}

      {error ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}

      {mine ? (
        <>
          {meeting.fecha <= todayIso() ? (
            <AttendanceSection meeting={meeting} />
          ) : (
            <AppText variant="body" color="onSurfaceVariant">
              Vas a poder marcar la asistencia desde el día de la reunión.
            </AppText>
          )}
          <AppButton
            label="Editar"
            variant="tonal"
            onPress={() => router.push(`/reuniones/${meeting.id}/editar`)}
            disabled={busy}
          />
          <View style={styles.danger}>
            <AppButton
              label="Borrar reunión"
              variant="outlined"
              onPress={onRemove}
              disabled={busy}
            />
          </View>
        </>
      ) : (
        <MyAttendance meetingId={meeting.id} myId={myId} />
      )}
    </ScrollView>
  );
}

function MyAttendance({ meetingId, myId }: { meetingId: string; myId: string | null }) {
  const { state } = useMeetingAttendance(meetingId);
  if (state.status !== 'ready') return null;
  const mine = state.data.find((record) => record.memberId === myId);
  if (!mine) return null;
  return (
    <AppNotice
      tone={mine.asistio ? 'success' : 'info'}
      message={
        mine.asistio ? 'Tu directora marcó que fuiste ✓' : 'Tu directora marcó que no pudiste ir.'
      }
    />
  );
}

/** Lista de las personas que ven la reunión, para marcar quién vino. */
function AttendanceSection({ meeting }: { meeting: Meeting }) {
  const { colors } = useTheme();
  const attendance = useMeetingAttendance(meeting.id);
  const team = useTeamDirectory(true);
  const { setAttendance } = useMeetingActions();
  /** Marcas hechas en esta pantalla, para verlas al instante. */
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (attendance.state.status === 'loading' || team.state.status === 'loading') {
    return <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando asistencia" />;
  }
  if (attendance.state.status === 'error' || team.state.status === 'error') {
    const message =
      attendance.state.status === 'error'
        ? attendance.state.message
        : team.state.status === 'error'
          ? team.state.message
          : '';
    return (
      <View style={styles.section}>
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {message}
        </AppText>
        <AppButton
          label="Reintentar"
          variant="tonal"
          onPress={() => {
            attendance.retry();
            team.retry();
          }}
        />
      </View>
    );
  }

  const people: TeamPerson[] =
    meeting.alcance === 'primera_linea' ? firstLine(team.state.data) : team.state.data;
  const saved = new Map<string, boolean>(
    attendance.state.data.map((record: Attendance) => [record.memberId, record.asistio]),
  );
  const current = (personId: string) => marks[personId] ?? saved.get(personId);
  const came = people.filter((person) => current(person.id) === true).length;

  async function mark(person: TeamPerson, asistio: boolean) {
    if (busyId === person.id) return;
    setBusyId(person.id);
    setError(null);
    const result = await setAttendance(meeting.id, person.id, asistio);
    setBusyId(null);
    if (result.ok) setMarks((previous) => ({ ...previous, [person.id]: asistio }));
    else setError(result.message);
  }

  return (
    <View style={styles.section}>
      <AppText variant="title">Asistencia</AppText>
      {people.length === 0 ? (
        <AppText variant="body" color="onSurfaceVariant">
          Todavía no tenés consultoras en tu equipo para pasar lista.
        </AppText>
      ) : (
        <>
          <AppText variant="bodyStrong" accessibilityLiveRegion="polite">
            {`Vinieron ${came} de ${people.length}`}
          </AppText>
          {people.map((person) => {
            const value = current(person.id);
            return (
              <AppCard key={person.id} tone="tonal" style={styles.card}>
                <AppText variant="bodyStrong">{person.nombre}</AppText>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <AppButton
                      label="Vino"
                      variant={value === true ? 'filled' : 'outlined'}
                      accessibilityLabel={`Vino: ${person.nombre}`}
                      accessibilityState={{ selected: value === true }}
                      onPress={() => void mark(person, true)}
                      disabled={busyId === person.id}
                    />
                  </View>
                  <View style={styles.flex}>
                    <AppButton
                      label="No vino"
                      variant={value === false ? 'filled' : 'outlined'}
                      accessibilityLabel={`No vino: ${person.nombre}`}
                      accessibilityState={{ selected: value === false }}
                      onPress={() => void mark(person, false)}
                      disabled={busyId === person.id}
                    />
                  </View>
                </View>
              </AppCard>
            );
          })}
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

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  card: { gap: spacing.xs },
  section: { gap: spacing.sm },
  danger: { marginTop: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  center: { alignItems: 'center', padding: spacing.lg, gap: spacing.md },
});
