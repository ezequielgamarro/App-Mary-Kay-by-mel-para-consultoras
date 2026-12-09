import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';

import { supabaseProductRepository } from '../data/supabaseProductRepository';
import type { ProductRepository, RepoResult } from '../domain/productRepository';
import type { StockCost, StockLot } from '../domain/stockLot';

/**
 * Los lotes con unidades de un producto, y las dos acciones sobre ellos: sumar unidades (lote
 * nuevo) y corregir el costo de un lote. Después de cada acción recarga los lotes.
 */
export function useStockLots(
  productId: string | undefined,
  repository: ProductRepository = supabaseProductRepository,
) {
  const load = useCallback(
    () =>
      productId
        ? repository.listLots(productId)
        : Promise.resolve<RepoResult<StockLot[]>>({ ok: true, data: [] }),
    [productId, repository],
  );
  const { state, retry, refresh } = useLoad<StockLot[]>(load);

  const addStock = useCallback(
    async (cantidad: number, cost: StockCost) => {
      if (!productId) return { ok: false, message: 'No encontramos el producto.' } as const;
      const result = await repository.addStock(productId, cantidad, cost);
      if (result.ok) refresh();
      return result;
    },
    [productId, repository, refresh],
  );

  const setLotCost = useCallback(
    async (lotId: string, cost: StockCost) => {
      const result = await repository.setLotCost(lotId, cost);
      if (result.ok) refresh();
      return result;
    },
    [repository, refresh],
  );

  return { state, retry, addStock, setLotCost };
}
