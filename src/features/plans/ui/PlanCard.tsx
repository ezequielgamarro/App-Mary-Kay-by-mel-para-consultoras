import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { StyleSheet, View } from 'react-native';

import { AppBadge, AppButton, AppCard, AppText, spacing, useTheme } from '@/design-system';

import type { PlanCardInfo } from '../domain/plan';

export type PlanCardAction = { label: string; onPress: () => void; disabled?: boolean };

type PlanCardProps = {
  info: PlanCardInfo;
  /** Precio ya formateado; null si todavía no se conoce (se muestra «—»). */
  price: string | null;
  /** Qué período cubre el precio: «por mes», «por año». Vacío en Gratis. */
  priceSuffix: string;
  /** Frases bajo el precio: ahorro, precio por día, etc. */
  highlights: readonly string[];
  /** Avisos propios de la usuaria (prueba, progreso del equipo). */
  notes: readonly string[];
  /** Insignia «Tu plan» (o «Tu prueba»); si hay, reemplaza a la fija de la tarjeta. */
  currentBadge: string | null;
  action: PlanCardAction | null;
};

/** Una tarjeta de plan: nombre, precio, beneficios y botón. Los datos vienen de `PLAN_CARDS`. */
export function PlanCard({
  info,
  price,
  priceSuffix,
  highlights,
  notes,
  currentBadge,
  action,
}: PlanCardProps) {
  const { colors } = useTheme();
  const badge = currentBadge ?? info.badge;
  const accent = info.highlighted || currentBadge !== null;

  return (
    <AppCard
      tone="tonal"
      style={[
        styles.card,
        {
          borderWidth: accent ? 2 : 1,
          borderColor: accent ? colors.primary : colors.outlineVariant,
        },
      ]}
    >
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header">
          {info.name}
        </AppText>
        {badge ? <AppBadge label={badge} tone={currentBadge ? 'success' : 'primary'} /> : null}
      </View>

      <View style={styles.priceRow}>
        <AppText variant="headline" accessibilityLabel={`Precio ${price ?? 'no disponible'}`}>
          {price ?? '—'}
        </AppText>
        {priceSuffix ? (
          <AppText variant="body" color="onSurfaceVariant">
            {priceSuffix}
          </AppText>
        ) : null}
      </View>

      <AppText variant="body" color="onSurfaceVariant">
        {info.tagline}
      </AppText>
      {highlights.map((line) => (
        <AppText key={line} variant="bodyStrong" color="primary">
          {line}
        </AppText>
      ))}
      {notes.map((line) => (
        <AppText key={line} variant="bodyStrong" color="secondary">
          {line}
        </AppText>
      ))}

      <View style={styles.benefits}>
        {info.benefits.map((benefit) => (
          <View
            key={benefit.text}
            style={styles.benefit}
            accessible
            accessibilityLabel={benefit.included ? benefit.text : `No incluye: ${benefit.text}`}
          >
            <MaterialIcons
              name={benefit.included ? 'check-circle' : 'cancel'}
              size={22}
              color={benefit.included ? colors.success : colors.outline}
            />
            <AppText
              variant="body"
              color={benefit.included ? 'onSurface' : 'onSurfaceVariant'}
              style={[styles.benefitText, benefit.included ? null : styles.struck]}
            >
              {benefit.text}
            </AppText>
          </View>
        ))}
      </View>

      {action ? (
        <AppButton
          label={action.label}
          onPress={action.onPress}
          disabled={action.disabled}
          variant={info.highlighted ? 'filled' : 'tonal'}
        />
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  benefits: { gap: spacing.sm, marginTop: spacing.xs },
  benefit: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  benefitText: { flex: 1 },
  struck: { textDecorationLine: 'line-through' },
});
