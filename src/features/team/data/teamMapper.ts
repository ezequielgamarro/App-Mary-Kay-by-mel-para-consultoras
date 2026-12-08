import type { MyTeam, TeamMember } from '../domain/team';

/** Fila que devuelve la función `my_team()`. */
export type MyTeamRow = {
  codigo: string;
  patrocinadora_nombre: string | null;
  comparte: boolean;
  integrantes: number;
};

/** Fila que devuelve la función `team_summary()`. */
export type TeamMemberRow = {
  member_id: string;
  nombre: string;
  comparte: boolean;
  ventas_mes_centavos: number | null;
  cantidad_ventas: number | null;
  meta_ventas_centavos: number | null;
  /** bigint: PostgREST puede devolverlo como número o como texto. */
  puntos_mes: number | string | null;
};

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
    nombre: row.nombre.trim() === '' ? 'Sin nombre' : row.nombre,
    comparte: row.comparte,
    ventasMesCentavos: row.ventas_mes_centavos,
    cantidadVentas: row.cantidad_ventas,
    metaVentasCentavos: row.meta_ventas_centavos,
    puntosMes:
      row.puntos_mes === null || row.puntos_mes === undefined ? null : Number(row.puntos_mes),
  };
}
