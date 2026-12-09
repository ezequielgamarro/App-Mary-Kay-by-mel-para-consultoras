/**
 * Descuento con que la empresa liquidó un pedido. La consultora lo elige al anotar el pedido:
 * es el tramo que le mostró la página (0 = sin descuento).
 */
export const DISCOUNT_OPTIONS = [0, 25, 35, 40, 45] as const;

export type DiscountPct = (typeof DISCOUNT_OPTIONS)[number];

export function isDiscountPct(value: unknown): value is DiscountPct {
  return DISCOUNT_OPTIONS.includes(value as DiscountPct);
}

/** «35 %» o «Sin descuento». */
export function discountLabel(pct: DiscountPct): string {
  return pct === 0 ? 'Sin descuento' : `${pct} %`;
}

/** El tramo válido más cercano a un porcentaje cualquiera (en un empate gana el menor). */
export function nearestDiscountPct(value: number): DiscountPct {
  return DISCOUNT_OPTIONS.reduce((best, option) =>
    Math.abs(option - value) < Math.abs(best - value) ? option : best,
  );
}
