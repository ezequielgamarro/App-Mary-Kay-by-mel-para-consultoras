import type { SaleItem } from '@/features/sales/domain/sale';

type ItemPrices = Pick<SaleItem, 'precioCentavos' | 'precioListaCentavos'>;

/** Precio de lista por unidad: el guardado al vender o, en ventas viejas, lo cobrado. */
export function listPriceCentavos(item: ItemPrices): number {
  return item.precioListaCentavos ?? item.precioCentavos;
}

/** Hubo descuento si se cobró distinto del precio de lista. */
export function hasDiscount(item: ItemPrices): boolean {
  return listPriceCentavos(item) !== item.precioCentavos;
}
