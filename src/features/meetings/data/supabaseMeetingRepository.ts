import type { RepoResult } from '@/core/data/repoResult';
import { supabase } from '@/core/supabase/client';

import type { MeetingRepository } from '../domain/meetingRepository';
import {
  MEETING_COLUMNS,
  toAttendance,
  toMeeting,
  toWritableMeeting,
  type AttendanceRow,
  type MeetingRow,
} from './meetingMapper';

const GENERIC_ERROR = 'No pudimos completar la acción. Revisá tu conexión y probá de nuevo.';

function fail<T>(error: object): RepoResult<T> {
  // El detalle técnico va solo al log; la usuaria ve un mensaje claro.
  console.warn('[reuniones] error de Supabase', error);
  return { ok: false, message: GENERIC_ERROR };
}

export const supabaseMeetingRepository: MeetingRepository = {
  async list() {
    const { data, error } = await supabase
      .from('meetings')
      .select(MEETING_COLUMNS)
      .order('fecha', { ascending: true })
      .limit(500)
      .returns<MeetingRow[]>();
    if (error) return fail(error);
    return { ok: true, data: data.map(toMeeting) };
  },

  async get(id) {
    const { data, error } = await supabase
      .from('meetings')
      .select(MEETING_COLUMNS)
      .eq('id', id)
      .maybeSingle<MeetingRow>();
    if (error) return fail(error);
    return { ok: true, data: data ? toMeeting(data) : null };
  },

  async create(input) {
    const { data, error } = await supabase
      .from('meetings')
      .insert(toWritableMeeting(input))
      .select(MEETING_COLUMNS)
      .single<MeetingRow>();
    if (error) return fail(error);
    return { ok: true, data: toMeeting(data) };
  },

  async update(id, input) {
    const { data, error } = await supabase
      .from('meetings')
      .update(toWritableMeeting(input))
      .eq('id', id)
      .select(MEETING_COLUMNS)
      .single<MeetingRow>();
    if (error) return fail(error);
    return { ok: true, data: toMeeting(data) };
  },

  async remove(id) {
    const { error } = await supabase.from('meetings').delete().eq('id', id);
    if (error) return fail(error);
    return { ok: true, data: null };
  },

  async attendance(meetingId) {
    const { data, error } = await supabase
      .from('meeting_attendance')
      .select('meeting_id, member_id, asistio')
      .eq('meeting_id', meetingId)
      .returns<AttendanceRow[]>();
    if (error) return fail(error);
    return { ok: true, data: data.map(toAttendance) };
  },

  async myMeetingsAttendance(desde, hasta) {
    // La política deja ver la asistencia de mis reuniones y la mía; el filtro por mis reuniones
    // lo hace el join con `meetings!inner` sobre las que creé.
    const { data: userData } = await supabase.auth.getUser();
    const me = userData.user?.id;
    if (!me) return { ok: true, data: [] };
    const { data, error } = await supabase
      .from('meeting_attendance')
      .select('meeting_id, member_id, asistio, meetings!inner(user_id)')
      .eq('meetings.user_id', me)
      .gte('meetings.fecha', desde)
      .lte('meetings.fecha', hasta)
      .limit(5000)
      .returns<AttendanceRow[]>();
    if (error) return fail(error);
    return { ok: true, data: data.map(toAttendance) };
  },

  async setAttendance(meetingId, memberId, asistio) {
    // Sin upsert: solo `asistio` se puede actualizar. Primero se actualiza y, si no había marca,
    // se crea.
    const updated = await supabase
      .from('meeting_attendance')
      .update({ asistio })
      .eq('meeting_id', meetingId)
      .eq('member_id', memberId)
      .select('member_id');
    if (updated.error) return fail(updated.error);
    if (updated.data && updated.data.length > 0) return { ok: true, data: null };
    const { error } = await supabase
      .from('meeting_attendance')
      .insert({ meeting_id: meetingId, member_id: memberId, asistio });
    if (error && 'code' in error && error.code === '23505') {
      // Doble toque: la marca se creó entre la actualización y el alta. Se actualiza de nuevo.
      const retry = await supabase
        .from('meeting_attendance')
        .update({ asistio })
        .eq('meeting_id', meetingId)
        .eq('member_id', memberId);
      if (retry.error) return fail(retry.error);
      return { ok: true, data: null };
    }
    if (error) return fail(error);
    return { ok: true, data: null };
  },
};
