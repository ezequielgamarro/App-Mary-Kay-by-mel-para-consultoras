import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatArs } from '@/core/money/formatArs';
import {
  AppButton,
  AppCard,
  AppNotice,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';

import { useDebtors } from '../application/useDebtors';
import { DebtorRow } from './DebtorRow';
import { debtSummary, PROXIMOS_DIAS, type DebtSummary } from '../domain/debtors';

/** Resumen arriba de la lista: total, lo vencido, lo que vence pronto y el resto. */
function DebtSummaryCard({ summary }: { summary: DebtSummary }) {
  return (
    <AppCard tone="tonal" style={styles.summary}>
      <AppText variant="label" color="onSurfaceVariant">
        Te deben en total
      </AppText>
      <AppText variant="numeric">{formatArs(summary.totalCentavos)}</AppText>
      <AppText variant="body" color="onSurfaceVariant">
        {summary.clientas === 1 ? '1 clienta' : `${summary.clientas} clientas`}
      </AppText>
      <View style={styles.breakdown}>
        <SummaryLine
          label={
            summary.clientasVencidas === 1
              ? 'Vencido (1 clienta)'
              : `Vencido (${summary.clientasVencidas} clientas)`
          }
          value={summary.vencidoCentavos}
          danger={summary.vencidoCentavos > 0}
        />
        <SummaryLine label={`Vence en ${PROXIMOS_DIAS} días`} value={summary.porVencerCentavos} />
        <SummaryLine label="Más adelante o sin fecha" value={summary.restoCentavos} />
      </View>
    </AppCard>
  );
}

function SummaryLine({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: number;
  danger?: boolean;
}) {
  return (
    <View style={styles.line}>
      <AppText variant="body" color={danger ? 'error' : 'onSurface'} style={styles.lineLabel}>
        {label}
      </AppText>
      <AppText variant="bodyStrong" color={danger ? 'error' : 'onSurface'}>
        {formatArs(value)}
      </AppText>
    </View>
  );
}

/** Clientas con saldo: resumen de lo que te deben y todas las clientas con saldo, vencidas primero. */
export function DebtorsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useDebtors();

  // Al volver de cobrar en una ficha, la lista se actualiza sin parpadeo.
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
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Clientas con saldo" onBack={() => router.back()} />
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

      {state.status === 'ready' && state.data.length === 0 ? (
        <View style={styles.center}>
          <AppText variant="title">Todo al día</AppText>
          <AppText variant="body" color="onSurfaceVariant" style={styles.centerText}>
            Nadie te debe nada por ahora.
          </AppText>
        </View>
      ) : null}

      {state.status === 'ready' && state.data.length > 0 ? (
        <FlatList
          data={state.data}
          keyExtractor={(debtor) => debtor.clientId}
          contentContainerStyle={styles.content}
          ListHeaderComponent={<DebtSummaryCard summary={debtSummary(state.data)} />}
          renderItem={({ item }) => <DebtorRow debtor={item} />}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.xs, paddingBottom: spacing.lg },
  summary: { gap: spacing.xs, marginBottom: spacing.sm },
  breakdown: { gap: spacing.xs, marginTop: spacing.sm },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  lineLabel: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerText: { textAlign: 'center' },
});
