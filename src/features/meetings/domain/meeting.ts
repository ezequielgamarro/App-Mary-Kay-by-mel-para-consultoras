import { formatDateAr, parseDateAr } from '@/core/date/dates';
import { longDateLabel, weekdayShort } from '@/core/date/calendar';

/** Quiénes ven la reunión: solo las que sumó la directora, o todo su equipo. */
export type MeetingScope = 'primera_linea' | 'todo';

export const MEETING_SCOPES: { scope: MeetingScope; label: string; help: string }[] = [
  { scope: 'todo', label: 'Todo mi equipo', help: 'La ven todas, de cualquier nivel.' },
  {
    scope: 'primera_linea',
    label: 'Solo mi primera línea',
    help: 'La ven solo las que sumaste vos.',
  },
];

export type Meeting = {
  id: string;
  /** Quién la creó (la directora). */
  userId: string;
  titulo: string;
  descripcion: string | null;
  /** AAAA-MM-DD. */
  fecha: string;
  /** «19:30», o null si no tiene hora. */
  hora: string | null;
  lugar: string | null;
  alcance: MeetingScope;
};

export type MeetingInput = Omit<Meeting, 'id' | 'userId'>;

/** Lo que escribe la directora. */
export type MeetingForm = {
  titulo: string;
  descripcion: string;
  /** DD/MM/AAAA. */
  fecha: string;
  /** HH:MM o vacío. */
  hora: string;
  lugar: string;
  alcance: MeetingScope;
};

export type MeetingField = 'titulo' | 'descripcion' | 'fecha' | 'hora' | 'lugar';

export type MeetingBuildResult =
  { ok: true; input: MeetingInput } | { ok: false; field: MeetingField; message: string };

/** «1930», «19.30» o «19:30» → «19:30»; null si no es una hora válida. */
export function parseHour(text: string): string | null {
  const digits = text.replace(/\D/g, '');
  if (digits.length < 1 || digits.length > 4) return null;
  const hours = Number(digits.length <= 2 ? digits : digits.slice(0, digits.length - 2));
  const minutes = digits.length <= 2 ? 0 : Number(digits.slice(-2));
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Pone los dos puntos mientras se escribe la hora: «193» → «19:3». */
export function maskHourInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

export function emptyMeetingForm(): MeetingForm {
  return { titulo: '', descripcion: '', fecha: '', hora: '', lugar: '', alcance: 'todo' };
}

export function meetingToForm(meeting: Meeting): MeetingForm {
  return {
    titulo: meeting.titulo,
    descripcion: meeting.descripcion ?? '',
    fecha: formatDateAr(meeting.fecha),
    hora: meeting.hora ?? '',
    lugar: meeting.lugar ?? '',
    alcance: meeting.alcance,
  };
}

/** Valida el formulario de una reunión. */
export function buildMeetingInput(form: MeetingForm): MeetingBuildResult {
  const titulo = form.titulo.trim();
  if (titulo === '') {
    return { ok: false, field: 'titulo', message: 'Escribí el tema de la reunión.' };
  }
  if (titulo.length > 80) {
    return { ok: false, field: 'titulo', message: 'El tema puede tener hasta 80 letras.' };
  }
  const fecha = parseDateAr(form.fecha);
  if (!fecha) {
    return { ok: false, field: 'fecha', message: 'Elegí la fecha de la reunión.' };
  }
  let hora: string | null = null;
  if (form.hora.trim() !== '') {
    hora = parseHour(form.hora);
    if (!hora) return { ok: false, field: 'hora', message: 'Escribí la hora así: 19:30.' };
  }
  const descripcion = form.descripcion.trim();
  if (descripcion.length > 1000) {
    return {
      ok: false,
      field: 'descripcion',
      message: 'La descripción puede tener hasta 1000 letras.',
    };
  }
  const lugar = form.lugar.trim();
  if (lugar.length > 200) {
    return { ok: false, field: 'lugar', message: 'El lugar puede tener hasta 200 letras.' };
  }
  return {
    ok: true,
    input: {
      titulo,
      descripcion: descripcion === '' ? null : descripcion,
      fecha,
      hora,
      lugar: lugar === '' ? null : lugar,
      alcance: form.alcance,
    },
  };
}

/** «mié 17 de diciembre de 2026 · 19:30». */
export function meetingWhen(meeting: Pick<Meeting, 'fecha' | 'hora'>): string {
  const day = `${weekdayShort(meeting.fecha)} ${longDateLabel(meeting.fecha)}`;
  return meeting.hora ? `${day} · ${meeting.hora}` : day;
}

/** Próximas (desde hoy) ordenadas de la más cercana a la más lejana. */
export function upcomingMeetings(meetings: Meeting[], today: string): Meeting[] {
  return meetings
    .filter((meeting) => meeting.fecha >= today)
    .sort((a, b) => (a.fecha + (a.hora ?? '')).localeCompare(b.fecha + (b.hora ?? '')));
}

/** Pasadas, de la más reciente a la más vieja. */
export function pastMeetings(meetings: Meeting[], today: string): Meeting[] {
  return meetings
    .filter((meeting) => meeting.fecha < today)
    .sort((a, b) => (b.fecha + (b.hora ?? '')).localeCompare(a.fecha + (a.hora ?? '')));
}

/** Título de la tarea que se agrega a la agenda: «Reunión: Lanzamiento · 19:30 · Casa de Ana». */
export function meetingTaskTitle(meeting: Pick<Meeting, 'titulo' | 'hora' | 'lugar'>): string {
  const parts = [`Reunión: ${meeting.titulo}`];
  if (meeting.hora) parts.push(meeting.hora);
  if (meeting.lugar) parts.push(meeting.lugar);
  return parts.join(' · ').slice(0, 200);
}

/** Una marca de asistencia. */
export type Attendance = { meetingId: string; memberId: string; asistio: boolean };

/** Por integrante: a cuántas reuniones (de las que ya pasaron y se marcaron) fue. */
export type AttendanceSummary = { memberId: string; fue: number; marcadas: number };

export function summarizeAttendance(records: Attendance[]): Map<string, AttendanceSummary> {
  const result = new Map<string, AttendanceSummary>();
  for (const record of records) {
    const current = result.get(record.memberId) ?? {
      memberId: record.memberId,
      fue: 0,
      marcadas: 0,
    };
    current.marcadas += 1;
    if (record.asistio) current.fue += 1;
    result.set(record.memberId, current);
  }
  return result;
}

/** «Fue a 3 de 4 reuniones». */
export function attendanceText(summary: AttendanceSummary): string {
  return `Fue a ${summary.fue} de ${summary.marcadas} ${summary.marcadas === 1 ? 'reunión' : 'reuniones'}`;
}
