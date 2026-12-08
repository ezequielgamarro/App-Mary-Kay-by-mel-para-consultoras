import { useCallback, useMemo, useState } from 'react';

import { addMonths, isCurrentOrFutureMonth, monthStart, todayIso } from '@/core/date/dates';
import { useLoad, type LoadState } from '@/core/data/useLoad';
import type { RepoResult } from '@/core/data/repoResult';

import { supabaseTeamRepository } from '../data/supabaseTeamRepository';
import { normalizeInviteCode, type MyTeam, type TeamMember } from '../domain/team';
import type { TeamRepository } from '../domain/teamRepository';

type MonthMembers = { mes: string; members: TeamMember[] };

/** Mi código, mi directora y mi cantidad de integrantes. */
export function useMyTeam(repository: TeamRepository = supabaseTeamRepository) {
  const load = useCallback(() => repository.myTeam(), [repository]);
  return useLoad<MyTeam>(load);
}

/**
 * Resumen de mi equipo en un mes (el actual por defecto; se puede ir a meses anteriores).
 * Solo consulta si de verdad tengo integrantes (`enabled`), para no hacer un pedido inútil a
 * quien no es directora.
 */
export function useTeamMembers(
  enabled: boolean,
  repository: TeamRepository = supabaseTeamRepository,
) {
  const [today] = useState(() => todayIso());
  const [mes, setMes] = useState(() => monthStart(today));
  const canGoNext = !isCurrentOrFutureMonth(mes, today);

  // Cada resultado lleva el mes al que pertenece: así, al cambiar de mes nunca se ve lo del mes
  // anterior (useLoad conserva el estado viejo hasta que llega lo nuevo).
  const load = useCallback(async (): Promise<RepoResult<MonthMembers>> => {
    if (!enabled) return { ok: true, data: { mes, members: [] } };
    const result = await repository.members(mes);
    return result.ok ? { ok: true, data: { mes, members: result.data } } : result;
  }, [enabled, repository, mes]);
  const { state: loadedState, retry, refresh } = useLoad<MonthMembers>(load);

  const state = useMemo<LoadState<TeamMember[]>>(() => {
    if (loadedState.status !== 'ready') return loadedState;
    if (loadedState.data.mes !== mes) return { status: 'loading' };
    return { ...loadedState, data: loadedState.data.members };
  }, [loadedState, mes]);

  const prevMonth = useCallback(() => setMes((current) => addMonths(current, -1)), []);
  /** No pasa del mes actual. */
  const nextMonth = useCallback(
    () =>
      setMes((current) =>
        isCurrentOrFutureMonth(current, today) ? current : addMonths(current, 1),
      ),
    [today],
  );

  return { state, retry, refresh, mes, canGoNext, prevMonth, nextMonth };
}

export type ActionResult = { ok: true } | { ok: false; message: string };

function toResult(result: { ok: true } | { ok: false; message: string }): ActionResult {
  return result.ok ? { ok: true } : { ok: false, message: result.message };
}

/** Casos de uso de escritura: validan lo que escribe la usuaria y delegan en el repositorio. */
export function useTeamActions(repository: TeamRepository = supabaseTeamRepository) {
  const join = useCallback(
    async (text: string): Promise<ActionResult> => {
      const codigo = normalizeInviteCode(text);
      if (codigo === null) {
        return {
          ok: false,
          message: 'El código tiene 10 letras y números, por ejemplo 3F9A0C12BE.',
        };
      }
      return toResult(await repository.join(codigo));
    },
    [repository],
  );

  const leave = useCallback(async () => toResult(await repository.leave()), [repository]);
  const setSharing = useCallback(
    async (comparte: boolean) => toResult(await repository.setSharing(comparte)),
    [repository],
  );
  const removeMember = useCallback(
    async (memberId: string) => toResult(await repository.removeMember(memberId)),
    [repository],
  );

  return { join, leave, setSharing, removeMember };
}
