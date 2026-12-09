import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';
import { todayIso } from '@/core/date/dates';
import { supabaseSaleRepository } from '@/features/sales/data/supabaseSaleRepository';
import type { SaleRepository } from '@/features/sales/domain/saleRepository';

import { debtorsFromSales, type DebtorDetail } from '../domain/debtors';

/** Todas las clientas con saldo (pantalla «Por cobrar»), derivadas de las ventas. */
export function useDebtors(
  repository: SaleRepository = supabaseSaleRepository,
  today: () => string = todayIso,
) {
  const load = useCallback(async () => {
    const result = await repository.listWithBalance();
    if (!result.ok) return result;
    return { ok: true as const, data: debtorsFromSales(result.data, today()) };
  }, [repository, today]);
  return useLoad<DebtorDetail[]>(load, 'debtors');
}
