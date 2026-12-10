import type { RepoResult } from '@/core/data/repoResult';

import type {
  AdminPaymentRequest,
  MyPlan,
  PaymentInput,
  PaymentRequest,
  PaySettings,
} from './plan';

/** Contrato de acceso a datos de planes y avisos de pago. */
export interface PlanRepository {
  myPlan(): Promise<RepoResult<MyPlan>>;
  settings(): Promise<RepoResult<PaySettings>>;
  /** Mis avisos de pago, del más nuevo al más viejo. */
  myRequests(): Promise<RepoResult<PaymentRequest[]>>;
  /** Sube la foto del comprobante y devuelve su ruta. */
  uploadReceipt(localUri: string): Promise<RepoResult<string>>;
  submitRequest(input: PaymentInput): Promise<RepoResult<null>>;
  cancelRequest(id: string): Promise<RepoResult<null>>;
  /** Solo administración. `null` trae todos los avisos. */
  adminRequests(estado: 'pendiente' | null): Promise<RepoResult<AdminPaymentRequest[]>>;
  /** Solo administración. `dias` solo se usa al aprobar. */
  resolve(
    id: string,
    aprobar: boolean,
    dias: 30 | 365 | null,
    motivo: string | null,
  ): Promise<RepoResult<null>>;
  /** Dirección temporal (10 minutos) para ver un comprobante. */
  receiptUrl(path: string): Promise<RepoResult<string>>;
}
