import { useCallback } from 'react';

import type { RepoResult } from '@/core/data/repoResult';
import { useLoad } from '@/core/data/useLoad';

import { supabaseTeamDirectory } from '../data/supabaseTeamDirectory';
import type { TeamDirectoryRepository, TeamPerson } from '../domain/teamDirectory';

/** Nombres de mi equipo; con `enabled` en falso no consulta nada. */
export function useTeamDirectory(
  enabled: boolean,
  directory: TeamDirectoryRepository = supabaseTeamDirectory,
) {
  const load = useCallback(
    () =>
      enabled
        ? directory.list()
        : Promise.resolve<RepoResult<TeamPerson[]>>({ ok: true, data: [] }),
    [enabled, directory],
  );
  return useLoad<TeamPerson[]>(load);
}
