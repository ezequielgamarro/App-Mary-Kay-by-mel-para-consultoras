import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useClientActions, useClientList } from '@/features/clients/application/useClients';
import type { Client } from '@/features/clients/domain/client';

import { ClientPicker } from './ClientPicker';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/features/clients/application/useClients', () => ({
  useClientList: jest.fn(),
  useClientActions: jest.fn(),
}));

const mockedList = jest.mocked(useClientList);
const mockedActions = jest.mocked(useClientActions);

function clienta(parcial: Partial<Client>): Client {
  return {
    id: 'c1',
    nombre: 'Marta',
    telefono: null,
    cumpleanos: null,
    notas: null,
    createdAt: '',
    updatedAt: '',
    ...parcial,
  };
}

function setup(save = jest.fn()) {
  const refresh = jest.fn();
  mockedList.mockReturnValue({
    state: { status: 'ready', data: [clienta({ id: 'c1', nombre: 'Marta' })] },
    retry: jest.fn(),
    refresh,
  } as unknown as ReturnType<typeof useClientList>);
  mockedActions.mockReturnValue({ save, remove: jest.fn() } as unknown as ReturnType<
    typeof useClientActions
  >);
  return { save, refresh };
}

async function abrirAltaDeAna() {
  await fireEvent.changeText(screen.getByLabelText('Buscar clienta'), 'Ana');
  await fireEvent.press(screen.getByText('Agregar a «Ana» como clienta nueva'));
}

describe('ClientPicker', () => {
  it('al buscar y tocar una clienta existente la elige', async () => {
    setup();
    const onSelect = jest.fn();
    await render(<ClientPicker selectedId={null} onSelect={onSelect} />);
    await fireEvent.changeText(screen.getByLabelText('Buscar clienta'), 'mar');
    await fireEvent.press(screen.getByText('Marta'));
    expect(onSelect).toHaveBeenCalledWith('c1');
  });

  it('con una clienta elegida la muestra y «Cambiar clienta» la deselecciona', async () => {
    setup();
    const onSelect = jest.fn();
    await render(<ClientPicker selectedId="c1" onSelect={onSelect} />);
    expect(screen.getByText('Le vendés a')).toBeTruthy();
    expect(screen.getByText('Marta')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cambiar clienta'));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('si el nombre no existe ofrece agregarla y abre el alta con el nombre precargado', async () => {
    setup();
    await render(<ClientPicker selectedId={null} onSelect={jest.fn()} />);
    await fireEvent.changeText(screen.getByLabelText('Buscar clienta'), 'Ana');
    expect(screen.getByText('No tenés ninguna clienta llamada «Ana».')).toBeTruthy();
    await fireEvent.press(screen.getByText('Agregar a «Ana» como clienta nueva'));
    expect(screen.getByText('Clienta nueva')).toBeTruthy();
    expect(screen.getByLabelText('Nombre').props.value).toBe('Ana');
  });

  it('guarda la clienta nueva, la elige y recarga la lista', async () => {
    const nueva = clienta({ id: 'c9', nombre: 'Ana' });
    const { save, refresh } = setup(jest.fn().mockResolvedValue({ ok: true, client: nueva }));
    const onSelect = jest.fn();
    const { rerender } = await render(<ClientPicker selectedId={null} onSelect={onSelect} />);
    await abrirAltaDeAna();
    await fireEvent.press(screen.getByText('Guardar clienta'));
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith('c9'));
    expect(save).toHaveBeenCalledWith(null, {
      nombre: 'Ana',
      telefono: '',
      cumpleanos: '',
      notas: '',
    });
    expect(refresh).toHaveBeenCalled();

    // La lista mockeada no incluye a Ana: igual se ve elegida por la copia local.
    await rerender(<ClientPicker selectedId="c9" onSelect={onSelect} />);
    expect(screen.getByText('Le vendés a')).toBeTruthy();
    expect(screen.getByText('Ana')).toBeTruthy();
  });

  it('muestra el error de validación y no elige a nadie', async () => {
    const { refresh } = setup(
      jest.fn().mockResolvedValue({ ok: false, field: 'nombre', message: 'Escribí el nombre' }),
    );
    const onSelect = jest.fn();
    await render(<ClientPicker selectedId={null} onSelect={onSelect} />);
    await abrirAltaDeAna();
    await fireEvent.press(screen.getByText('Guardar clienta'));
    expect(await screen.findByText('Escribí el nombre')).toBeTruthy();
    expect(onSelect).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('«Volver a buscar» regresa al buscador', async () => {
    setup();
    await render(<ClientPicker selectedId={null} onSelect={jest.fn()} />);
    await abrirAltaDeAna();
    await fireEvent.press(screen.getByText('Volver a buscar'));
    expect(screen.queryByText('Clienta nueva')).toBeNull();
    expect(screen.getByLabelText('Buscar clienta')).toBeTruthy();
  });
});
