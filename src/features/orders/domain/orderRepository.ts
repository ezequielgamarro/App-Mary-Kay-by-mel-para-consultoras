import type { RepoResult } from '@/core/data/repoResult';

import type {
  CatalogOrderInput,
  OrderInput,
  OrderRecord,
  OrderRecordDetail,
  OrderPointsUpdate,
  PointsOrderInput,
} from './orderRecord';

export type { RepoResult };

/** Contrato de acceso a datos del historial de pedidos. */
export interface OrderRepository {
  list(): Promise<RepoResult<OrderRecord[]>>;
  get(id: string): Promise<RepoResult<OrderRecordDetail | null>>;
  /** Guarda el pedido con todos sus renglones (todo o nada). Devuelve el id. */
  register(input: OrderInput): Promise<RepoResult<string>>;
  /** Anota un pedido hecho en la página de la empresa: solo puntos, fecha y nota. Devuelve el id. */
  registerPointsOrder(input: PointsOrderInput): Promise<RepoResult<string>>;
  /** Guarda un pedido armado con el catálogo: la base calcula puntos y costos con el descuento. Devuelve el id. */
  registerCatalogOrder(input: CatalogOrderInput): Promise<RepoResult<string>>;
  /** Marca el pedido como recibido y suma las unidades al stock. */
  receive(id: string): Promise<RepoResult<null>>;
  /** Corrige puntos, fecha y descuento de un pedido propio, en cualquier estado. */
  setPoints(id: string, input: OrderPointsUpdate): Promise<RepoResult<null>>;
  /** Cancela un pedido pendiente (no toca el stock). */
  cancel(id: string): Promise<RepoResult<null>>;
  /** Borra el pedido; si estaba recibido, descuenta del stock lo que había sumado (sin bajar de 0). */
  remove(id: string): Promise<RepoResult<null>>;
}
