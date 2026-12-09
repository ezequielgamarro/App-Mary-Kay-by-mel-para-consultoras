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

/**
 * Tramos de descuento de «Armar pedido» según el total a precio de catálogo (Orden de Compra
 * dic 2026). Ordenados de menor a mayor: cada tramo vale desde `desdeCentavos` (inclusive).
 */
export const ORDER_DISCOUNT_TIERS: readonly { desdeCentavos: number; pct: DiscountPct }[] = [
  { desdeCentavos: 0, pct: 0 },
  { desdeCentavos: 21_500_000, pct: 35 },
  { desdeCentavos: 37_000_000, pct: 40 },
  { desdeCentavos: 76_000_000, pct: 45 },
];

/** El descuento que le corresponde a un pedido por su total a precio de catálogo. */
export function discountForOrderTotal(publicoCentavos: number): DiscountPct {
  let pct: DiscountPct = 0;
  for (const tier of ORDER_DISCOUNT_TIERS) {
    if (publicoCentavos >= tier.desdeCentavos) pct = tier.pct;
  }
  return pct;
}

/** El próximo tramo y cuánto falta para llegar; `null` si ya está en el más alto. */
export function nextDiscountTier(
  publicoCentavos: number,
): { pct: DiscountPct; faltaCentavos: number } | null {
  const next = ORDER_DISCOUNT_TIERS.find((tier) => publicoCentavos < tier.desdeCentavos);
  return next ? { pct: next.pct, faltaCentavos: next.desdeCentavos - publicoCentavos } : null;
}
