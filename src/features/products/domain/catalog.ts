import { normalizeSearch } from '@/core/text/normalizeSearch';

/** Un producto del catálogo oficial de Mary Kay Argentina (solo lectura). */
export type CatalogProduct = {
  sku: string;
  nombre: string;
  /** Tono o variante (maquillaje, tipo de piel); null si el producto no tiene. */
  tono: string | null;
  categoria: CatalogCategory;
  /** Precio sugerido de venta al público, en centavos. */
  precioCentavos: number;
  /** Puntos que suma cada unidad en un pedido a la empresa; null si la página no los mostró. */
  puntos: number | null;
  imagenUrl: string | null;
  esSet: boolean;
  nuevo: boolean;
};

export const CATALOG_CATEGORIES = [
  'Maquillaje',
  'Cuidado de la Piel',
  'Cuidado del Cuerpo',
  'Fragancias',
] as const;

export type CatalogCategory = (typeof CATALOG_CATEGORIES)[number];

export function isCatalogCategory(value: string): value is CatalogCategory {
  return (CATALOG_CATEGORIES as readonly string[]).includes(value);
}

/** Largo máximo del nombre de un producto propio (lo fija la tabla `products`). */
const MAX_PRODUCT_NAME = 120;

/** «Base Mate TimeWise 3D – Medium 9»: el nombre con el que queda el producto de la consultora. */
export function catalogProductName(item: Pick<CatalogProduct, 'nombre' | 'tono'>): string {
  const full = item.tono ? `${item.nombre} – ${item.tono}` : item.nombre;
  return full.length <= MAX_PRODUCT_NAME ? full : `${full.slice(0, MAX_PRODUCT_NAME - 1)}…`;
}

export type CatalogFilter = {
  query: string;
  /** null = todas las categorías. */
  categoria: CatalogCategory | null;
  /** Solo los que ya tiene la consultora (SKUs vinculados a sus productos). */
  soloMios: boolean;
};

/** Filtra por texto (nombre, tono o SKU, sin tildes ni mayúsculas), categoría y «los que tengo». */
export function filterCatalog(
  items: CatalogProduct[],
  filter: CatalogFilter,
  ownedSkus: ReadonlySet<string>,
): CatalogProduct[] {
  const needle = normalizeSearch(filter.query);
  return items.filter((item) => {
    if (filter.categoria && item.categoria !== filter.categoria) return false;
    if (filter.soloMios && !ownedSkus.has(item.sku)) return false;
    if (!needle) return true;
    return (
      normalizeSearch(item.nombre).includes(needle) ||
      (item.tono !== null && normalizeSearch(item.tono).includes(needle)) ||
      item.sku.includes(needle)
    );
  });
}

/** Productos de la consultora indexados por SKU del catálogo (solo los vinculados). */
export function indexByCatalogSku<T extends { catalogoSku?: string | null }>(
  products: T[],
): Map<string, T> {
  const index = new Map<string, T>();
  for (const product of products) {
    if (product.catalogoSku) index.set(product.catalogoSku, product);
  }
  return index;
}
