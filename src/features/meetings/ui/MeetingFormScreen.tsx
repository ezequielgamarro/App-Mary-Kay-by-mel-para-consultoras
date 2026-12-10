import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGoBack } from '@/core/navigation/useGoBack';
import {
  AppButton,
  AppChipGroup,
  AppDateField,
  AppKeyboardAvoider,
  AppText,
  AppTextField,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';

import { useMeeting, useMeetingActions } from '../application/useMeetings';
import {
  emptyMeetingForm,
  maskHourInput,
  MEETING_SCOPES,
  meetingToForm,
  type Meeting,
  type MeetingField,
  type MeetingForm,
} from '../domain/meeting';

/** Nueva reunión o, si recibe `id`, editarla. */
export function MeetingFormScreen({ id }: { id?: string } = {}) {
  const goBack = useGoBack('/reuniones');
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry } = useMeeting(id);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title={id ? 'Editar reunión' : 'Nueva reunión'} onBack={goBack} />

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

      {state.status === 'ready' && id && state.data === null ? (
        <View style={styles.center}>
          <AppText variant="title">No encontramos esta reunión</AppText>
          <AppButton label="Volver" variant="tonal" onPress={() => router.back()} />
        </View>
      ) : null}

      {state.status === 'ready' && (!id || state.data) ? (
        <FormBody meeting={state.data} id={id} />
      ) : null}
    </SafeAreaView>
  );
}

function FormBody({ meeting, id }: { meeting: Meeting | null; id?: string }) {
  const router = useRouter();
  const { save } = useMeetingActions();
  const [form, setForm] = useState<MeetingForm>(() =>
    meeting ? meetingToForm(meeting) : emptyMeetingForm(),
  );
  const [error, setError] = useState<{ field?: MeetingField; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const errorFor = (field: MeetingField) => (error?.field === field ? error.message : null);
  const change = (patch: Partial<MeetingForm>) => setForm((current) => ({ ...current, ...patch }));

  async function onSave() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await save(form, id);
    if (result.ok) {
      router.back();
      return;
    }
    setError({ field: result.field, message: result.message });
    setBusy(false);
  }

  const scope = MEETING_SCOPES.find((item) => item.scope === form.alcance);

  return (
    <AppKeyboardAvoider>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppTextField
          label="Tema de la reunión"
          value={form.titulo}
          onChangeText={(titulo) => change({ titulo })}
          maxLength={80}
          editable={!busy}
          error={errorFor('titulo')}
        />
        <AppTextField
          label="Descripción (opcional)"
          value={form.descripcion}
          onChangeText={(descripcion) => change({ descripcion })}
          maxLength={1000}
          multiline
          editable={!busy}
          error={errorFor('descripcion')}
        />
        <AppDateField
          label="Fecha"
          value={form.fecha}
          onChangeText={(fecha) => change({ fecha })}
          editable={!busy}
          error={errorFor('fecha')}
          quickDays={[0, 1, 7]}
        />
        <AppTextField
          label="Hora (opcional)"
          value={form.hora}
          onChangeText={(hora) => change({ hora: maskHourInput(hora) })}
          keyboardType="number-pad"
          maxLength={5}
          helper="Por ejemplo 19:30"
          editable={!busy}
          error={errorFor('hora')}
        />
        <AppTextField
          label="Lugar (opcional)"
          value={form.lugar}
          onChangeText={(lugar) => change({ lugar })}
          maxLength={200}
          editable={!busy}
          error={errorFor('lugar')}
        />
        <AppChipGroup
          label="¿Quiénes la ven?"
          showLabel
          options={MEETING_SCOPES.map((item) => ({ value: item.scope, label: item.label }))}
          value={form.alcance}
          onChange={(alcance) => change({ alcance })}
          disabled={busy}
        />
        {scope ? (
          <AppText variant="label" color="onSurfaceVariant">
            {scope.help}
          </AppText>
        ) : null}

        {error && !error.field ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {error.message}
          </AppText>
        ) : null}

        <AppButton label={busy ? 'Guardando…' : 'Guardar'} onPress={onSave} disabled={busy} />
        <AppButton label="Cancelar" variant="text" onPress={() => router.back()} />
      </ScrollView>
    </AppKeyboardAvoider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  center: { alignItems: 'center', padding: spacing.lg, gap: spacing.md },
});
