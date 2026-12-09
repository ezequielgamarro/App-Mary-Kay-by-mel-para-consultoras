import { useCallback, useMemo, useState } from 'react';

import { useLoad } from '@/core/data/useLoad';
import { useDescuentoPct } from '@/features/settings/application/useDescuento';

import { supabaseCatalogRepository } from '../data/supabaseCatalogRepository';
import { supabaseProductRepository } from '../data/supabaseProductRepository';
import { catalogProductName, indexByCatalogSku, type CatalogProduct } from '../domain/catalog';
import type { CatalogRepository } from '../domain/catalogRepository';
import { costoConDescuento } from '../domain/cost';
import { MAX_STOCK, type Product } from '../domain/product';
import type { ProductRepository } from '../domain/productRepository';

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
  /** Reemplaza el descuento de Ajustes (tests). */
  descuentoPct?: number;
};

/**
 * «Lo tengo» y − / + desde el catálogo. Parte de los productos ya cargados y guarda cada cambio
 * al momento; lo guardado se refleja enseguida aunque la lista todavía no se recargó.
 */
export function useCatalogStock(products: Product[], deps: CatalogStockDeps = {}) {
  const repository = deps.repository ?? supabaseProductRepository;
  const storedPct = useDescuentoPct();
  const pct = deps.descuentoPct ?? storedPct;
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

  const track = useCallback(
    async (sku: string, action: () => ReturnType<ProductRepository['setStock']>) => {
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
    },
    [],
  );

  /** Crea el producto propio con 1 unidad, el precio al público y el costo con su descuento. */
  const add = useCallback(
    (item: CatalogProduct) =>
      track(item.sku, () =>
        repository.create({
          nombre: catalogProductName(item),
          codigo: null,
          costoCentavos: costoConDescuento(item.precioCentavos, pct),
          precioCentavos: item.precioCentavos,
          stock: 1,
          stockMinimo: CATALOG_STOCK_MINIMO,
          imagenPath: null,
          catalogoSku: item.sku,
        }),
      ),
    [repository, pct, track],
  );

  /** Suma o resta unidades; nunca baja de 0 (el producto queda, «sin stock»). */
  const change = useCallback(
    (sku: string, delta: number) => {
      const product = owned.get(sku);
      if (!product || busy.has(sku)) return Promise.resolve(false);
      const next = Math.min(MAX_STOCK, Math.max(0, product.stock + delta));
      if (next === product.stock) return Promise.resolve(true);
      return track(sku, () => repository.setStock(product.id, next));
    },
    [owned, busy, repository, track],
  );

  return { owned, busy, message, add, change, descuentoPct: pct };
}
