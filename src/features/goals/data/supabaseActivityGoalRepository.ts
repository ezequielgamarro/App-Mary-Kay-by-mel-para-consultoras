import type { RepoResult } from '@/core/data/repoResult';
import { supabase } from '@/core/supabase/client';

import type { ActivityGoalRepository } from '../domain/activityGoalRepository';
import {
  toActivityGoal,
  toTeamGoal,
  type ActivityGoalRow,
  type TeamGoalRow,
} from './activityGoalMapper';

const GENERIC_ERROR = 'No pudimos completar la acción. Revisá tu conexión y probá de nuevo.';
const NOT_ALLOWED = 'Esta meta te la puso tu directora: solo ella puede quitarla.';
const NOT_EDITABLE = 'Esta meta te la puso tu directora: solo ella puede cambiarla.';

function fail<T>(error: object): RepoResult<T> {
  // El detalle técnico va solo al log; la usuaria ve un mensaje claro.
  console.warn('[metas] error de Supabase', error);
  return { ok: false, message: GENERIC_ERROR };
}

/** Un UUID v4 para agrupar las metas asignadas de una vez. */
function newBatchId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const supabaseActivityGoalRepository: ActivityGoalRepository = {
  async mine(fecha) {
    const { data, error } = await supabase.rpc('my_goal_progress', fecha ? { p_fecha: fecha } : {});
    if (error) return fail(error);
    return { ok: true, data: ((data as ActivityGoalRow[] | null) ?? []).map(toActivityGoal) };
  },

  async team(fecha) {
    const { data, error } = await supabase.rpc(
      'team_goal_progress',
      fecha ? { p_fecha: fecha } : {},
    );
    if (error) return fail(error);
    return { ok: true, data: ((data as TeamGoalRow[] | null) ?? []).map(toTeamGoal) };
  },

  async create(input, userIds) {
    const base = {
      tipo: input.tipo,
      titulo: input.titulo,
      periodo: input.periodo,
      objetivo: input.objetivo,
    };
    // Para mí: user_id lo completa la base. Para el equipo: una fila por persona, mismo lote.
    const lote = newBatchId();
    const rows = userIds === null ? [base] : userIds.map((user_id) => ({ ...base, user_id, lote }));
    if (rows.length === 0) return { ok: true, data: 0 };
    const { error } = await supabase.from('activity_goals').insert(rows);
    if (error) return fail(error);
    return { ok: true, data: rows.length };
  },

  async update(id, changes) {
    const { data, error } = await supabase
      .from('activity_goals')
      .update({ titulo: changes.titulo, periodo: changes.periodo, objetivo: changes.objetivo })
      .eq('id', id)
      .select('id');
    if (error) return fail(error);
    // Si la base no cambió nada, la meta la puso otra persona.
    if (!data || data.length === 0) return { ok: false, message: NOT_EDITABLE };
    return { ok: true, data: null };
  },

  async remove(id) {
    const { data, error } = await supabase
      .from('activity_goals')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) return fail(error);
    // Si la base no borró nada, es una meta que puso la directora.
    if (!data || data.length === 0) return { ok: false, message: NOT_ALLOWED };
    return { ok: true, data: null };
  },

  async removeBatch(lote) {
    const { error } = await supabase.from('activity_goals').delete().eq('lote', lote);
    if (error) return fail(error);
    return { ok: true, data: null };
  },

  async log(tipo, fecha, goalId) {
    const { error } = await supabase
      .from('activity_logs')
      .insert({ tipo, fecha, goal_id: goalId, cantidad: 1 });
    if (error) return fail(error);
    return { ok: true, data: null };
  },

  async undoLog(tipo, fecha, goalId) {
    let query = supabase
      .from('activity_logs')
      .select('id')
      .eq('tipo', tipo)
      .eq('fecha', fecha)
      .order('created_at', { ascending: false })
      .limit(1);
    query = goalId ? query.eq('goal_id', goalId) : query.is('goal_id', null);
    const found = await query.returns<{ id: string }[]>();
    if (found.error) return fail(found.error);
    const last = found.data[0];
    if (!last) return { ok: false, message: 'Hoy no anotaste nada para deshacer.' };
    const { error } = await supabase.from('activity_logs').delete().eq('id', last.id);
    if (error) return fail(error);
    return { ok: true, data: null };
  },
};
