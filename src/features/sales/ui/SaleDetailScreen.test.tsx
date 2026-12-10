import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { sharePdf } from '@/core/share/sharePdf';
import { confirmDestructive } from '@/core/ui/confirm';

import { useSale, useSaleActions } from '../application/useSales';
import { buildPaymentEdit, type PaymentEditContext } from '../domain/paymentEdit';
import type { SaleDetail } from '../domain/sale';
import { SaleDetailScreen } from './SaleDetailScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/ui/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('@/core/auth/session', () => ({
  useSession: () => ({ session: { user: { id: 'u1', user_metadata: { nombre: 'Mel' } } } }),
}));
jest.mock('@/core/share/sharePdf', () => ({
  ...jest.requireActual('@/core/share/pdfHtml'),
  sharePdf: jest.fn(),
}));
jest.mock('../application/useSales', () => ({ useSale: jest.fn(), useSaleActions: jest.fn() }));

const mockedUseSale = jest.mocked(useSale);
const mockedActions = jest.mocked(useSaleActions);
const mockedConfirm = jest.mocked(confirmDestructive);

const sale: SaleDetail = {
  id: 's1',
  clientId: 'c1',
  clientName: 'Marta Giménez',
  vendidaEl: '2026-11-02',
  venceEl: null,
  notas: 'Entrega el viernes',
  estado: 'activa',
  totalCentavos: 1200000,
  pagadoCentavos: 400000,
  saldoCentavos: 800000,
  createdAt: '',
  items: [
    {
      id: 'i1',
      productId: 'p1',
      nombreProducto: 'Crema hidratante',
      cantidad: 2,
      precioCentavos: 600000,
      costoCentavos: 350000,
      precioListaCentavos: null,
    },
  ],
  payments: [
    {
      id: 'pay1',
      montoCentavos: 400000,
      medio: 'transferencia',
      pagadoEl: '2026-11-02',
      createdAt: '',
    },
  ],
};

function setup(detail: SaleDetail = sale) {
  const refresh = jest.fn();
  const actions = {
    register: jest.fn(),
    addPayment: jest.fn().mockResolvedValue({ ok: true }),
    removePayment: jest.fn().mockResolvedValue({ ok: true }),
    updatePayment: jest.fn().mockResolvedValue({ ok: true }),
    cancel: jest.fn().mockResolvedValue({ ok: true }),
    update: jest.fn(),
    remove: jest.fn().mockResolvedValue({ ok: true }),
  };
  mockedUseSale.mockReturnValue({
    state: { status: 'ready', data: detail },
    retry: jest.fn(),
    refresh,
  });
  mockedActions.mockReturnValue(actions);
  return { refresh, actions };
}

beforeEach(() => {
  mockedConfirm.mockReset();
  mockPush.mockClear();
  mockBack.mockClear();
});

