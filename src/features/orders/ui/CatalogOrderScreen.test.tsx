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
jest.mock('@/features/settings/application/useDescuento', () => ({ useDescuentoPct: () => 35 }));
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
  precioCentavos: 3_500_000,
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
  it('calcula puntos y lo que pagás mientras se eligen productos y se cambia el descuento', async () => {
    await pickTwoProducts();
    // 2 × 32 + 1 × 10 = 74 puntos; con 35 %: 2 × 22.750 + 13.000 = 58.500
    expect(screen.getByText('3 unidades')).toBeTruthy();
    expect(screen.getByText('74 puntos')).toBeTruthy();
    expect(screen.getByText('Pagás con 35 %')).toBeTruthy();
    expect(screen.getByText('$ 58.500')).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: '45 por ciento de descuento' }));
    expect(screen.getByText('Pagás con 45 %')).toBeTruthy();
    // 2 × 19.250 + 11.000 = 49.500
    expect(screen.getByText('$ 49.500')).toBeTruthy();
    expect(screen.getByText('74 puntos')).toBeTruthy();
  });

  it('guarda con los productos y el descuento elegidos y va al detalle', async () => {
    mockRegister.mockResolvedValue({ ok: true, data: 'o42' });
    await pickTwoProducts();
    await fireEvent.press(screen.getByRole('radio', { name: '40 por ciento de descuento' }));
    await fireEvent.press(screen.getByText('Ver mi pedido (3)'));
    expect(screen.getByText('Mi pedido')).toBeTruthy();
    await fireEvent.press(screen.getByText('Guardar pedido'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/pedidos/o42'));
    expect(mockRegister).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [
          { sku: '10234778', cantidad: 2 },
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
