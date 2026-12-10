import type {
  AdminPaymentRequest,
  MyPlan,
  PaymentRequest,
  PaySettings,
  PaidPlan,
  PayPeriod,
  PlanKind,
  RequestStatus,
} from '../domain/plan';

export type MyPlanRow = {
  plan: string;
  hasta: string | null;
  lider_por_equipo: boolean;
  activas: number;
  referencia: string;
  clientas: number;
  limite_clientas: number | null;
  es_admin: boolean;
};

export type SettingsRow = {
  precio_pro_mes: number;
  precio_pro_anio: number;
  precio_lider_mes: number;
  precio_lider_anio: number;
  transferencia_alias: string;
  transferencia_cbu: string;
  transferencia_titular: string;
};

export type RequestRow = {
  id: string;
  plan: string;
  periodo: string;
  monto_centavos: number;
  comprobante_path: string | null;
  nota: string | null;
  estado: string;
  motivo_rechazo: string | null;
  dias_otorgados: number | null;
  created_at: string;
  resuelto_el: string | null;
};

export type AdminRequestRow = RequestRow & {
  user_id: string;
  nombre: string;
  referencia: string;
  plan_hasta: string | null;
};

export const REQUEST_COLUMNS =
  'id, plan, periodo, monto_centavos, comprobante_path, nota, estado, motivo_rechazo, dias_otorgados, created_at, resuelto_el';

export const SETTINGS_COLUMNS =
  'precio_pro_mes, precio_pro_anio, precio_lider_mes, precio_lider_anio, transferencia_alias, transferencia_cbu, transferencia_titular';

export function toMyPlan(row: MyPlanRow): MyPlan {
  return {
    plan: row.plan as PlanKind,
    hasta: row.hasta,
    liderPorEquipo: row.lider_por_equipo,
    activas: Number(row.activas),
    referencia: row.referencia,
    clientas: Number(row.clientas),
    limiteClientas: row.limite_clientas === null ? null : Number(row.limite_clientas),
    esAdmin: row.es_admin,
  };
}

export function toSettings(row: SettingsRow): PaySettings {
  return {
    precioProMes: Number(row.precio_pro_mes),
    precioProAnio: Number(row.precio_pro_anio),
    precioLiderMes: Number(row.precio_lider_mes),
    precioLiderAnio: Number(row.precio_lider_anio),
    alias: row.transferencia_alias,
    cbu: row.transferencia_cbu,
    titular: row.transferencia_titular,
  };
}

export function toRequest(row: RequestRow): PaymentRequest {
  return {
    id: row.id,
    plan: row.plan as PaidPlan,
    periodo: row.periodo as PayPeriod,
    montoCentavos: Number(row.monto_centavos),
    comprobantePath: row.comprobante_path,
    nota: row.nota,
    estado: row.estado as RequestStatus,
    motivoRechazo: row.motivo_rechazo,
    diasOtorgados: row.dias_otorgados,
    createdAt: row.created_at,
    resueltoEl: row.resuelto_el,
  };
}

export function toAdminRequest(row: AdminRequestRow): AdminPaymentRequest {
  return {
    ...toRequest(row),
    userId: row.user_id,
    nombre: row.nombre,
    referencia: row.referencia,
    planHasta: row.plan_hasta,
  };
}
