import type { RepoResult } from '@/core/data/repoResult';

import type {
  ActivityGoal,
  ActivityGoalChanges,
  ActivityGoalInput,
  LoggableKind,
  TeamGoal,
} from './activityGoal';

/** Contrato de acceso a datos de las metas de actividad. */
export interface ActivityGoalRepository {
  /** Mis metas con su avance en el período que contiene `fecha` (AAAA-MM-DD; hoy si falta). */
  mine(fecha?: string): Promise<RepoResult<ActivityGoal[]>>;
  /** Metas de mi equipo (solo de quien comparte conmigo) con su avance. */
  team(fecha?: string): Promise<RepoResult<TeamGoal[]>>;
  /**
   * Crea la meta para cada persona de `userIds` (null = para mí) en un mismo lote. Devuelve
   * cuántas se crearon.
   */
  create(input: ActivityGoalInput, userIds: string[] | null): Promise<RepoResult<number>>;
  /** Cambia nombre, período u objetivo de una meta que puse yo. */
  update(id: string, changes: ActivityGoalChanges): Promise<RepoResult<null>>;
  /** Borra una meta. La base no deja borrar las que puso la directora. */
  remove(id: string): Promise<RepoResult<null>>;
  /** Borra todas las metas de un lote que asigné a mi equipo. */
  removeBatch(lote: string): Promise<RepoResult<null>>;
  /** Anota un avance a mano (+1 facial, +1 reunión o +1 en una meta «otra»). */
  log(tipo: LoggableKind, fecha: string, goalId: string | null): Promise<RepoResult<null>>;
  /** Deshace el último avance anotado a mano ese día (por si tocó «+1» de más). */
  undoLog(tipo: LoggableKind, fecha: string, goalId: string | null): Promise<RepoResult<null>>;
}
