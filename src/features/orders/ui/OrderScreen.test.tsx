import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';

import { useOrderActions } from '../application/useOrders';
import { useOrderSuggestion } from '../application/useOrderSuggestion';
import type { SuggestionLine } from '../domain/order';
import { OrderScreen } from './OrderScreen';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: mockReplace }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useOrderSuggestion', () => ({ useOrderSuggestion: jest.fn() }));
jest.mock('../application/useOrders', () => ({ useOrderActions: jest.fn() }));

const mockedSuggestion = jest.mocked(useOrderSuggestion);
const mockedActions = jest.mocked(useOrderActions);

const crema: SuggestionLine = {
  productId: 'a',
  nombre: 'Crema',
  stock: 0,
  stockMinimo: 4,
  vendidas: 3,
  costoCentavos: 100000,
  precioCentavos: 600000,
  sugerido: 4,
  motivo: 'Sin stock',
};

function setup(lines: SuggestionLine[]) {
  const save = jest.fn().mockResolvedValue({ ok: true, orderId: 'o9' });
  mockedSuggestion.mockReturnValue({
    state: { status: 'ready', data: lines },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  mockedActions.mockReturnValue({
    save,
    saveQuick: jest.fn(),
    savePoints: jest.fn(),
    receive: jest.fn(),
    cancel: jest.fn(),
    remove: jest.fn(),
  });
  return save;
}

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
});

describe('OrderScreen', () => {
  it('muestra lo sugerido con el costo y la ganancia estimada', async () => {
    setup([crema]);
    await render(<OrderScreen />);
    expect(screen.getByText('Crema')).toBeTruthy();
    expect(screen.getAllByText('Sin stock').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Cantidad de Crema').props.value).toBe('4');
    // costo: 4 × 1.000; ganancia: 24.000 − 4.000
    expect(screen.getByText(/Costo \$ 4.000 · ganancia estimada \$ 20.000/)).toBeTruthy();
  });

  it('recalcula la simulación al cambiar la cantidad', async () => {
    setup([crema]);
    await render(<OrderScreen />);
    await fireEvent.changeText(screen.getByLabelText('Cantidad de Crema'), '2');
    expect(screen.getByText(/Costo \$ 2.000/)).toBeTruthy();
  });

  it('guarda el pedido con las cantidades y las notas, y abre su detalle', async () => {
    const save = setup([crema]);
    await render(<OrderScreen />);
    await fireEvent.changeText(screen.getByLabelText('Cantidad de Crema'), '2');
    await fireEvent.changeText(screen.getByLabelText('Notas (opcional)'), 'ciclo 11');
    expect(screen.queryByLabelText('Puntos del pedido (opcional)')).toBeNull();
    expect(screen.queryByLabelText('Fecha del pedido')).toBeNull();
    await fireEvent.press(screen.getByText('Guardar como pedido'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/pedidos/o9'));
    expect(save).toHaveBeenCalledWith(
      [crema],
      { a: '2' },
      { notas: 'ciclo 11', puntos: '', fecha: expect.stringMatching(/^\d{2}\/\d{2}\/\d{4}$/) },
    );
  });

  it('muestra el error al guardar y no navega', async () => {
    const save = setup([crema]);
    save.mockResolvedValue({ ok: false, message: 'Elegí al menos un producto para pedir.' });
    await render(<OrderScreen />);
    await fireEvent.press(screen.getByText('Guardar como pedido'));
    expect(await screen.findByText('Elegí al menos un producto para pedir.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('comparte el pedido sin guardarlo', async () => {
    setup([crema]);
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    await render(<OrderScreen />);
    await fireEvent.press(screen.getByText('Compartir lista'));
    expect(share).toHaveBeenCalledWith({ message: expect.stringContaining('• 4 × Crema') });
    share.mockRestore();
  });

  it('explica qué es la pantalla', async () => {
    setup([crema]);
    await render(<OrderScreen />);
    expect(screen.getByText(/Estos productos se agotaron o se están agotando/)).toBeTruthy();
  });

  it('avisa cuando hay stock de todo', async () => {
    setup([]);
    await render(<OrderScreen />);
    expect(screen.getByText('No hay nada agotado por ahora.')).toBeTruthy();
  });
});
