import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useTaskActions } from '@/features/agenda/application/useAgenda';

import { useTeamDirectory } from '@/features/team/application/useTeamDirectory';

import { useMeeting, useMeetingActions, useMeetingAttendance } from '../application/useMeetings';
import type { Meeting } from '../domain/meeting';
import { MeetingDetailScreen } from './MeetingDetailScreen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/ui/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('@/core/auth/session', () => ({
  useSession: () => ({ session: { user: { id: 'dir1' } }, loading: false }),
}));
jest.mock('@/features/agenda/application/useAgenda', () => ({ useTaskActions: jest.fn() }));
jest.mock('../application/useMeetings', () => ({
  useMeeting: jest.fn(),
  useMeetingActions: jest.fn(),
  useMeetingAttendance: jest.fn(),
}));
jest.mock('@/features/team/application/useTeamDirectory', () => ({ useTeamDirectory: jest.fn() }));

const FUTURE = '2099-12-17';
const PAST = '2020-12-17';

const reunion: Meeting = {
  id: 'm1',
  userId: 'dir1',
  titulo: 'Lanzamiento',
  descripcion: 'Novedades del mes',
  fecha: FUTURE,
  hora: '19:30',
  lugar: 'Casa de Ana',
  alcance: 'todo',
};

function setup(meeting: Meeting) {
  const create = jest.fn().mockResolvedValue({ ok: true });
  const setAttendance = jest.fn().mockResolvedValue({ ok: true });
  jest.mocked(useTaskActions).mockReturnValue({
    create,
    update: jest.fn(),
    complete: jest.fn(),
    remove: jest.fn(),
  });
  jest
    .mocked(useMeetingActions)
    .mockReturnValue({ save: jest.fn(), remove: jest.fn(), setAttendance });
  const retry = jest.fn();
  jest
    .mocked(useMeeting)
    .mockReturnValue({ state: { status: 'ready', data: meeting }, retry, refresh: jest.fn() });
  jest.mocked(useMeetingAttendance).mockReturnValue({
    state: { status: 'ready', data: [{ meetingId: 'm1', memberId: 'p2', asistio: true }] },
    retry,
    refresh: jest.fn(),
  });
  jest.mocked(useTeamDirectory).mockReturnValue({
    state: {
      status: 'ready',
      data: [
        { id: 'p1', nombre: 'Ana', nivel: 1, patrocinadoraId: 'dir1' },
        { id: 'p2', nombre: 'Marta', nivel: 1, patrocinadoraId: 'dir1' },
        { id: 'p3', nombre: 'Lucía', nivel: 2, patrocinadoraId: 'p1' },
      ],
    },
    retry,
    refresh: jest.fn(),
  });
  return { create, setAttendance };
}

describe('MeetingDetailScreen', () => {
  it('agrega la reunión a la agenda con el título correcto', async () => {
    const { create } = setup({ ...reunion, userId: 'otra' });
    await render(<MeetingDetailScreen id="m1" />);
    await fireEvent.press(screen.getByText('Agregar a mi agenda'));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        titulo: 'Reunión: Lanzamiento · 19:30 · Casa de Ana',
        fecha: '17/12/2099',
      }),
    );
    expect(await screen.findByText('Listo, la agregaste a tu agenda.')).toBeTruthy();
    expect(screen.getByText('Ver mi agenda')).toBeTruthy();
  });

  it('siendo la dueña muestra la asistencia y marca «Vino»', async () => {
    const { setAttendance } = setup({ ...reunion, fecha: PAST });
    await render(<MeetingDetailScreen id="m1" />);
    expect(screen.getByText('Asistencia')).toBeTruthy();
    expect(screen.getByText('Vinieron 1 de 3')).toBeTruthy();
    expect(screen.getByText('Lucía')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Vino: Ana'));
    await waitFor(() => expect(setAttendance).toHaveBeenCalledWith('m1', 'p1', true));
    expect(await screen.findByText('Vinieron 2 de 3')).toBeTruthy();
  });

  it('una reunión futura no muestra los botones de asistencia', async () => {
    setup(reunion);
    await render(<MeetingDetailScreen id="m1" />);
    expect(screen.queryByText('Asistencia')).toBeNull();
    expect(screen.queryByLabelText('Vino: Ana')).toBeNull();
    expect(
      screen.getByText('Vas a poder marcar la asistencia desde el día de la reunión.'),
    ).toBeTruthy();
  });

  it('con alcance de primera línea no lista a las de otros niveles', async () => {
    setup({ ...reunion, alcance: 'primera_linea', fecha: PAST });
    await render(<MeetingDetailScreen id="m1" />);
    expect(screen.queryByText('Lucía')).toBeNull();
    expect(screen.getByText('Vinieron 1 de 2')).toBeTruthy();
  });
});
