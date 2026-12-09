import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { sharePdf } from '@/core/share/sharePdf';
import { openWhatsapp } from '@/core/share/whatsapp';
import type { Sale, SaleDetail } from '@/features/sales/domain/sale';

import { useClientAccount, type ClientAccount } from '../application/useClientAccount';
import { useOwedSaleDetails } from '../application/useOwedSaleDetails';
import { ClientDetailScreen } from './ClientDetailScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useClientAccount', () => ({ useClientAccount: jest.fn() }));
jest.mock('../application/useOwedSaleDetails', () => ({ useOwedSaleDetails: jest.fn() }));

jest.mock('@/core/share/whatsapp', () => ({
  ...jest.requireActual('@/core/share/whatsapp'),
  openWhatsapp: jest.fn(),
}));
jest.mock('@/core/share/sharePdf', () => ({ sharePdf: jest.fn() }));

const mockedWhatsapp = jest.mocked(openWhatsapp);
const mockedPdf = jest.mocked(sharePdf);
const mockedAccount = jest.mocked(useClientAccount);
const mockedOwed = jest.mocked(useOwedSaleDetails);
const fetchOwed = jest.fn();

const withDetail = (s: Sale): SaleDetail => ({
  ...s,
  items: [
    {
      id: 'i1',
      productId: 'p1',
      nombreProducto: 'Labial Rojo',
      cantidad: 2,
      precioCentavos: 500000,
      costoCentavos: 0,
      precioListaCentavos: null,
    },
  ],
  payments: [
    { id: 'pg', montoCentavos: 400000, medio: 'efectivo', pagadoEl: '2026-11-05', createdAt: '' },
  ],
});

const sale = (id: string, saldo: number, estado: Sale['estado'] = 'activa'): Sale => ({
  id,
  clientId: 'c1',
  clientName: 'Marta',
  vendidaEl: '2026-11-01',
  venceEl: null,
  notas: null,
  estado,
  totalCentavos: 1000000,
  pagadoCentavos: 1000000 - saldo,
  saldoCentavos: saldo,
  createdAt: '',
});

const account: ClientAccount = {
  client: {
    id: 'c1',
    nombre: 'Marta Giménez',
    telefono: '11 5555 1234',
    cumpleanos: '2000-03-15',
    notas: 'Prefiere los viernes',
    createdAt: '',
    updatedAt: '',
  },
  sales: [sale('s1', 600000), sale('s2', 0), sale('s3', 400000, 'anulada')],
};

