import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppPasswordField } from './AppPasswordField';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

describe('AppPasswordField', () => {
  it('arranca con la contraseña oculta', async () => {
    await render(<AppPasswordField label="Contraseña" value="" onChangeText={jest.fn()} />);

    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(true);
    expect(screen.getByRole('button', { name: 'Mostrar contraseña' })).toBeTruthy();
  });

  it('mostrar y ocultar cambia secureTextEntry y la etiqueta del botón', async () => {
    await render(<AppPasswordField label="Contraseña" value="" onChangeText={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(false);
    expect(screen.queryByRole('button', { name: 'Mostrar contraseña' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(true);
    expect(screen.getByRole('button', { name: 'Mostrar contraseña' })).toBeTruthy();
  });
});
