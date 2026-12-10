import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppTimeField } from './AppTimeField';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

describe('AppTimeField', () => {
  it('pone los dos puntos mientras se escribe', async () => {
    const onChangeText = jest.fn();
    await render(<AppTimeField label="Hora" value="" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Hora'), '1930');

    expect(onChangeText).toHaveBeenCalledWith('19:30');
  });

  it('abre el selector, elige hora y minutos, y se cierra con Listo', async () => {
    const onChangeText = jest.fn();
    const { rerender } = await render(
      <AppTimeField label="Hora (opcional)" value="" onChangeText={onChangeText} />,
    );

    expect(screen.queryByLabelText('19 horas')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Elegir hora de hora'));
    await fireEvent.press(screen.getByLabelText('19 horas'));
    expect(onChangeText).toHaveBeenLastCalledWith('19:00');

    await rerender(
      <AppTimeField label="Hora (opcional)" value="19:00" onChangeText={onChangeText} />,
    );
    expect(screen.getByLabelText('19 horas').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );

    await fireEvent.press(screen.getByLabelText('30 minutos'));
    expect(onChangeText).toHaveBeenLastCalledWith('19:30');

    await fireEvent.press(screen.getByText('Listo'));
    expect(screen.queryByLabelText('19 horas')).toBeNull();
  });

  it('con los minutos ya elegidos, al tocar una hora los conserva', async () => {
    const onChangeText = jest.fn();
    await render(<AppTimeField label="Hora" value="10:45" onChangeText={onChangeText} />);

    await fireEvent.press(screen.getByLabelText('Elegir hora de hora'));
    await fireEvent.press(screen.getByLabelText('18 horas'));

    expect(onChangeText).toHaveBeenCalledWith('18:45');
  });

  it('deshabilitado no abre el selector', async () => {
    await render(<AppTimeField label="Hora" value="" onChangeText={jest.fn()} editable={false} />);

    await fireEvent.press(screen.getByLabelText('Elegir hora de hora'));

    expect(screen.queryByLabelText('19 horas')).toBeNull();
  });
});
