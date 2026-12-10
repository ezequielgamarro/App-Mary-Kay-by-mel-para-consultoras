import type { ActivityGoal, GoalKind, GoalPeriod, TeamGoal } from '../domain/activityGoal';

export type ActivityGoalRow = {
  goal_id: string;
  creada_por: string;
  creada_por_nombre?: string | null;
  /** Solo en mis metas; en las del equipo no aplica. */
  puede_quitar?: boolean | null;
  lote: string;
  tipo: string;
  titulo: string | null;
  periodo: string;
  objetivo: number | string;
  desde: string;
  hasta: string;
  avance: number | string | null;
};

export type TeamGoalRow = ActivityGoalRow & { member_id: string; nombre: string; nivel: number };

/** bigint llega de PostgREST como número (o texto si es muy grande). */
function toNumber(value: number | string | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function toActivityGoal(row: ActivityGoalRow): ActivityGoal {
  return {
    id: row.goal_id,
    creadaPor: row.creada_por,
    creadaPorNombre: row.creada_por_nombre ?? null,
    puedeQuitar: row.puede_quitar === true,
    lote: row.lote,
    tipo: row.tipo as GoalKind,
    titulo: row.titulo,
    periodo: row.periodo as GoalPeriod,
    objetivo: toNumber(row.objetivo),
    desde: row.desde,
    hasta: row.hasta,
    avance: toNumber(row.avance),
  };
}

export function toTeamGoal(row: TeamGoalRow): TeamGoal {
  return { ...toActivityGoal(row), memberId: row.member_id, nombre: row.nombre, nivel: row.nivel };
}
