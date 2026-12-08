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

import { todayIso } from '@/core/date/dates';
import { confirmDestructive } from '@/core/ui/confirm';
import {
  AppButton,
  AppChipGroup,
  AppText,
  AppTextField,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useExpense, useExpenseActions } from '../application/useExpenses';
import {
  EXPENSE_CATEGORIES,
  expenseToForm,
  type Expense,
  type ExpenseForm,
} from '../domain/expense';

/** Nuevo gasto (en qué, cuánto, cuándo y de qué tipo) o, si recibe `id`, editarlo o eliminarlo. */
export function ExpenseFormScreen({ id }: { id?: string } = {}) {
  const goBack = useGoBack('/gastos');
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry } = useExpense(id);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title={id ? 'Editar gasto' : 'Nuevo gasto'} onBack={goBack} />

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
          <AppText variant="title">No encontramos este gasto</AppText>
          <AppButton label="Volver" variant="tonal" onPress={() => router.back()} />
        </View>
      ) : null}

      {state.status === 'ready' && (!id || state.data) ? (
        <FormBody expense={state.data} id={id} />
      ) : null}
    </SafeAreaView>
  );
}

function FormBody({ expense, id }: { expense: Expense | null; id?: string }) {
  const router = useRouter();
  const { save, remove } = useExpenseActions();
  const [form, setForm] = useState<ExpenseForm>(() => expenseToForm(expense, todayIso()));
  const [error, setError] = useState<{ field?: keyof ExpenseForm; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const errorFor = (field: keyof ExpenseForm) => (error?.field === field ? error.message : null);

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

  async function onRemove() {
    if (busy || !id) return;
    const confirmed = await confirmDestructive(
      'Eliminar gasto',
      `Se va a eliminar «${expense?.concepto ?? form.concepto}». Esta acción no se puede deshacer.`,
      'Eliminar',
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
          label="¿En qué gastaste?"
          value={form.concepto}
          onChangeText={(concepto) => setForm((current) => ({ ...current, concepto }))}
          maxLength={200}
          editable={!busy}
          error={errorFor('concepto')}
        />
        <AppTextField
          label="Monto ($)"
          value={form.monto}
          onChangeText={(monto) => setForm((current) => ({ ...current, monto }))}
          keyboardType="decimal-pad"
          placeholder="2.500"
          editable={!busy}
          error={errorFor('monto')}
        />
        <AppTextField
          label="Fecha"
          value={form.fecha}
          onChangeText={(fecha) => setForm((current) => ({ ...current, fecha }))}
          placeholder="DD/MM/AAAA"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          editable={!busy}
          error={errorFor('fecha')}
        />
        <AppChipGroup
          label="Tipo de gasto"
          showLabel
          options={EXPENSE_CATEGORIES}
          value={form.categoria}
          onChange={(categoria) => setForm((current) => ({ ...current, categoria }))}
          disabled={busy}
        />

        {error && !error.field ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {error.message}
          </AppText>
        ) : null}

        <AppButton label={busy ? 'Guardando…' : 'Guardar'} onPress={onSave} disabled={busy} />
        {id ? (
          <AppButton label="Eliminar gasto" variant="outlined" onPress={onRemove} disabled={busy} />
        ) : null}
        <AppButton label="Cancelar" variant="text" onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  center: { alignItems: 'center', padding: spacing.lg, gap: spacing.md },
});
