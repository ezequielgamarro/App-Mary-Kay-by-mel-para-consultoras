import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';
import { todayIso } from '@/core/date/dates';

import { supabaseExpenseRepository } from '../data/supabaseExpenseRepository';
import { buildExpenseInput, type Expense, type ExpenseForm } from '../domain/expense';
import type { ExpenseRepository, RepoResult } from '../domain/expenseRepository';

export function useExpenseList(repository: ExpenseRepository = supabaseExpenseRepository) {
  const load = useCallback(() => repository.list(), [repository]);
  return useLoad<Expense[]>(load, 'expenses');
}

/** Un gasto por id; sin id (gasto nuevo) devuelve «no hay gasto». */
export function useExpense(
  id: string | undefined,
  repository: ExpenseRepository = supabaseExpenseRepository,
) {
  const load = useCallback(
    () =>
      id
        ? repository.get(id)
        : Promise.resolve<RepoResult<Expense | null>>({ ok: true, data: null }),
    [id, repository],
  );
  return useLoad<Expense | null>(load, id ? `expense:${id}` : undefined);
}

export type SaveExpenseResult =
  { ok: true; expense: Expense } | { ok: false; message: string; field?: keyof ExpenseForm };

export type ActionResult = { ok: true } | { ok: false; message: string };

/** Casos de uso de escritura: validan el formulario y delegan en el repositorio. */
export function useExpenseActions(
  repository: ExpenseRepository = supabaseExpenseRepository,
  today: () => string = todayIso,
) {
  /** Crea el gasto o, si se pasa `id`, lo actualiza. */
  const save = useCallback(
    async (form: ExpenseForm, id?: string): Promise<SaveExpenseResult> => {
      const built = buildExpenseInput(form, today());
      if (!built.ok) return { ok: false, message: built.message, field: built.field };
      const result = id
        ? await repository.update(id, built.input)
        : await repository.create(built.input);
      return result.ok
        ? { ok: true, expense: result.data }
        : { ok: false, message: result.message };
    },
    [repository, today],
  );

  const remove = useCallback(
    async (id: string): Promise<ActionResult> => {
      const result = await repository.remove(id);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  return { save, remove };
}
