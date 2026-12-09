import { useCallback } from 'react';

import type { RepoResult } from '@/core/data/repoResult';
import { supabaseSaleRepository } from '@/features/sales/data/supabaseSaleRepository';
import type { Sale, SaleDetail } from '@/features/sales/domain/sale';
import type { SaleRepository } from '@/features/sales/domain/saleRepository';

/** Trae productos y cobros de las ventas activas con saldo (en paralelo). */
export async function fetchOwedSaleDetails(
  sales: Pick<SaleRepository, 'get'>,
  list: Sale[],
): Promise<RepoResult<SaleDetail[]>> {
  const owed = list.filter((sale) => sale.estado === 'activa' && sale.saldoCentavos > 0);
  const results = await Promise.all(owed.map((sale) => sales.get(sale.id)));
  const details: SaleDetail[] = [];
  for (const result of results) {
    if (!result.ok) return result;
    if (result.data) details.push(result.data);
  }
  return { ok: true, data: details };
}

/** Para compartir la cuenta: arma el detalle completo de lo que la clienta debe. */
export function useOwedSaleDetails(
  repository: Pick<SaleRepository, 'get'> = supabaseSaleRepository,
) {
  return useCallback((list: Sale[]) => fetchOwedSaleDetails(repository, list), [repository]);
}
