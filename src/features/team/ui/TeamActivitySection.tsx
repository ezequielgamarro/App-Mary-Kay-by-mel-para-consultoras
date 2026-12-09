import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppCard, AppText, spacing, useTheme } from '@/design-system';

import { useMarkTeamSeen, useTeamActivity } from '../application/useTeam';
import { activityText, visibleActivity, type TeamMember } from '../domain/team';

/** «Novedades del equipo»: los pedidos que cargaron en los últimos 30 días. Al verlas se marcan como vistas. */
export function TeamActivitySection({ members }: { members: TeamMember[] }) {
  const { colors } = useTheme();
  const { state } = useTeamActivity(true);
  useMarkTeamSeen(state.status === 'ready' ? state.data : null);
  const now = new Date();

  return (
    <View style={styles.block}>
      <AppText variant="title">Novedades del equipo</AppText>
      {state.status === 'loading' ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando novedades" />
      ) : null}
      {state.status === 'error' ? (
        <AppText variant="body" color="onSurfaceVariant">
          No pudimos cargar las novedades ahora.
        </AppText>
      ) : null}
      {state.status === 'ready' ? (
        visibleActivity(state.data).length === 0 ? (
          <AppText variant="body" color="onSurfaceVariant">
            Todavía no hay pedidos nuevos de tu equipo en los últimos 30 días.
          </AppText>
        ) : (
          visibleActivity(state.data).map((item) => (
            <AppCard key={item.orderId} tone="surface">
              <AppText variant="body">{activityText(item, members, now)}</AppText>
            </AppCard>
          ))
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
});
