import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useCatalogList } from '../application/useCatalog';
import { useProductList } from '../application/useProducts';
import type { CatalogProduct } from '../domain/catalog';
import type { Product } from '../domain/product';
import type { ProductRepository } from '../domain/productRepository';
import { CatalogScreen } from './CatalogScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@/core/navigation/useGoBack', () => ({ useGoBack: () => jest.fn() }));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useProducts', () => ({ useProductList: jest.fn() }));

const mockCreate = jest.fn();
const mockSetStock = jest.fn();
const mockAddStock = jest.fn();
const mockGet = jest.fn();
jest.mock('../data/supabaseProductRepository', () => ({
  supabaseProductRepository: {
    create: (...args: unknown[]) => mockCreate(...args),
    setStock: (...args: unknown[]) => mockSetStock(...args),
    addStock: (...args: unknown[]) => mockAddStock(...args),
    get: (...args: unknown[]) => mockGet(...args),
  } as Partial<ProductRepository>,
}));
jest.mock('../data/supabaseCatalogRepository', () => ({ supabaseCatalogRepository: {} }));
jest.mock('../application/useCatalog', () => ({
  ...jest.requireActual('../application/useCatalog'),
  useCatalogList: jest.fn(),
}));

const gel: CatalogProduct = {
  sku: '10234778',
  nombre: 'Gel Limpiador Facial MKMen®',
  tono: null,
  categoria: 'Cuidado de la Piel',
  precioCentavos: 3_500_000,
  imagenUrl: 'https://order.marykayintouch.com.ar/gel.png',
  puntos: 32,
  esSet: false,
  nuevo: false,
};
const base: CatalogProduct = {
  ...gel,
  sku: '10210749',
  nombre: 'Base Mate TimeWise 3D',
  tono: 'Medium 9',
  categoria: 'Maquillaje',
};

