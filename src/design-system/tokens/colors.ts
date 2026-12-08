/**
 * Paleta de «Bella Gestión»: blanco con rosa. Fondo y superficies blancas, rosa claro para
 * tarjetas y accesos, y el rosa fuerte solo en lo que se toca (botones, pestaña activa).
 * Rojo y verde quedan únicamente para errores y confirmaciones. Se cambia aquí, en un solo lugar.
 */
export const palette = {
  white: '#FFFFFF',
  pink600: '#C2185B',
  pink100: '#FFE3EE',
  pink50: '#FFF0F5',
  pink200: '#F6D3E1',
  rose900: '#5C0F33',
  ink900: '#2B1B23',
  ink700: '#6B4F5C',
  ink400: '#9C7D8A',
  red700: '#B3261E',
  green700: '#1B6B3A',
} as const;

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceVariant: string;
  outline: string;
  outlineVariant: string;
  onSurface: string;
  onSurfaceVariant: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  error: string;
  success: string;
};

export const lightColors: ThemeColors = {
  background: palette.white,
  surface: palette.white,
  surfaceVariant: palette.pink50,
  outline: palette.ink400,
  outlineVariant: palette.pink200,
  onSurface: palette.ink900,
  onSurfaceVariant: palette.ink700,
  primary: palette.pink600,
  onPrimary: palette.white,
  primaryContainer: palette.pink100,
  onPrimaryContainer: palette.rose900,
  error: palette.red700,
  success: palette.green700,
};
