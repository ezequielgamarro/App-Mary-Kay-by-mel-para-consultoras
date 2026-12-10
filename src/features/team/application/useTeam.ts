import { useCallback, useEffect, useMemo, useState } from 'react';

import { addMonths, isCurrentOrFutureMonth, monthStart } from '@/core/date/dates';
import { useToday } from '@/core/date/useToday';
import { useLoad, type LoadState } from '@/core/data/useLoad';
import type { RepoResult } from '@/core/data/repoResult';

import { kvTeamSeenStore } from '../data/kvTeamSeenStore';
import { supabaseTeamRepository } from '../data/supabaseTeamRepository';
import {
  latestLoadedAt,
  normalizeInviteCode,
  teamNews,
  type MyTeam,
  type TeamActivity,
  type TeamMember,
  type TeamNews,
} from '../domain/team';
import type { TeamRepository, TeamSeenStore } from '../domain/teamRepository';

type MonthMembers = { mes: string; members: TeamMember[] };

/** Mi código, mi directora y mi cantidad de integrantes. */
export function useMyTeam(repository: TeamRepository = supabaseTeamRepository) {
  const load = useCallback(() => repository.myTeam(), [repository]);
  return useLoad<MyTeam>(load);
}

/**
 * Mi equipo (los niveles que permite mi plan) en un mes (el actual por defecto; se puede ir a meses anteriores).
 * Solo consulta si de verdad tengo integrantes (`enabled`), para no hacer un pedido inútil a
 * quien no es directora.
 */
export function useTeamMembers(
  enabled: boolean,
  repository: TeamRepository = supabaseTeamRepository,
) {
  const today = useToday();
  const [mes, setMes] = useState(() => monthStart(today));
  const canGoNext = !isCurrentOrFutureMonth(mes, today);

  // Cada resultado lleva el mes al que pertenece: así, al cambiar de mes nunca se ve lo del mes
  // anterior (useLoad conserva el estado viejo hasta que llega lo nuevo).
  const load = useCallback(async (): Promise<RepoResult<MonthMembers>> => {
    if (!enabled) return { ok: true, data: { mes, members: [] } };
    const result = await repository.tree(mes);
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

/** Novedades del equipo: pedidos cargados en los últimos días (30 por defecto). */
export function useTeamActivity(
  enabled: boolean,
  repository: TeamRepository = supabaseTeamRepository,
  dias = 30,
) {
  const load = useCallback(async (): Promise<RepoResult<TeamActivity[]>> => {
    if (!enabled) return { ok: true, data: [] };
    return repository.activity(dias);
  }, [enabled, repository, dias]);
  return useLoad<TeamActivity[]>(load);
}

/**
 * Marca las novedades como vistas: guarda el momento del pedido más reciente que se mostró (así no
 * depende del reloj del teléfono). No hace nada hasta que las novedades llegaron.
 */
export function useMarkTeamSeen(
  activity: TeamActivity[] | null,
  store: TeamSeenStore = kvTeamSeenStore,
) {
  useEffect(() => {
    const latest = activity ? latestLoadedAt(activity) : null;
    if (latest === null) return;
    void store.get().then((seen) => {
      if (seen === null || new Date(latest) > new Date(seen)) return store.set(latest);
    });
  }, [activity, store]);
}

/**
 * Aviso del inicio: pedidos del equipo cargados desde la última vez que lo vio. Si no hay equipo,
 * si no hay nada nuevo o si algo falla, el resultado es `null` y no se muestra nada.
 */
export function useTeamNews(
  repository: TeamRepository = supabaseTeamRepository,
  store: TeamSeenStore = kvTeamSeenStore,
  dias = 14,
) {
  const load = useCallback(async (): Promise<RepoResult<TeamNews | null>> => {
    const [activity, seen] = await Promise.all([repository.activity(dias), store.get()]);
    if (!activity.ok) return activity;
    return { ok: true, data: teamNews(activity.data, seen) };
  }, [repository, store, dias]);
  const { state, refresh } = useLoad<TeamNews | null>(load);
  return { news: state.status === 'ready' ? state.data : null, refresh };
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
