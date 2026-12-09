import { isDiscountPct } from '../domain/discount';
import type {
  CatalogOrderInput,
  OrderInput,
  OrderRecord,
  OrderRecordDetail,
  OrderRecordItem,
  OrderStatus,
  PointsOrderInput,
} from '../domain/orderRecord';

export type OrderItemRow = {
  id: string;
  product_id: string | null;
  nombre_producto: string;
  cantidad: number;
  costo_centavos: number;
  precio_centavos: number;
  catalogo_sku: string | null;
  puntos: number | null;
};

/** Fila de `public.orders` con los renglones embebidos (solo para sumar totales). */
export type OrderRow = {
  id: string;
  pedido_el: string;
  estado: OrderStatus;
  notas: string | null;
  puntos: number | null;
  descuento_pct: number | null;
  created_at: string;
  order_items: Pick<OrderItemRow, 'cantidad' | 'costo_centavos' | 'precio_centavos'>[];
};

export const ORDER_COLUMNS =
  'id, pedido_el, estado, notas, puntos, descuento_pct, created_at, order_items(cantidad, costo_centavos, precio_centavos)';
export const ORDER_ITEM_COLUMNS =
  'id, product_id, nombre_producto, cantidad, costo_centavos, precio_centavos, catalogo_sku, puntos';

export function toOrder(row: OrderRow): OrderRecord {
  return {
    id: row.id,
    pedidoEl: row.pedido_el,
    estado: row.estado,
    notas: row.notas,
    puntos: row.puntos,
    // Un valor fuera de los tramos conocidos se trata como «sin anotar».
    descuentoPct: isDiscountPct(row.descuento_pct) ? row.descuento_pct : null,
    unidades: row.order_items.reduce((sum, item) => sum + item.cantidad, 0),
    costoCentavos: row.order_items.reduce((sum, i) => sum + i.cantidad * i.costo_centavos, 0),
    ventaCentavos: row.order_items.reduce((sum, i) => sum + i.cantidad * i.precio_centavos, 0),
    createdAt: row.created_at,
  };
}

export function toOrderItem(row: OrderItemRow): OrderRecordItem {
  return {
    id: row.id,
    productId: row.product_id,
    nombreProducto: row.nombre_producto,
    cantidad: row.cantidad,
    costoCentavos: row.costo_centavos,
    precioCentavos: row.precio_centavos,
    catalogoSku: row.catalogo_sku ?? null,
    puntos: row.puntos ?? null,
  };
}

export function toOrderDetail(row: OrderRow, items: OrderItemRow[]): OrderRecordDetail {
  return { ...toOrder(row), items: items.map(toOrderItem) };
}

/** Parámetros de la función `register_order` (los nombres son los de la base). */
export function toRegisterOrderArgs(input: OrderInput) {
  return {
    p_notas: input.notas,
    p_puntos: input.puntos,
    p_pedido_el: input.pedidoEl,
    p_items: input.items.map((item) => ({ product_id: item.productId, cantidad: item.cantidad })),
  };
}

export function toRegisterPointsOrderArgs(input: PointsOrderInput) {
  return {
    p_puntos: input.puntos,
    p_pedido_el: input.pedidoEl,
    p_notas: input.notas,
    p_descuento: input.descuentoPct,
  };
}

/** Parámetros de la función `register_catalog_order`. */
export function toRegisterCatalogOrderArgs(input: CatalogOrderInput) {
  return {
    p_items: input.items.map((item) => ({ sku: item.sku, cantidad: item.cantidad })),
    p_descuento: input.descuentoPct,
    p_pedido_el: input.pedidoEl ?? null,
    p_notas: input.notas ?? null,
  };
}
