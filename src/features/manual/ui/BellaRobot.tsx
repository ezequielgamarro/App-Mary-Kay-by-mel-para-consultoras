import { Animated, StyleSheet, View } from 'react-native';

import { useTheme } from '@/design-system';

import { useBellaMotion } from '../application/useBellaMotion';

type Props = {
  /** Ancho de la cabeza en dp; el resto del robot se escala a partir de este número. */
  size?: number;
  /** Sin movimiento (por ejemplo, dentro de una tarjeta). Con animaciones reducidas, siempre quieta. */
  still?: boolean;
};

/**
 * Bella, la asistente de la app: un robotito redondo con antena, visor y corazón en el pecho.
 * Flota suave y parpadea. Dibujado con vistas (sin imágenes) para que escale nítido.
 */
export function BellaRobot({ size = 56, still = false }: Props) {
  const { colors } = useTheme();
  const { float, blink } = useBellaMotion(!still);

  const u = size / 56; // unidad: todas las medidas están pensadas para una cabeza de 56 dp
  const lift = float.interpolate({ inputRange: [0, 1], outputRange: [0, -6 * u] });
  const shadowScale = float.interpolate({ inputRange: [0, 1], outputRange: [1, 0.75] });

  const eye = {
    width: 9 * u,
    height: 12 * u,
    borderRadius: 5 * u,
    backgroundColor: colors.primaryContainer,
  };

  return (
    <View
      style={{ width: size + 12 * u, alignItems: 'center' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={{ alignItems: 'center', transform: [{ translateY: lift }] }}>
        {/* Antena */}
        <View style={ball(u, colors.primary)} />
        <View style={{ width: 3 * u, height: 7 * u, backgroundColor: colors.primary }} />

        {/* Cabeza con orejas */}
        <View style={styles.row}>
          <View style={[ear(u, colors.primary), { marginRight: -2 * u }]} />
          <View
            style={[
              styles.head,
              {
                width: size,
                height: size * 0.78,
                borderRadius: 18 * u,
                borderWidth: 2.5 * u,
                borderColor: colors.primary,
                backgroundColor: colors.surface,
                padding: 5 * u,
              },
            ]}
          >
            {/* Visor */}
            <View
              style={[
                styles.visor,
                { borderRadius: 12 * u, backgroundColor: colors.onSurface, gap: 4 * u },
              ]}
            >
              <View style={[styles.row, { gap: 12 * u }]}>
                <Animated.View style={[eye, { transform: [{ scaleY: blink }] }]} />
                <Animated.View style={[eye, { transform: [{ scaleY: blink }] }]} />
              </View>
              <View
                style={{
                  width: 14 * u,
                  height: 6 * u,
                  borderBottomLeftRadius: 7 * u,
                  borderBottomRightRadius: 7 * u,
                  borderWidth: 2 * u,
                  borderTopWidth: 0,
                  borderColor: colors.primaryContainer,
                }}
              />
            </View>
          </View>
          <View style={[ear(u, colors.primary), { marginLeft: -2 * u }]} />
        </View>

        {/* Cuerpo con corazón */}
        <View
          style={[
            styles.body,
            {
              width: size * 0.62,
              height: size * 0.36,
              marginTop: 2 * u,
              borderTopLeftRadius: 10 * u,
              borderTopRightRadius: 10 * u,
              borderBottomLeftRadius: 14 * u,
              borderBottomRightRadius: 14 * u,
              backgroundColor: colors.primary,
            },
          ]}
        >
          <Heart u={u} color={colors.primaryContainer} />
        </View>
      </Animated.View>

      {/* Sombra en el piso: se achica cuando Bella sube */}
      <Animated.View
        style={{
          marginTop: 4 * u,
          width: size * 0.6,
          height: 5 * u,
          borderRadius: 3 * u,
          backgroundColor: colors.onSurface,
          opacity: 0.12,
          transform: [{ scaleX: shadowScale }],
        }}
      />
    </View>
  );
}

/** Corazón de dos círculos y un cuadrado girado: no depende de fuentes de íconos. */
function Heart({ u, color }: { u: number; color: string }) {
  const s = 7 * u;
  return (
    <View style={{ width: s * 1.6, height: s * 1.5, alignItems: 'center' }}>
      <View style={[styles.row, { gap: 0 }]}>
        <View style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: color }} />
        <View
          style={{
            width: s,
            height: s,
            borderRadius: s / 2,
            backgroundColor: color,
            marginLeft: -s * 0.4,
          }}
        />
      </View>
      <View
        style={{
          width: s,
          height: s,
          backgroundColor: color,
          marginTop: -s * 0.62,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

function ball(u: number, color: string) {
  return { width: 9 * u, height: 9 * u, borderRadius: 5 * u, backgroundColor: color };
}

function ear(u: number, color: string) {
  return { width: 8 * u, height: 16 * u, borderRadius: 4 * u, backgroundColor: color };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  head: { alignItems: 'stretch' },
  visor: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { alignItems: 'center', justifyContent: 'center' },
});
