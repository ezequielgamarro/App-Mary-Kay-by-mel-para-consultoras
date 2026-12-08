import { lightColors, type ThemeColors } from './tokens/colors';

export type Theme = { colors: ThemeColors };

export const lightTheme: Theme = { colors: lightColors };

/** La app usa siempre el tema claro (blanco y rosa), aunque el teléfono esté en modo oscuro. */
export function useTheme(): Theme {
  return lightTheme;
}
