import { StyleSheet, View } from 'react-native';

import { AppIconButton, AppText, spacing } from '@/design-system';

import { MAX_CATALOG_QUANTITY } from '../domain/catalogOrder';

type Props = {
  /** Nombre del producto, para que el lector de pantalla sepa a cuál se refiere cada botón. */
  name: string;
  cantidad: number;
  onChange: (delta: number) => void;
  disabled?: boolean;
};

/** − cantidad + grandes, para tocar sin errores. */
export function QuantityControl({ name, cantidad, onChange, disabled }: Props) {
  return (
    <View style={styles.row}>
      <AppIconButton
        icon="remove"
        size={32}
        variant="tonal"
        accessibilityLabel={`Una unidad menos de ${name}`}
        onPress={() => onChange(-1)}
        disabled={disabled}
      />
      <View
        style={styles.count}
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${cantidad} de ${name}`}
      >
        <AppText variant="title" style={styles.countText}>
          {cantidad}
        </AppText>
      </View>
      <AppIconButton
        icon="add"
        size={32}
        variant="tonal"
        accessibilityLabel={`Una unidad más de ${name}`}
        onPress={() => onChange(1)}
        disabled={disabled || cantidad >= MAX_CATALOG_QUANTITY}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  count: { flex: 1 },
  countText: { textAlign: 'center' },
});
