import { useCallback, useMemo, useState } from 'react';

import { useLoad } from '@/core/data/useLoad';

import { supabaseCatalogRepository } from '../data/supabaseCatalogRepository';
import { supabaseProductRepository } from '../data/supabaseProductRepository';
import { catalogProductName, indexByCatalogSku, type CatalogProduct } from '../domain/catalog';
import type { CatalogRepository } from '../domain/catalogRepository';
import { costoConDescuento } from '../domain/cost';
import { MAX_STOCK, type Product } from '../domain/product';
import type { ProductRepository, RepoResult } from '../domain/productRepository';
import { usePurchaseDiscount } from './usePurchaseDiscount';

/** El aviso de stock bajo arranca en 1: avisa cuando queda la última unidad. */
export const CATALOG_STOCK_MINIMO = 1;

/** Verdadero solo si `a` se guardó estrictamente después que `b` (fechas inválidas: falso). */
function isNewer(a: Pick<Product, 'updatedAt'>, b: Pick<Product, 'updatedAt'>): boolean {
  return Date.parse(a.updatedAt) > Date.parse(b.updatedAt);
}

export function useCatalogList(repository: CatalogRepository = supabaseCatalogRepository) {
  const load = useCallback(() => repository.list(), [repository]);
  return useLoad<CatalogProduct[]>(load, 'catalog');
}

export type CatalogStockDeps = {
  repository?: ProductRepository;
  /** Reemplaza el descuento de Ajustes como punto de partida del selector (tests). */
  descuentoPct?: number;
};

/**
 * «Lo tengo» y − / + desde el catálogo. Parte de los productos ya cargados y guarda cada cambio
 * al momento; lo guardado se refleja enseguida aunque la lista todavía no se recargó.
 * «Lo tengo» y + suman con el descuento elegido: cada lote conserva el costo con que se compró.
 */
export function useCatalogStock(products: Product[], deps: CatalogStockDeps = {}) {
  const repository = deps.repository ?? supabaseProductRepository;
  const { descuento, setDescuento } = usePurchaseDiscount(deps.descuentoPct);
  const [saved, setSaved] = useState<Record<string, Product>>({});
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);

  // Lo guardado acá se ve al instante, pero si la lista recargada trae algo más nuevo (por ejemplo,
  // un cambio desde otro teléfono), gana la lista.
  const owned = useMemo(() => {
    const index = indexByCatalogSku(products);
    for (const [sku, product] of Object.entries(saved)) {
      const listed = index.get(sku);
      if (!listed || !isNewer(listed, product)) index.set(sku, product);
    }
    return index;
  }, [products, saved]);

  const track = useCallback(async (sku: string, action: () => Promise<RepoResult<Product>>) => {
    setBusy((current) => new Set(current).add(sku));
    setMessage(null);
    try {
      const result = await action();
      if (result.ok) setSaved((current) => ({ ...current, [sku]: result.data }));
      else setMessage(result.message);
      return result.ok;
    } finally {
      setBusy((current) => {
        const next = new Set(current);
        next.delete(sku);
        return next;
      });
    }
  }, []);

  /** Suma unidades en un lote nuevo con el descuento elegido y trae el producto ya actualizado. */
  const addUnits = useCallback(
    async (productId: string, cantidad: number): Promise<RepoResult<Product>> => {
      const added = await repository.addStock(productId, cantidad, { descuentoPct: descuento });
      if (!added.ok) return added;
      const fresh = await repository.get(productId);
      if (!fresh.ok) return fresh;
      if (fresh.data === null) return { ok: false, message: 'No encontramos el producto.' };
      return { ok: true, data: fresh.data };
    },
    [repository, descuento],
  );

  /**
   * Crea el producto propio (sin unidades, con el precio al público y el costo con el descuento
   * elegido) y le suma 1 en un lote con ese descuento.
   */
  const add = useCallback(
    (item: CatalogProduct) =>
      track(item.sku, async () => {
        const created = await repository.create({
          nombre: catalogProductName(item),
          codigo: null,
          costoCentavos: costoConDescuento(item.precioCentavos, descuento),
          precioCentavos: item.precioCentavos,
          stock: 0,
          stockMinimo: CATALOG_STOCK_MINIMO,
          imagenPath: null,
          catalogoSku: item.sku,
        });
        if (!created.ok) return created;
        const filled = await addUnits(created.data.id, 1);
        // Si no se pudo sumar, el producto ya existe (sin unidades): se muestra y se avisa.
        if (!filled.ok) setSaved((current) => ({ ...current, [item.sku]: created.data }));
        return filled;
      }),
    [repository, descuento, track, addUnits],
  );

  /** Suma (lote nuevo con el descuento elegido) o resta unidades; nunca baja de 0. */
  const change = useCallback(
    (sku: string, delta: number) => {
      const product = owned.get(sku);
      if (!product || busy.has(sku)) return Promise.resolve(false);
      const next = Math.min(MAX_STOCK, Math.max(0, product.stock + delta));
      if (next === product.stock) return Promise.resolve(true);
      if (next > product.stock) return track(sku, () => addUnits(product.id, next - product.stock));
      return track(sku, () => repository.setStock(product.id, next));
    },
    [owned, busy, repository, track, addUnits],
  );

  return { owned, busy, message, add, change, descuento, setDescuento };
}
