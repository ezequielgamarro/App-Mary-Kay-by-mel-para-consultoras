import { fireEvent, render, screen } from '@testing-library/react-native';

import { useOrderList } from '../application/useOrders';
import type { OrderRecord } from '../domain/orderRecord';
import { OrderHistoryScreen } from './OrderHistoryScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useOrders', () => ({ useOrderList: jest.fn() }));

const mockedList = jest.mocked(useOrderList);

const pedido: OrderRecord = {
  id: 'o1',
  pedidoEl: '2026-11-05',
  estado: 'recibido',
  notas: null,
  puntos: 120,
  unidades: 1,
  costoCentavos: 100000,
  ventaCentavos: 600000,
  descuentoPct: null,
  createdAt: '',
};

function setup(data: OrderRecord[]) {
  mockedList.mockReturnValue({
    state: { status: 'ready', data },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
}

beforeEach(() => mockPush.mockClear());

describe('OrderHistoryScreen', () => {
  it('lista los pedidos con fecha, estado y puntos, y abre el detalle', async () => {
    setup([pedido]);
    await render(<OrderHistoryScreen />);
    expect(screen.getByText('Pedido del 5 nov 2026')).toBeTruthy();
    expect(screen.getByText('Recibido · 1 unidad · costo $ 1.000')).toBeTruthy();
    expect(screen.getByText(/^Puntos de [a-záéíóú]+$/)).toBeTruthy();
    expect(screen.getByText('En total: 120 puntos')).toBeTruthy();
    expect(screen.getByText('120 puntos')).toBeTruthy();
    await fireEvent.press(screen.getByText('Pedido del 5 nov 2026'));
    expect(mockPush).toHaveBeenCalledWith('/pedidos/o1');
  });

  it('un pedido solo con puntos no muestra costo; sin puntos dice «Sin puntos»', async () => {
    setup([
      { ...pedido, id: 'o2', unidades: 0, costoCentavos: 0, puntos: null, estado: 'pendiente' },
    ]);
    await render(<OrderHistoryScreen />);
    expect(screen.getByText('Pendiente')).toBeTruthy();
    expect(screen.getByText('Sin puntos')).toBeTruthy();
    expect(screen.queryByText(/costo/)).toBeNull();
  });

  it('explica qué pasa cuando todavía no hay pedidos', async () => {
    setup([]);
    await render(<OrderHistoryScreen />);
    expect(screen.getByText(/Todavía no cargaste pedidos/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Armar pedido'));
    expect(mockPush).toHaveBeenCalledWith('/pedidos/catalogo');
  });

  it('con pedidos, también ofrece cargar uno nuevo', async () => {
    setup([pedido]);
    await render(<OrderHistoryScreen />);
    await fireEvent.press(screen.getByText('Armar pedido'));
    expect(mockPush).toHaveBeenCalledWith('/pedidos/catalogo');
  });
});
