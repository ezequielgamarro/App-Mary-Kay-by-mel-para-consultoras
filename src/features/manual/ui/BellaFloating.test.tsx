import { fireEvent, render, screen } from '@testing-library/react-native';

import { BellaFloating } from './BellaFloating';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

beforeEach(() => mockPush.mockClear());

describe('BellaFloating', () => {
  it('muestra el globito «¿Te ayudo?»', async () => {
    await render(<BellaFloating />);
    expect(screen.getByText('¿Te ayudo?')).toBeTruthy();
  });

  it('al tocarla abre el chat con Bella', async () => {
    await render(<BellaFloating />);
    await fireEvent.press(screen.getByLabelText('Preguntale a Bella'));
    expect(mockPush).toHaveBeenCalledWith('/manual/asistente');
  });
});
