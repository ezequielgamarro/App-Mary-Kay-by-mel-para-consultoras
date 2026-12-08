import { StyleSheet, View } from 'react-native';

import { AppChipGroup, AppText, spacing } from '@/design-system';

import { DISCOUNT_OPTIONS, discountLabel, type DiscountPct } from '../domain/discount';

type DiscountPickerProps = {
  value: DiscountPct | null;
  onChange: (value: DiscountPct) => void;
  disabled?: boolean;
};

const OPTIONS = DISCOUNT_OPTIONS.map((pct) => ({
  value: String(pct),
  label: discountLabel(pct),
  accessibilityLabel: pct === 0 ? 'Sin descuento' : `${pct} por ciento de descuento`,
}));

/** Chips con los tramos de descuento de la empresa. Sin elegir = todavía no lo anotó. */
export function DiscountPicker({ value, onChange, disabled }: DiscountPickerProps) {
  return (
    <View style={styles.group}>
      <AppChipGroup
        label="Descuento del pedido"
        showLabel
        options={OPTIONS}
        value={value === null ? '' : String(value)}
        onChange={(text) => onChange(Number(text) as DiscountPct)}
        disabled={disabled}
      />
      <AppText variant="label" color="onSurfaceVariant">
        {value === null
          ? 'Todavía no lo anotaste. Elegí el porcentaje que te aplicó la página de la empresa: cuenta para tu racha del Círculo Rosa.'
          : 'Cuenta para tu racha del Círculo Rosa. «Sin descuento» significa que el pedido no llegó al tramo.'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({ group: { gap: spacing.xs } });
