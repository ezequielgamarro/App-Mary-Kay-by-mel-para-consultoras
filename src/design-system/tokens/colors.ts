/**
 * Paleta de «Bella Gestión»: blanco con rosa. Fondo y superficies blancas, rosa claro para
 * tarjetas y accesos, y el rosa fuerte solo en lo que se toca (botones, pestaña activa).
 * El ciruela acompaña al rosa como segundo color (marca del login, etiquetas informativas).
 * Rojo, ámbar y verde quedan para estados: error, aviso y confirmación, cada uno con su fondo
 * suave para etiquetas y avisos. Escala de estados tomada de Nucleus UI. Se cambia aquí, en un
 * solo lugar.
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
  plum700: '#6A1B7A',
  plum50: '#F5E9F7',
  plum900: '#3F0D4A',
  red700: '#B3261E',
  red50: '#FDE8E7',
  amber800: '#8A5300',
  amber50: '#FFF1D6',
  green700: '#1B6B3A',
  green50: '#E4F4E9',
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
  secondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  error: string;
  errorContainer: string;
  warning: string;
  warningContainer: string;
  success: string;
  successContainer: string;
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
  secondary: palette.plum700,
  secondaryContainer: palette.plum50,
  onSecondaryContainer: palette.plum900,
  error: palette.red700,
  errorContainer: palette.red50,
  warning: palette.amber800,
  warningContainer: palette.amber50,
  success: palette.green700,
  successContainer: palette.green50,
};
