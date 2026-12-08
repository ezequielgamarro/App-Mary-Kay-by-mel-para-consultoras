import { fireEvent, render, screen } from '@testing-library/react-native';

import { programas, type ProgramOrder } from '../domain/programs';
import { ProgramsSection } from './ProgramsSection';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

const order = (pedidoEl: string, puntos = 1500): ProgramOrder => ({
  pedidoEl,
  estado: 'recibido',
  puntos,
  descuentoPct: 40,
});

beforeEach(() => mockPush.mockClear());

describe('ProgramsSection', () => {
  it('muestra el recordatorio de la racha primero y el avance de cada programa', async () => {
    const data = programas([order('2026-10-03'), order('2026-11-02')], '2026-12-08');
    await render(<ProgramsSection data={data} />);

    expect(screen.getByText('No cortes tu racha de 2 meses')).toBeTruthy();
    expect(screen.getByText('2 de 3 meses para entrar')).toBeTruthy();
    expect(screen.getByText('3.000 pts')).toBeTruthy();
    expect(screen.getByText('Te faltan 600 puntos para Zafiro')).toBeTruthy();
  });

  it('festeja el nivel de Consultora Estrella alcanzado', async () => {
    const data = programas([order('2026-12-01', 3700)], '2026-12-08');
    await render(<ProgramsSection data={data} />);

    expect(screen.getByText('¡Sos Consultora Estrella Zafiro!')).toBeTruthy();
    expect(screen.getByText('Zafiro')).toBeTruthy();
  });

  it('las tarjetas llevan al detalle y el botón de dudas al chat', async () => {
    await render(<ProgramsSection data={programas([], '2026-12-08')} />);

    await fireEvent.press(screen.getByRole('button', { name: /^Círculo Rosa/ }));
    expect(mockPush).toHaveBeenCalledWith('/programas');
    await fireEvent.press(screen.getByText('¿Dudas? Preguntale a Bella'));
    expect(mockPush).toHaveBeenCalledWith('/manual/asistente');
  });
});
