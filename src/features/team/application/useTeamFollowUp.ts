import { useCallback } from 'react';

import { addDays, addMonths, monthStart } from '@/core/date/dates';
import type { RepoResult } from '@/core/data/repoResult';
import { useToday } from '@/core/date/useToday';
import { useLoad } from '@/core/data/useLoad';
import { supabaseActivityGoalRepository } from '@/features/goals/data/supabaseActivityGoalRepository';
import {
  memberGoalText,
  summarizeTeamGoals,
  type MemberGoalSummary,
} from '@/features/goals/domain/activityGoal';
import type { ActivityGoalRepository } from '@/features/goals/domain/activityGoalRepository';
import { supabaseMeetingRepository } from '@/features/meetings/data/supabaseMeetingRepository';
import { attendanceText, summarizeAttendance } from '@/features/meetings/domain/meeting';
import type { MeetingRepository } from '@/features/meetings/domain/meetingRepository';

/** Lo que la directora ve de cada integrante además de los pedidos: metas y asistencia. */
export type MemberFollowUp = {
  /** «2 de 3 metas cumplidas · 1 atrasada»; null si no tiene metas o no comparte. */
  metas: string | null;
  atrasadas: number;
  /** «Fue a 3 de 4 reuniones»; null si nunca se le marcó asistencia. */
  asistencia: string | null;
};

export type TeamFollowUp = {
  byMember: Map<string, MemberFollowUp>;
  /** Cuántas integrantes van atrasadas en al menos una meta. */
  conAtraso: number;
};

/** Junta metas y asistencia por integrante. Si una de las dos no carga, se muestra la otra. */
export function buildFollowUp(
  goals: MemberGoalSummary[],
  attendance: ReturnType<typeof summarizeAttendance>,
): TeamFollowUp {
  const byMember = new Map<string, MemberFollowUp>();
  const entry = (id: string) => byMember.get(id) ?? { metas: null, atrasadas: 0, asistencia: null };
  for (const summary of goals) {
    byMember.set(summary.memberId, {
      ...entry(summary.memberId),
      metas: memberGoalText(summary),
      atrasadas: summary.atrasadas,
    });
  }
  for (const summary of attendance.values()) {
    byMember.set(summary.memberId, {
      ...entry(summary.memberId),
      asistencia: attendanceText(summary),
    });
  }
  return { byMember, conAtraso: goals.filter((summary) => summary.atrasadas > 0).length };
}

/** Metas (período actual) y asistencia a mis reuniones de cada integrante de mi equipo. */
export function useTeamFollowUp(
  enabled: boolean,
  goals: ActivityGoalRepository = supabaseActivityGoalRepository,
  meetings: MeetingRepository = supabaseMeetingRepository,
) {
  const today = useToday();
  const load = useCallback(async (): Promise<RepoResult<TeamFollowUp>> => {
    if (!enabled) return { ok: true, data: { byMember: new Map(), conAtraso: 0 } };
    const [goalsResult, attendanceResult] = await Promise.all([
      goals.team(today),
      meetings.myMeetingsAttendance(
        monthStart(today),
        addDays(addMonths(monthStart(today), 1), -1),
      ),
    ]);
    if (!goalsResult.ok && !attendanceResult.ok) return goalsResult;
    return {
      ok: true,
      data: buildFollowUp(
        goalsResult.ok ? summarizeTeamGoals(goalsResult.data, today) : [],
        summarizeAttendance(attendanceResult.ok ? attendanceResult.data : []),
      ),
    };
  }, [enabled, goals, meetings, today]);
  return useLoad<TeamFollowUp>(load);
}
