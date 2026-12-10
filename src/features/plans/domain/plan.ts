import { daysBetween, monthName } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';

export type PlanKind = 'gratis' | 'prueba' | 'pro' | 'pro_lider';
export type PaidPlan = 'pro' | 'pro_lider';
export type PayPeriod = 'mes' | 'anio';
export type RequestStatus = 'pendiente' | 'aprobado' | 'rechazado';

/** Consultoras activas en el equipo que dan Pro Líder gratis. */
export const LEADER_ACTIVE_GOAL = 20;

/** Teléfono de Ezequiel para pedir los datos de transferencia (CBU y alias). */
export const SUPPORT_WHATSAPP = '+54 9 381 355-3492';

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
  prueba: 'Prueba de Pro Líder',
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

/** Valor de `?plan=` de la pantalla de pago; null si no es un plan pago. */
export function parsePaidPlan(value: unknown): PaidPlan | null {
  return value === 'pro' || value === 'pro_lider' ? value : null;
}

/** Valor de `?periodo=` de la pantalla de pago; null si no es un período válido. */
export function parsePayPeriod(value: unknown): PayPeriod | null {
  return value === 'mes' || value === 'anio' ? value : null;
}

/** Cuánto se ahorra pagando el año de una vez, en centavos: 12 × mensual − anual (nunca negativo). */
export function yearlySavingsCents(settings: PaySettings, plan: PaidPlan): number {
  return Math.max(0, 12 * priceFor(settings, plan, 'mes') - priceFor(settings, plan, 'anio'));
}

/** Meses que salen gratis pagando el año (hoy: 2). */
export function freeMonthsOnYearly(settings: PaySettings, plan: PaidPlan): number {
  const monthly = priceFor(settings, plan, 'mes');
  return monthly > 0 ? Math.floor(yearlySavingsCents(settings, plan) / monthly) : 0;
}

/** Precio por mes del plan anual, en centavos (redondeado). */
export function monthlyEquivalentCents(settings: PaySettings, plan: PaidPlan): number {
  // Pesos enteros, redondeado hacia arriba: «$ 8.334», nunca «$ 8.333,33».
  return Math.ceil(priceFor(settings, plan, 'anio') / 12 / 100) * 100;
}

/** Tope por día del plan mensual, en centavos, redondeado hacia arriba a $ 10. */
export function dailyCeilingCents(settings: PaySettings, plan: PaidPlan): number {
  const perDay = priceFor(settings, plan, 'mes') / 30 / 100;
  return Math.ceil(perDay / 10) * 10 * 100;
}

/** Frase corta para comparar el precio: «Menos de $ 240 por día» o «$ 5.825 por mes». */
export function priceHint(settings: PaySettings, plan: PaidPlan, periodo: PayPeriod): string {
  if (periodo === 'mes') return `Menos de ${formatArs(dailyCeilingCents(settings, plan))} por día`;
  return `${formatArs(monthlyEquivalentCents(settings, plan))} por mes`;
}

export type PlanCardId = 'gratis' | PaidPlan;

export type PlanBenefit = { text: string; included: boolean };

export type PlanCardInfo = {
  id: PlanCardId;
  name: string;
  /** Línea de valor, bajo el precio. */
  tagline: string;
  /** Insignia fija de la tarjeta (la de «Tu plan» la pone la pantalla). */
  badge: string | null;
  highlighted: boolean;
  benefits: readonly PlanBenefit[];
};

/** Los tres planes y lo que incluyen, en el orden en que se muestran. */
export const PLAN_CARDS: readonly PlanCardInfo[] = [
  {
    id: 'gratis',
    name: 'Gratis',
    tagline: 'Para empezar a ordenar tu negocio',
    badge: null,
    highlighted: false,
    benefits: [
      { text: 'Ventas, cobros, stock y agenda', included: true },
      { text: 'Hasta 7 clientas', included: true },
      { text: 'Ver a tu equipo', included: false },
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Sin límites para tus clientas y tu equipo cerca',
    badge: 'La más elegida',
    highlighted: true,
    benefits: [
      { text: 'Todo lo de Gratis', included: true },
      { text: 'Clientas sin límite', included: true },
      { text: 'Tu equipo hasta 2 niveles (primera y segunda línea)', included: true },
      { text: 'Metas y reuniones para tu equipo', included: true },
    ],
  },
  {
    id: 'pro_lider',
    name: 'Pro Líder',
    tagline: 'Todas las herramientas para hacer crecer tu equipo',
    badge: 'Para directoras',
    highlighted: false,
    benefits: [
      { text: 'Todo lo de Pro', included: true },
      { text: 'Todo tu equipo, todos los niveles', included: true },
      { text: 'Consultoras a reactivar, con mensaje por WhatsApp', included: true },
      { text: 'Ranking del mes', included: true },
      { text: 'Informe en PDF del equipo', included: true },
    ],
  },
];

/** Qué tarjeta es «tu plan»; null durante la prueba (que incluye todo Pro Líder). */
export function currentPlanCard(myPlan: MyPlan): PlanCardId | null {
  if (myPlan.liderPorEquipo) return 'pro_lider';
  switch (myPlan.plan) {
    case 'gratis':
      return 'gratis';
    case 'pro':
      return 'pro';
    case 'pro_lider':
      return 'pro_lider';
    case 'prueba':
      return null;
  }
}

/** Mensaje ya escrito para pedir por WhatsApp los datos de transferencia. */
export function transferRequestMessage(
  plan: PaidPlan,
  periodo: PayPeriod,
  reference: string,
): string {
  return `Hola! Quiero pasarme a ${planLabel(plan)} (${periodLabel(periodo)}) en Bella. Mi código es ${reference}. ¿Me pasás el CBU o alias?`;
}
