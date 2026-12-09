import { isDiscountPct } from '@/features/orders/domain/discount';

import type { StockLot, StockLotOrigin } from '../domain/stockLot';

/** Fila tal como la devuelve la tabla `public.stock_lots` (solo lectura para la app). */
export type StockLotRow = {
  id: string;
  product_id: string;
  order_id: string | null;
  origen: StockLotOrigin;
  cantidad: number;
  restante: number;
  costo_centavos: number;
  descuento_pct: number | null;
  created_at: string;
};

export const STOCK_LOT_COLUMNS =
  'id, product_id, order_id, origen, cantidad, restante, costo_centavos, descuento_pct, created_at';

export function toStockLot(row: StockLotRow): StockLot {
  return {
    id: row.id,
    productId: row.product_id,
    orderId: row.order_id,
    origen: row.origen,
    cantidad: row.cantidad,
    restante: row.restante,
    costoCentavos: row.costo_centavos,
    descuentoPct: isDiscountPct(row.descuento_pct) ? row.descuento_pct : null,
    createdAt: row.created_at,
  };
}
