import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppIconButton } from './AppIconButton';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

describe('AppIconButton', () => {
  it('es un botón con el nombre que se le da', async () => {
    await render(<AppIconButton icon="close" accessibilityLabel="Cerrar" onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeTruthy();
  });

  it('llama a onPress al tocarlo', async () => {
    const onPress = jest.fn();
    await render(<AppIconButton icon="close" accessibilityLabel="Cerrar" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('deshabilitado no dispara onPress y lo informa', async () => {
    const onPress = jest.fn();
    await render(
      <AppIconButton icon="close" accessibilityLabel="Cerrar" onPress={onPress} disabled />,
    );

    const button = screen.getByRole('button', { name: 'Cerrar' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
  });
});
