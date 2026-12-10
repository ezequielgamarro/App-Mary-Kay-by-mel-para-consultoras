import {
  attendanceText,
  buildMeetingInput,
  emptyMeetingForm,
  maskHourInput,
  meetingTaskTitle,
  parseHour,
  pastMeetings,
  summarizeAttendance,
  upcomingMeetings,
  type Meeting,
  type MeetingForm,
} from './meeting';

function meeting(id: string, fecha: string, hora: string | null = null): Meeting {
  return {
    id,
    userId: 'u1',
    titulo: id,
    descripcion: null,
    fecha,
    hora,
    lugar: null,
    alcance: 'todo',
  };
}

const validForm: MeetingForm = {
  ...emptyMeetingForm(),
  titulo: ' Lanzamiento ',
  fecha: '17/12/2026',
  hora: '1930',
  lugar: 'Casa de Ana',
};

describe('parseHour', () => {
  it('entiende «1930», «9» y «19.30»', () => {
    expect(parseHour('1930')).toBe('19:30');
    expect(parseHour('9')).toBe('09:00');
    expect(parseHour('19.30')).toBe('19:30');
  });

  it('rechaza horas imposibles', () => {
    expect(parseHour('25:00')).toBeNull();
    expect(parseHour('1960')).toBeNull();
    expect(parseHour('')).toBeNull();
  });
});

describe('maskHourInput', () => {
  it('pone los dos puntos mientras se escribe', () => {
    expect(maskHourInput('1')).toBe('1');
    expect(maskHourInput('193')).toBe('19:3');
    expect(maskHourInput('19305')).toBe('19:30');
  });
});

describe('buildMeetingInput', () => {
  it('pide el tema', () => {
    const result = buildMeetingInput({ ...validForm, titulo: '  ' });
    expect(result).toMatchObject({ ok: false, field: 'titulo' });
  });

  it('pide una fecha válida', () => {
    const result = buildMeetingInput({ ...validForm, fecha: '' });
    expect(result).toMatchObject({ ok: false, field: 'fecha' });
  });

  it('rechaza una hora inválida', () => {
    const result = buildMeetingInput({ ...validForm, hora: '25:00' });
    expect(result).toMatchObject({ ok: false, field: 'hora' });
  });

  it('arma los datos limpios', () => {
    const result = buildMeetingInput(validForm);
    expect(result).toEqual({
      ok: true,
      input: {
        titulo: 'Lanzamiento',
        descripcion: null,
        fecha: '2026-12-17',
        hora: '19:30',
        lugar: 'Casa de Ana',
        alcance: 'todo',
      },
    });
  });

  it('acepta una reunión sin hora', () => {
    const result = buildMeetingInput({ ...validForm, hora: '' });
    expect(result).toMatchObject({ ok: true, input: { hora: null } });
  });
});

describe('próximas y pasadas', () => {
  const all = [
    meeting('a', '2026-12-20'),
    meeting('b', '2026-12-10', '20:00'),
    meeting('c', '2026-12-10', '09:00'),
    meeting('d', '2026-11-01'),
    meeting('e', '2026-11-20'),
  ];

  it('las próximas van de la más cercana a la más lejana, incluyendo hoy', () => {
    expect(upcomingMeetings(all, '2026-12-10').map((m) => m.id)).toEqual(['c', 'b', 'a']);
  });

  it('las pasadas van de la más reciente a la más vieja', () => {
    expect(pastMeetings(all, '2026-12-10').map((m) => m.id)).toEqual(['e', 'd']);
  });
});

describe('meetingTaskTitle', () => {
  it('suma hora y lugar si existen', () => {
    expect(meetingTaskTitle({ titulo: 'Lanzamiento', hora: '19:30', lugar: 'Casa de Ana' })).toBe(
      'Reunión: Lanzamiento · 19:30 · Casa de Ana',
    );
    expect(meetingTaskTitle({ titulo: 'Lanzamiento', hora: null, lugar: null })).toBe(
      'Reunión: Lanzamiento',
    );
  });
});

describe('asistencia', () => {
  it('cuenta a cuántas fue cada integrante', () => {
    const summary = summarizeAttendance([
      { meetingId: 'm1', memberId: 'p1', asistio: true },
      { meetingId: 'm2', memberId: 'p1', asistio: false },
      { meetingId: 'm3', memberId: 'p1', asistio: true },
      { meetingId: 'm1', memberId: 'p2', asistio: true },
    ]);
    expect(summary.get('p1')).toEqual({ memberId: 'p1', fue: 2, marcadas: 3 });
    expect(attendanceText(summary.get('p1')!)).toBe('Fue a 2 de 3 reuniones');
    expect(attendanceText(summary.get('p2')!)).toBe('Fue a 1 de 1 reunión');
  });
});
