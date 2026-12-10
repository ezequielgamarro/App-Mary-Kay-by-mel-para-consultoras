import { formatPoints } from '@/core/number/formatPoints';
import { goalProgressPct } from '@/features/goals/domain/goal';

/** Mi situación en la red: mi código, mi directora (si tengo) y cuántas integrantes tengo. */
export type MyTeam = {
  codigo: string;
  patrocinadoraNombre: string | null;
  /** Si comparto mis números del mes con mi directora. */
  comparte: boolean;
  integrantes: number;
};

/** Integrante de mi equipo, tal como la ve la directora. Los números son null si no comparte. */
export type TeamMember = {
  id: string;
  nombre: string;
  comparte: boolean;
  ventasMesCentavos: number | null;
  cantidadVentas: number | null;
  metaVentasCentavos: number | null;
  /** Puntos de los pedidos del mes pedido. */
  puntosMes: number | null;
  /** 1 = la sumé yo; 2 = la sumó una del nivel 1; y así hasta el nivel 10 (según mi plan). */
  nivel: TeamLevel;
  /** Quién la sumó (otra integrante del árbol o yo, si es del nivel 1). */
  patrocinadoraId: string | null;
  /** Pedidos cargados en el mes (0 = todavía no pidió); null si no comparte. */
  pedidosMes: number | null;
  /** Mayor descuento de los pedidos del mes, si lo anotó. */
  descuentoMes: number | null;
  ultimoPedidoEl: string | null;
};

/** Nivel en mi equipo: 1 en adelante (la base devuelve hasta 10 según el plan). */
export type TeamLevel = number;

/** Pasos de sangría que se dibujan; de ahí en adelante solo cambia el rótulo «Nivel N». */
export const MAX_INDENT_STEPS = 3;

/** Cuántos pasos de sangría lleva una integrante de ese nivel (nivel 1 = 0), con tope. */
export function indentSteps(nivel: TeamLevel): number {
  return Math.min(Math.max(nivel - 1, 0), MAX_INDENT_STEPS);
}

/** Un pedido cargado por alguien de mi equipo (las novedades). */
export type TeamActivity = {
  orderId: string;
  memberId: string;
  nombre: string;
  nivel: TeamLevel;
  pedidoEl: string;
  puntos: number | null;
  descuentoPct: number | null;
  estado: string;
  /** Momento (ISO con hora) en que lo cargó. */
  cargadoEl: string;
};

const INVITE_CODE = /^[A-Z0-9]{10}$/;

/** Limpia lo que escribió la usuaria (espacios, minúsculas) y devuelve el código, o null si no es válido. */
export function normalizeInviteCode(text: string): string | null {
  const code = text.replace(/\s/g, '').toUpperCase();
  return INVITE_CODE.test(code) ? code : null;
}

/** Suma de lo vendido en el mes por quienes comparten. */
export function teamSalesTotal(members: TeamMember[]): number {
  return members.reduce((sum, member) => sum + (member.ventasMesCentavos ?? 0), 0);
}

/** Suma de los puntos del mes de quienes comparten. */
export function teamPointsTotal(members: TeamMember[]): number {
  return members.reduce((sum, member) => sum + (member.puntosMes ?? 0), 0);
}

/** Verdadero si al menos una integrante tiene números de este mes. */
export function teamHasData(members: TeamMember[]): boolean {
  return members.some((member) => member.comparte && member.ventasMesCentavos !== null);
}

/** Avance de una integrante hacia su meta, o null si no comparte o no definió meta. */
export function memberProgressPct(member: TeamMember): number | null {
  if (member.ventasMesCentavos === null) return null;
  return goalProgressPct(member.ventasMesCentavos, member.metaVentasCentavos);
}

/** Texto para compartir el código con una futura integrante. */
export function inviteMessage(codigo: string): string {
  return `Sumate a mi equipo en Bella Gestión. Mi código de invitación es: ${codigo}`;
}

/**
 * Ordena el árbol para mostrarlo: cada una de nivel 1 seguida de su subequipo (nivel 2 y, debajo
 * de cada una, las que ella sumó, hasta el último nivel). Si alguien no encuentra a su patrocinadora en la lista, se muestra
 * al final como si fuera de primer nivel, para que nunca desaparezca.
 */
export function orderTeamTree(members: TeamMember[]): TeamMember[] {
  const ids = new Set(members.map((member) => member.id));
  const childrenOf = new Map<string, TeamMember[]>();
  const roots: TeamMember[] = [];
  for (const member of members) {
    const parent = member.patrocinadoraId;
    if (member.nivel === 1 || parent === null || !ids.has(parent)) {
      roots.push(member);
    } else {
      childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), member]);
    }
  }
  const result: TeamMember[] = [];
  const visit = (member: TeamMember) => {
    result.push(member);
    for (const child of childrenOf.get(member.id) ?? []) visit(child);
  };
  // Las de nivel 1 primero y las huérfanas después, cada grupo en el orden en que llegó.
  [...roots.filter((m) => m.nivel === 1), ...roots.filter((m) => m.nivel !== 1)].forEach(visit);
  return result;
}

