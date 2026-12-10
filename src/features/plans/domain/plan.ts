import { daysBetween, monthName } from '@/core/date/dates';

export type PlanKind = 'gratis' | 'prueba' | 'pro' | 'pro_lider';
export type PaidPlan = 'pro' | 'pro_lider';
export type PayPeriod = 'mes' | 'anio';
export type RequestStatus = 'pendiente' | 'aprobado' | 'rechazado';

/** Consultoras activas en el equipo que dan Pro Líder gratis. */
export const LEADER_ACTIVE_GOAL = 20;

export const CLIENT_LIMIT_MESSAGE =
  'Llegaste a 7 clientas, el máximo del plan gratis. Pasate a Pro para sumar más.';

/** Mi plan hoy (viene de `my_plan()`; la fecha de «hoy» la pone el servidor). */
export type MyPlan = {
  plan: PlanKind;
  /** Último día del plan (AAAA-MM-DD); null en gratis y en Pro Líder por equipo. */
  hasta: string | null;
  liderPorEquipo: boolean;
  activas: number;
  /** Código para poner en el concepto de la transferencia. */
  referencia: string;
  clientas: number;
  /** Tope de clientas; null si no hay tope. */
  limiteClientas: number | null;
  esAdmin: boolean;
};

/** Precios en centavos y datos para transferir (`app_settings`). */
export type PaySettings = {
  precioProMes: number;
  precioProAnio: number;
  precioLiderMes: number;
  precioLiderAnio: number;
  alias: string;
  cbu: string;
  titular: string;
};

export type PaymentRequest = {
  id: string;
  plan: PaidPlan;
  periodo: PayPeriod;
  montoCentavos: number;
  comprobantePath: string | null;
  nota: string | null;
  estado: RequestStatus;
  motivoRechazo: string | null;
  diasOtorgados: number | null;
  createdAt: string;
  resueltoEl: string | null;
};

/** Aviso de pago visto por administración. */
export type AdminPaymentRequest = PaymentRequest & {
  userId: string;
  nombre: string;
  referencia: string;
  planHasta: string | null;
};

export type PaymentInput = {
  plan: PaidPlan;
  periodo: PayPeriod;
  comprobantePath: string | null;
  nota: string | null;
};

const PLAN_LABELS: Record<PlanKind, string> = {
  gratis: 'Gratis',
  prueba: 'Prueba de Pro',
  pro: 'Pro',
  pro_lider: 'Pro Líder',
};

export function planLabel(plan: PlanKind): string {
  return PLAN_LABELS[plan];
}

export function periodLabel(periodo: PayPeriod): string {
  return periodo === 'mes' ? 'por mes' : 'por año';
}

/** Días que quedan contando hoy (el último día del plan todavía cuenta). Nunca negativo. */
export function daysLeft(hasta: string, today: string): number {
  return Math.max(0, daysBetween(today, hasta) + 1);
}

/**
 * «9 de enero». Si falta mucho (un plan anual), lleva el año: «9 de diciembre de 2027» visto el
 * 10 de diciembre de 2026 se leería como una fecha que ya pasó.
 */
export function dayAndMonth(iso: string, today: string): string {
  const text = `${Number(iso.slice(8, 10))} de ${monthName(iso)}`;
  return daysBetween(today, iso) >= 300 ? `${text} de ${iso.slice(0, 4)}` : text;
}

/** Una frase sobre el estado del plan, para la tarjeta «Tu plan». */
export function planSummary(myPlan: MyPlan, today: string): string {
  if (myPlan.liderPorEquipo) {
    return `Pro Líder gratis: tenés ${myPlan.activas} consultoras activas`;
  }
  if (myPlan.plan === 'gratis') {
    const limit = myPlan.limiteClientas;
    return limit === null ? 'Plan gratis' : `Plan gratis: ${myPlan.clientas} de ${limit} clientas`;
  }
  if (!myPlan.hasta) return planLabel(myPlan.plan);
  if (myPlan.plan === 'prueba') {
    const days = daysLeft(myPlan.hasta, today);
    return days === 1 ? 'Te queda 1 día de prueba' : `Te quedan ${days} días de prueba`;
  }
  return `${planLabel(myPlan.plan)} hasta el ${dayAndMonth(myPlan.hasta, today)}`;
}

export function priceFor(settings: PaySettings, plan: PaidPlan, periodo: PayPeriod): number {
  if (plan === 'pro') return periodo === 'mes' ? settings.precioProMes : settings.precioProAnio;
  return periodo === 'mes' ? settings.precioLiderMes : settings.precioLiderAnio;
}

export function hasTransferData(settings: PaySettings): boolean {
  return settings.alias.trim() !== '' || settings.cbu.trim() !== '';
}

export function isClientLimitError(message: string): boolean {
  return message === CLIENT_LIMIT_MESSAGE;
}

/** Cuántas consultoras activas faltan para Pro Líder gratis (0 si ya llegó). */
export function activesToLeader(activas: number): number {
  return Math.max(0, LEADER_ACTIVE_GOAL - activas);
}

/** Cuántos niveles de su equipo puede ver según el plan (igual que en la base): 0, 2 o 10. */
export type TeamLevels = 0 | 2 | 10;

export function teamLevelsFor(myPlan: MyPlan): TeamLevels {
  if (myPlan.liderPorEquipo) return 10;
  switch (myPlan.plan) {
    case 'gratis':
      return 0;
    case 'pro':
      return 2;
    case 'prueba':
    case 'pro_lider':
      return 10;
  }
}

/** Consultoras a reactivar, ranking e informe del equipo: Pro Líder y la prueba de 14 días. */
export function hasLeaderTools(myPlan: MyPlan): boolean {
  return teamLevelsFor(myPlan) === 10;
}
