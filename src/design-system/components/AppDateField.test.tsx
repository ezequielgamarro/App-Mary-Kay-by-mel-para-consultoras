import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppDateField } from './AppDateField';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

describe('AppDateField', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-09T15:00:00Z') });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('pone las barras mientras se escribe', async () => {
    const onChangeText = jest.fn();
    await render(<AppDateField label="Fecha" value="" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Fecha'), '09122026');

    expect(onChangeText).toHaveBeenCalledWith('09/12/2026');
  });

  it('elige ayer de un toque y marca la tarjeta elegida', async () => {
    const onChangeText = jest.fn();
    const { rerender } = await render(
      <AppDateField label="Fecha" value="" onChangeText={onChangeText} />,
    );

    await fireEvent.press(screen.getByLabelText('Ayer, 8 de diciembre de 2026'));
    expect(onChangeText).toHaveBeenCalledWith('08/12/2026');

    await rerender(<AppDateField label="Fecha" value="08/12/2026" onChangeText={onChangeText} />);
    expect(screen.getByLabelText('Ayer, 8 de diciembre de 2026').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
  });

  it('abre el calendario, cambia de mes y elige un día', async () => {
    const onChangeText = jest.fn();
    await render(<AppDateField label="Fecha del cobro" value="" onChangeText={onChangeText} />);

    await fireEvent.press(screen.getByLabelText('Elegir fecha del cobro en el calendario'));
    await fireEvent.press(screen.getByLabelText('Mes anterior'));
    await fireEvent.press(screen.getByLabelText('15 de noviembre de 2026'));

    expect(onChangeText).toHaveBeenCalledWith('15/11/2026');
    expect(screen.queryByLabelText('Mes anterior')).toBeNull();
  });

  it('muestra en «Otra fecha» una fecha que no está entre las tarjetas', async () => {
    await render(<AppDateField label="Fecha" value="15/11/2026" onChangeText={jest.fn()} />);

    expect(
      screen.getByLabelText('Otra fecha elegida: 15 de noviembre de 2026. Cambiarla'),
    ).toBeTruthy();
  });

  it('sin tarjetas cuando quickDays está vacío', async () => {
    await render(
      <AppDateField label="Vence el" value="" onChangeText={jest.fn()} quickDays={[]} />,
    );

    expect(screen.queryByLabelText('Elegir otra fecha')).toBeNull();
  });
});
