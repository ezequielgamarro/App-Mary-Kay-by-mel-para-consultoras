import { fireEvent, render, screen } from '@testing-library/react-native';

import { useProductImageUrls, useProductList } from '../application/useProducts';
import type { Product } from '../domain/product';
import { ProductListScreen } from './ProductListScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@/core/navigation/useGoBack', () => ({ useGoBack: () => jest.fn() }));
jest.mock('@/core/share/sharePdf', () => ({ sharePdf: jest.fn() }));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useProducts', () => ({
  useProductList: jest.fn(),
  useProductImageUrls: jest.fn(),
}));

function product(id: string, nombre: string, stock: number): Product {
  return {
    id,
    nombre,
    codigo: null,
    costoCentavos: 0,
    precioCentavos: 3_500_000,
    stock,
    valorCostoCentavos: 0,
    stockMinimo: 1,
    imagenPath: null,
    catalogoSku: null,
    createdAt: '',
    updatedAt: '',
  } as Product;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useProductImageUrls).mockReturnValue({});
  jest.mocked(useProductList).mockReturnValue({
    state: { status: 'ready', data: [product('a', 'Labial Rojo', 3), product('b', 'Crema', 0)] },
    retry: jest.fn(),
    refresh: jest.fn(),
  } as unknown as ReturnType<typeof useProductList>);
});

describe('ProductListScreen: vista Cuadritos', () => {
  it('arranca en lista y «Cuadritos» muestra la grilla; tocar una tarjeta abre el producto', async () => {
    await render(<ProductListScreen />);
    expect(screen.getByTestId('products-list')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Ver en cuadritos'));
    expect(screen.getByTestId('products-grid')).toBeTruthy();
    expect(screen.getAllByTestId('product-grid-card')).toHaveLength(2);
    expect(screen.getByText('Stock: 3')).toBeTruthy();
    expect(screen.getByText('Sin stock')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText(/^Labial Rojo, Stock: 3/));
    expect(mockPush).toHaveBeenCalledWith('/productos/a');
  });
});