function setup(data: ClientAccount | null) {
  mockedAccount.mockReturnValue({
    state: { status: 'ready', data },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
}

beforeEach(() => {
  mockPush.mockClear();
  mockBack.mockClear();
  mockedWhatsapp.mockReset().mockResolvedValue({ ok: true });
  mockedPdf.mockReset().mockResolvedValue({ ok: true });
  fetchOwed.mockReset().mockImplementation(async (list: Sale[]) => ({
    ok: true,
    data: list.filter((x) => x.estado === 'activa' && x.saldoCentavos > 0).map(withDetail),
  }));
  mockedOwed.mockReturnValue(fetchOwed);
});

describe('ClientDetailScreen', () => {
  it('muestra los datos de la clienta y lo que debe (las anuladas no suman)', async () => {
    setup(account);
    await render(<ClientDetailScreen clientId="c1" />);
    expect(screen.getByText('Marta Giménez')).toBeTruthy();
    expect(screen.getByText('Tel. 11 5555 1234')).toBeTruthy();
    expect(screen.getByText('Cumpleaños: 15/03')).toBeTruthy();
    expect(screen.getByText('Saldo pendiente')).toBeTruthy();
    expect(screen.getAllByText('$ 6.000').length).toBeGreaterThan(0);
  });

  it('al tocar una venta abre su detalle para cobrar', async () => {
    setup(account);
    await render(<ClientDetailScreen clientId="c1" />);
    await fireEvent.press(screen.getAllByText('Venta del 01/11/2026')[0]!);
    expect(mockPush).toHaveBeenCalledWith('/ventas/s1');
  });

  it('el botón de editar abre el formulario de la clienta', async () => {
    setup(account);
    await render(<ClientDetailScreen clientId="c1" />);
    await fireEvent.press(screen.getByText('Editar datos de la clienta'));
    expect(mockPush).toHaveBeenCalledWith('/clientas/c1/editar');
  });

  it('la flecha Volver regresa a la pantalla anterior', async () => {
    setup(account);
    await render(<ClientDetailScreen clientId="c1" />);
    await fireEvent.press(screen.getByLabelText('Volver'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('avisa si todavía no tiene ventas', async () => {
    setup({ ...account, sales: [] });
    await render(<ClientDetailScreen clientId="c1" />);
    expect(screen.getByText('Todavía no le registraste ventas.')).toBeTruthy();
  });

  it('avisa si la clienta no existe', async () => {
    setup(null);
    await render(<ClientDetailScreen clientId="nada" />);
    expect(screen.getByText('No encontramos esta clienta')).toBeTruthy();
  });

  it('escribe por WhatsApp con el recordatorio de cobro si debe', async () => {
    setup(account);
    await render(<ClientDetailScreen clientId="c1" />);
    await fireEvent.press(screen.getByText('Recordar cobro por WhatsApp'));
    await waitFor(() => expect(mockedWhatsapp).toHaveBeenCalled());
    const [phone, message] = mockedWhatsapp.mock.calls[0]!;
    expect(phone).toBe('11 5555 1234');
    expect(message).toContain('Compra del 01/11/2026:');
    expect(message).toContain('• 2 × Labial Rojo — $ 5.000 c/u → $ 10.000');
    expect(message).toContain('Te queda: $ 6.000');
    expect(message).toContain('Saldo total pendiente: $ 6.000');
    expect(fetchOwed).toHaveBeenCalledTimes(1);
  });

  it('escribe un saludo si no debe nada', async () => {
    setup({ ...account, sales: [sale('s2', 0)] });
    await render(<ClientDetailScreen clientId="c1" />);
    await fireEvent.press(screen.getByText('Escribir por WhatsApp'));
    await waitFor(() => expect(mockedWhatsapp).toHaveBeenCalled());
    expect(mockedWhatsapp.mock.calls[0]![1]).toBe('Hola Marta, ¿cómo estás?');
    expect(fetchOwed).not.toHaveBeenCalled();
  });

  it('muestra el aviso si WhatsApp falla', async () => {
    mockedWhatsapp.mockResolvedValue({ ok: false, message: 'Teléfono incompleto' });
    setup(account);
    await render(<ClientDetailScreen clientId="c1" />);
    await fireEvent.press(screen.getByText('Recordar cobro por WhatsApp'));
    expect(await screen.findByText('Teléfono incompleto')).toBeTruthy();
  });

  it('sin teléfono válido ofrece agregarlo en vez de WhatsApp', async () => {
    setup({ ...account, client: { ...account.client, telefono: '1234' } });
    await render(<ClientDetailScreen clientId="c1" />);
    expect(screen.queryByText('Escribir por WhatsApp')).toBeNull();
    expect(screen.queryByText('Recordar cobro por WhatsApp')).toBeNull();
    await fireEvent.press(screen.getByText('Agregá su teléfono para escribirle'));
    expect(mockPush).toHaveBeenCalledWith('/clientas/c1/editar');
  });

  it('comparte la cuenta en PDF y avisa si falla', async () => {
    setup(account);
    await render(<ClientDetailScreen clientId="c1" />);
    await fireEvent.press(screen.getByText('Compartir cuenta (PDF)'));
    await waitFor(() => expect(mockedPdf).toHaveBeenCalled());
    expect(mockedPdf.mock.calls[0]![1]).toBe('Cuenta de Marta Giménez');

    mockedPdf.mockResolvedValue({ ok: false, message: 'No pudimos generar el PDF.' });
    await fireEvent.press(screen.getByText('Compartir cuenta (PDF)'));
    expect(await screen.findByText('No pudimos generar el PDF.')).toBeTruthy();
  });

  it('el PDF incluye el detalle de productos y cobros', async () => {
    setup(account);
    await render(<ClientDetailScreen clientId="c1" />);
    await fireEvent.press(screen.getByText('Compartir cuenta (PDF)'));
    await waitFor(() => expect(mockedPdf).toHaveBeenCalled());
    const html = mockedPdf.mock.calls[0]![0];
    expect(html).toContain('Labial Rojo');
    expect(html).toContain('Saldo total pendiente');
  });

  it('si falla traer el detalle muestra el error y no comparte', async () => {
    fetchOwed.mockResolvedValue({ ok: false, message: 'Sin conexión.' });
    setup(account);
    await render(<ClientDetailScreen clientId="c1" />);
    await fireEvent.press(screen.getByText('Compartir cuenta (PDF)'));
    expect(await screen.findByText('Sin conexión.')).toBeTruthy();
    expect(mockedPdf).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Recordar cobro por WhatsApp'));
    await waitFor(() => expect(fetchOwed).toHaveBeenCalledTimes(2));
    expect(mockedWhatsapp).not.toHaveBeenCalled();
  });
});
