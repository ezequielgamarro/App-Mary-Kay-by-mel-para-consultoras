import type { RepoResult } from '@/core/data/repoResult';

import type { PaymentInput, Sale, SaleDetail, SaleInput } from './sale';
import type { SaleUpdateInput } from './saleEdit';

export type { RepoResult };

/** Contrato de acceso a datos de ventas: la UI y los hooks solo conocen esta interfaz. */
export interface SaleRepository {
  list(): Promise<RepoResult<Sale[]>>;
  /** Todas las ventas activas con saldo pendiente (sin tope de 1000 filas), de la más vieja a la más nueva. */
  listWithBalance(): Promise<RepoResult<Sale[]>>;
  get(id: string): Promise<RepoResult<SaleDetail | null>>;
  /** Registra venta, productos y pago inicial en una sola operación (todo o nada). */
  register(input: SaleInput): Promise<RepoResult<string>>;
  addPayment(saleId: string, input: PaymentInput): Promise<RepoResult<null>>;
  removePayment(paymentId: string): Promise<RepoResult<null>>;
  /** Corrige monto y fecha (AAAA-MM-DD) de un cobro; la base recalcula lo pagado. */
  updatePayment(
    paymentId: string,
    montoCentavos: number,
    pagadoEl: string,
  ): Promise<RepoResult<null>>;
  /** Ganancia (precio menos costo guardado) de lo vendido en ventas activas desde `from` (AAAA-MM-DD). */
  profitSince(from: string): Promise<RepoResult<number>>;
  /** Unidades vendidas por producto (id) en ventas activas desde `from` (AAAA-MM-DD). */
  soldUnitsSince(from: string): Promise<RepoResult<Record<string, number>>>;
  /** Anula la venta y devuelve el stock de los productos vendidos. */
  cancel(saleId: string): Promise<RepoResult<null>>;
  /** Reemplaza clienta, fechas, notas y productos de una venta activa; ajusta stock y total. */
  update(saleId: string, input: SaleUpdateInput): Promise<RepoResult<null>>;
  /** Borra la venta con sus cobros; si estaba activa, devuelve el stock. */
  remove(saleId: string): Promise<RepoResult<null>>;
}
