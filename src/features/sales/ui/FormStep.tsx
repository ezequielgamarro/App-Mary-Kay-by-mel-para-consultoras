import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, radius, spacing, useTheme } from '@/design-system';

type Props = {
  number: number;
  title: string;
  children: ReactNode;
};

/** Un paso numerado del formulario («1. ¿Quién compra?»): ordena la venta de arriba hacia abajo. */
export function FormStep({ number, title, children }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.step}>
      <View style={styles.header} accessibilityRole="header" accessible>
        <View style={[styles.badge, { backgroundColor: colors.primary }]}>
          <AppText variant="bodyStrong" color="onPrimary">
            {number}
          </AppText>
        </View>
        <AppText variant="title" style={styles.title}>
          {title}
        </AppText>
      </View>
      {children}
    </View>
  );
}

const BADGE = 32;

const styles = StyleSheet.create({
  step: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1 },
});
