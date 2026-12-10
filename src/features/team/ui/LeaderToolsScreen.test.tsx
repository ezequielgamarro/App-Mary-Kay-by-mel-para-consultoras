import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { sharePdf } from '@/core/share/sharePdf';
import { shareOnWhatsapp } from '@/core/share/whatsapp';
import { useMyPlan } from '@/features/plans/application/usePlans';
import type { MyPlan } from '@/features/plans/domain/plan';

import { useTeamMembers } from '../application/useTeam';
import type { TeamMember } from '../domain/team';
import { LeaderToolsScreen } from './LeaderToolsScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/date/useToday', () => ({ useToday: () => '2026-12-10' }));
jest.mock('@/core/share/sharePdf', () => ({ sharePdf: jest.fn() }));
jest.mock('@/core/share/whatsapp', () => ({ shareOnWhatsapp: jest.fn() }));
jest.mock('@/features/plans/application/usePlans', () => ({ useMyPlan: jest.fn() }));
jest.mock('../application/useTeam', () => ({ useTeamMembers: jest.fn() }));

const lider: MyPlan = {
  plan: 'pro_lider',
  hasta: '2027-01-10',
  liderPorEquipo: false,
  activas: 12,
  referencia: 'BELLA-ABC123',
  clientas: 3,
  limiteClientas: null,
  esAdmin: false,
};

function member(overrides: Partial<TeamMember>): TeamMember {
  return {
    id: 'm1',
    nombre: 'Beti',
    comparte: true,
    ventasMesCentavos: 500000,
    cantidadVentas: 2,
    metaVentasCentavos: null,
    puntosMes: 1200,
    nivel: 1,
    patrocinadoraId: null,
    pedidosMes: 1,
    descuentoMes: null,
    ultimoPedidoEl: '2026-12-03',
    ...overrides,
  };
}

const team = [
  member({}),
  member({ id: 'm2', nombre: 'Lola', ultimoPedidoEl: '2026-09-03', pedidosMes: 0 }),
  member({
    id: 'm3',
    nombre: 'Nora',
    comparte: false,
    ventasMesCentavos: null,
    puntosMes: null,
    pedidosMes: null,
    ultimoPedidoEl: null,
  }),
];

function setup(plan: Partial<MyPlan>, members: TeamMember[] = team) {
  jest.mocked(useMyPlan).mockReturnValue({
    state: { status: 'ready', data: { ...lider, ...plan } },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  jest.mocked(useTeamMembers).mockReturnValue({
    state: { status: 'ready', data: members },
    retry: jest.fn(),
    refresh: jest.fn(),
    mes: '2026-12-01',
    canGoNext: false,
    prevMonth: jest.fn(),
    nextMonth: jest.fn(),
  });
}

beforeEach(() => {
  mockPush.mockReset();
  jest.mocked(useTeamMembers).mockReset();
  jest.mocked(shareOnWhatsapp).mockReset().mockResolvedValue({ ok: true });
  jest.mocked(sharePdf).mockReset().mockResolvedValue({ ok: true });
});

describe('LeaderToolsScreen', () => {
  it('sin Pro Líder muestra el bloqueo y no consulta el equipo', async () => {
    setup({ plan: 'pro' });
    await render(<LeaderToolsScreen />);
    expect(screen.getByText('Estas herramientas son de Pro Líder')).toBeTruthy();
    expect(screen.queryByText('Consultoras a reactivar')).toBeNull();
    expect(useTeamMembers).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Ver planes'));
    expect(mockPush).toHaveBeenCalledWith('/plan');
  });

  it('con Pro Líder muestra las tres secciones y el contador de activas', async () => {
    setup({});
    await render(<LeaderToolsScreen />);
    expect(screen.getByText('Tenés 12 consultoras activas')).toBeTruthy();
    expect(screen.getByText('Te faltan 8 para Pro Líder gratis')).toBeTruthy();
    expect(screen.getByText('Consultoras a reactivar')).toBeTruthy();
    expect(screen.getByText('Lola')).toBeTruthy();
    expect(screen.getByText('Último pedido: 3 sep 2026')).toBeTruthy();
    expect(
      screen.getByText('1 no comparte sus números, por eso no sabemos si pidieron.'),
    ).toBeTruthy();
    expect(screen.getByText('Ranking del mes')).toBeTruthy();
    expect(screen.getAllByText('1. Beti')).toHaveLength(2);
    expect(screen.getByText('Compartir informe del mes')).toBeTruthy();
  });

  it('sin nadie en el equipo no dice que «todas pidieron»', async () => {
    setup({}, []);
    await render(<LeaderToolsScreen />);
    expect(screen.getByText(/Todavía no tenés consultoras en tu equipo/)).toBeTruthy();
    expect(screen.queryByText(/pidieron hace poco/)).toBeNull();
  });

  it('con 20 activas o más no dice cuántas faltan', async () => {
    setup({ activas: 20 });
    await render(<LeaderToolsScreen />);
    expect(screen.queryByText(/Te faltan/)).toBeNull();
  });

  it('«Escribirle» abre WhatsApp con un mensaje con el nombre', async () => {
    setup({});
    await render(<LeaderToolsScreen />);
    await fireEvent.press(screen.getByText('Escribirle'));
    await waitFor(() =>
      expect(shareOnWhatsapp).toHaveBeenCalledWith(expect.stringMatching(/^Hola Lola! /)),
    );
  });

  it('sin ventas del mes lo aclara en el ranking', async () => {
    setup({}, [member({ ventasMesCentavos: 0, puntosMes: 0 })]);
    await render(<LeaderToolsScreen />);
    expect(screen.getByText('Todavía no hay ventas cargadas este mes.')).toBeTruthy();
  });

  it('comparte el informe en PDF', async () => {
    setup({});
    await render(<LeaderToolsScreen />);
    await fireEvent.press(screen.getByText('Compartir informe del mes'));
    await waitFor(() => expect(sharePdf).toHaveBeenCalled());
    const [html] = jest.mocked(sharePdf).mock.calls[0] ?? [''];
    expect(html).toContain('Informe de mi equipo — diciembre 2026');
  });
});
