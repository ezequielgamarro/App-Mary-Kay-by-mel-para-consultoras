import { useEffect, useState } from 'react';

/** El globito aparece un rato después de entrar a la pantalla… */
export const BUBBLE_DELAY_MS = 3_000;
/** …se queda unos segundos… */
export const BUBBLE_VISIBLE_MS = 6_000;
/** …y no vuelve a aparecer hasta que pasa este tiempo, aunque se cambie de pantalla. */
export const BUBBLE_GAP_MS = 3 * 60_000;
/** Cada cuánto se revisa si ya toca mostrarlo de nuevo. */
export const BUBBLE_CHECK_MS = 30_000;

// Compartido entre pantallas: al cambiar de pestaña no vuelve a saltar el globito.
let lastShownAt = Number.NEGATIVE_INFINITY;

/** Solo para pruebas: olvida cuándo se mostró el globito por última vez. */
export function resetBellaBubble() {
  lastShownAt = Number.NEGATIVE_INFINITY;
}

/** Muestra el globito cada tanto, nunca fijo: estar siempre en pantalla molesta. */
export function useOccasionalBubble(enabled: boolean): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      if (Date.now() - lastShownAt < BUBBLE_GAP_MS) return;
      lastShownAt = Date.now();
      setVisible(true);
      hideTimer = setTimeout(() => setVisible(false), BUBBLE_VISIBLE_MS);
    };
    const firstTimer = setTimeout(show, BUBBLE_DELAY_MS);
    const repeat = setInterval(show, BUBBLE_CHECK_MS);
    return () => {
      clearTimeout(firstTimer);
      clearInterval(repeat);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [enabled]);

  return enabled && visible;
}
