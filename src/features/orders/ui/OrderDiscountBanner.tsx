import { StyleSheet } from 'react-native';

import { formatArs } from '@/core/money/formatArs';
import { AppCard, AppText, spacing } from '@/design-system';

import type { DiscountPct } from '../domain/discount';

type Props = {
  descuentoPct: DiscountPct;
  nextTier: { pct: DiscountPct; faltaCentavos: number } | null;
};

/** Descuento que le toca al pedido (se calcula solo) y cuánto falta para el próximo tramo. */
export function OrderDiscountBanner({ descuentoPct, nextTier }: Props) {
  return (
    <AppCard tone="primary" style={styles.card} accessibilityLiveRegion="polite">
      <AppText variant="headline" color="onPrimaryContainer">
        {descuentoPct === 0 ? 'Sin descuento todavía' : `Tu descuento: ${descuentoPct} %`}
      </AppText>
      {nextTier ? (
        <AppText variant="bodyStrong" color="onPrimaryContainer">
          Te faltan {formatArs(nextTier.faltaCentavos)} para el {nextTier.pct} %
        </AppText>
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
});
