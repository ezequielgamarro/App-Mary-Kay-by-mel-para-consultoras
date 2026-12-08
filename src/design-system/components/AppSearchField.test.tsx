import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppSearchField } from './AppSearchField';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

describe('AppSearchField', () => {
  it('es un buscador accesible con su etiqueta y su placeholder', async () => {
    await render(
      <AppSearchField
        value=""
        onChangeText={jest.fn()}
        label="Buscar clientas"
        placeholder="Nombre o teléfono"
      />,
    );

    const input = screen.getByRole('search', { name: 'Buscar clientas' });
    expect(input.props.placeholder).toBe('Nombre o teléfono');
  });

  it('avisa lo que se escribe', async () => {
    const onChangeText = jest.fn();
    await render(<AppSearchField value="" onChangeText={onChangeText} label="Buscar clientas" />);

    await fireEvent.changeText(screen.getByLabelText('Buscar clientas'), 'Ana');

    expect(onChangeText).toHaveBeenCalledWith('Ana');
  });

  it('sin texto no muestra el botón de borrar', async () => {
    await render(<AppSearchField value="" onChangeText={jest.fn()} label="Buscar clientas" />);

    expect(screen.queryByRole('button', { name: 'Borrar búsqueda' })).toBeNull();
  });

  it('con texto, el botón borra la búsqueda', async () => {
    const onChangeText = jest.fn();
    await render(
      <AppSearchField value="Ana" onChangeText={onChangeText} label="Buscar clientas" />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Borrar búsqueda' }));

    expect(onChangeText).toHaveBeenCalledWith('');
  });
});
