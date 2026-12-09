import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { useStockLots } from '../application/useStockLots';
import type { Product } from '../domain/product';
import type { StockLot } from '../domain/stockLot';
import { ProductLotsSection } from './ProductLotsSection';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
// La sección toma el descuento de Ajustes por defecto: se evita tocar el almacenamiento local.
jest.mock('@/features/settings/application/useDescuento', () => ({ useDescuentoPct: () => 30 }));

const product: Product = {
  id: 'p1',
  nombre: 'Gel',
  codigo: null,
  costoCentavos: 2_450_000,
  precioCentavos: 3_500_000,
  stock: 5,
  valorCostoCentavos: 12_000_000,
  stockMinimo: 1,
  imagenPath: null,
  createdAt: '',
  updatedAt: '',
};

const lotA: StockLot = {
  id: 'l1',
  productId: 'p1',
  orderId: null,
  origen: 'inicial',
  cantidad: 3,
  restante: 3,
  costoCentavos: 2_450_000,
  descuentoPct: 35,
  createdAt: '2026-11-01T10:00:00',
};
const lotB: StockLot = {
  ...lotA,
  id: 'l2',
  origen: 'pedido',
  orderId: 'o1',
  restante: 2,
  costoCentavos: 1_925_000,
  descuentoPct: null,
  createdAt: '2026-11-12T10:00:00',
};

function setup(lots: StockLot[] = [lotA, lotB]) {
  const api = {
    state: { status: 'ready', data: lots },
    retry: jest.fn(),
    addStock: jest.fn().mockResolvedValue({ ok: true, data: null }),
    setLotCost: jest.fn().mockResolvedValue({ ok: true, data: null }),
  } as unknown as ReturnType<typeof useStockLots>;
  const onChanged = jest.fn();
  return {
    api,
    onChanged,
    ui: <ProductLotsSection product={product} lots={api} onChanged={onChanged} />,
  };
}

describe('ProductLotsSection', () => {
  it('lista cada lote con su costo, descuento y origen, y el valor total al costo', async () => {
    await render(setup().ui);
    expect(screen.getByText('3 u. · $ 24.500 c/u · 35 %')).toBeTruthy();
    expect(screen.getByText('Lo que ya tenías')).toBeTruthy();
    expect(screen.getByText('2 u. · $ 19.250 c/u · sin descuento anotado')).toBeTruthy();
    expect(screen.getByText('Del pedido del 12/11')).toBeTruthy();
    expect(screen.getByText('Valor total al costo: $ 120.000')).toBeTruthy();
  });

  it('corregir un lote con otro descuento llama a setLotCost y avisa el cambio', async () => {
    const { api, onChanged, ui } = setup();
    await render(ui);
    await fireEvent.press(screen.getByLabelText('Corregir el lote: 3 u. · $ 24.500 c/u · 35 %'));
    await fireEvent.press(screen.getByLabelText('25 por ciento de descuento'));
    await fireEvent.press(screen.getByText('Guardar'));
    await waitFor(() => expect(api.setLotCost).toHaveBeenCalledWith('l1', { descuentoPct: 25 }));
    expect(onChanged).toHaveBeenCalled();
  });

  it('corregir un lote con el costo escrito manda el costo, no el descuento', async () => {
    const { api, ui } = setup();
    await render(ui);
    await fireEvent.press(screen.getByLabelText('Corregir el lote: 3 u. · $ 24.500 c/u · 35 %'));
    await fireEvent.changeText(
      screen.getByLabelText('O escribí el costo de cada unidad ($)'),
      '20.000',
    );
    await fireEvent.press(screen.getByText('Guardar'));
    await waitFor(() =>
      expect(api.setLotCost).toHaveBeenCalledWith('l1', { costoCentavos: 2_000_000 }),
    );
  });

  it('muestra el mensaje de la base si no se pudo corregir', async () => {
    const { api, ui } = setup();
    jest.mocked(api.setLotCost).mockResolvedValue({ ok: false, message: 'Lote no encontrado.' });
    await render(ui);
    await fireEvent.press(screen.getByLabelText('Corregir el lote: 3 u. · $ 24.500 c/u · 35 %'));
    await fireEvent.press(screen.getByText('Guardar'));
    expect(await screen.findByText('Lote no encontrado.')).toBeTruthy();
  });

  it('«Sumar unidades» pide cantidad y descuento y llama a addStock', async () => {
    const { api, onChanged, ui } = setup();
    await render(ui);
    await fireEvent.press(screen.getByText('Sumar unidades'));
    await fireEvent.changeText(screen.getByLabelText('¿Cuántas unidades?'), '4');
    await fireEvent.press(screen.getByLabelText('40 por ciento de descuento'));
    await fireEvent.press(screen.getByText('Sumar'));
    await waitFor(() => expect(api.addStock).toHaveBeenCalledWith(4, { descuentoPct: 40 }));
    expect(onChanged).toHaveBeenCalled();
  });

  it('no suma con una cantidad inválida', async () => {
    const { api, ui } = setup();
    await render(ui);
    await fireEvent.press(screen.getByText('Sumar unidades'));
    await fireEvent.press(screen.getByText('Sumar'));
    expect(await screen.findByText(/Cantidad: ingresá un número entero/)).toBeTruthy();
    expect(api.addStock).not.toHaveBeenCalled();
  });
});
