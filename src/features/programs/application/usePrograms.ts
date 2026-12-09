import { useCallback, useState } from 'react';

import { useLoad } from '@/core/data/useLoad';
import { todayIso } from '@/core/date/dates';
import { supabaseOrderRepository } from '@/features/orders/data/supabaseOrderRepository';
import type { OrderRepository } from '@/features/orders/domain/orderRepository';

import { supabaseCirculoRepository } from '../data/supabaseCirculoRepository';
import type { CirculoBaseRepository } from '../domain/circuloRepository';
import { programas, type Programas } from '../domain/programs';

/**
 * Avance en Círculo Rosa, Consultora Estrella y Corte, calculado con el historial de pedidos.
 * Límite conocido: `list()` trae los 200 pedidos más recientes; alcanza para un año de Seminario
 * (unos pocos pedidos por mes), no para historiales mucho más largos.
 */
export function usePrograms(
  repository: Pick<OrderRepository, 'list'> = supabaseOrderRepository,
  today: () => string = todayIso,
  circuloRepository: Pick<CirculoBaseRepository, 'get'> = supabaseCirculoRepository,
) {
  const load = useCallback(async () => {
    const [orders, base] = await Promise.all([repository.list(), circuloRepository.get()]);
    if (!orders.ok) return orders;
    if (!base.ok) return base;
    return { ok: true as const, data: programas(orders.data, today(), base.data) };
  }, [repository, today, circuloRepository]);
  return useLoad<Programas>(load, 'programs');
}

const MES_MAXIMO = 120;

/**
 * Corregir «en qué mes del Círculo Rosa voy». `save(null)` vuelve a contar solo con los pedidos.
 * Devuelve un mensaje de error para mostrar, o null si salió bien (y entonces llama a `onSaved`).
 */
export function useCirculoRosaEdit(
  onSaved: () => void,
  repository: Pick<CirculoBaseRepository, 'set'> = supabaseCirculoRepository,
) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(
    async (mes: number | null): Promise<boolean> => {
      if (mes !== null && (!Number.isInteger(mes) || mes < 1 || mes > MES_MAXIMO)) {
        setError(`Elegí un mes entre 1 y ${MES_MAXIMO}.`);
        return false;
      }
      setBusy(true);
      setError(null);
      const result = await repository.set(mes);
      setBusy(false);
      if (!result.ok) {
        setError(result.message);
        return false;
      }
      onSaved();
      return true;
    },
    [repository, onSaved],
  );

  return { save, busy, error };
}
