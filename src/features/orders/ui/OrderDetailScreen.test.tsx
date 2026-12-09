import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { confirmDestructive } from '@/core/ui/confirm';

import { useOrderActions, useOrderDetail } from '../application/useOrders';
import type { OrderRecordDetail } from '../domain/orderRecord';
import { OrderDetailScreen } from './OrderDetailScreen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack, replace: jest.fn() }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/ui/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('../application/useOrders', () => ({
  useOrderDetail: jest.fn(),
  useOrderActions: jest.fn(),
}));

const mockedDetail = jest.mocked(useOrderDetail);
const mockedActions = jest.mocked(useOrderActions);
const mockedConfirm = jest.mocked(confirmDestructive);

const pendiente: OrderRecordDetail = {
  id: 'o1',
  pedidoEl: '2026-11-05',
  estado: 'pendiente',
  notas: 'ciclo 11',
  puntos: 120,
  unidades: 4,
  costoCentavos: 400000,
  ventaCentavos: 2400000,
  descuentoPct: null,
  createdAt: '',
  items: [
    {
      id: 'i1',
      productId: 'p1',
      nombreProducto: 'Crema',
      cantidad: 4,
      costoCentavos: 100000,
      precioCentavos: 600000,
      catalogoSku: null,
      puntos: null,
    },
  ],
};

function setup(order: OrderRecordDetail | null) {
  const refresh = jest.fn();
  const actions = {
    save: jest.fn(),
    saveQuick: jest.fn(),
    savePoints: jest.fn().mockResolvedValue({ ok: true }),
    receive: jest.fn().mockResolvedValue({ ok: true }),
    cancel: jest.fn().mockResolvedValue({ ok: true }),
    remove: jest.fn().mockResolvedValue({ ok: true }),
  };
  mockedDetail.mockReturnValue({
    state: { status: 'ready', data: order },
    retry: jest.fn(),
    refresh,
  });
  mockedActions.mockReturnValue(actions);
  return { refresh, actions };
}

beforeEach(() => {
  mockedConfirm.mockReset();
  mockBack.mockClear();
});

