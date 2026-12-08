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
import { totalDebt } from '../domain/debtors';

/** Por cobrar: todas las clientas con saldo, vencidas primero. */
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
      <AppTopBar title="Por cobrar" onBack={() => router.back()} />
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
          ListHeaderComponent={
            <AppCard tone="tonal" style={styles.summary}>
              <AppText variant="label" color="onSurfaceVariant">
                Te deben en total
              </AppText>
              <AppText variant="numeric">{formatArs(totalDebt(state.data))}</AppText>
            </AppCard>
          }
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerText: { textAlign: 'center' },
});