describe('SaleDetailScreen', () => {
  it('Descargar comprobante genera el PDF y comparte', async () => {
    jest.mocked(sharePdf).mockResolvedValue({ ok: true });
    setup();
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('Descargar comprobante'));
    await waitFor(() => expect(sharePdf).toHaveBeenCalled());
    const [html, title] = jest.mocked(sharePdf).mock.calls[0];
    expect(title).toBe('Comprobante de venta');
    expect(html).toContain('Mel');
    expect(html).toContain('Documento no válido como factura.');
  });

  it('si falla el PDF muestra el mensaje de error', async () => {
    jest.mocked(sharePdf).mockResolvedValue({ ok: false, message: 'No pudimos generar el PDF.' });
    setup();
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('Descargar comprobante'));
    expect(await screen.findByText('No pudimos generar el PDF.')).toBeTruthy();
  });

  it('muestra el total, lo cobrado, el saldo, los productos y las notas', async () => {
    setup();
    await render(<SaleDetailScreen saleId="s1" />);
    expect(screen.getAllByText('$ 12.000').length).toBeGreaterThan(0);
    expect(screen.getByText(/Pagado \$ 4.000 · Saldo \$ 8.000/)).toBeTruthy();
    expect(screen.getByText('Crema hidratante')).toBeTruthy();
    expect(screen.getByText(/Ganancia de esta venta: \$ 5.000/)).toBeTruthy();
    expect(screen.getByText(/02\/11\/2026 · Transferencia/)).toBeTruthy();
    expect(screen.getByText('Entrega el viernes')).toBeTruthy();
  });

  it('registra un cobro con el importe y el medio elegidos y recarga', async () => {
    const { actions, refresh } = setup();
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.changeText(screen.getByLabelText('Importe cobrado ($)'), '2.500');
    await fireEvent.press(screen.getByText('Efectivo'));
    await fireEvent.press(screen.getByText('Registrar cobro'));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(actions.addPayment).toHaveBeenCalledWith('s1', '2.500', 'efectivo', 800000);
  });

  it('el atajo completa el importe con todo el saldo', async () => {
    setup();
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.press(screen.getByText(/Cobrar el saldo completo/));
    expect(screen.getByLabelText('Importe cobrado ($)').props.value).toBe('8000');
  });

  it('muestra el error si el cobro es rechazado', async () => {
    const { actions, refresh } = setup();
    actions.addPayment.mockResolvedValue({
      ok: false,
      message: 'El cobro no puede superar el saldo pendiente.',
    });
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.changeText(screen.getByLabelText('Importe cobrado ($)'), '99.999');
    await fireEvent.press(screen.getByText('Registrar cobro'));
    expect(await screen.findByText('El cobro no puede superar el saldo pendiente.')).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('anula la venta solo si la usuaria confirma', async () => {
    const { actions, refresh } = setup();
    mockedConfirm.mockResolvedValueOnce(false);
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('Anular venta'));
    expect(actions.cancel).not.toHaveBeenCalled();

    mockedConfirm.mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByText('Anular venta'));
    await waitFor(() => expect(actions.cancel).toHaveBeenCalledWith('s1'));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('edita un cobro con monto y fecha prellenados y avisa que se guardó', async () => {
    const { actions, refresh } = setup();
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('Editar'));
    expect(screen.getByLabelText('Monto ($)').props.value).toBe('4000');
    expect(screen.getByLabelText('Fecha del cobro').props.value).toBe('02/11/2026');
    await fireEvent.changeText(screen.getByLabelText('Monto ($)'), '3.000');
    await fireEvent.changeText(screen.getByLabelText('Fecha del cobro'), '05/11/2026');
    await fireEvent.press(screen.getByText('Guardar'));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(actions.updatePayment).toHaveBeenCalledWith('pay1', '3.000', '05/11/2026', {
      totalCentavos: 1200000,
      pagadoCentavos: 400000,
      montoActualCentavos: 400000,
      vendidaEl: '2026-11-02',
    });
    expect(await screen.findByText('Listo, el cobro se actualizó.')).toBeTruthy();
    expect(screen.queryByLabelText('Monto ($)')).toBeNull();
  });

  it('muestra el error junto al campo si la fecha del cobro es futura', async () => {
    const { actions, refresh } = setup();
    actions.updatePayment.mockImplementation(
      async (_id: string, monto: string, fecha: string, context: PaymentEditContext) => {
        const built = buildPaymentEdit(monto, fecha, { ...context, today: '2026-11-10' });
        return built.ok ? { ok: true } : built;
      },
    );
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('Editar'));
    await fireEvent.changeText(screen.getByLabelText('Fecha del cobro'), '25/12/2026');
    await fireEvent.press(screen.getByText('Guardar'));
    expect(await screen.findByText('La fecha del cobro no puede ser futura.')).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Cancelar'));
    expect(screen.queryByLabelText('Fecha del cobro')).toBeNull();
  });

  it('no ofrece editar cobros en una venta anulada', async () => {
    setup({ ...sale, estado: 'anulada' });
    await render(<SaleDetailScreen saleId="s1" />);
    expect(screen.queryByText('Editar')).toBeNull();
  });

  it('borra un cobro después de confirmar', async () => {
    const { actions } = setup();
    mockedConfirm.mockResolvedValue(true);
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('Borrar'));
    await waitFor(() => expect(actions.removePayment).toHaveBeenCalledWith('pay1'));
  });

  it('abre la edición de una venta activa', async () => {
    setup();
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('Editar venta'));
    expect(mockPush).toHaveBeenCalledWith('/ventas/s1/editar');
  });

  it('elimina la venta solo si la usuaria confirma, avisando del stock y los cobros', async () => {
    const { actions } = setup();
    mockedConfirm.mockResolvedValueOnce(false);
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('Eliminar venta'));
    expect(actions.remove).not.toHaveBeenCalled();
    expect(mockedConfirm).toHaveBeenCalledWith(
      'Eliminar venta',
      expect.stringMatching(/cobros.*stock/),
      'Eliminar',
    );

    mockedConfirm.mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByText('Eliminar venta'));
    await waitFor(() => expect(actions.remove).toHaveBeenCalledWith('s1'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
  });

  it('muestra el error si no se pudo eliminar y no vuelve', async () => {
    const { actions } = setup();
    actions.remove.mockResolvedValue({ ok: false, message: 'Venta no encontrada.' });
    mockedConfirm.mockResolvedValue(true);
    await render(<SaleDetailScreen saleId="s1" />);
    await fireEvent.press(screen.getByText('Eliminar venta'));
    expect(await screen.findByText('Venta no encontrada.')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('una venta anulada se puede eliminar pero no editar', async () => {
    setup({ ...sale, estado: 'anulada' });
    await render(<SaleDetailScreen saleId="s1" />);
    expect(screen.queryByText('Editar venta')).toBeNull();
    expect(screen.getByText('Eliminar venta')).toBeTruthy();
  });

  it('en una venta anulada no ofrece cobrar, borrar cobros ni anular', async () => {
    setup({ ...sale, estado: 'anulada' });
    await render(<SaleDetailScreen saleId="s1" />);
    expect(screen.queryByText('Registrar cobro')).toBeNull();
    expect(screen.queryByText('Anular venta')).toBeNull();
    expect(screen.queryByText('Borrar')).toBeNull();
    expect(screen.getByText('Anulada')).toBeTruthy();
  });

  it('no ofrece cobrar cuando la venta ya está pagada', async () => {
    setup({ ...sale, pagadoCentavos: 1200000, saldoCentavos: 0 });
    await render(<SaleDetailScreen saleId="s1" />);
    expect(screen.queryByText('Registrar cobro')).toBeNull();
    expect(screen.getByText('Pagada')).toBeTruthy();
  });

  it('avisa cuando la venta no existe', async () => {
    mockedUseSale.mockReturnValue({
      state: { status: 'ready', data: null },
      retry: jest.fn(),
      refresh: jest.fn(),
    });
    mockedActions.mockReturnValue({
      register: jest.fn(),
      addPayment: jest.fn(),
      removePayment: jest.fn(),
      updatePayment: jest.fn(),
      cancel: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    });
    await render(<SaleDetailScreen saleId="nada" />);
    expect(screen.getByText('No encontramos esta venta')).toBeTruthy();
  });
});
