import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { addDays, formatDateAr, todayIso } from '@/core/date/dates';
import { confirmDestructive } from '@/core/ui/confirm';
import { AppButton, AppText, AppTextField, AppTopBar, spacing, useTheme } from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useTask, useTaskActions } from '../application/useAgenda';
import { taskToForm, type Task, type TaskForm } from '../domain/task';

const SHORTCUTS: { label: string; days: number }[] = [
  { label: 'Hoy', days: 0 },
  { label: 'Mañana', days: 1 },
  { label: 'En 7 días', days: 7 },
];

/** Nueva tarea de la agenda (qué hacer y para cuándo) o, si recibe `id`, editarla o borrarla. */
export function TaskFormScreen({ id }: { id?: string } = {}) {
  const goBack = useGoBack('/agenda');
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry } = useTask(id);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title={id ? 'Editar tarea' : 'Nueva tarea'} onBack={goBack} />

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
          <AppText variant="title">No encontramos esta tarea</AppText>
          <AppButton label="Volver" variant="tonal" onPress={() => router.back()} />
        </View>
      ) : null}

      {state.status === 'ready' && (!id || state.data) ? (
        <FormBody task={state.data} id={id} />
      ) : null}
    </SafeAreaView>
  );
}

function FormBody({ task, id }: { task: Task | null; id?: string }) {
  const router = useRouter();
  const { create, update, remove } = useTaskActions();
  const [form, setForm] = useState<TaskForm>(() => taskToForm(task, todayIso()));
  const [error, setError] = useState<{ field?: keyof TaskForm; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const errorFor = (field: keyof TaskForm) => (error?.field === field ? error.message : null);

  async function onSave() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = id ? await update(id, form, task?.fecha) : await create(form);
    if (result.ok) {
      router.back();
      return;
    }
    setError({ field: result.field, message: result.message });
    setBusy(false);
  }

  async function onRemove() {
    if (busy || !id) return;
    const confirmed = await confirmDestructive(
      'Borrar tarea',
      `Se va a borrar «${task?.titulo ?? form.titulo}». Esta acción no se puede deshacer.`,
      'Borrar',
    );
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    const result = await remove(id);
    if (result.ok) {
      router.back();
      return;
    }
    setError({ message: result.message });
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppTextField
          label="¿Qué tenés que hacer?"
          value={form.titulo}
          onChangeText={(titulo) => setForm((current) => ({ ...current, titulo }))}
          maxLength={200}
          editable={!busy}
          error={errorFor('titulo')}
        />
        <AppTextField
          label="Para el día"
          value={form.fecha}
          onChangeText={(fecha) => setForm((current) => ({ ...current, fecha }))}
          placeholder="DD/MM/AAAA"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          editable={!busy}
          error={errorFor('fecha')}
        />
        <View style={styles.shortcuts}>
          {SHORTCUTS.map((shortcut) => (
            <AppButton
              key={shortcut.label}
              label={shortcut.label}
              variant="outlined"
              onPress={() =>
                setForm((current) => ({
                  ...current,
                  fecha: formatDateAr(addDays(todayIso(), shortcut.days)),
                }))
              }
              disabled={busy}
            />
          ))}
        </View>

        {error && !error.field ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {error.message}
          </AppText>
        ) : null}

        <AppButton label={busy ? 'Guardando…' : 'Guardar'} onPress={onSave} disabled={busy} />
        {id ? (
          <AppButton label="Borrar tarea" variant="outlined" onPress={onRemove} disabled={busy} />
        ) : null}
        <AppButton label="Cancelar" variant="text" onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  center: { alignItems: 'center', padding: spacing.lg, gap: spacing.md },
});
