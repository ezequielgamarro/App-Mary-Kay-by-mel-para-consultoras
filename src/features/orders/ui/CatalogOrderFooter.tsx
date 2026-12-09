import { StyleSheet, View } from 'react-native';

import { formatArs } from '@/core/money/formatArs';
import { formatPoints } from '@/core/number/formatPoints';
import { AppButton, AppText, spacing, useTheme } from '@/design-system';

import type { CatalogOrderTotals } from '../domain/catalogOrder';
import type { DiscountPct } from '../domain/discount';

type Props = {
  totals: CatalogOrderTotals;
  descuentoPct: DiscountPct;
  actionLabel: string;
  onAction: () => void;
  actionDisabled?: boolean;
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <AppText variant="body" color="onSurfaceVariant" style={styles.lineLabel}>
        {label}
      </AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

/** Pie fijo: se recalcula al instante con cada producto y con el descuento de este pedido. */
export function CatalogOrderFooter({
  totals,
  descuentoPct,
  actionLabel,
  onAction,
  actionDisabled,
}: Props) {
  const { colors } = useTheme();
  const unidades = totals.unidades === 1 ? '1 unidad' : `${totals.unidades} unidades`;
  const pagas = descuentoPct === 0 ? 'Pagás sin descuento' : `Pagás con ${descuentoPct} %`;

  return (
    <View
      style={[
        styles.footer,
        { backgroundColor: colors.surface, borderTopColor: colors.outlineVariant },
      ]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.head}>
        <AppText variant="body" color="onSurfaceVariant">
          {unidades}
        </AppText>
        <AppText variant="title" color="primary">
          {formatPoints(totals.puntos)}
        </AppText>
      </View>
      <Row label="Precio al público" value={formatArs(totals.publicoCentavos)} />
      <Row label={pagas} value={formatArs(totals.pagasCentavos)} />
      <Row label="Ganancia si vendés todo" value={formatArs(totals.gananciaCentavos)} />
      <AppButton label={actionLabel} onPress={onAction} disabled={actionDisabled} />
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    gap: spacing.xs,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  lineLabel: { flex: 1 },
});
