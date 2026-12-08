import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppStepper } from './AppStepper';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

type Overrides = Partial<React.ComponentProps<typeof AppStepper>>;

async function renderStepper(overrides: Overrides = {}) {
  const onChange = jest.fn();
  await render(
    <AppStepper
      label="Cantidad"
      accessibilityLabel="Cantidad de Labial"
      value="2"
      onChange={onChange}
      {...overrides}
    />,
  );
  return onChange;
}

describe('AppStepper', () => {
  it('suma y resta de a uno', async () => {
    const onChange = await renderStepper();

    await fireEvent.press(screen.getByRole('button', { name: 'Sumar uno a Cantidad de Labial' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Restar uno a Cantidad de Labial' }));

    expect(onChange).toHaveBeenNthCalledWith(1, '3');
    expect(onChange).toHaveBeenNthCalledWith(2, '1');
  });

  it('no baja del mínimo: el botón de restar queda deshabilitado', async () => {
    const onChange = await renderStepper({ value: '1', min: 1 });

    const minus = screen.getByRole('button', { name: 'Restar uno a Cantidad de Labial' });
    expect(minus.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(minus);

    expect(onChange).not.toHaveBeenCalled();
  });

  it('no pasa del máximo: el botón de sumar queda deshabilitado', async () => {
    const onChange = await renderStepper({ value: '5', max: 5 });

    const plus = screen.getByRole('button', { name: 'Sumar uno a Cantidad de Labial' });
    expect(plus.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(plus);

    expect(onChange).not.toHaveBeenCalled();
  });

  it('si lo escrito pasa del máximo, restar lo deja en el máximo', async () => {
    const onChange = await renderStepper({ value: '9', max: 5 });

    await fireEvent.press(screen.getByRole('button', { name: 'Restar uno a Cantidad de Labial' }));

    expect(onChange).toHaveBeenCalledWith('5');
  });

  it('con el campo vacío parte del mínimo', async () => {
    const onChange = await renderStepper({ value: '', min: 1 });

    await fireEvent.press(screen.getByRole('button', { name: 'Sumar uno a Cantidad de Labial' }));

    expect(onChange).toHaveBeenCalledWith('2');
  });

  it('al escribir filtra lo que no son dígitos', async () => {
    const onChange = await renderStepper();

    await fireEvent.changeText(screen.getByLabelText('Cantidad de Labial'), '1a2-3 ');

    expect(onChange).toHaveBeenCalledWith('123');
  });

  it('deshabilitado bloquea los dos botones y el campo', async () => {
    await renderStepper({ disabled: true });

    expect(
      screen.getByRole('button', { name: 'Sumar uno a Cantidad de Labial' }).props
        .accessibilityState,
    ).toMatchObject({ disabled: true });
    expect(
      screen.getByRole('button', { name: 'Restar uno a Cantidad de Labial' }).props
        .accessibilityState,
    ).toMatchObject({ disabled: true });
    expect(screen.getByLabelText('Cantidad de Labial').props.editable).toBe(false);
  });

  it('sin accessibilityLabel usa la etiqueta visible', async () => {
    await renderStepper({ accessibilityLabel: undefined });

    expect(screen.getByRole('button', { name: 'Sumar uno a Cantidad' })).toBeTruthy();
  });
});
