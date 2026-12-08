import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';

import { supabaseOrderRepository } from '../data/supabaseOrderRepository';
import { todayIso } from '@/core/date/dates';

import type { DiscountPct } from '../domain/discount';
import type { SuggestionLine } from '../domain/order';
import {
  buildOrderInput,
  buildPointsOrderInput,
  buildPointsInput,
  type OrderForm,
  type OrderRecord,
  type QuickOrderForm,
  type OrderRecordDetail,
} from '../domain/orderRecord';
import type { OrderRepository, RepoResult } from '../domain/orderRepository';

export function useOrderList(repository: OrderRepository = supabaseOrderRepository) {
  const load = useCallback(() => repository.list(), [repository]);
  return useLoad<OrderRecord[]>(load, 'orders');
}

export function useOrderDetail(
  id: string | undefined,
  repository: OrderRepository = supabaseOrderRepository,
) {
  const load = useCallback(
    () =>
      id
        ? repository.get(id)
        : Promise.resolve<RepoResult<OrderRecordDetail | null>>({ ok: true, data: null }),
    [id, repository],
  );
  return useLoad<OrderRecordDetail | null>(load, id ? `order:${id}` : undefined);
}

export type SaveOrderResult =
  { ok: true; orderId: string } | { ok: false; message: string; field?: keyof OrderForm };
export type SaveQuickOrderResult =
  | { ok: true; orderId: string }
  | { ok: false; message: string; field?: 'puntos' | 'fecha' | 'notas' };
export type SavePointsResult =
  { ok: true } | { ok: false; message: string; field?: 'puntos' | 'fecha' };
export type ActionResult = { ok: true } | { ok: false; message: string };

/** Casos de uso de escritura: validan con las reglas del dominio y delegan en el repositorio. */
export function useOrderActions(repository: OrderRepository = supabaseOrderRepository) {
  const save = useCallback(
    async (
      lines: SuggestionLine[],
      quantities: Record<string, string>,
      form: OrderForm,
    ): Promise<SaveOrderResult> => {
      const built = buildOrderInput(lines, quantities, form, todayIso());
      if (!built.ok) return built;
      const result = await repository.register(built.input);
      return result.ok ? { ok: true, orderId: result.data } : result;
    },
    [repository],
  );

  const saveQuick = useCallback(
    async (form: QuickOrderForm): Promise<SaveQuickOrderResult> => {
      const built = buildPointsOrderInput(form, todayIso());
      if (!built.ok) return built;
      const result = await repository.registerPointsOrder(built.input);
      return result.ok ? { ok: true, orderId: result.data } : result;
    },
    [repository],
  );

  const savePoints = useCallback(
    async (
      id: string,
      puntos: string,
      fecha: string,
      descuentoPct: DiscountPct | null = null,
    ): Promise<SavePointsResult> => {
      const built = buildPointsInput(puntos, fecha, todayIso());
      if (!built.ok) return built;
      const result = await repository.setPoints(id, { ...built.input, descuentoPct });
      return result.ok ? { ok: true } : result;
    },
    [repository],
  );

  const receive = useCallback(
    async (id: string): Promise<ActionResult> => {
      const result = await repository.receive(id);
      return result.ok ? { ok: true } : result;
    },
    [repository],
  );

  const cancel = useCallback(
    async (id: string): Promise<ActionResult> => {
      const result = await repository.cancel(id);
      return result.ok ? { ok: true } : result;
    },
    [repository],
  );

  const remove = useCallback(
    async (id: string): Promise<ActionResult> => {
      const result = await repository.remove(id);
      return result.ok ? { ok: true } : result;
    },
    [repository],
  );

  return { save, saveQuick, savePoints, receive, cancel, remove };
}
