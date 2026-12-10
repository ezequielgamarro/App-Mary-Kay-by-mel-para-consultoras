import { StyleSheet, View } from 'react-native';

import { formatArs } from '@/core/money/formatArs';
import { AppButton, AppCard, AppProgress, AppText, spacing, useTheme } from '@/design-system';

import type { MemberFollowUp } from '../application/useTeamFollowUp';
import {
  hasNotOrdered,
  hasOrdered,
  indentSteps,
  memberProgressPct,
  orderStatusText,
  type TeamMember,
} from '../domain/team';

type Props = {
  member: TeamMember;
  /** Verdadero si el mes que se está viendo es el actual («todavía no pidió» solo tiene sentido ahí). */
  isCurrentMonth: boolean;
  /** Solo se puede sacar a quien sumé yo (nivel 1). */
  onRemove?: () => void;
  busy?: boolean;
  /** Metas y asistencia (solo en el mes actual); null si no hay nada que mostrar. */
  followUp?: MemberFollowUp | null;
};

/** Una integrante del equipo; las de nivel 2 en adelante se muestran sangradas (hasta 3 pasos) y con una línea al costado. */
export function TeamMemberCard({
  member,
  isCurrentMonth,
  onRemove,
  busy = false,
  followUp = null,
}: Props) {
  const { colors } = useTheme();
  const pct = memberProgressPct(member);
  const status = orderStatusText(member, isCurrentMonth);
  const indent = indentSteps(member.nivel) * spacing.md;

  return (
    <View
      style={[
        member.nivel > 1 && {
          marginLeft: indent,
          paddingLeft: spacing.sm,
          borderLeftWidth: 3,
          borderLeftColor: colors.outlineVariant,
        },
      ]}
    >
      <AppCard tone="surface" style={styles.block}>
        <AppText variant="bodyStrong">{member.nombre}</AppText>
        {member.nivel > 1 ? (
          <AppText variant="label" color="onSurfaceVariant">
            Nivel {member.nivel}
          </AppText>
        ) : null}
        {status ? (
          <AppText
            variant="bodyStrong"
            color={
              hasOrdered(member)
                ? 'primary'
                : hasNotOrdered(member)
                  ? 'onSurfaceVariant'
                  : undefined
            }
          >
            {status}
          </AppText>
        ) : null}
        {member.comparte && member.ventasMesCentavos !== null ? (
          <>
            <AppText variant="bodyStrong">
              {member.puntosMes
                ? `Puntos del mes: ${member.puntosMes.toLocaleString('es-AR')}`
                : '0 puntos este mes'}
            </AppText>
            <AppText variant="body" color="onSurfaceVariant">
              Ventas: {formatArs(member.ventasMesCentavos)} ·{' '}
              {member.cantidadVentas === 1 ? '1 venta' : `${member.cantidadVentas ?? 0} ventas`}
            </AppText>
            {pct !== null && member.metaVentasCentavos !== null ? (
              <>
                <AppProgress value={pct} />
                <AppText variant="label" color="onSurfaceVariant">
                  {pct} % de su meta de {formatArs(member.metaVentasCentavos)}
                </AppText>
              </>
            ) : (
              <AppText variant="label" color="onSurfaceVariant">
                Todavía no definió su meta del mes.
              </AppText>
            )}
          </>
        ) : (
          <AppText variant="label" color="onSurfaceVariant">
            {member.comparte
              ? 'Sin datos de este mes (empezó a compartir después).'
              : 'No comparte sus números.'}
          </AppText>
        )}
        {followUp?.metas ? (
          <AppText variant="body" color={followUp.atrasadas > 0 ? 'error' : 'onSurfaceVariant'}>
            Metas: {followUp.metas}
          </AppText>
        ) : null}
        {followUp?.asistencia ? (
          <AppText variant="body" color="onSurfaceVariant">
            Reuniones: {followUp.asistencia}
          </AppText>
        ) : null}
        {onRemove ? (
          <AppButton label="Sacar del equipo" variant="text" onPress={onRemove} disabled={busy} />
        ) : null}
      </AppCard>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
});
