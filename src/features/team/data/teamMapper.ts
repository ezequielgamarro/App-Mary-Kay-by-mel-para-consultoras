import type { MyTeam, TeamActivity, TeamLevel, TeamMember } from '../domain/team';

/** Fila que devuelve la función `my_team()`. */
export type MyTeamRow = {
  codigo: string;
  patrocinadora_nombre: string | null;
  comparte: boolean;
  integrantes: number;
};

/** Fila que devuelve la función `team_tree()`. */
export type TeamMemberRow = {
  member_id: string;
  patrocinadora_id: string | null;
  nivel: number;
  nombre: string;
  comparte: boolean;
  ventas_mes_centavos: number | null;
  cantidad_ventas: number | null;
  meta_ventas_centavos: number | null;
  /** bigint: PostgREST puede devolverlo como número o como texto. */
  puntos_mes: number | string | null;
  pedidos_mes: number | null;
  descuento_mes: number | null;
  /** Fecha AAAA-MM-DD. */
  ultimo_pedido_el: string | null;
};

/** Fila que devuelve la función `team_activity()`. */
export type TeamActivityRow = {
  order_id: string;
  member_id: string;
  nombre: string;
  nivel: number;
  pedido_el: string;
  puntos: number | null;
  descuento_pct: number | null;
  estado: string;
  cargado_el: string;
};

/** La base devuelve de 1 a 10 según el plan; un valor raro o menor a 1 se trata como nivel 1. */
function toLevel(nivel: number): TeamLevel {
  return Number.isFinite(nivel) ? Math.max(1, Math.trunc(nivel)) : 1;
}

const displayName = (nombre: string) => (nombre.trim() === '' ? 'Sin nombre' : nombre);

export function toMyTeam(row: MyTeamRow): MyTeam {
  return {
    codigo: row.codigo,
    patrocinadoraNombre: row.patrocinadora_nombre,
    comparte: row.comparte,
    integrantes: row.integrantes,
  };
}

export function toTeamMember(row: TeamMemberRow): TeamMember {
  return {
    id: row.member_id,
    nombre: displayName(row.nombre),
    nivel: toLevel(row.nivel),
    patrocinadoraId: row.patrocinadora_id ?? null,
    comparte: row.comparte,
    ventasMesCentavos: row.ventas_mes_centavos,
    cantidadVentas: row.cantidad_ventas,
    metaVentasCentavos: row.meta_ventas_centavos,
    puntosMes:
      row.puntos_mes === null || row.puntos_mes === undefined ? null : Number(row.puntos_mes),
    pedidosMes: row.pedidos_mes ?? null,
    descuentoMes: row.descuento_mes ?? null,
    ultimoPedidoEl: row.ultimo_pedido_el ?? null,
  };
}

export function toTeamActivity(row: TeamActivityRow): TeamActivity {
  return {
    orderId: row.order_id,
    memberId: row.member_id,
    nombre: displayName(row.nombre),
    nivel: toLevel(row.nivel),
    pedidoEl: row.pedido_el,
    puntos: row.puntos ?? null,
    descuentoPct: row.descuento_pct ?? null,
    estado: row.estado,
    cargadoEl: row.cargado_el,
  };
}
