import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { addDays, formatDateAr, todayIso } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { centsToInput, parseArs } from '@/core/money/parseArs';
import {
  AppButton,
  AppCard,
  AppText,
  AppTextField,
  AppTopBar,
  spacing,
  useTheme,
  AppKeyboardAvoider,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useSaleActions, useSaleEdit } from '../application/useSales';
import {
  addProductToDraft,
  draftTotal,
  EMPTY_DRAFT,
  type DraftField,
  type SaleDraft,
} from '../domain/sale';
import type { SaleEditContext } from '../domain/saleEdit';
import { ClientPicker } from './ClientPicker';
import { FormStep } from './FormStep';
import { PaymentMediumPicker } from './PaymentMediumPicker';
import { ProductPicker } from './ProductPicker';
import { SaleLineEditor } from './SaleLineEditor';

const DUE_SHORTCUTS = [7, 15, 30];

/** Datos de la venta que se está editando (sin esto, el formulario registra una venta nueva). */
type EditMode = {
  saleId: string;
  /** Fecha de la venta como DD/MM/AAAA. */
  vendidaEl: string;
  /** Unidades que la venta ya tenía: vuelven al stock al guardar. */
  soldUnits: Record<string, number>;
  context: SaleEditContext;
};

/**
 * Registrar una venta: productos, clienta opcional, pago inicial y vencimiento del saldo.
 * Con `saleId` edita una venta activa (los cobros se manejan desde el detalle).
 */
export function SaleFormScreen({ saleId }: { saleId?: string } = {}) {
  const goBack = useGoBack('/ventas');
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title={saleId ? 'Editar venta' : 'Registrar venta'} onBack={goBack} />
      {saleId ? <EditLoader saleId={saleId} /> : <FormBody initial={EMPTY_DRAFT} />}
    </SafeAreaView>
  );
}

function EditLoader({ saleId }: { saleId: string }) {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry } = useSaleEdit(saleId);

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
        <AppButton label="Volver" variant="text" onPress={() => router.back()} />
      </View>
    );
  }
  if (state.data === null) {
    return (
      <View style={styles.center}>
        <AppText variant="title">No encontramos esta venta</AppText>
        <AppButton label="Volver" variant="tonal" onPress={() => router.back()} />
      </View>
    );
  }
  const { sale, prepared } = state.data;
  if (!prepared.ok) {
    return (
      <View style={styles.center}>
        <AppText variant="body" accessibilityLiveRegion="polite">
          {prepared.message}
        </AppText>
        <AppButton label="Volver" variant="tonal" onPress={() => router.back()} />
      </View>
    );
  }
  return (
    <FormBody
      initial={prepared.edit.draft}
      edit={{
        saleId: sale.id,
        vendidaEl: prepared.edit.vendidaEl,
        soldUnits: prepared.edit.soldUnits,
        context: { pagadoCentavos: sale.pagadoCentavos, originalVenceEl: sale.venceEl },
      }}
    />
  );
}

function saveLabel(editing: boolean, busy: boolean): string {
  if (editing) return busy ? 'Guardando…' : 'Guardar cambios';
  return busy ? 'Registrando…' : 'Registrar venta';
}

