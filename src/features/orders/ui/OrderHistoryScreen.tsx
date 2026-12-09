import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDateShort, monthName, todayIso } from '@/core/date/dates';
import { formatPoints } from '@/core/number/formatPoints';
import {
  AppNotice,
  AppButton,
  AppCard,
  AppListItem,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';
import { useGoBack } from '@/core/navigation/useGoBack';

import { useOrderList } from '../application/useOrders';
import { monthPoints, orderRowText, totalPoints } from '../domain/orderRecord';

/** Pedidos cargados, del más reciente al más antiguo, con los puntos del mes arriba. */
export function OrderHistoryScreen() {
  const goBack = useGoBack('/');
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useOrderList();

  // Al volver del detalle (recibir o cancelar), la lista se actualiza sin parpadeo.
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

  // Armar el pedido con el catálogo es lo principal; las otras dos formas quedan como secundarias.
  const newOrderButton = (
    <View style={styles.actions}>
      <AppButton label="Armar pedido" onPress={() => router.push('/pedidos/catalogo')} />
      <AppButton
        label="Solo anotar puntos"
        variant="tonal"
        onPress={() => router.push('/pedidos/nuevo')}
      />
      <AppButton
        label="Pedir lo que me falta"
        variant="text"
        onPress={() => router.push('/reponer')}
      />
    </View>
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Pedidos" onBack={goBack} />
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
          <AppText variant="body" color="onSurfaceVariant" style={styles.centerText}>
            Todavía no cargaste pedidos. Armá uno con el catálogo y te calculamos los puntos y lo
            que pagás.
          </AppText>
          {newOrderButton}
        </View>
      ) : null}

      {state.status === 'ready' && state.data.length > 0 ? (
        <FlatList
          data={state.data}
          keyExtractor={(order) => order.id}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            <View style={styles.header}>
              <AppCard tone="tonal" style={styles.summary}>
                <AppText variant="label" color="onSurfaceVariant">
                  Puntos de {monthName(todayIso())}
                </AppText>
                <AppText variant="numeric">
                  {formatPoints(monthPoints(state.data, todayIso()))}
                </AppText>
                <AppText variant="body" color="onSurfaceVariant">
                  En total: {formatPoints(totalPoints(state.data))}
                </AppText>
              </AppCard>
              {newOrderButton}
            </View>
          }
          renderItem={({ item }) => (
            <AppListItem
              title={`Pedido del ${formatDateShort(item.pedidoEl)}`}
              supporting={orderRowText(item)}
              supportingColor={item.estado === 'cancelado' ? 'error' : 'onSurfaceVariant'}
              trailing={item.puntos === null ? 'Sin puntos' : formatPoints(item.puntos)}
              onPress={() => router.push(`/pedidos/${item.id}`)}
            />
          )}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.xs, paddingBottom: spacing.xl },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerText: { textAlign: 'center' },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  summary: { gap: spacing.xs },
  actions: { alignSelf: 'stretch', gap: spacing.sm },
});
