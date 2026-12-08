import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { defaultLogout } from '@/features/settings/application/logout';

import { MoreScreen } from './MoreScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/features/settings/application/logout', () => ({ defaultLogout: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

describe('MoreScreen', () => {
  it('abre cada sección', async () => {
    await render(<MoreScreen />);
    await fireEvent.press(screen.getByLabelText('Gastos'));
    expect(mockPush).toHaveBeenCalledWith('/gastos');
    await fireEvent.press(screen.getByLabelText('Ajustes'));
    expect(mockPush).toHaveBeenCalledWith('/ajustes');
  });

  it('pide confirmación y cierra sesión cancelando los avisos (mismo camino que Ajustes)', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await render(<MoreScreen />);
    await fireEvent.press(screen.getByLabelText('Cerrar sesión'));

    expect(defaultLogout).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    buttons.find((button) => button.text === 'Cerrar sesión')?.onPress?.();
    expect(defaultLogout).toHaveBeenCalled();
  });

  it('cancelar no cierra la sesión', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await render(<MoreScreen />);
    await fireEvent.press(screen.getByLabelText('Cerrar sesión'));
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    expect(buttons.find((button) => button.text === 'Cancelar')?.style).toBe('cancel');
    expect(defaultLogout).not.toHaveBeenCalled();
  });

  it('si falla, avisa en lugar de quedarse callada', async () => {
    jest.mocked(defaultLogout).mockRejectedValueOnce(new Error('sin red'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await render(<MoreScreen />);
    await fireEvent.press(screen.getByLabelText('Cerrar sesión'));
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    buttons.find((button) => button.text === 'Cerrar sesión')?.onPress?.();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(alert).toHaveBeenLastCalledWith(
      'No pudimos cerrar la sesión',
      'Probá de nuevo en un momento.',
    );
  });
});
