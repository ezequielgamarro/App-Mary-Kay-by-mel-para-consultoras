import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDateAr, todayIso } from '@/core/date/dates';
import { useGoBack } from '@/core/navigation/useGoBack';
import { AppButton, AppText, AppTextField, AppTopBar, spacing, useTheme } from '@/design-system';

import { useOrderActions } from '../application/useOrders';
import type { DiscountPct } from '../domain/discount';
import { DiscountPicker } from './DiscountPicker';

type FormError = { field?: 'puntos' | 'fecha' | 'notas'; message: string };

/** Carga rápida: la consultora hizo el pedido en la página de la empresa y acá anota los puntos. */
export function QuickOrderScreen() {
  const goBack = useGoBack('/pedidos');
  const router = useRouter();
  const { colors } = useTheme();
  const { saveQuick } = useOrderActions();
  const [puntos, setPuntos] = useState('');
  const [fecha, setFecha] = useState(() => formatDateAr(todayIso()));
  const [notas, setNotas] = useState('');
  const [descuento, setDescuento] = useState<DiscountPct | null>(null);
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSave() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await saveQuick({ puntos, fecha, notas, descuento });
    if (result.ok) {
      router.replace('/pedidos');
      return;
    }
    setError({ field: result.field, message: result.message });
    setBusy(false);
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Solo anotar puntos" onBack={goBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppButton
          label="Armar pedido con el catálogo"
          onPress={() => router.replace('/pedidos/catalogo')}
          disabled={busy}
        />
        <AppText variant="body" color="onSurfaceVariant">
          O anotá los puntos y el descuento que te muestra la página de tu empresa.
        </AppText>
        <AppTextField
          label="Puntos del pedido"
          value={puntos}
          onChangeText={setPuntos}
          keyboardType="number-pad"
          placeholder="Ej.: 450"
          autoFocus
          editable={!busy}
          error={error?.field === 'puntos' ? error.message : null}
        />
        <DiscountPicker value={descuento} onChange={setDescuento} disabled={busy} />
        <AppTextField
          label="Fecha del pedido"
          value={fecha}
          onChangeText={setFecha}
          placeholder="DD/MM/AAAA"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          editable={!busy}
          error={error?.field === 'fecha' ? error.message : null}
        />
        <AppTextField
          label="Nota (opcional)"
          value={notas}
          onChangeText={setNotas}
          placeholder="Por ejemplo: pedido del ciclo de noviembre"
          editable={!busy}
          error={error?.field === 'notas' ? error.message : null}
        />
        {error && !error.field ? (
          <AppText variant="body" color="error" accessibilityLiveRegion="polite">
            {error.message}
          </AppText>
        ) : null}
        <AppButton
          label={busy ? 'Guardando…' : 'Guardar pedido'}
          disabled={busy}
          onPress={onSave}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
});
