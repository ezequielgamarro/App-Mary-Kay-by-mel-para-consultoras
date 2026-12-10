import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';
import { todayIso } from '@/core/date/dates';
import { useTeamDirectory } from '@/features/team/application/useTeamDirectory';
import { supabaseTeamDirectory } from '@/features/team/data/supabaseTeamDirectory';
import { firstLine, type TeamDirectoryRepository } from '@/features/team/domain/teamDirectory';

import { supabaseActivityGoalRepository } from '../data/supabaseActivityGoalRepository';
import {
  buildActivityGoalInput,
  isLoggable,
  type ActivityGoal,
  type ActivityGoalForm,
  type GoalTarget,
} from '../domain/activityGoal';
import type { ActivityGoalRepository } from '../domain/activityGoalRepository';

export { useTeamDirectory };

/** Mis metas con su avance en el período actual. */
export function useMyActivityGoals(
  repository: ActivityGoalRepository = supabaseActivityGoalRepository,
) {
  const load = useCallback(() => repository.mine(), [repository]);
  return useLoad<ActivityGoal[]>(load);
}

export type CreateActivityGoalResult =
  { ok: true; count: number } | { ok: false; message: string; field?: 'titulo' | 'objetivo' };

export type ActionResult = { ok: true } | { ok: false; message: string };

const EMPTY_TEAM_MESSAGE = 'Todavía no tenés consultoras en tu equipo para ponerles la meta.';

/** Casos de uso de escritura de las metas de actividad. */
export function useActivityGoalActions(
  repository: ActivityGoalRepository = supabaseActivityGoalRepository,
  directory: TeamDirectoryRepository = supabaseTeamDirectory,
) {
  const create = useCallback(
    async (form: ActivityGoalForm, target: GoalTarget): Promise<CreateActivityGoalResult> => {
      const built = buildActivityGoalInput(form);
      if (!built.ok) return { ok: false, message: built.message, field: built.field };

      let userIds: string[] | null = null;
      if (target.kind === 'una') {
        userIds = [target.memberId];
      } else if (target.kind !== 'yo') {
        const people = await directory.list();
        if (!people.ok) return { ok: false, message: people.message };
        const chosen = target.kind === 'primera_linea' ? firstLine(people.data) : people.data;
        if (chosen.length === 0) return { ok: false, message: EMPTY_TEAM_MESSAGE };
        userIds = chosen.map((person) => person.id);
      }

      const result = await repository.create(built.input, userIds);
      return result.ok ? { ok: true, count: result.data } : { ok: false, message: result.message };
    },
    [repository, directory],
  );

  const remove = useCallback((id: string) => repository.remove(id), [repository]);
  const removeBatch = useCallback((lote: string) => repository.removeBatch(lote), [repository]);

  const log = useCallback(
    async (goal: ActivityGoal): Promise<ActionResult> => {
      if (!isLoggable(goal.tipo)) return { ok: false, message: 'Esta meta se cuenta sola.' };
      const result = await repository.log(
        goal.tipo,
        todayIso(),
        goal.tipo === 'otra' ? goal.id : null,
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  const undo = useCallback(
    async (goal: ActivityGoal): Promise<ActionResult> => {
      if (!isLoggable(goal.tipo)) return { ok: false, message: 'Esta meta se cuenta sola.' };
      const result = await repository.undoLog(
        goal.tipo,
        todayIso(),
        goal.tipo === 'otra' ? goal.id : null,
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  return { create, remove, removeBatch, log, undo };
}
