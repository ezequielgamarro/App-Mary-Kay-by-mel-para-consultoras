import type { ViewStyle } from 'react-native';

/**
 * Sombras suaves en tres niveles, tomadas de Nucleus UI (color #141414 con poca opacidad).
 * Se usan para despegar del fondo lo que flota: tarjetas del login, buscador, menús.
 */
export const elevation = {
  small: { boxShadow: '0px 0px 8px rgba(20, 20, 20, 0.08), 0px 0px 1px rgba(20, 20, 20, 0.04)' },
  medium: {
    boxShadow: '0px 1px 8px 2px rgba(20, 20, 20, 0.08), 0px 0px 1px rgba(20, 20, 20, 0.08)',
  },
  large: {
    boxShadow: '0px 1px 24px 8px rgba(20, 20, 20, 0.08), 0px 0px 1px rgba(20, 20, 20, 0.08)',
  },
} as const satisfies Record<string, ViewStyle>;
