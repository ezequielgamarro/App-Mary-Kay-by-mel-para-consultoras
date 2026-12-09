import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useSaleActions, useSaleEdit } from '../application/useSales';
import type { SaleDetail } from '../domain/sale';
import { NOT_EDITABLE_DELETED_PRODUCT } from '../domain/saleEdit';
import { SaleFormScreen } from './SaleFormScreen';

const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack, replace: mockReplace }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useSales', () => ({
  useSaleActions: jest.fn(),
  useSaleEdit: jest.fn(),
}));

// Los buscadores consultan clientas y productos reales: se reemplazan por botones simples.
jest.mock('./ClientPicker', () => {
  const React = jest.requireActual('react');
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    ClientPicker: ({ onSelect }: { onSelect: (id: string | null) => void }) =>
      React.createElement(
        Pressable,
        { onPress: () => onSelect('c1') },
        React.createElement(Text, null, 'elegir-clienta'),
      ),
  };
});
jest.mock('./ProductPicker', () => {
  const React = jest.requireActual('react');
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    // Como el real: al editar, el stock que entrega ya incluye lo que vendió la venta (extraStock).
    ProductPicker: ({
      onPick,
      extraStock,
    }: {
      onPick: (p: { id: string; nombre: string; precioCentavos: number; stock: number }) => void;
      extraStock?: Record<string, number>;
    }) =>
      React.createElement(
        Pressable,
        {
          onPress: () =>
            onPick({
              id: 'p1',
              nombre: 'Crema',
              precioCentavos: 600000,
              stock: 5 + (extraStock?.p1 ?? 0),
            }),
        },
        React.createElement(Text, null, 'agregar-crema'),
      ),
  };
});

const mockedActions = jest.mocked(useSaleActions);
const mockedEdit = jest.mocked(useSaleEdit);

function setup(register = jest.fn().mockResolvedValue({ ok: true, saleId: 's9' })) {
  mockedActions.mockReturnValue({
    register,
    addPayment: jest.fn(),
    removePayment: jest.fn(),
    updatePayment: jest.fn(),
    cancel: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  });
  return register;
}

beforeEach(() => {
  mockReplace.mockClear();
  mockBack.mockClear();
});

