import { render, screen } from '@testing-library/react-native';

import { useTeamDirectory } from '@/features/team/application/useTeamDirectory';

import { useMeetings } from '../application/useMeetings';
import { MeetingsScreen } from './MeetingsScreen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/auth/session', () => ({
  useSession: () => ({ session: { user: { id: 'u1' } }, loading: false }),
}));
jest.mock('@/features/team/application/useTeamDirectory', () => ({ useTeamDirectory: jest.fn() }));
jest.mock('../application/useMeetings', () => ({ useMeetings: jest.fn() }));

function setup(people: { id: string; nombre: string; nivel: number; patrocinadoraId: null }[]) {
  jest.mocked(useMeetings).mockReturnValue({
    state: { status: 'ready', data: [] },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  jest.mocked(useTeamDirectory).mockReturnValue({
    state: { status: 'ready', data: people },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
}

describe('MeetingsScreen', () => {
  it('sin equipo esconde «Nueva reunión» y explica el vacío', async () => {
    setup([]);
    await render(<MeetingsScreen />);
    expect(screen.queryByText('Nueva reunión')).toBeNull();
    expect(
      screen.getByText('Cuando tu directora arme una reunión, la vas a ver acá.'),
    ).toBeTruthy();
  });

  it('con equipo muestra «Nueva reunión»', async () => {
    setup([{ id: 'p1', nombre: 'Ana', nivel: 1, patrocinadoraId: null }]);
    await render(<MeetingsScreen />);
    expect(screen.getByText('Nueva reunión')).toBeTruthy();
  });
});
