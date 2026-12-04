import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Sale } from '@/features/sales/domain/sale';

import { useClientAccount, type ClientAccount } from '../application/useClientAccount';
import { ClientDetailScreen } from './ClientDetailScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useClientAccount', () => ({ useClientAccount: jest.fn() }));

const mockedAccount = jest.mocked(useClientAccount);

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

beforeEach(() => mockPush.mockClear());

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
});