function owned(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    nombre: 'Base Mate TimeWise 3D – Medium 9',
    codigo: null,
    costoCentavos: 0,
    precioCentavos: 3_500_000,
    stock: 1,
    valorCostoCentavos: 0,
    stockMinimo: 1,
    imagenPath: null,
    catalogoSku: base.sku,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

function setup(products: Product[] = [owned()]) {
  jest.mocked(useCatalogList).mockReturnValue({
    state: { status: 'ready', data: [gel, base] },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  jest.mocked(useProductList).mockReturnValue({
    state: { status: 'ready', data: products },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
}

beforeEach(() => jest.clearAllMocks());

describe('CatalogScreen', () => {
  it('muestra el catálogo con precio, tono, lo que ya tiene y el aviso de stock bajo', async () => {
    setup();
    await render(<CatalogScreen />);
    expect(screen.getByText('Gel Limpiador Facial MKMen®')).toBeTruthy();
    expect(screen.getByText('Tono: Medium 9')).toBeTruthy();
    expect(screen.getAllByText('$ 35.000 al público')).toHaveLength(2);
    expect(screen.getByLabelText('Lo tengo: Gel Limpiador Facial MKMen®')).toBeTruthy();
    expect(screen.getByText('Tenés 1')).toBeTruthy();
    expect(screen.getByText('Te queda poco')).toBeTruthy();
    expect(screen.getByText('¿Con qué descuento lo compraste?')).toBeTruthy();
  });

  it('«Lo tengo» crea el producto sin unidades y suma 1 con el descuento elegido arriba', async () => {
    setup([]);
    mockCreate.mockResolvedValue({
      ok: true,
      data: owned({ id: 'p2', nombre: gel.nombre, catalogoSku: gel.sku, stock: 0 }),
    });
    mockAddStock.mockResolvedValue({ ok: true, data: null });
    mockGet.mockResolvedValue({
      ok: true,
      data: owned({ id: 'p2', nombre: gel.nombre, catalogoSku: gel.sku, stock: 1 }),
    });
    await render(<CatalogScreen />);
    await fireEvent.press(screen.getByLabelText('35 por ciento de descuento'));
    await fireEvent.press(screen.getByLabelText('Lo tengo: Gel Limpiador Facial MKMen®'));
    await waitFor(() =>
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ catalogoSku: gel.sku, stock: 0, costoCentavos: 2_275_000 }),
      ),
    );
    await waitFor(() => expect(mockAddStock).toHaveBeenCalledWith('p2', 1, { descuentoPct: 35 }));
    expect(
      await screen.findByLabelText('Tengo uno más de Gel Limpiador Facial MKMen®'),
    ).toBeTruthy();
  });

  it('+ suma una unidad con el descuento elegido y la muestra', async () => {
    setup();
    mockAddStock.mockResolvedValue({ ok: true, data: null });
    mockGet.mockResolvedValue({ ok: true, data: owned({ stock: 2 }) });
    await render(<CatalogScreen />);
    await fireEvent.press(screen.getByLabelText('45 por ciento de descuento'));
    await fireEvent.press(
      screen.getByLabelText('Tengo uno más de Base Mate TimeWise 3D – Medium 9'),
    );
    await waitFor(() => expect(mockAddStock).toHaveBeenCalledWith('p1', 1, { descuentoPct: 45 }));
    expect(mockSetStock).not.toHaveBeenCalled();
    expect(await screen.findByText('Tenés 2')).toBeTruthy();
  });

  it('− resta una unidad con setStock', async () => {
    setup([owned({ stock: 2 })]);
    mockSetStock.mockResolvedValue({ ok: true, data: owned({ stock: 1 }) });
    await render(<CatalogScreen />);
    await fireEvent.press(
      screen.getByLabelText('Tengo uno menos de Base Mate TimeWise 3D – Medium 9'),
    );
    await waitFor(() => expect(mockSetStock).toHaveBeenCalledWith('p1', 1));
    expect(await screen.findByText('Tenés 1')).toBeTruthy();
  });

  it('filtra por categoría y por los que tiene', async () => {
    setup();
    await render(<CatalogScreen />);
    await fireEvent.press(screen.getByText('Los que tengo (1)'));
    expect(screen.queryByText('Gel Limpiador Facial MKMen®')).toBeNull();
    expect(screen.getByText('Base Mate TimeWise 3D')).toBeTruthy();
  });
  it('si no se pudo guardar, avisa arriba y recarga la lista para traer lo último', async () => {
    setup([]);
    mockCreate.mockResolvedValue({
      ok: false,
      message: 'Ya tenés un producto con ese código o ya lo elegiste del catálogo.',
    });
    await render(<CatalogScreen />);
    await fireEvent.press(screen.getByLabelText('Lo tengo: Gel Limpiador Facial MKMen®'));
    expect(await screen.findByText(/ya lo elegiste del catálogo\. Probá de nuevo\./)).toBeTruthy();
    expect(jest.mocked(useProductList).mock.results[0].value.refresh).toHaveBeenCalled();
  });
});

describe('CatalogScreen: vista Cuadritos', () => {
  it('arranca en lista y «Cuadritos» muestra la grilla con lo esencial de cada ficha', async () => {
    setup();
    await render(<CatalogScreen />);
    expect(screen.getByTestId('catalog-list')).toBeTruthy();
    expect(screen.queryAllByTestId('catalog-grid-card')).toHaveLength(0);

    await fireEvent.press(screen.getByLabelText('Ver en cuadritos'));
    expect(screen.getByTestId('catalog-grid')).toBeTruthy();
    expect(screen.getAllByTestId('catalog-grid-card')).toHaveLength(2);
    expect(screen.getByLabelText('Lo tengo: Gel Limpiador Facial MKMen®')).toBeTruthy();
    expect(screen.getByLabelText('Tengo uno más de Base Mate TimeWise 3D – Medium 9')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Ver en lista'));
    expect(screen.getByTestId('catalog-list')).toBeTruthy();
  });

  it('recuerda la vista elegida al volver a la pantalla', async () => {
    setup();
    const first = await render(<CatalogScreen />);
    await fireEvent.press(screen.getByLabelText('Ver en cuadritos'));
    first.unmount();

    await render(<CatalogScreen />);
    expect(await screen.findByTestId('catalog-grid')).toBeTruthy();
  });
});
