import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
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
  AppProgress,
  AppShortcut,
  AppText,
  AppTopBar,
  heroGradient,
  spacing,
  useTheme,
} from '@/design-system';

import { usePrograms } from '@/features/programs/application/usePrograms';
import { ProgramsSection } from '@/features/programs/ui/ProgramsSection';
import { useTeamNews } from '@/features/team/application/useTeam';
import { TeamNewsCard } from '@/features/team/ui/TeamNewsCard';

import { useHomeSummary } from '../application/useHomeSummary';
import { HOME_DEBTORS_LIMIT } from '../domain/debtors';
import type { HomeSummary } from '../domain/homeSummary';
import { DebtorRow } from './DebtorRow';
import { shortcuts } from './sections';
import { BELLA_FLOATING_SPACE, BellaFloating } from '@/features/manual/ui/BellaFloating';

function isScrolled(event: NativeScrollEvent): boolean {
  return event.contentOffset.y > 0;
}

function stockAlert(summary: HomeSummary): string | null {
  const parts: string[] = [];
  if (summary.productosSinStock > 0) parts.push(`${summary.productosSinStock} sin stock`);
  if (summary.productosStockBajo > 0) parts.push(`${summary.productosStockBajo} con stock bajo`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** Tarjeta chica del inicio que abre su informe al tocarla. */
function StatCard({
  label,
  value,
  hint,
  onPress,
}: {
  label: string;
  value: number;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${formatArs(value)}`}
      accessibilityHint={hint}
      style={({ pressed }) => [styles.half, pressed && styles.pressed]}
    >
      <AppCard style={styles.stat}>
        <AppText variant="label" color="onSurfaceVariant">
          {label}
        </AppText>
        <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
          {formatArs(value)}
        </AppText>
        <AppText variant="label" color="primary">
          {hint} ›
        </AppText>
      </AppCard>
    </Pressable>
  );
}

/** Inicio: cifras del mes, accesos rápidos, avance en los programas, lo que falta cobrar y quién debe. */
export function HomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, retry, refresh } = useHomeSummary();
  const { state: programs, refresh: refreshPrograms } = usePrograms();
  const { news: teamNews, refresh: refreshTeamNews } = useTeamNews();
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
      refreshTeamNews();
    }, [refresh, refreshPrograms, refreshTeamNews]),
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
            <AppCard tone="primary" style={[styles.hero, { backgroundImage: heroGradient }]}>
              <AppText variant="label" color="onPrimary">
                Vendido este mes
              </AppText>
              <AppText variant="numeric" color="onPrimary" numberOfLines={1} adjustsFontSizeToFit>
                {formatArs(state.data.vendidoMesCentavos)}
              </AppText>
              <AppText variant="body" color="onPrimary">
                {state.data.ventasMes === 1 ? '1 venta' : `${state.data.ventasMes} ventas`} ·
                ganancia {formatArs(state.data.gananciaMesCentavos)}
              </AppText>
              {state.data.gastosMesCentavos > 0 ? (
                <AppText variant="body" color="onPrimary">
                  Gastos {formatArs(state.data.gastosMesCentavos)} · ganancia neta{' '}
                  {formatArs(state.data.gananciaNetaCentavos)}
                </AppText>
              ) : null}
              {state.data.meta ? (
                <>
                  <AppProgress value={state.data.meta.ventasPct} tone="onPrimary" />
                  <AppText variant="body" color="onPrimary">
                    {state.data.meta.ventasPct} % de tu meta de{' '}
                    {formatArs(state.data.meta.ventasMetaCentavos)}
                  </AppText>
                  {state.data.meta.gananciaPct !== null &&
                  state.data.meta.gananciaMetaCentavos !== null ? (
                    <AppText variant="label" color="onPrimary">
                      Ganancia: {state.data.meta.gananciaPct} % de{' '}
                      {formatArs(state.data.meta.gananciaMetaCentavos)}
                    </AppText>
                  ) : null}
                </>
              ) : null}
              {state.data.meta ? null : (
                <AppButton
                  label="Definir meta del mes"
                  variant="tonal"
                  onPress={() => router.push('/metas')}
                />
              )}
            </AppCard>
            <View style={styles.row}>
              <StatCard
                label="Por cobrar"
                value={state.data.porCobrarCentavos}
                hint="Ver quién debe"
                onPress={() => router.push('/cobros')}
              />
              <StatCard
                label="Valor de tu stock"
                value={state.data.valorStockCentavos}
                hint="Ver informe"
                onPress={() => router.push('/productos/valor')}
              />
            </View>
          </>
        ) : null}

        {/* Solo aparece si el equipo cargó pedidos desde la última vez que lo miró. */}
        <TeamNewsCard news={teamNews} />

        <View style={styles.shortcuts}>
          {shortcuts.map((item) => (
            <AppShortcut
              key={item.label}
              label={item.label}
              icon={item.icon}
              tint={item.tint}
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
            </View>
            {state.data.deudoras.length === 0 ? (
              <AppText variant="body" color="onSurfaceVariant">
                Nadie te debe nada por ahora.
              </AppText>
            ) : null}
            {state.data.deudoras.slice(0, HOME_DEBTORS_LIMIT).map((debtor) => (
              <DebtorRow key={debtor.clientId} debtor={debtor} />
            ))}
            {state.data.deudoras.length > HOME_DEBTORS_LIMIT ? (
              <AppButton
                label="Ver todas las que te deben"
                variant="tonal"
                onPress={() => router.push('/cobros')}
              />
            ) : null}
          </>
        ) : null}
      </ScrollView>
      <BellaFloating />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: BELLA_FLOATING_SPACE },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  hero: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  stat: { flex: 1, gap: spacing.xs },
  pressed: { opacity: 0.7 },
  center: { alignItems: 'center', padding: spacing.lg, gap: spacing.md },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
});
