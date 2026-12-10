import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';
import type { RepoResult } from '@/core/data/repoResult';
import { useTeamDirectory } from '@/features/team/application/useTeamDirectory';

import { supabaseMeetingRepository } from '../data/supabaseMeetingRepository';
import {
  buildMeetingInput,
  type Attendance,
  type Meeting,
  type MeetingField,
  type MeetingForm,
} from '../domain/meeting';
import type { MeetingRepository } from '../domain/meetingRepository';

export { useTeamDirectory };

/** Reuniones propias y de mi directora. */
export function useMeetings(repository: MeetingRepository = supabaseMeetingRepository) {
  const load = useCallback(() => repository.list(), [repository]);
  return useLoad<Meeting[]>(load, 'meetings');
}

/** Una reunión por id; sin id (reunión nueva) devuelve «no hay reunión». */
export function useMeeting(
  id: string | undefined,
  repository: MeetingRepository = supabaseMeetingRepository,
) {
  const load = useCallback(
    () =>
      id
        ? repository.get(id)
        : Promise.resolve<RepoResult<Meeting | null>>({ ok: true, data: null }),
    [id, repository],
  );
  return useLoad<Meeting | null>(load, id ? `meeting:${id}` : undefined);
}

/** Asistencia de una reunión (la directora ve la de todas; la consultora, solo la suya). */
export function useMeetingAttendance(
  meetingId: string,
  repository: MeetingRepository = supabaseMeetingRepository,
) {
  const load = useCallback(() => repository.attendance(meetingId), [meetingId, repository]);
  return useLoad<Attendance[]>(load);
}

export type SaveMeetingResult =
  { ok: true; meeting: Meeting } | { ok: false; message: string; field?: MeetingField };

export type MeetingActionResult = { ok: true } | { ok: false; message: string };

/** Casos de uso de escritura: validan el formulario y delegan en el repositorio. */
export function useMeetingActions(repository: MeetingRepository = supabaseMeetingRepository) {
  const save = useCallback(
    async (form: MeetingForm, id?: string): Promise<SaveMeetingResult> => {
      const built = buildMeetingInput(form);
      if (!built.ok) return { ok: false, message: built.message, field: built.field };
      const result = id
        ? await repository.update(id, built.input)
        : await repository.create(built.input);
      return result.ok
        ? { ok: true, meeting: result.data }
        : { ok: false, message: result.message };
    },
    [repository],
  );

  const remove = useCallback(
    async (id: string): Promise<MeetingActionResult> => {
      const result = await repository.remove(id);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  const setAttendance = useCallback(
    async (meetingId: string, memberId: string, asistio: boolean): Promise<MeetingActionResult> => {
      const result = await repository.setAttendance(meetingId, memberId, asistio);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  return { save, remove, setAttendance };
}
