import { Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';

/**
 * Carga las fuentes de la app. Devuelve true cuando están listas o si fallaron
 * (en ese caso se sigue con la fuente del sistema en lugar de dejar la app en blanco).
 */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });
  if (error) console.warn('[fuentes] no se pudieron cargar; se usa la del sistema', error);
  return loaded || !!error;
}
