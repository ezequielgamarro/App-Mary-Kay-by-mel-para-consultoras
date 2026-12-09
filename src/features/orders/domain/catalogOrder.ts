import { costoConDescuento } from '@/features/products/domain/cost';
import type { CatalogProduct } from '@/features/products/domain/catalog';

/** Tope de unidades de un mismo producto en un pedido. */
export const MAX_CATALOG_QUANTITY = 10_000;

/** Carrito del pedido: SKU del catálogo → cantidad (siempre mayor a 0). */
export type CatalogCart = ReadonlyMap<string, number>;

export type CatalogOrderLine = { item: CatalogProduct; cantidad: number };

export type CatalogOrderTotals = {
  unidades: number;
  /** Puntos del pedido: Σ cantidad × puntos del catálogo (sin puntos cuenta 0). */
  puntos: number;
  /** Σ precio al público × cantidad. */
  publicoCentavos: number;
  /** Lo que se paga con el descuento del pedido (se redondea por unidad, igual que la base). */
  pagasCentavos: number;
  /** Ganancia estimada si se vende todo: público − pagás. */
  gananciaCentavos: number;
};

/** Calcula todo el pedido de una: es lo que se muestra en el pie mientras se eligen productos. */
export function catalogOrderTotals(
  lines: readonly CatalogOrderLine[],
  descuentoPct: number,
): CatalogOrderTotals {
  let unidades = 0;
  let puntos = 0;
  let publicoCentavos = 0;
  let pagasCentavos = 0;
  for (const { item, cantidad } of lines) {
    unidades += cantidad;
    puntos += cantidad * (item.puntos ?? 0);
    publicoCentavos += cantidad * item.precioCentavos;
    pagasCentavos += cantidad * costoConDescuento(item.precioCentavos, descuentoPct);
  }
  return {
    unidades,
    puntos,
    publicoCentavos,
    pagasCentavos,
    gananciaCentavos: publicoCentavos - pagasCentavos,
  };
}

/** Pone la cantidad de un producto: 0 (o menos) lo saca; se corta en el tope. Devuelve otro carrito. */
export function setCartQuantity(cart: CatalogCart, sku: string, cantidad: number): CatalogCart {
  const next = new Map(cart);
  const clean = Number.isFinite(cantidad)
    ? Math.min(MAX_CATALOG_QUANTITY, Math.floor(cantidad))
    : 0;
  if (clean <= 0) next.delete(sku);
  else next.set(sku, clean);
  return next;
}

/** Suma (o resta, con delta negativo) unidades de un producto. */
export function addToCart(cart: CatalogCart, sku: string, delta: number): CatalogCart {
  return setCartQuantity(cart, sku, (cart.get(sku) ?? 0) + delta);
}

/** Renglones del carrito en el orden del catálogo; los SKU que ya no están en el catálogo se ignoran. */
export function cartLines(
  cart: CatalogCart,
  catalog: readonly CatalogProduct[],
): CatalogOrderLine[] {
  const lines: CatalogOrderLine[] = [];
  for (const item of catalog) {
    const cantidad = cart.get(item.sku);
    if (cantidad) lines.push({ item, cantidad });
  }
  return lines;
}
