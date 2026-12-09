import { isCatalogCategory, type CatalogProduct } from '../domain/catalog';

/** Fila tal como la devuelve la tabla `public.catalog_products`. */
export type CatalogRow = {
  sku: string;
  nombre: string;
  tono: string | null;
  categoria: string;
  precio_centavos: number;
  puntos: number | null;
  imagen_url: string | null;
  es_set: boolean;
  nuevo: boolean;
};

export const CATALOG_COLUMNS =
  'sku, nombre, tono, categoria, precio_centavos, puntos, imagen_url, es_set, nuevo';

/** Convierte una fila; si la categoría no es una de las conocidas, la fila se descarta (null). */
export function toCatalogProduct(row: CatalogRow): CatalogProduct | null {
  if (!isCatalogCategory(row.categoria)) return null;
  return {
    sku: row.sku,
    nombre: row.nombre,
    tono: row.tono,
    categoria: row.categoria,
    precioCentavos: row.precio_centavos,
    puntos: row.puntos,
    imagenUrl: row.imagen_url,
    esSet: row.es_set,
    nuevo: row.nuevo,
  };
}
