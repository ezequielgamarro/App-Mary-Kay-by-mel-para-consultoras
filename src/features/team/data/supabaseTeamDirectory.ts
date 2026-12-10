import { supabase } from '@/core/supabase/client';

import type { TeamDirectoryRepository } from '../domain/teamDirectory';
import { GENERIC_ERROR } from './teamErrors';

type TeamPersonRow = {
  member_id: string;
  patrocinadora_id: string | null;
  nivel: number;
  nombre: string;
};

export const supabaseTeamDirectory: TeamDirectoryRepository = {
  async list() {
    const { data, error } = await supabase.rpc('team_members_basic');
    if (error) {
      console.warn('[team] error de Supabase', error);
      return { ok: false, message: GENERIC_ERROR };
    }
    return {
      ok: true,
      data: ((data as TeamPersonRow[] | null) ?? []).map((row) => ({
        id: row.member_id,
        nombre: row.nombre,
        nivel: row.nivel,
        patrocinadoraId: row.patrocinadora_id,
      })),
    };
  },
};
