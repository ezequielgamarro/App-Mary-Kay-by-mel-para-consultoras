import type { Product, ProductInput } from '../domain/product';

/** Fila tal como la devuelve la tabla `public.products`. */
export type ProductRow = {
  id: string;
  nombre: string;
  codigo: string | null;
  costo_centavos: number;
  precio_centavos: number;
  stock: number;
  /** Lo mantiene la base (suma de restante × costo de los lotes). */
  valor_costo_centavos: number;
  stock_minimo: number;
  imagen_path: string | null;
  catalogo_sku: string | null;
  /** Ficha del catálogo unida por `catalogo_sku` (null si es un producto cargado a mano). */
  catalogo: { imagen_url: string | null; categoria: string } | null;
  created_at: string;
  updated_at: string;
};

export const PRODUCT_COLUMNS =
  'id, nombre, codigo, costo_centavos, precio_centavos, stock, valor_costo_centavos, stock_minimo, imagen_path, catalogo_sku, catalogo:catalog_products(imagen_url, categoria), created_at, updated_at';

export function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    nombre: row.nombre,
    codigo: row.codigo,
    costoCentavos: row.costo_centavos,
    precioCentavos: row.precio_centavos,
    stock: row.stock,
    valorCostoCentavos: row.valor_costo_centavos,
    stockMinimo: row.stock_minimo,
    imagenPath: row.imagen_path,
    catalogoSku: row.catalogo_sku,
    imagenUrl: row.catalogo?.imagen_url ?? null,
    categoria: row.catalogo?.categoria ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Columnas que la consultora puede modificar (`user_id` lo pone la base). El vínculo con el
 * catálogo no está: se fija al crear (ver `toInsertRow`).
 */
export function toWritableRow(input: ProductInput) {
  return {
    nombre: input.nombre,
    codigo: input.codigo,
    costo_centavos: input.costoCentavos,
    precio_centavos: input.precioCentavos,
    stock: input.stock,
    stock_minimo: input.stockMinimo,
    imagen_path: input.imagenPath,
  };
}

/** Fila para un alta: lo modificable más el vínculo con el catálogo. */
export function toInsertRow(input: ProductInput) {
  return { ...toWritableRow(input), catalogo_sku: input.catalogoSku ?? null };
}
