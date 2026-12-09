import { useState } from 'react';

import type { DiscountPct } from '@/features/orders/domain/discount';
import { useDescuentoPct } from '@/features/settings/application/useDescuento';

import { nearestDiscount } from '../domain/cost';

/**
 * «¿Con qué descuento lo compraste?»: arranca en el tramo más cercano al de Ajustes y la
 * consultora lo cambia al agregar productos. `defaultPct` reemplaza el de Ajustes (tests).
 */
export function usePurchaseDiscount(defaultPct?: number) {
  const storedPct = useDescuentoPct();
  const [chosen, setChosen] = useState<DiscountPct | null>(null);
  const descuento = chosen ?? nearestDiscount(defaultPct ?? storedPct);
  return { descuento, setDescuento: setChosen };
}
