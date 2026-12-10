import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useCatalogList } from '@/features/products/application/useCatalog';
import type { CatalogProduct } from '@/features/products/domain/catalog';

import { CatalogOrderScreen } from './CatalogOrderScreen';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: mockReplace }),
}));
jest.mock('@/core/navigation/useGoBack', () => ({ useGoBack: () => jest.fn() }));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/features/products/application/useCatalog', () => ({ useCatalogList: jest.fn() }));

const mockRegister = jest.fn();
jest.mock('../data/supabaseOrderRepository', () => ({
  supabaseOrderRepository: { registerCatalogOrder: (...args: unknown[]) => mockRegister(...args) },
}));

const gel: CatalogProduct = {
  sku: '10234778',
  nombre: 'Gel Limpiador Facial',
  tono: null,
  categoria: 'Cuidado de la Piel',
  precioCentavos: 10_000_000,
  puntos: 32,
  imagenUrl: null,
  esSet: false,
  nuevo: false,
};
const base: CatalogProduct = {
  ...gel,
  sku: '10210749',
  nombre: 'Base Mate',
  tono: 'Medium 9',
  categoria: 'Maquillaje',
  precioCentavos: 2_000_000,
  puntos: 10,
};

beforeEach(() => {
  mockReplace.mockClear();
  mockRegister.mockReset();
  jest.mocked(useCatalogList).mockReturnValue({
    state: { status: 'ready', data: [gel, base] },
    retry: jest.fn(),
    refresh: jest.fn(),
  } as unknown as ReturnType<typeof useCatalogList>);
});

async function pickTwoProducts() {
  await render(<CatalogOrderScreen />);
  await fireEvent.press(screen.getByLabelText('Agregar Gel Limpiador Facial'));
  await fireEvent.press(screen.getByLabelText('Una unidad más de Gel Limpiador Facial'));
  await fireEvent.press(screen.getByLabelText('Agregar Base Mate – Medium 9'));
}

describe('CatalogOrderScreen', () => {
  it('sin productos no hay descuento y dice cuánto falta para el primero', async () => {
    await render(<CatalogOrderScreen />);
    expect(screen.getByText('Sin descuento todavía')).toBeTruthy();
    expect(screen.getByText('Te faltan $ 215.000 para el 35 %')).toBeTruthy();
    expect(screen.queryByRole('radio', { name: /por ciento de descuento/ })).toBeNull();
  });

  it('el descuento se calcula solo con el total y puntos y pagás se recalculan al instante', async () => {
    await pickTwoProducts();
    // 2 × 100.000 + 20.000 = 220.000 al público → 35 %; 2 × 65.000 + 13.000 = 143.000
    expect(screen.getByText('3 unidades')).toBeTruthy();
    expect(screen.getByText('74 puntos')).toBeTruthy();
    expect(screen.getByText('Tu descuento: 35 %')).toBeTruthy();
    expect(screen.getByText('Te faltan $ 150.000 para el 40 %')).toBeTruthy();
    expect(screen.getByText('Pagás con 35 %')).toBeTruthy();
    expect(screen.getByText('$ 143.000')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Una unidad más de Gel Limpiador Facial'));
    await fireEvent.press(screen.getByLabelText('Una unidad más de Gel Limpiador Facial'));
    // 4 × 100.000 + 20.000 = 420.000 → 40 %; 4 × 60.000 + 12.000 = 252.000
    expect(screen.getByText('Tu descuento: 40 %')).toBeTruthy();
    expect(screen.getByText('Te faltan $ 340.000 para el 45 %')).toBeTruthy();
    expect(screen.getByText('Pagás con 40 %')).toBeTruthy();
    expect(screen.getByText('$ 252.000')).toBeTruthy();
  });

  it('guarda con los productos y el descuento calculado y va al detalle', async () => {
    mockRegister.mockResolvedValue({ ok: true, data: 'o42' });
    await pickTwoProducts();
    await fireEvent.press(screen.getByLabelText('Una unidad más de Gel Limpiador Facial'));
    await fireEvent.press(screen.getByLabelText('Una unidad más de Gel Limpiador Facial'));
    await fireEvent.press(screen.getByText('Ver mi pedido (5)'));
    expect(screen.getByText('Mi pedido')).toBeTruthy();
    await fireEvent.press(screen.getByText('Guardar pedido'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/pedidos/o42'));
    expect(mockRegister).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [
          { sku: '10234778', cantidad: 4 },
          { sku: '10210749', cantidad: 1 },
        ],
        descuentoPct: 40,
      }),
    );
  });

  it('muestra el error si no se pudo guardar y no navega', async () => {
    mockRegister.mockResolvedValue({ ok: false, message: 'No hay conexión con el servidor.' });
    await pickTwoProducts();
    await fireEvent.press(screen.getByText('Ver mi pedido (3)'));
    await fireEvent.press(screen.getByText('Guardar pedido'));
    expect(await screen.findByText('No hay conexión con el servidor.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('en el resumen se puede quitar un producto', async () => {
    await pickTwoProducts();
    await fireEvent.press(screen.getByText('Ver mi pedido (3)'));
    await fireEvent.press(screen.getByLabelText('Quitar Gel Limpiador Facial del pedido'));
    expect(screen.getByText('1 unidad')).toBeTruthy();
    expect(screen.queryByLabelText(/de Gel Limpiador Facial/)).toBeNull();
    expect(screen.getAllByText('10 puntos').length).toBeGreaterThan(0);
  });

  it('el botón del pedido está desactivado sin productos', async () => {
    await render(<CatalogOrderScreen />);
    expect(screen.getByRole('button', { name: 'Ver mi pedido (0)' })).toBeDisabled();
  });
});

describe('CatalogOrderScreen: vista Cuadritos', () => {
  it('«Cuadritos» muestra la grilla y se puede agregar desde la tarjeta', async () => {
    await render(<CatalogOrderScreen />);
    expect(screen.getByTestId('catalog-order-list')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Ver en cuadritos'));
    expect(screen.getByTestId('catalog-order-grid')).toBeTruthy();
    expect(screen.getAllByTestId('catalog-order-grid-card')).toHaveLength(2);

    await fireEvent.press(screen.getByLabelText('Agregar Gel Limpiador Facial'));
    expect(screen.getByLabelText('1 de Gel Limpiador Facial')).toBeTruthy();
  });
});