describe('OrderDetailScreen', () => {
  it('muestra el estado, los renglones y las notas', async () => {
    setup(pendiente);
    await render(<OrderDetailScreen id="o1" />);
    expect(screen.getByText('Pedido del 05/11/2026')).toBeTruthy();
    expect(screen.getByText(/Pendiente · 4 unidades · 120 puntos/)).toBeTruthy();
    expect(screen.getByLabelText('Puntos de este pedido').props.value).toBe('120');
    expect(screen.getByLabelText('Fecha del pedido').props.value).toBe('05/11/2026');
    expect(screen.getByText('Crema')).toBeTruthy();
    expect(screen.getByText('ciclo 11')).toBeTruthy();
  });

  it('en un pedido armado con el catálogo muestra los puntos por renglón, el descuento y el aviso del stock', async () => {
    const conPuntos: OrderRecordDetail = {
      ...pendiente,
      descuentoPct: 35,
      items: [{ ...pendiente.items[0], cantidad: 2, catalogoSku: '10234778', puntos: 32 }],
    };
    setup(conPuntos);
    await render(<OrderDetailScreen id="o1" />);
    expect(screen.getByText(/2 × .* · 64 puntos/)).toBeTruthy();
    expect(screen.getByText('Descuento de este pedido: 35 %.')).toBeTruthy();
    expect(
      screen.getByText(
        'Cuando lo marques como recibido, estos productos entran a tu stock con el costo de este pedido.',
      ),
    ).toBeTruthy();
  });

  it('en un pedido viejo no muestra puntos por renglón ni el aviso nuevo', async () => {
    setup(pendiente);
    await render(<OrderDetailScreen id="o1" />);
    expect(screen.queryByText(/Cuando lo marques como recibido/)).toBeNull();
    expect(screen.queryByText(/Descuento de este pedido/)).toBeNull();
  });

  it('recibe el pedido solo si la usuaria confirma y recarga', async () => {
    const { actions, refresh } = setup(pendiente);
    mockedConfirm.mockResolvedValueOnce(false);
    await render(<OrderDetailScreen id="o1" />);
    await fireEvent.press(screen.getByText('Marcar como recibido'));
    expect(actions.receive).not.toHaveBeenCalled();

    mockedConfirm.mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByText('Marcar como recibido'));
    await waitFor(() => expect(actions.receive).toHaveBeenCalledWith('o1'));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('cancela el pedido después de confirmar', async () => {
    const { actions } = setup(pendiente);
    mockedConfirm.mockResolvedValue(true);
    await render(<OrderDetailScreen id="o1" />);
    await fireEvent.press(screen.getByText('Cancelar pedido'));
    await waitFor(() => expect(actions.cancel).toHaveBeenCalledWith('o1'));
  });

  it('muestra el error de la acción', async () => {
    const { actions, refresh } = setup(pendiente);
    actions.receive.mockResolvedValue({
      ok: false,
      message: 'Ese pedido no existe o ya no está pendiente.',
    });
    mockedConfirm.mockResolvedValue(true);
    await render(<OrderDetailScreen id="o1" />);
    await fireEvent.press(screen.getByText('Marcar como recibido'));
    expect(await screen.findByText('Ese pedido no existe o ya no está pendiente.')).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('guarda los puntos, la fecha y el descuento corregidos', async () => {
    const { actions, refresh } = setup(pendiente);
    await render(<OrderDetailScreen id="o1" />);
    await fireEvent.changeText(screen.getByLabelText('Puntos de este pedido'), '150');
    await fireEvent.changeText(screen.getByLabelText('Fecha del pedido'), '04/11/2026');
    await fireEvent.press(screen.getByRole('radio', { name: '40 por ciento de descuento' }));
    await fireEvent.press(screen.getByText('Guardar cambios'));
    await waitFor(() =>
      expect(actions.savePoints).toHaveBeenCalledWith('o1', '150', '04/11/2026', 40),
    );
    expect(await screen.findByText('Datos del pedido guardados.')).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
  });

  it('muestra el error de los puntos en su campo', async () => {
    const { actions } = setup(pendiente);
    actions.savePoints.mockResolvedValue({
      ok: false,
      field: 'puntos',
      message: 'Ingresá los puntos como un número entero, por ejemplo 120.',
    });
    await render(<OrderDetailScreen id="o1" />);
    await fireEvent.press(screen.getByText('Guardar cambios'));
    expect(
      await screen.findByText('Ingresá los puntos como un número entero, por ejemplo 120.'),
    ).toBeTruthy();
  });

  it('elimina un pedido pendiente después de confirmar, avisando que el stock no cambia', async () => {
    const { actions } = setup(pendiente);
    mockedConfirm.mockResolvedValueOnce(false);
    await render(<OrderDetailScreen id="o1" />);
    await fireEvent.press(screen.getByText('Eliminar pedido'));
    expect(actions.remove).not.toHaveBeenCalled();
    expect(mockedConfirm).toHaveBeenCalledWith(
      'Eliminar pedido',
      expect.stringContaining('El stock no cambia'),
      'Eliminar',
    );

    mockedConfirm.mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByText('Eliminar pedido'));
    await waitFor(() => expect(actions.remove).toHaveBeenCalledWith('o1'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
  });

  it('al eliminar un pedido recibido avisa que descuenta stock', async () => {
    setup({ ...pendiente, estado: 'recibido' });
    mockedConfirm.mockResolvedValue(false);
    await render(<OrderDetailScreen id="o1" />);
    await fireEvent.press(screen.getByText('Eliminar pedido'));
    expect(mockedConfirm).toHaveBeenCalledWith(
      'Eliminar pedido',
      expect.stringContaining('se descuentan del stock'),
      'Eliminar',
    );
  });

  it('muestra el error si no se pudo eliminar y no vuelve', async () => {
    const { actions } = setup(pendiente);
    actions.remove.mockResolvedValue({ ok: false, message: 'Ese pedido no existe.' });
    mockedConfirm.mockResolvedValue(true);
    await render(<OrderDetailScreen id="o1" />);
    await fireEvent.press(screen.getByText('Eliminar pedido'));
    expect(await screen.findByText('Ese pedido no existe.')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('un pedido recibido ya no ofrece recibir ni cancelar', async () => {
    setup({ ...pendiente, estado: 'recibido' });
    await render(<OrderDetailScreen id="o1" />);
    expect(screen.queryByText('Marcar como recibido')).toBeNull();
    expect(screen.queryByText('Cancelar pedido')).toBeNull();
    expect(screen.getByText('Compartir pedido')).toBeTruthy();
  });

  it('avisa cuando el pedido no existe', async () => {
    setup(null);
    await render(<OrderDetailScreen id="nada" />);
    expect(screen.getByText('No encontramos este pedido')).toBeTruthy();
  });

  it('si el pedido no tiene productos, oculta costo, productos, recibir y compartir', async () => {
    setup({ ...pendiente, items: [], unidades: 0, costoCentavos: 0, ventaCentavos: 0 });
    await render(<OrderDetailScreen id="o1" />);
    expect(screen.queryByText('Productos')).toBeNull();
    expect(screen.queryByText('Marcar como recibido')).toBeNull();
    expect(screen.queryByText('Compartir pedido')).toBeNull();
    expect(screen.queryByText(/al venderlo recaudás/)).toBeNull();
    expect(screen.getByText('Pedido del 05/11/2026')).toBeTruthy();
    expect(screen.getByText('ciclo 11')).toBeTruthy();
    expect(screen.getByLabelText('Puntos de este pedido')).toBeTruthy();
    expect(screen.getByText('Cancelar pedido')).toBeTruthy();
  });
});
