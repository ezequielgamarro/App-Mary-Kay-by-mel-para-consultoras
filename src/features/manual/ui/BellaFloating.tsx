import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, elevation, radius, spacing, useTheme } from '@/design-system';

import { useOccasionalBubble } from '../application/useOccasionalBubble';
import { BellaRobot } from './BellaRobot';

/** Espacio que tiene que dejar libre abajo una lista para que Bella no tape la última fila. */
export const BELLA_FLOATING_SPACE = 132;

/**
 * Bella flotando abajo a la derecha. Cada tanto muestra un globito «¿Te ayudo?» unos segundos
 * (se omite donde taparía importes). Al tocarla abre el chat.
 * Va en las pestañas que no tienen botón flotante propio, para no taparlo.
 */
export function BellaFloating({ withBubble = true }: { withBubble?: boolean } = {}) {
  const router = useRouter();
  const { colors } = useTheme();
  const bubbleVisible = useOccasionalBubble(withBubble);

  return (
    <View pointerEvents="box-none" style={styles.anchor}>
      <Pressable
        onPress={() => router.push('/manual/asistente')}
        accessibilityRole="button"
        accessibilityLabel="Preguntale a Bella"
        accessibilityHint="Abre el chat de ayuda con Bella"
        hitSlop={8}
        style={({ pressed }) => [styles.touch, pressed && styles.pressed]}
      >
        {bubbleVisible ? (
          <View
            style={[
              styles.bubble,
              elevation.medium,
              { backgroundColor: colors.surface, borderColor: colors.primary },
            ]}
          >
            <AppText variant="bodyStrong" color="primary">
              ¿Te ayudo?
            </AppText>
          </View>
        ) : null}
        <BellaRobot size={52} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.sm,
  },
  touch: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  pressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  bubble: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
});
