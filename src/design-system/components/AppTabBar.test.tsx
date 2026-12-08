import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppTabBar, type AppTabBarItem } from './AppTabBar';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

function item(label: string, focused = false): AppTabBarItem {
  return { key: label, label, icon: 'home', focused, onPress: jest.fn() };
}

describe('AppTabBar', () => {
  it('muestra cada pestaña con su nombre y marca la activa', async () => {
    const items = [item('Inicio', true), item('Clientas'), item('Ventas'), item('Más')];
    await render(
      <AppTabBar
        items={items}
        centerAction={{ label: 'Vender', icon: 'add', onPress: jest.fn() }}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Inicio' }).props.accessibilityState).toEqual({
      selected: true,
    });
    expect(screen.getByRole('tab', { name: 'Clientas' }).props.accessibilityState).toEqual({
      selected: false,
    });
  });

  it('pone la acción central entre las dos mitades y la llama al tocarla', async () => {
    const onSell = jest.fn();
    const items = [item('Inicio', true), item('Clientas'), item('Ventas'), item('Más')];
    await render(
      <AppTabBar items={items} centerAction={{ label: 'Vender', icon: 'add', onPress: onSell }} />,
    );

    const labels = screen.getAllByRole(/tab|button/).map((node) => node.props.accessibilityLabel);
    expect(labels).toEqual(['Inicio', 'Clientas', 'Vender', 'Ventas', 'Más']);

    await fireEvent.press(screen.getByRole('button', { name: 'Vender' }));
    expect(onSell).toHaveBeenCalled();
  });

  it('avisa qué pestaña se tocó', async () => {
    const items = [item('Inicio', true), item('Clientas')];
    await render(
      <AppTabBar
        items={items}
        centerAction={{ label: 'Vender', icon: 'add', onPress: jest.fn() }}
      />,
    );
    await fireEvent.press(screen.getByRole('tab', { name: 'Clientas' }));
    expect(items[1]?.onPress).toHaveBeenCalled();
  });
});
