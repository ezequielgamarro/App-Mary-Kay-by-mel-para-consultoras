import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { FileTooLargeError } from '@/core/files/pickTextFile';

import { useProductImport, useProductList } from '../application/useProducts';
import { ImportProductsScreen } from './ImportProductsScreen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useProducts', () => ({
  useProductList: jest.fn(),
  useProductImport: jest.fn(),
}));

const CSV = 'nombre;precio;stock\nCrema;1.000;3\nLabial;2.000;1\n;5;1\n';

function setup(importResult: unknown = { ok: true, data: 1 }, listState: unknown = undefined) {
  const refresh = jest.fn();
  const retry = jest.fn();
  jest.mocked(useProductList).mockReturnValue({
    state: listState ?? {
      status: 'ready',
      stale: false,
      data: [{ nombre: 'crema', codigo: null }],
    },
    retry,
    refresh,
  } as never);
  const importRows = jest.fn().mockResolvedValue(importResult);
  jest.mocked(useProductImport).mockReturnValue(importRows);
  return { importRows, refresh, retry };
}

const pickOk = () => Promise.resolve({ name: 'productos.csv', text: CSV });

describe('ImportProductsScreen', () => {
  it('muestra la vista previa, salta las repetidas, refresca la lista y ofrece ver productos', async () => {
    const { importRows, refresh } = setup();
    await render(<ImportProductsScreen pickFile={pickOk} />);
    expect(screen.getByText(/Preparalo en Excel o Google Sheets/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Elegir archivo'));
    expect(await screen.findByText('Productos listos: 1')).toBeTruthy();
    expect(screen.getByText('Ya cargados: 1')).toBeTruthy();
    expect(screen.getByText('Filas con errores: 1')).toBeTruthy();
    expect(screen.getByText(/Fila 4:/)).toBeTruthy();
    expect(screen.getByText('Repetida = mismo nombre o código que uno ya cargado')).toBeTruthy();
    await fireEvent.press(screen.getByText('Importar 1 producto'));
    expect(await screen.findByText('Se importó 1 producto')).toBeTruthy();
    expect(importRows).toHaveBeenCalledWith([expect.objectContaining({ nombre: 'Labial' })]);
    expect(refresh).toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Ver productos'));
    expect(mockBack).toHaveBeenCalled();
  });

  it('el interruptor incluye las repetidas', async () => {
    setup();
    await render(<ImportProductsScreen pickFile={pickOk} />);
    await fireEvent.press(screen.getByText('Elegir archivo'));
    await screen.findByText('Productos listos: 1');
    await fireEvent.press(screen.getByRole('switch', { name: 'Saltear repetidas' }));
    expect(await screen.findByText('Productos listos: 2')).toBeTruthy();
  });

  it('protege del doble toque al importar', async () => {
    const { importRows } = setup();
    await render(<ImportProductsScreen pickFile={pickOk} />);
    await fireEvent.press(screen.getByText('Elegir archivo'));
    const button = await screen.findByText('Importar 1 producto');
    await fireEvent.press(button);
    await fireEvent.press(button);
    await waitFor(() => expect(importRows).toHaveBeenCalledTimes(1));
  });

  it('muestra el error del repositorio', async () => {
    setup({ ok: false, message: 'No pudimos completar la acción.' });
    await render(<ImportProductsScreen pickFile={pickOk} />);
    await fireEvent.press(screen.getByText('Elegir archivo'));
    await fireEvent.press(await screen.findByText('Importar 1 producto'));
    expect(await screen.findByText('No pudimos completar la acción.')).toBeTruthy();
  });

  it('si no hay filas para importar, el botón lo dice y no se puede tocar', async () => {
    const { importRows } = setup();
    await render(
      <ImportProductsScreen
        pickFile={() => Promise.resolve({ name: 'a.csv', text: 'nombre\nCrema\n' })}
      />,
    );
    await fireEvent.press(screen.getByText('Elegir archivo'));
    await fireEvent.press(await screen.findByText('No hay productos para importar'));
    expect(importRows).not.toHaveBeenCalled();
  });

  it('avisa si el archivo no se puede leer o es demasiado grande', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    setup();
    const { rerender } = await render(
      <ImportProductsScreen pickFile={() => Promise.reject(new Error('x'))} />,
    );
    await fireEvent.press(screen.getByText('Elegir archivo'));
    expect(await screen.findByText(/No pudimos leer el archivo/)).toBeTruthy();

    await rerender(
      <ImportProductsScreen pickFile={() => Promise.reject(new FileTooLargeError())} />,
    );
    await fireEvent.press(screen.getByText('Elegir archivo'));
    expect(await screen.findByText(/pesa más de 2 MB/)).toBeTruthy();
  });

  it('no hace nada si se cancela el selector', async () => {
    setup();
    await render(<ImportProductsScreen pickFile={() => Promise.resolve(null)} />);
    await fireEvent.press(screen.getByText('Elegir archivo'));
    await waitFor(() => expect(screen.queryByText(/Productos listos/)).toBeNull());
  });

  it('no deja elegir archivo hasta que la lista esté lista', async () => {
    setup(undefined, { status: 'loading' });
    const pick = jest.fn();
    await render(<ImportProductsScreen pickFile={pick} />);
    await fireEvent.press(screen.getByText('Elegir archivo'));
    expect(pick).not.toHaveBeenCalled();
  });

  it('si falla la lista, avisa y permite reintentar', async () => {
    const { retry } = setup(undefined, { status: 'error', message: 'x' });
    const pick = jest.fn();
    await render(<ImportProductsScreen pickFile={pick} />);
    expect(screen.getByText('No pudimos comprobar los productos repetidos')).toBeTruthy();
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(retry).toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Elegir archivo'));
    expect(pick).not.toHaveBeenCalled();
  });
});
