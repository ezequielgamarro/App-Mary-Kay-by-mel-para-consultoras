import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppButton } from './AppButton';

describe('AppButton', () => {
  it('llama a onPress al tocarlo', async () => {
    const onPress = jest.fn();
    await render(<AppButton label="Guardar" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('no dispara onPress cuando está deshabilitado', async () => {
    const onPress = jest.fn();
    await render(<AppButton label="Guardar" onPress={onPress} disabled />);

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('mientras carga no dispara onPress y se informa ocupado', async () => {
    const onPress = jest.fn();
    await render(<AppButton label="Guardar" onPress={onPress} loading />);

    const button = screen.getByRole('button', { name: 'Guardar' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
  });
});
