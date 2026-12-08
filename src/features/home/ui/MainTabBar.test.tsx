import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { MainTabBar } from './MainTabBar';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

type Props = ComponentProps<typeof MainTabBar>;

function setup(focusedIndex = 0, prevented = false) {
  const navigateToTab = jest.fn();
  const emitter = { emit: jest.fn(() => ({ defaultPrevented: prevented })) };
  const props = {
    state: {
      index: focusedIndex,
      routes: ['index', 'clientas', 'ventas', 'mas'].map((name) => ({ key: `${name}-k`, name })),
    },
    descriptors: {},
    emitter,
    navigateToTab,
    insets: { top: 0, bottom: 24, left: 0, right: 0 },
  } as unknown as Props;
  return { props, navigateToTab, emitter };
}

beforeEach(() => jest.clearAllMocks());

describe('MainTabBar', () => {
  it('muestra Inicio, Clientas, Vender, Mis ventas y Más, en ese orden', async () => {
    await render(<MainTabBar {...setup().props} />);
    const labels = screen.getAllByRole(/tab|button/).map((node) => node.props.accessibilityLabel);
    expect(labels).toEqual(['Inicio', 'Clientas', 'Vender', 'Mis ventas', 'Más']);
  });

  it('tocar una pestaña inactiva navega a ella', async () => {
    const { props, navigateToTab } = setup(0);
    await render(<MainTabBar {...props} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Clientas' }));
    expect(navigateToTab).toHaveBeenCalledWith('clientas-k');
  });

  it('tocar la pestaña activa no vuelve a navegar', async () => {
    const { props, navigateToTab } = setup(0);
    await render(<MainTabBar {...props} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Inicio' }));
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it('respeta a quien cancela el toque', async () => {
    const { props, navigateToTab } = setup(0, true);
    await render(<MainTabBar {...props} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Clientas' }));
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it('«Vender» abre el registro de una venta', async () => {
    await render(<MainTabBar {...setup().props} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Vender' }));
    expect(mockPush).toHaveBeenCalledWith('/ventas/nueva');
  });
});
