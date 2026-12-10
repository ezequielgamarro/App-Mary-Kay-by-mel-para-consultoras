import { useRef, type ComponentRef } from 'react';
import { AccessibilityInfo, type View } from 'react-native';

/** Espera a que el contador se dibuje antes de llevarle el foco (TalkBack lo ignora si es inmediato). */
const FOCUS_DELAY_MS = 150;

/**
 * Al tocar «Lo tengo» el botón desaparece y aparece el contador: el foco del lector de pantalla
 * pasa al contador en vez de perderse. `focusNext()` se llama al tocar y `countRef` va en el contador.
 */
export function useFocusCounter() {
  const pending = useRef(false);
  const countRef = (node: ComponentRef<typeof View> | null) => {
    if (!node || !pending.current) return;
    pending.current = false;
    setTimeout(() => AccessibilityInfo.sendAccessibilityEvent(node, 'focus'), FOCUS_DELAY_MS);
  };
  return {
    countRef,
    focusNext: () => {
      pending.current = true;
    },
  };
}
