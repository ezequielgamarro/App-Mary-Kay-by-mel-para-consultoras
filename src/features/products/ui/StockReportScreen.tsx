import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatArs } from '@/core/money/formatArs';
import { useGoBack } from '@/core/navigation/useGoBack';
import {
  AppButton,
  AppCard,
  AppListItem,
  AppNotice,
  AppText,
  AppTopBar,
  spacing,
  useTheme,
} from '@/design-system';

import { useProductList } from '../application/useProducts';
import { stockReport, type StockReport } from '../domain/stockReport';

const unidades = (n: number) => (n === 1 ? '1 unidad' : `${n} unidades`);

/** Informe del stock: cuánto vale, cuánto ganarías vendiéndolo y dónde está la plata. */
export function StockReportScreen() {
  const goBack = useGoBack('/');
  const { colors } = useTheme();
  const { state, retry, refresh } = useProductList();

  // Al volver de editar un producto, las cifras se actualizan sin parpadeo.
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
      <AppTopBar title="Valor de tu stock" onBack={goBack} />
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

      {state.status === 'ready' ? <ReportBody report={stockReport(state.data)} /> : null}
    </SafeAreaView>
  );
}

function ReportBody({ report }: { report: StockReport }) {
  const router = useRouter();

  if (report.unidades === 0) {
    return (
      <View style={styles.center}>
        <AppText variant="title">Todavía no tenés stock</AppText>
        <AppText variant="body" color="onSurfaceVariant" style={styles.centerText}>
          Cargá los productos que tenés y acá vas a ver cuánto vale tu mercadería.
        </AppText>
        <AppButton label="Ir a productos" onPress={() => router.push('/productos')} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <AppCard tone="primary" style={styles.card}>
        <AppText variant="label" color="onPrimaryContainer">
          Lo que pagaste por tu stock
        </AppText>
        <AppText variant="numeric" color="primary" numberOfLines={1} adjustsFontSizeToFit>
          {formatArs(report.costoCentavos)}
        </AppText>
        <AppText variant="body" color="onPrimaryContainer">
          {unidades(report.unidades)} en{' '}
          {report.productosConStock === 1 ? '1 producto' : `${report.productosConStock} productos`}
        </AppText>
      </AppCard>

      <View style={styles.row}>
        <AppCard style={styles.half}>
          <AppText variant="label" color="onSurfaceVariant">
            Si vendés todo
          </AppText>
          <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
            {formatArs(report.ventaCentavos)}
          </AppText>
        </AppCard>
        <AppCard style={styles.half}>
          <AppText variant="label" color="onSurfaceVariant">
            Ganarías
          </AppText>
          <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
            {formatArs(report.gananciaCentavos)}
          </AppText>
        </AppCard>
      </View>

      {report.sinStock > 0 || report.stockBajo > 0 ? (
        <AppCard style={styles.card}>
          <AppText variant="bodyStrong" color="error">
            {[
              report.sinStock > 0
                ? `${report.sinStock} ${report.sinStock === 1 ? 'producto' : 'productos'} sin stock`
                : null,
              report.stockBajo > 0 ? `${report.stockBajo} con stock bajo` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
          <AppButton
            label="Ver qué reponer"
            variant="tonal"
            onPress={() => router.push('/reponer')}
          />
        </AppCard>
      ) : null}

      <AppText variant="title">Por categoría</AppText>
      {report.porCategoria.map((grupo) => (
        <AppListItem
          key={grupo.nombre}
          title={grupo.nombre}
          supporting={unidades(grupo.unidades)}
          trailing={formatArs(grupo.costoCentavos)}
        />
      ))}

      {report.topValor.length > 0 ? (
        <>
          <AppText variant="title">Donde tenés más plata</AppText>
          {report.topValor.map((line) => (
            <AppListItem
              key={line.id}
              title={line.nombre}
              supporting={unidades(line.stock)}
              trailing={formatArs(line.costoCentavos)}
              onPress={() => router.push(`/productos/${line.id}`)}
            />
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1, gap: spacing.xs },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerText: { textAlign: 'center' },
});
