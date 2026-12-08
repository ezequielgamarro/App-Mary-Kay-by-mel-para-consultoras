import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppChipGroup } from './AppChip';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

const OPTIONS = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia', accessibilityLabel: 'Pagó por transferencia' },
];

describe('AppChipGroup', () => {
  it('es un grupo de radios y marca solo la opción elegida', async () => {
    await render(
      <AppChipGroup
        label="Medio de pago"
        options={OPTIONS}
        value="efectivo"
        onChange={jest.fn()}
      />,
    );

    // El contenedor no es `accessible`, así que RNTL no lo encuentra por rol: se busca por etiqueta.
    expect(screen.getByLabelText('Medio de pago').props.accessibilityRole).toBe('radiogroup');
    expect(screen.getByRole('radio', { name: 'Efectivo' }).props.accessibilityState).toMatchObject({
      checked: true,
      selected: true,
    });
    expect(
      screen.getByRole('radio', { name: 'Pagó por transferencia' }).props.accessibilityState,
    ).toMatchObject({ checked: false, selected: false });
  });

  it('llama a onChange con el valor de la opción tocada', async () => {
    const onChange = jest.fn();
    await render(
      <AppChipGroup label="Medio de pago" options={OPTIONS} value="efectivo" onChange={onChange} />,
    );

    await fireEvent.press(screen.getByRole('radio', { name: 'Pagó por transferencia' }));

    expect(onChange).toHaveBeenCalledWith('transferencia');
  });

  it('no dispara onChange si está deshabilitado', async () => {
    const onChange = jest.fn();
    await render(
      <AppChipGroup
        label="Medio de pago"
        options={OPTIONS}
        value="efectivo"
        onChange={onChange}
        disabled
      />,
    );

    await fireEvent.press(screen.getByRole('radio', { name: 'Efectivo' }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('muestra el nombre del grupo solo con showLabel', async () => {
    const { rerender } = await render(
      <AppChipGroup
        label="Medio de pago"
        options={OPTIONS}
        value="efectivo"
        onChange={jest.fn()}
      />,
    );
    expect(screen.queryByText('Medio de pago')).toBeNull();

    await rerender(
      <AppChipGroup
        label="Medio de pago"
        showLabel
        options={OPTIONS}
        value="efectivo"
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByText('Medio de pago')).toBeTruthy();
  });
});
