import { StyleSheet, View } from 'react-native';

import { AppChipGroup, AppText, spacing } from '@/design-system';
import {
  DISCOUNT_OPTIONS,
  discountLabel,
  type DiscountPct,
} from '@/features/orders/domain/discount';

type Props = {
  value: DiscountPct;
  onChange: (value: DiscountPct) => void;
  disabled?: boolean;
  /** Texto de ayuda debajo de los tramos. */
  helper?: string;
};

const OPTIONS = DISCOUNT_OPTIONS.map((pct) => ({
  value: String(pct),
  label: discountLabel(pct),
  accessibilityLabel: pct === 0 ? 'Sin descuento' : `${pct} por ciento de descuento`,
}));

/**
 * «¿Con qué descuento lo compraste?»: los tramos de la empresa en chips. El costo de cada lote
 * de unidades se calcula con el descuento elegido acá.
 */
export function PurchaseDiscountField({ value, onChange, disabled, helper }: Props) {
  return (
    <View style={styles.group}>
      <AppChipGroup
        label="¿Con qué descuento lo compraste?"
        showLabel
        options={OPTIONS}
        value={String(value)}
        onChange={(text) => onChange(Number(text) as DiscountPct)}
        disabled={disabled}
      />
      {helper ? (
        <AppText variant="label" color="onSurfaceVariant">
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ group: { gap: spacing.xs } });
