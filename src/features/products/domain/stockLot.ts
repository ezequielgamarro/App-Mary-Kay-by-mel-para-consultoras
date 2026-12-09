import { formatArs } from '@/core/money/formatArs';
import { discountLabel, type DiscountPct } from '@/features/orders/domain/discount';

export type StockLotOrigin = 'inicial' | 'manual' | 'pedido' | 'ajuste';

/** Un lote de un producto: unidades compradas juntas, con el mismo costo y descuento. */
export type StockLot = {
  id: string;
  productId: string;
  orderId: string | null;
  origen: StockLotOrigin;
  /** Unidades con las que nació el lote. */
  cantidad: number;
  /** Unidades que todavía quedan. */
  restante: number;
  /** Costo por unidad en centavos. */
  costoCentavos: number;
  /** Descuento con el que se compró; null si no quedó anotado. */
  descuentoPct: DiscountPct | null;
  createdAt: string;
};

/** Cómo se paga el costo de las unidades que se suman o de un lote que se corrige. */
export type StockCost = { descuentoPct: DiscountPct } | { costoCentavos: number };

function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

/** De dónde vino el lote, en palabras de la consultora. */
export function lotOriginLabel(lot: Pick<StockLot, 'origen' | 'createdAt'>): string {
  switch (lot.origen) {
    case 'pedido': {
      const date = shortDate(lot.createdAt);
      return date ? `Del pedido del ${date}` : 'Del pedido';
    }
    case 'manual':
      return 'Cargado a mano';
    case 'inicial':
      return 'Lo que ya tenías';
    case 'ajuste':
      return 'Ajuste';
  }
}

/** «3 u. · $ 24.500 c/u · 35 %» (o «sin descuento anotado»). */
export function lotSummary(lot: Pick<StockLot, 'restante' | 'costoCentavos' | 'descuentoPct'>) {
  const descuento =
    lot.descuentoPct === null ? 'sin descuento anotado' : discountLabel(lot.descuentoPct);
  return `${lot.restante} u. · ${formatArs(lot.costoCentavos)} c/u · ${descuento}`;
}
