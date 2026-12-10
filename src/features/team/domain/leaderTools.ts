import { addMonths, formatDateShort, monthLabel, monthStart } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';
import { formatPoints } from '@/core/number/formatPoints';
import { escapeHtml, pdfDocument } from '@/core/share/pdfHtml';

import { orderTeamTree, teamPointsTotal, teamSalesTotal, type TeamMember } from './team';

/** Cuántas integrantes entran en cada ranking. */
export const RANKING_SIZE = 5;

/** Verdadero si comparte y tiene números del mes: solo de ellas se sabe algo. */
export function hasVisibleData(member: TeamMember): boolean {
  return member.comparte && member.ventasMesCentavos !== null;
}

/**
 * Consultoras a reactivar: comparten sus números y no tienen pedido este mes ni el anterior
 * (la misma regla que «activa» en la base). Primero las que hace más que no piden.
 */
export function membersToReactivate(members: TeamMember[], today: string): TeamMember[] {
  const cutoff = addMonths(monthStart(today), -1);
  return members
    .filter(
      (member) =>
        hasVisibleData(member) &&
        (member.ultimoPedidoEl === null || member.ultimoPedidoEl < cutoff),
    )
    .sort((a, b) => {
      if (a.ultimoPedidoEl === b.ultimoPedidoEl) return a.nombre.localeCompare(b.nombre, 'es');
      if (a.ultimoPedidoEl === null) return -1;
      if (b.ultimoPedidoEl === null) return 1;
      return a.ultimoPedidoEl.localeCompare(b.ultimoPedidoEl);
    });
}

/** Cuántas no comparten (o no tienen datos): de ellas no se sabe si pidieron. */
export function countWithoutData(members: TeamMember[]): number {
  return members.filter((member) => !hasVisibleData(member)).length;
}

/** «Último pedido: 3 sep 2026» o «Sin pedidos cargados». */
export function lastOrderText(member: TeamMember): string {
  const date = formatDateShort(member.ultimoPedidoEl);
  return date ? `Último pedido: ${date}` : 'Sin pedidos cargados';
}

/** Mensaje amable para escribirle a una consultora que hace tiempo no pide. */
export function reactivationMessage(nombre: string): string {
  const first = nombre.trim().split(/\s+/)[0] ?? '';
  return `Hola ${first}! ¿Cómo estás? Te escribo para ver si te ayudo con tu próximo pedido. Contame si necesitás algo, estoy para lo que te sirva.`;
}

export type RankingEntry = { puesto: number; id: string; nombre: string; valor: number };

function topBy(members: TeamMember[], value: (member: TeamMember) => number): RankingEntry[] {
  return members
    .filter(hasVisibleData)
    .map((member) => ({ member, valor: value(member) }))
    .filter((entry) => entry.valor > 0)
    .sort((a, b) => b.valor - a.valor || a.member.nombre.localeCompare(b.member.nombre, 'es'))
    .slice(0, RANKING_SIZE)
    .map((entry, index) => ({
      puesto: index + 1,
      id: entry.member.id,
      nombre: entry.member.nombre,
      valor: entry.valor,
    }));
}

/** Las que más vendieron en el mes (plata). Solo quienes comparten y vendieron algo. */
export function topBySales(members: TeamMember[]): RankingEntry[] {
  return topBy(members, (member) => member.ventasMesCentavos ?? 0);
}

/** Las que más puntos hicieron con sus pedidos del mes. */
export function topByPoints(members: TeamMember[]): RankingEntry[] {
  return topBy(members, (member) => member.puntosMes ?? 0);
}

export type TeamReportTotals = {
  integrantes: number;
  activas: number;
  ventasCentavos: number;
  puntos: number;
  pedidos: number;
};

export function teamReportTotals(members: TeamMember[], activas: number): TeamReportTotals {
  return {
    integrantes: members.length,
    activas,
    ventasCentavos: teamSalesTotal(members),
    puntos: teamPointsTotal(members),
    pedidos: members.reduce((sum, member) => sum + (member.pedidosMes ?? 0), 0),
  };
}

const e = escapeHtml;

function rankingTable(title: string, entries: RankingEntry[], format: (value: number) => string) {
  if (entries.length === 0) return `<h2 style="${H2}">${e(title)}</h2><p>Sin datos este mes.</p>`;
  const rows = entries
    .map(
      (entry) =>
        `<tr><td>${entry.puesto}</td><td>${e(entry.nombre)}</td><td class="num">${e(format(entry.valor))}</td></tr>`,
    )
    .join('\n');
  return `<h2 style="${H2}">${e(title)}</h2>
<table>
<thead><tr><th>Puesto</th><th>Consultora</th><th class="num">Valor</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
}

const H2 = 'color:#D6006E;font-size:15px;margin:20px 0 4px';

/** HTML del informe del equipo para compartir en PDF: totales, tabla por integrante y rankings. */
export function teamReportHtml(members: TeamMember[], activas: number, mes: string): string {
  const title = `Informe de mi equipo — ${monthLabel(mes)}`;
  const totals = teamReportTotals(members, activas);
  const rows = orderTeamTree(members)
    .map((member) => {
      const visible = hasVisibleData(member);
      const last = formatDateShort(member.ultimoPedidoEl) || 'Sin pedidos';
      return visible
        ? `<tr><td>${e(member.nombre)}</td><td>${member.nivel}</td><td class="num">${e(formatArs(member.ventasMesCentavos ?? 0))}</td><td class="num">${e(formatPoints(member.puntosMes ?? 0))}</td><td class="num">${member.pedidosMes ?? 0}</td><td>${e(last)}</td></tr>`
        : `<tr><td>${e(member.nombre)}</td><td>${member.nivel}</td><td colspan="4">No comparte</td></tr>`;
    })
    .join('\n');
  const body = `<h1>${e(title)}</h1>
<p class="sub">Integrantes: ${totals.integrantes} · Activas: ${totals.activas}</p>
<p class="total">Plata vendida: ${e(formatArs(totals.ventasCentavos))} · ${e(formatPoints(totals.puntos))} · Pedidos: ${totals.pedidos}</p>
<table>
<thead><tr><th>Consultora</th><th>Nivel</th><th class="num">Ventas</th><th class="num">Puntos</th><th class="num">Pedidos</th><th>Último pedido</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
${rankingTable('Ranking por plata vendida', topBySales(members), formatArs)}
${rankingTable('Ranking por puntos', topByPoints(members), formatPoints)}`;
  return pdfDocument(title, body);
}
