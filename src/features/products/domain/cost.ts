import { centsToInput, parseArs } from '@/core/money/parseArs';
import { DISCOUNT_OPTIONS, type DiscountPct } from '@/features/orders/domain/discount';

import type { ProductFields, ProductForm } from './product';

/** Costo de un producto a partir del precio al público y el descuento: 35.000 con 30 % → 24.500. */
export function costoConDescuento(precioCentavos: number, descuentoPct: number): number {
  return Math.round((precioCentavos * (100 - descuentoPct)) / 100);
}

/**
 * Si el costo quedó vacío y el precio es válido, completa el costo con el descuento. Así la
 * consultora no tiene que saberlo; si lo escribe, se respeta lo que puso.
 */
export function withDefaultCosto(form: ProductForm, descuentoPct: number): ProductForm {
  if (form.costoCentavos.trim() !== '') return form;
  const precio = parseArs(form.precioCentavos);
  if (precio === null || precio === 0) return form;
  return { ...form, costoCentavos: centsToInput(costoConDescuento(precio, descuentoPct)) };
}

/** Lo mismo para filas importadas de Excel: costo 0 o vacío se calcula desde el precio. */
export function fieldsWithDefaultCosto(fields: ProductFields, descuentoPct: number): ProductFields {
  if (fields.costoCentavos !== 0 || fields.precioCentavos === 0) return fields;
  return { ...fields, costoCentavos: costoConDescuento(fields.precioCentavos, descuentoPct) };
}

/**
 * El tramo de descuento de la empresa más cercano a un porcentaje cualquiera (el de Ajustes puede
 * no ser uno de los tramos). Si hay empate, el menor: así el costo calculado no se subestima.
 */
export function nearestDiscount(pct: number): DiscountPct {
  return DISCOUNT_OPTIONS.reduce((best, option) =>
    Math.abs(option - pct) < Math.abs(best - pct) ? option : best,
  );
}
