import type { Attendance, Meeting, MeetingInput, MeetingScope } from '../domain/meeting';

export const MEETING_COLUMNS = 'id, user_id, titulo, descripcion, fecha, hora, lugar, alcance';

export type MeetingRow = {
  id: string;
  user_id: string;
  titulo: string;
  descripcion: string | null;
  fecha: string;
  /** Postgres devuelve «19:30:00». */
  hora: string | null;
  lugar: string | null;
  alcance: string;
};

export type AttendanceRow = { meeting_id: string; member_id: string; asistio: boolean };

export function toMeeting(row: MeetingRow): Meeting {
  return {
    id: row.id,
    userId: row.user_id,
    titulo: row.titulo,
    descripcion: row.descripcion,
    fecha: row.fecha,
    hora: row.hora ? row.hora.slice(0, 5) : null,
    lugar: row.lugar,
    alcance: row.alcance === 'primera_linea' ? 'primera_linea' : ('todo' as MeetingScope),
  };
}

export function toWritableMeeting(input: MeetingInput) {
  return {
    titulo: input.titulo,
    descripcion: input.descripcion,
    fecha: input.fecha,
    hora: input.hora,
    lugar: input.lugar,
    alcance: input.alcance,
  };
}

export function toAttendance(row: AttendanceRow): Attendance {
  return { meetingId: row.meeting_id, memberId: row.member_id, asistio: row.asistio };
}
