import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useMeeting, useMeetingActions } from '../application/useMeetings';
import { MeetingFormScreen } from './MeetingFormScreen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack, replace: jest.fn() }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useMeetings', () => ({
  useMeeting: jest.fn(),
  useMeetingActions: jest.fn(),
}));

function setup(saveResult: object) {
  const actions = {
    save: jest.fn().mockResolvedValue(saveResult),
    remove: jest.fn(),
    setAttendance: jest.fn(),
  };
  jest.mocked(useMeetingActions).mockReturnValue(actions);
  jest.mocked(useMeeting).mockReturnValue({
    state: { status: 'ready', data: null },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  return actions;
}

beforeEach(() => mockBack.mockClear());

describe('MeetingFormScreen', () => {
  it('guarda con datos válidos y vuelve', async () => {
    const actions = setup({ ok: true, meeting: {} });
    await render(<MeetingFormScreen />);
    await fireEvent.changeText(screen.getByLabelText('Tema de la reunión'), 'Lanzamiento');
    await fireEvent.changeText(screen.getByLabelText('Hora (opcional)'), '1930');
    await fireEvent.press(screen.getByText('Guardar'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(actions.save).toHaveBeenCalledWith(
      expect.objectContaining({ titulo: 'Lanzamiento', hora: '19:30', alcance: 'todo' }),
      undefined,
    );
  });

  it('muestra el error del tema y no vuelve', async () => {
    setup({ ok: false, field: 'titulo', message: 'Escribí el tema de la reunión.' });
    await render(<MeetingFormScreen />);
    await fireEvent.press(screen.getByText('Guardar'));
    expect(await screen.findByText('Escribí el tema de la reunión.')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });
});
