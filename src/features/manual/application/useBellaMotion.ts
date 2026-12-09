import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';

const FLOAT_MS = 1400;
const BLINK_EVERY_MS = 3200;

/** Respeta «Quitar animaciones» de Android: con eso activo, Bella se queda quieta. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduce(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/**
 * Movimiento de Bella: `float` va de 0 a 1 y vuelve (flota) y `blink` baja a 0.1 un instante
 * cada pocos segundos (parpadea). Con `enabled` en falso o animaciones reducidas, quedan fijos.
 */
export function useBellaMotion(enabled: boolean) {
  const reduceMotion = useReduceMotion();
  const animate = enabled && !reduceMotion;
  // Valores animados estables entre renders (useState: el compilador no deja leer refs al dibujar).
  const [float] = useState(() => new Animated.Value(0));
  const [blink] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!animate) return;
    const floating = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: FLOAT_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(float, {
          toValue: 0,
          duration: FLOAT_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    const blinking = Animated.loop(
      Animated.sequence([
        Animated.delay(BLINK_EVERY_MS),
        Animated.timing(blink, { toValue: 0.1, duration: 90, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 120, useNativeDriver: true }),
      ]),
    );
    floating.start();
    blinking.start();
    return () => {
      floating.stop();
      blinking.stop();
    };
  }, [animate, float, blink]);

  return { float, blink };
}
