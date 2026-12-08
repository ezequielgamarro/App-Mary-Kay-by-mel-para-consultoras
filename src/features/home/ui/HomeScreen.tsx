import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatArs } from '@/core/money/formatArs';
import {
  AppNotice,
  AppButton,
  AppCard,
  AppListItem,
  AppProgress,
  AppShortcut,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';

import { usePrograms } from '@/features/programs/application/usePrograms';
import { ProgramsSection } from '@/features/programs/ui/ProgramsSection';

import { useHomeSummary } from '../application/useHomeSummary';
import type { HomeSummary } from '../domain/homeSummary';
import { shortcuts } from './sections';

function isScrolled(event: NativeScrollEvent): boolean {
  return event.contentOffset.y > 0;
}

function stockAlert(summary: HomeSummary): string | null {
  const parts: string[] = [];
  if (summary.productosSinStock > 0) parts.push(`${summary.productosSinStock} sin stock`);
  if (summary.productosStockBajo > 0) parts.push(`${summary.productosStockBajo} con stock bajo`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** Inicio: cifras del mes, accesos rápidos, avance en los programas, lo que falta cobrar y quién debe. */
export function HomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useHomeSummary();
  const { state: programs, refresh: refreshPrograms } = usePrograms();
  const [scrolled, setScrolled] = useState(false);

  // Al volver de registrar una venta o un cobro, las cifras se actualizan sin parpadeo.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
      refreshPrograms();
    }, [refresh, refreshPrograms]),
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Bella Gestión" elevated={scrolled} />
      {state.status === 'ready' && state.stale ? (
        <AppNotice message="Sin conexión: ves lo último que se guardó en este teléfono." />
      ) : null}
      <ScrollView
        contentContainerStyle={styles.content}
        scrollEventThrottle={16}
        onScroll={(event) => setScrolled(isScrolled(event.nativeEvent))}
      >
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
          <>
            <AppCard tone="primary" style={styles.hero}>
              <AppText variant="label" color="onPrimaryContainer">
                Vendido este mes
              </AppText>
              <AppText variant="numeric" color="primary" numberOfLines={1} adjustsFontSizeToFit>
                {formatArs(state.data.vendidoMesCentavos)}
              </AppText>
              <AppText variant="body" color="onPrimaryContainer">
                {state.data.ventasMes === 1 ? '1 venta' : `${state.data.ventasMes} ventas`} ·
                ganancia {formatArs(state.data.gananciaMesCentavos)}
              </AppText>
              {state.data.gastosMesCentavos > 0 ? (
                <AppText variant="body" color="onPrimaryContainer">
                  Gastos {formatArs(state.data.gastosMesCentavos)} · ganancia neta{' '}
                  {formatArs(state.data.gananciaNetaCentavos)}
                </AppText>
              ) : null}
              {state.data.meta ? (
                <>
                  <AppProgress value={state.data.meta.ventasPct} />
                  <AppText variant="body" color="onPrimaryContainer">
                    {state.data.meta.ventasPct} % de tu meta de{' '}
                    {formatArs(state.data.meta.ventasMetaCentavos)}
                  </AppText>
                  {state.data.meta.gananciaPct !== null &&
                  state.data.meta.gananciaMetaCentavos !== null ? (
                    <AppText variant="label" color="onPrimaryContainer">
                      Ganancia: {state.data.meta.gananciaPct} % de{' '}
                      {formatArs(state.data.meta.gananciaMetaCentavos)}
                    </AppText>
                  ) : null}
                </>
              ) : null}
              {state.data.meta ? null : (
                <AppButton
                  label="Definir meta del mes"
                  variant="text"
                  onPress={() => router.push('/metas')}
                />
              )}
            </AppCard>
            <View style={styles.row}>
              <AppCard style={styles.half}>
                <AppText variant="label" color="onSurfaceVariant">
                  Por cobrar
                </AppText>
                <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
                  {formatArs(state.data.porCobrarCentavos)}
                </AppText>
              </AppCard>
              <AppCard style={styles.half}>
                <AppText variant="label" color="onSurfaceVariant">
                  Tu mercadería (al costo)
                </AppText>
                <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
                  {formatArs(state.data.valorStockCentavos)}
                </AppText>
              </AppCard>
            </View>
          </>
        ) : null}

        <View style={styles.shortcuts}>
          {shortcuts.map((item) => (
            <AppShortcut
              key={item.label}
              label={item.label}
              icon={item.icon}
              onPress={() => router.push(item.href)}
            />
          ))}
        </View>

        {/* Si los programas no cargan, el inicio sigue igual: no es lo principal de la pantalla. */}
        {programs.status === 'ready' ? <ProgramsSection data={programs.data} /> : null}

        {state.status === 'ready' ? (
          <>
            {stockAlert(state.data) ? (
              <AppText variant="label" color="error">
                Atención en productos: {stockAlert(state.data)}
              </AppText>
            ) : null}

            <View style={styles.sectionHeader}>
              <AppText variant="title">Clientas con saldo</AppText>
              <AppButton
                label="Ver clientas"
                variant="text"
                onPress={() => router.push('/clientas')}
              />
            </View>
            {state.data.deudoras.length === 0 ? (
              <AppText variant="body" color="onSurfaceVariant">
                Nadie te debe nada por ahora.
              </AppText>
            ) : null}
            {state.data.deudoras.map((debtor) => (
              <AppListItem
                key={debtor.clientId}
                title={debtor.nombre}
                supporting={debtor.nota}
                supportingColor={debtor.vencida ? 'error' : 'onSurfaceVariant'}
                trailing={formatArs(debtor.saldoCentavos)}
                trailingColor={debtor.vencida ? 'error' : 'onSurface'}
                onPress={() => router.push(`/clientas/${debtor.clientId}`)}
              />
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.lg },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  hero: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1, gap: spacing.xs },
  center: { alignItems: 'center', padding: spacing.lg, gap: spacing.md },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
});
