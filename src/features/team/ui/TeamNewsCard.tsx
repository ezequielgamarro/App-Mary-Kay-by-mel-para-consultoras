import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, radius, spacing, useTheme } from '@/design-system';

import { newsDetail, type TeamNews } from '../domain/team';

/**
 * Aviso del inicio: «Tu equipo: 2 pedidos nuevos». Lleva a Equipo. Sin novedades (o sin equipo)
 * no dibuja nada.
 */
export function TeamNewsCard({ news }: { news: TeamNews | null }) {
  const { colors } = useTheme();
  const router = useRouter();
  if (!news) return null;

  const title = `Tu equipo: ${news.cantidad} ${news.cantidad === 1 ? 'pedido nuevo' : 'pedidos nuevos'}`;
  const detail = newsDetail(news);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      accessibilityHint="Abre tu equipo"
      onPress={() => router.push('/equipo')}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.primaryContainer },
        pressed && styles.pressed,
      ]}
    >
      <MaterialIcons name="groups" size={28} color={colors.primary} />
      <View style={styles.text}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="body">{detail}</AppText>
        <AppText variant="label" color="primary">
          Ver mi equipo ›
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
  },
  text: { flex: 1, gap: spacing.xs },
  pressed: { opacity: 0.7 },
});