/** Verdadero si ya cargó al menos un pedido en el mes (solo se sabe de quien comparte). */
export function hasOrdered(member: TeamMember): boolean {
  return member.comparte && (member.pedidosMes ?? 0) > 0;
}

/** Verdadero si se sabe que todavía no pidió (comparte y tiene el dato en cero). */
export function hasNotOrdered(member: TeamMember): boolean {
  return member.comparte && member.pedidosMes === 0;
}

export type TeamOrderSummary = {
  integrantes: number;
  pidieron: number;
  faltan: number;
  /** Quienes no comparten (o no tienen datos del mes): no se sabe si pidieron. */
  sinDatos: number;
  puntos: number;
};

/** Resumen del mes de todo el árbol: cuántas pidieron, cuántas faltan y los puntos. */
export function teamOrderSummary(members: TeamMember[]): TeamOrderSummary {
  const pidieron = members.filter(hasOrdered).length;
  const faltan = members.filter(hasNotOrdered).length;
  return {
    integrantes: members.length,
    pidieron,
    faltan,
    sinDatos: members.length - pidieron - faltan,
    puntos: teamPointsTotal(members),
  };
}

/** «Ya pidió ✓ · 1.200 puntos · 35 %» o «Todavía no pidió este mes»; null si no se sabe. */
export function orderStatusText(member: TeamMember, isCurrentMonth: boolean): string | null {
  if (hasOrdered(member)) {
    const parts = [isCurrentMonth ? 'Ya pidió ✓' : 'Pidió ✓'];
    if ((member.puntosMes ?? 0) > 0) parts.push(formatPoints(member.puntosMes ?? 0));
    if (member.descuentoMes) parts.push(`${member.descuentoMes} %`);
    return parts.join(' · ');
  }
  if (hasNotOrdered(member)) {
    return isCurrentMonth ? 'Todavía no pidió este mes' : 'No pidió en este mes';
  }
  return null;
}

/** «hace 5 minutos», «hace 2 horas», «ayer», «hace 3 días». */
export function timeAgo(iso: string, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'recién';
  if (minutes < 60) return `hace ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} ${hours === 1 ? 'hora' : 'horas'}`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'ayer' : `hace ${days} días`;
}

/** «Ana cargó su pedido · 1.200 puntos · 35 % · hace 2 horas · del equipo de Bea». */
export function activityText(activity: TeamActivity, members: TeamMember[], now: Date): string {
  const parts = [`${activity.nombre} cargó su pedido`];
  if ((activity.puntos ?? 0) > 0) parts.push(formatPoints(activity.puntos ?? 0));
  if (activity.descuentoPct) parts.push(`${activity.descuentoPct} %`);
  parts.push(timeAgo(activity.cargadoEl, now));
  if (activity.nivel > 1) {
    const sponsorId = members.find((m) => m.id === activity.memberId)?.patrocinadoraId;
    const sponsor = members.find((m) => m.id === sponsorId);
    if (sponsor) parts.push(`del equipo de ${sponsor.nombre}`);
  }
  return parts.join(' · ');
}

/** Pedidos de las novedades que no están anulados. */
export function visibleActivity(activity: TeamActivity[]): TeamActivity[] {
  return activity.filter((item) => item.estado !== 'cancelado');
}

/** Lo más reciente que cargó alguien (ISO), para marcar «visto» sin depender del reloj del teléfono. */
export function latestLoadedAt(activity: TeamActivity[]): string | null {
  return activity.reduce<string | null>(
    (latest, item) =>
      latest === null || new Date(item.cargadoEl) > new Date(latest) ? item.cargadoEl : latest,
    null,
  );
}

/** Aviso del inicio: pedidos del equipo cargados después de la última vez que lo vio. */
export type TeamNews = {
  cantidad: number;
  /** Las primeras en llegar a mostrar: nombre y puntos. */
  nombres: { nombre: string; puntos: number | null }[];
};

const NEWS_NAMES_SHOWN = 3;

/** null si no hay nada nuevo. Sin «visto» anterior, cuenta todo lo que trajo la consulta. */
export function teamNews(activity: TeamActivity[], seenAt: string | null): TeamNews | null {
  const fresh = visibleActivity(activity).filter(
    (item) => seenAt === null || new Date(item.cargadoEl) > new Date(seenAt),
  );
  if (fresh.length === 0) return null;
  return {
    cantidad: fresh.length,
    nombres: fresh
      .slice(0, NEWS_NAMES_SHOWN)
      .map((item) => ({ nombre: item.nombre, puntos: item.puntos })),
  };
}

/** «Ana (1.200 puntos), Luisa y 2 más». */
export function newsDetail(news: TeamNews): string {
  const names = news.nombres.map((item) =>
    (item.puntos ?? 0) > 0 ? `${item.nombre} (${formatPoints(item.puntos ?? 0)})` : item.nombre,
  );
  const more = news.cantidad - news.nombres.length;
  return more > 0 ? `${names.join(', ')} y ${more} más` : names.join(', ');
}
