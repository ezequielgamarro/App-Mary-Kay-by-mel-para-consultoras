import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';
import { todayIso } from '@/core/date/dates';
import { supabaseOrderRepository } from '@/features/orders/data/supabaseOrderRepository';
import type { OrderRepository } from '@/features/orders/domain/orderRepository';

import { programas, type Programas } from '../domain/programs';

/**
 * Avance en Círculo Rosa, Consultora Estrella y Corte, calculado con el historial de pedidos.
 * Límite conocido: `list()` trae los 200 pedidos más recientes; alcanza para un año de Seminario
 * (unos pocos pedidos por mes), no para historiales mucho más largos.
 */
export function usePrograms(
  repository: Pick<OrderRepository, 'list'> = supabaseOrderRepository,
  today: () => string = todayIso,
) {
  const load = useCallback(async () => {
    const orders = await repository.list();
    if (!orders.ok) return orders;
    return { ok: true as const, data: programas(orders.data, today()) };
  }, [repository, today]);
  return useLoad<Programas>(load, 'programs');
}
