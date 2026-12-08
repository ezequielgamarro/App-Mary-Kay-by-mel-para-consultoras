import type { TextStyle } from 'react-native';

/**
 * Tipografía de la app, en dos voces (ambas de Google Fonts, licencia OFL):
 *   * Nunito, redondeada y gruesa, para lo que tiene que llamar la atención: títulos, cifras
 *     grandes y botones.
 *   * Plus Jakarta Sans para leer: textos, etiquetas y campos.
 * En Android una fuente propia no sintetiza pesos con `fontWeight`: cada peso es su propia familia.
 * Los tamaños siguen la escala de Material 3 y respetan el tamaño de letra del teléfono.
 */
export const fontFamilies = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  displayBold: 'Nunito_700Bold',
  displayHeavy: 'Nunito_800ExtraBold',
} as const;

export type TextVariant =
  'display' | 'headline' | 'title' | 'body' | 'bodyStrong' | 'label' | 'numeric' | 'button';

export const textVariants: Record<TextVariant, TextStyle> = {
  display: {
    fontFamily: fontFamilies.displayHeavy,
    fontSize: 34,
    lineHeight: 42,
    letterSpacing: -0.3,
  },
  headline: {
    fontFamily: fontFamilies.displayHeavy,
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -0.2,
  },
  title: { fontFamily: fontFamilies.displayBold, fontSize: 19, lineHeight: 26 },
  body: { fontFamily: fontFamilies.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fontFamilies.semibold, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fontFamilies.medium, fontSize: 13, lineHeight: 18, letterSpacing: 0.3 },
  numeric: {
    fontFamily: fontFamilies.displayHeavy,
    fontSize: 36,
    lineHeight: 44,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  button: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.2,
  },
};