describe('SaleFormScreen', () => {
  it('arma el total con los productos agregados', async () => {
    setup();
    await render(<SaleFormScreen />);
    await fireEvent.press(screen.getByText('agregar-crema'));
    expect(screen.getByText('$ 6.000')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Cantidad de Crema'), '3');
    expect(screen.getAllByText('$ 18.000').length).toBeGreaterThan(0);
  });

  it('registra la venta con clienta y pago parcial y abre el detalle', async () => {
    const register = setup();
    await render(<SaleFormScreen />);
    await fireEvent.press(screen.getByText('elegir-clienta'));
    await fireEvent.press(screen.getByText('agregar-crema'));
    await fireEvent.changeText(screen.getByLabelText('Pagó ahora ($)'), '2.000');
    await fireEvent.press(screen.getByText('Transferencia'));
    await fireEvent.press(screen.getAllByText('Registrar venta').at(-1)!);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/ventas/s9'));
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({
        clientId: 'c1',
        pago: '2.000',
        medio: 'transferencia',
        lines: [expect.objectContaining({ productId: 'p1', cantidad: '1', precio: '6000' })],
      }),
    );
  });

  it('muestra el saldo pendiente y pide vencimiento cuando no se paga todo', async () => {
    setup();
    await render(<SaleFormScreen />);
    await fireEvent.press(screen.getByText('agregar-crema'));
    await fireEvent.changeText(screen.getByLabelText('Pagó ahora ($)'), '1.000');
    expect(screen.getByText(/Saldo pendiente: \$ 5.000/)).toBeTruthy();
    await fireEvent.press(screen.getByText('En 7 días'));
    expect(screen.getByLabelText('Vence el (opcional)').props.value).toMatch(
      /^\d{2}\/\d{2}\/\d{4}$/,
    );
  });

  it('el botón «Pagó todo» completa el pago con el total', async () => {
    setup();
    await render(<SaleFormScreen />);
    await fireEvent.press(screen.getByText('agregar-crema'));
    await fireEvent.press(screen.getByText('Pagó todo'));
    expect(screen.getByLabelText('Pagó ahora ($)').props.value).toBe('6000');
    expect(screen.queryByText(/Saldo pendiente/)).toBeNull();
  });

  it('muestra el error que devuelve el registro y no navega', async () => {
    setup(
      jest.fn().mockResolvedValue({
        ok: false,
        message: 'Stock insuficiente de «Crema»: quedan 1.',
      }),
    );
    await render(<SaleFormScreen />);
    await fireEvent.press(screen.getByText('agregar-crema'));
    await fireEvent.press(screen.getAllByText('Registrar venta').at(-1)!);
    expect(await screen.findByText('Stock insuficiente de «Crema»: quedan 1.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('señala el campo con error de validación', async () => {
    setup(
      jest.fn().mockResolvedValue({
        ok: false,
        field: 'lines',
        message: 'Agregá al menos un producto.',
      }),
    );
    await render(<SaleFormScreen />);
    await fireEvent.press(screen.getAllByText('Registrar venta').at(-1)!);
    expect(await screen.findByText('Agregá al menos un producto.')).toBeTruthy();
  });

  it('ordena la venta en pasos numerados', async () => {
    setup();
    await render(<SaleFormScreen />);
    expect(screen.getByText('¿Quién compra?')).toBeTruthy();
    expect(screen.getByText('¿Qué lleva?')).toBeTruthy();
    expect(screen.getByText('¿Cómo paga?')).toBeTruthy();
    expect(screen.getByText('Notas (opcional)')).toBeTruthy();
  });

  it('resume cuántos productos lleva la venta', async () => {
    setup();
    await render(<SaleFormScreen />);
    await fireEvent.press(screen.getByText('agregar-crema'));
    expect(screen.getByText('En esta venta: 1 producto')).toBeTruthy();
  });

  it('quita un producto de la venta', async () => {
    setup();
    await render(<SaleFormScreen />);
    await fireEvent.press(screen.getByText('agregar-crema'));
    await fireEvent.press(screen.getByText('Quitar'));
    expect(screen.queryByLabelText('Cantidad (hay 5)')).toBeNull();
  });
});

const venta: SaleDetail = {
  id: 's1',
  clientId: 'c1',
  clientName: 'Marta',
  vendidaEl: '2026-11-02',
  venceEl: null,
  notas: 'nota',
  estado: 'activa',
  totalCentavos: 1200000,
  pagadoCentavos: 400000,
  saldoCentavos: 800000,
  createdAt: '',
  items: [],
  payments: [],
};

function setupEdit(update = jest.fn().mockResolvedValue({ ok: true })) {
  mockedActions.mockReturnValue({
    register: jest.fn(),
    addPayment: jest.fn(),
    removePayment: jest.fn(),
    updatePayment: jest.fn(),
    cancel: jest.fn(),
    update,
    remove: jest.fn(),
  });
  mockedEdit.mockReturnValue({
    state: {
      status: 'ready',
      data: {
        sale: venta,
        prepared: {
          ok: true,
          edit: {
            draft: {
              clientId: 'c1',
              lines: [
                { productId: 'p2', nombre: 'Labial', stock: 4, cantidad: '2', precio: '6000' },
              ],
              venceEl: '',
              notas: 'nota',
              pago: '',
              medio: 'efectivo',
            },
            vendidaEl: '02/11/2026',
            soldUnits: { p1: 2, p2: 2 },
          },
        },
      },
    },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  return update;
}

describe('SaleFormScreen en modo edición', () => {
  it('carga la venta, muestra lo cobrado y no pide un pago nuevo', async () => {
    setupEdit();
    await render(<SaleFormScreen saleId="s1" />);
    expect(screen.getByText('Editar venta')).toBeTruthy();
    expect(screen.getByLabelText('Fecha de la venta').props.value).toBe('02/11/2026');
    expect(screen.getByText(/Ya cobrado: \$ 4.000/)).toBeTruthy();
    expect(screen.queryByLabelText('Pagó ahora ($)')).toBeNull();
    expect(screen.getByText(/Saldo pendiente: \$ 8.000/)).toBeTruthy();
  });

  it('guarda los cambios con lo cobrado como tope y vuelve', async () => {
    const update = setupEdit();
    await render(<SaleFormScreen saleId="s1" />);
    await fireEvent.changeText(screen.getByLabelText('Fecha de la venta'), '01/11/2026');
    await fireEvent.press(screen.getByText('Guardar cambios'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(update).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({
        clientId: 'c1',
        lines: [expect.objectContaining({ productId: 'p2', cantidad: '2' })],
      }),
      '01/11/2026',
      { pagadoCentavos: 400000, originalVenceEl: null },
    );
  });

  it('al agregar un producto que ya tenía la venta, suma esas unidades al stock disponible', async () => {
    setupEdit();
    await render(<SaleFormScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('agregar-crema'));
    expect(screen.getByText('Cantidad (hay 7)')).toBeTruthy();
  });

  it('muestra el error del guardado y no vuelve', async () => {
    setupEdit(
      jest.fn().mockResolvedValue({
        ok: false,
        field: 'lines',
        message:
          'El total no puede quedar por debajo de lo ya cobrado ($ 4.000). Borrá un cobro primero.',
      }),
    );
    await render(<SaleFormScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('Guardar cambios'));
    expect(await screen.findByText(/por debajo de lo ya cobrado/)).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('explica por qué no se puede editar una venta con productos borrados', async () => {
    setupEdit();
    mockedEdit.mockReturnValue({
      state: {
        status: 'ready',
        data: { sale: venta, prepared: { ok: false, message: NOT_EDITABLE_DELETED_PRODUCT } },
      },
      retry: jest.fn(),
      refresh: jest.fn(),
    });
    await render(<SaleFormScreen saleId="s1" />);
    expect(screen.getByText(NOT_EDITABLE_DELETED_PRODUCT)).toBeTruthy();
    expect(screen.queryByText('Guardar cambios')).toBeNull();
  });
});
