import { useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';

/**
 * Acción de «Volver» para la barra superior: vuelve a la pantalla anterior o, si la pantalla
 * se abrió directo (enlace o aviso) y no hay historial, va a `fallback` (por defecto, Inicio).
 */
export function useGoBack(fallback: Href = '/'): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  }, [router, fallback]);
}
