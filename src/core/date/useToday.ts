import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { todayIso } from './dates';

const DAY_MS = 86_400_000;
/** Argentina es siempre UTC-3: la medianoche de acá son las 03:00 UTC. */
const ARGENTINA_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Milisegundos que faltan para la próxima medianoche de Argentina (más un segundo de margen). */
export function msUntilNextMidnight(now: Date = new Date()): number {
  const local = now.getTime() - ARGENTINA_OFFSET_MS;
  return DAY_MS - (((local % DAY_MS) + DAY_MS) % DAY_MS) + 1000;
}

/**
 * La fecha de hoy (AAAA-MM-DD, Argentina) que cambia sola a la medianoche y al volver a la app
 * después de tenerla en segundo plano: así una pantalla abierta de noche no sigue mostrando ayer.
 */
export function useToday(): string {
  const [today, setToday] = useState(() => todayIso());

  useEffect(() => {
    const timer = setTimeout(() => setToday(todayIso()), msUntilNextMidnight());
    return () => clearTimeout(timer);
  }, [today]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') setToday(todayIso());
    });
    return () => subscription.remove();
  }, []);

  return today;
}
