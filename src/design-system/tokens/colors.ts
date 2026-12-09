/**
 * Paleta de «Bella Gestión»: rosa. Fondo rosado muy suave para que las tarjetas blancas (con la
 * sombra media de Nucleus UI) se despeguen, rosa claro para accesos, y el rosa fuerte solo en lo que se toca (botones, pestaña activa).
 * El ciruela acompaña al rosa como segundo color (marca del login, etiquetas informativas).
 * Rojo, ámbar y verde quedan para estados: error, aviso y confirmación, cada uno con su fondo
 * suave para etiquetas y avisos. Escala de estados tomada de Nucleus UI. Se cambia aquí, en un
 * solo lugar.
 */
export const palette = {
  white: '#FFFFFF',
  blush: '#FCF1F6',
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
  blue700: '#1A5FB4',
  blue50: '#E3EEFB',
} as const;

/**
 * Degradado de la tarjeta principal (rosa a ciruela). Va con texto blanco: los dos extremos
 * pasan el contraste AA con blanco.
 */
export const heroGradient = `linear-gradient(135deg, ${palette.pink600} 0%, ${palette.plum700} 100%)`;

/** Tintes de los accesos del inicio: cada sección con su color, para que no sea todo igual. */
export const shortcutTints = {
  pink: { background: palette.pink100, icon: palette.pink600 },
  plum: { background: palette.plum50, icon: palette.plum700 },
  amber: { background: palette.amber50, icon: palette.amber800 },
  green: { background: palette.green50, icon: palette.green700 },
  blue: { background: palette.blue50, icon: palette.blue700 },
} as const;

export type ShortcutTint = keyof typeof shortcutTints;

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
  background: palette.blush,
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
