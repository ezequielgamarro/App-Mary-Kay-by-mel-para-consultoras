import { fireEvent, render, screen } from '@testing-library/react-native';

import { useProductList } from '../application/useProducts';
import type { Product } from '../domain/product';
import { StockReportScreen } from './StockReportScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useProducts', () => ({ useProductList: jest.fn() }));

const mocked = jest.mocked(useProductList);

function product(overrides: Partial<Product>): Product {
  return {
    id: 'p',
    nombre: 'Labial',
    codigo: null,
    costoCentavos: 1000000,
    precioCentavos: 1500000,
    stock: 2,
    valorCostoCentavos: 2000000,
    stockMinimo: 1,
    imagenPath: null,
    categoria: 'Maquillaje',
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

function mockState(state: ReturnType<typeof useProductList>['state']) {
  const retry = jest.fn();
  mocked.mockReturnValue({ state, retry, refresh: jest.fn() });
  return retry;
}

beforeEach(() => mockPush.mockClear());

describe('StockReportScreen', () => {
  it('muestra lo que pagaste, lo que cobrarías y la ganancia', async () => {
    mockState({
      status: 'ready',
      data: [
        product({ id: 'a' }),
        product({ id: 'b', nombre: 'Perfume', categoria: null, stock: 0 }),
      ],
    });
    await render(<StockReportScreen />);
    expect(screen.getByText('Lo que pagaste por tu stock')).toBeTruthy();
    expect(screen.getByText('2 unidades en 1 producto')).toBeTruthy();
    expect(screen.getByText('$ 30.000')).toBeTruthy();
    expect(screen.getByText('$ 10.000')).toBeTruthy();
    expect(screen.getByText('1 producto sin stock')).toBeTruthy();
    await fireEvent.press(screen.getByText('Ver qué reponer'));
    expect(mockPush).toHaveBeenCalledWith('/reponer');
  });

  it('el producto con más plata abre su ficha', async () => {
    mockState({ status: 'ready', data: [product({ id: 'a' })] });
    await render(<StockReportScreen />);
    await fireEvent.press(screen.getByLabelText('Labial, 2 unidades, $ 20.000'));
    expect(mockPush).toHaveBeenCalledWith('/productos/a');
  });

  it('sin stock invita a cargar productos', async () => {
    mockState({ status: 'ready', data: [] });
    await render(<StockReportScreen />);
    expect(screen.getByText('Todavía no tenés stock')).toBeTruthy();
  });

  it('muestra el error y permite reintentar', async () => {
    const retry = mockState({ status: 'error', message: 'sin señal' });
    await render(<StockReportScreen />);
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(retry).toHaveBeenCalled();
  });
});