function FormBody({ initial, edit }: { initial: SaleDraft; edit?: EditMode }) {
  const router = useRouter();
  const { register, update } = useSaleActions();
  const [draft, setDraft] = useState<SaleDraft>(initial);
  const [vendidaEl, setVendidaEl] = useState(edit?.vendidaEl ?? '');
  const [error, setError] = useState<{ field?: DraftField; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const set = <K extends keyof SaleDraft>(key: K, value: SaleDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const errorFor = (field: DraftField) => (error?.field === field ? error.message : null);

  const total = draftTotal(draft.lines);
  const typedPayment = draft.pago.trim() === '' ? 0 : (parseArs(draft.pago) ?? 0);
  const paid = edit ? edit.context.pagadoCentavos : typedPayment;
  const balance = Math.max(total - paid, 0);
  const addedQuantities = Object.fromEntries(
    draft.lines.map((line) => [line.productId, Number(line.cantidad) || 0]),
  );

  /** Notas es lo último del formulario: al escribir, se sube para que el teclado no lo tape. */
  function revealEnd() {
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 250);
  }

  async function onSave() {
    if (busy) return;
    setBusy(true);
    setError(null);
    if (edit) {
      const result = await update(edit.saleId, draft, vendidaEl, edit.context);
      if (result.ok) {
        router.back();
        return;
      }
      setError({ field: result.field, message: result.message });
      setBusy(false);
      return;
    }
    const result = await register(draft);
    if (result.ok) {
      router.replace(`/ventas/${result.saleId}`);
      return;
    }
    setError({ field: result.field, message: result.message });
    setBusy(false);
  }

  function applyDueShortcut(days: number) {
    set('venceEl', formatDateAr(addDays(todayIso(), days)));
  }

  return (
    <AppKeyboardAvoider>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <FormStep number={1} title="¿Quién compra?">
          <ClientPicker
            selectedId={draft.clientId}
            error={errorFor('cliente')}
            disabled={busy}
            onSelect={(clientId) => set('clientId', clientId)}
          />
        </FormStep>

        {edit ? (
          <AppTextField
            label="Fecha de la venta"
            value={vendidaEl}
            onChangeText={setVendidaEl}
            placeholder="DD/MM/AAAA"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            editable={!busy}
            error={errorFor('vendidaEl')}
          />
        ) : null}

        <FormStep number={2} title="¿Qué lleva?">
          <ProductPicker
            disabled={busy}
            addedQuantities={addedQuantities}
            // Al editar, lo que ya vendió esta venta vuelve al stock: se puede volver a usar.
            extraStock={edit?.soldUnits}
            onPick={(product) => set('lines', addProductToDraft(draft.lines, product))}
          />

          {draft.lines.length > 0 ? (
            <AppText variant="bodyStrong">
              {draft.lines.length === 1
                ? 'En esta venta: 1 producto'
                : `En esta venta: ${draft.lines.length} productos`}
            </AppText>
          ) : null}
          {draft.lines.map((line) => (
            <SaleLineEditor
              key={line.productId}
              line={line}
              disabled={busy}
              onChange={(next) =>
                set(
                  'lines',
                  draft.lines.map((l) => (l.productId === next.productId ? next : l)),
                )
              }
              onRemove={() =>
                set(
                  'lines',
                  draft.lines.filter((l) => l.productId !== line.productId),
                )
              }
            />
          ))}
          {errorFor('lines') ? (
            <AppText variant="label" color="error" accessibilityLiveRegion="polite">
              {errorFor('lines')}
            </AppText>
          ) : null}
        </FormStep>

        <AppCard tone="primary" style={styles.summary}>
          <AppText variant="label" color="onPrimaryContainer">
            Total de la venta
          </AppText>
          <AppText
            variant="numeric"
            color="onPrimaryContainer"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatArs(total)}
          </AppText>
          {edit ? (
            <AppText variant="body" color="onPrimaryContainer">
              Ya cobrado: {formatArs(edit.context.pagadoCentavos)}. Los cobros se cambian desde el
              detalle de la venta.
            </AppText>
          ) : null}
        </AppCard>

        {edit ? null : (
          <FormStep number={3} title="¿Cómo paga?">
            <AppTextField
              label="Pagó ahora ($)"
              value={draft.pago}
              onChangeText={(pago) => set('pago', pago)}
              keyboardType="decimal-pad"
              placeholder="Dejalo vacío si todavía no pagó"
              editable={!busy}
              error={errorFor('pago')}
            />
            {total > 0 ? (
              <AppButton
                label="Pagó todo"
                variant="tonal"
                onPress={() => set('pago', centsToInput(total))}
                disabled={busy}
              />
            ) : null}
            <PaymentMediumPicker
              value={draft.medio}
              onChange={(medio) => set('medio', medio)}
              disabled={busy}
            />
          </FormStep>
        )}

        {total > 0 && balance > 0 ? (
          <View style={styles.due}>
            <AppText variant="bodyStrong" color="error">
              Saldo pendiente: {formatArs(balance)}
            </AppText>
            <AppTextField
              label="Vence el (opcional)"
              value={draft.venceEl}
              onChangeText={(venceEl) => set('venceEl', venceEl)}
              placeholder="DD/MM/AAAA"
              keyboardType="numbers-and-punctuation"
              maxLength={10}
              editable={!busy}
              error={errorFor('venceEl')}
            />
            <View style={styles.shortcuts}>
              {DUE_SHORTCUTS.map((days) => (
                <AppButton
                  key={days}
                  label={`En ${days} días`}
                  variant="outlined"
                  onPress={() => applyDueShortcut(days)}
                  disabled={busy}
                />
              ))}
            </View>
          </View>
        ) : null}

        <FormStep number={edit ? 3 : 4} title="Notas (opcional)">
          <AppTextField
            label="Algo para acordarte de esta venta"
            value={draft.notas}
            onChangeText={(notas) => set('notas', notas)}
            onFocus={revealEnd}
            multiline
            maxLength={2000}
            editable={!busy}
            error={errorFor('notas')}
          />
        </FormStep>

        {error && !error.field ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {error.message}
          </AppText>
        ) : null}

        <AppButton label={saveLabel(Boolean(edit), busy)} onPress={onSave} disabled={busy} />
        <AppButton label="Cancelar" variant="text" onPress={() => router.back()} />
      </ScrollView>
    </AppKeyboardAvoider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xl * 2 },
  summary: { gap: spacing.xs },
  due: { gap: spacing.sm },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
