import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { confirmDestructive } from '@/core/ui/confirm';
import { useMyPlan } from '@/features/plans/application/usePlans';
import type { MyPlan } from '@/features/plans/domain/plan';

import {
  useMarkTeamSeen,
  useMyTeam,
  useTeamActions,
  useTeamActivity,
  useTeamMembers,
} from '../application/useTeam';
import { useTeamFollowUp, type MemberFollowUp } from '../application/useTeamFollowUp';
import type { MyTeam, TeamActivity, TeamMember } from '../domain/team';
import { TeamScreen } from './TeamScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@/features/plans/application/usePlans', () => ({ useMyPlan: jest.fn() }));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/ui/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('../application/useTeam', () => ({
  useMyTeam: jest.fn(),
  useTeamMembers: jest.fn(),
  useTeamActions: jest.fn(),
  useTeamActivity: jest.fn(),
  useMarkTeamSeen: jest.fn(),
}));
jest.mock('../application/useTeamFollowUp', () => ({ useTeamFollowUp: jest.fn() }));

const mockedMyTeam = jest.mocked(useMyTeam);
const mockedMembers = jest.mocked(useTeamMembers);
const mockedActions = jest.mocked(useTeamActions);
const mockedActivity = jest.mocked(useTeamActivity);
const mockedMarkSeen = jest.mocked(useMarkTeamSeen);
const mockedConfirm = jest.mocked(confirmDestructive);
const mockedFollowUp = jest.mocked(useTeamFollowUp);

const planBase: MyPlan = {
  plan: 'pro_lider',
  hasta: '2027-01-10',
  liderPorEquipo: false,
  activas: 0,
  referencia: 'BELLA-ABC123',
  clientas: 3,
  limiteClientas: null,
  esAdmin: false,
};

function setPlan(plan: Partial<MyPlan> | 'loading') {
  jest.mocked(useMyPlan).mockReturnValue({
    state:
      plan === 'loading'
        ? { status: 'loading' }
        : { status: 'ready', data: { ...planBase, ...plan } },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
}

const sinEquipo: MyTeam = {
  codigo: 'AB12CD34EF',
  patrocinadoraNombre: null,
  comparte: false,
  integrantes: 0,
};

const beti: TeamMember = {
  id: 'm1',
  nombre: 'Beti',
  comparte: true,
  ventasMesCentavos: 500000,
  cantidadVentas: 2,
  metaVentasCentavos: 2000000,
  puntosMes: 12500,
  nivel: 1,
  patrocinadoraId: null,
  pedidosMes: 1,
  descuentoMes: 35,
  ultimoPedidoEl: '2026-12-03',
};
const cami: TeamMember = {
  id: 'm2',
  nombre: 'Cami',
  comparte: false,
  ventasMesCentavos: null,
  cantidadVentas: null,
  metaVentasCentavos: null,
  puntosMes: null,
  nivel: 1,
  patrocinadoraId: null,
  pedidosMes: null,
  descuentoMes: null,
  ultimoPedidoEl: null,
};

function setup(
  team: MyTeam,
  members: TeamMember[] = [],
  canGoNext = false,
  activity: TeamActivity[] = [],
  followUps: Record<string, MemberFollowUp> = {},
) {
  const refresh = jest.fn();
  const month = { prevMonth: jest.fn(), nextMonth: jest.fn() };
  const actions = {
    join: jest.fn().mockResolvedValue({ ok: true }),
    leave: jest.fn().mockResolvedValue({ ok: true }),
    setSharing: jest.fn().mockResolvedValue({ ok: true }),
    removeMember: jest.fn().mockResolvedValue({ ok: true }),
  };
  mockedMyTeam.mockReturnValue({
    state: { status: 'ready', data: team },
    retry: jest.fn(),
    refresh,
  });
  mockedMembers.mockReturnValue({
    state: { status: 'ready', data: members },
    retry: jest.fn(),
    refresh: jest.fn(),
    mes: '2026-12-01',
    canGoNext,
    ...month,
  });
  mockedActivity.mockReturnValue({
    state: { status: 'ready', data: activity },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  mockedActions.mockReturnValue(actions);
  const byMember = new Map(Object.entries(followUps));
  mockedFollowUp.mockReturnValue({
    state: {
      status: 'ready',
      data: {
        byMember,
        conAtraso: [...byMember.values()].filter((f) => f.atrasadas > 0).length,
      },
    },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  return { refresh, actions, month };
}

beforeEach(() => {
  mockedConfirm.mockReset();
  mockPush.mockReset();
  setPlan({});
});

describe('TeamScreen', () => {
  it('muestra el código de invitación propio', async () => {
    setup(sinEquipo);
    await render(<TeamScreen />);
    expect(screen.getByText('AB12CD34EF')).toBeTruthy();
    expect(screen.getByText('Compartir código')).toBeTruthy();
  });

  it('sin equipo, explica qué se comparte y se une con el código', async () => {
    const { actions, refresh } = setup(sinEquipo);
    await render(<TeamScreen />);
    expect(
      screen.getByText(
        /aceptás compartir con ella tus ventas del mes, tu meta y los puntos de tus pedidos/,
      ),
    ).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Código de tu directora'), 'zz99yy88xx');
    await fireEvent.press(screen.getByText('Unirme al equipo'));
    await waitFor(() => expect(actions.join).toHaveBeenCalledWith('zz99yy88xx'));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('muestra el mensaje cuando el código es rechazado', async () => {
    const { actions, refresh } = setup(sinEquipo);
    actions.join.mockResolvedValue({
      ok: false,
      message: 'No encontramos ese código. Revisalo con tu directora.',
    });
    await render(<TeamScreen />);
    await fireEvent.press(screen.getByText('Unirme al equipo'));
    expect(
      await screen.findByText('No encontramos ese código. Revisalo con tu directora.'),
    ).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('en un equipo, muestra la directora y permite dejar de compartir', async () => {
    const { actions } = setup({
      ...sinEquipo,
      patrocinadoraNombre: 'Ana',
      comparte: true,
    });
    await render(<TeamScreen />);
    expect(screen.getByText('Ana')).toBeTruthy();
    expect(screen.getByText(/nunca ve tus clientas, tus deudas/)).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('switch', {
        name: 'Compartir mis ventas del mes, mi meta y mis puntos con mi directora',
      }),
    );
    await waitFor(() => expect(actions.setSharing).toHaveBeenCalledWith(false));
  });

  it('sale del equipo solo si confirma', async () => {
    const { actions } = setup({ ...sinEquipo, patrocinadoraNombre: 'Ana', comparte: true });
    mockedConfirm.mockResolvedValueOnce(false);
    await render(<TeamScreen />);
    await fireEvent.press(screen.getByText('Salir del equipo'));
    expect(actions.leave).not.toHaveBeenCalled();

    mockedConfirm.mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByText('Salir del equipo'));
    await waitFor(() => expect(actions.leave).toHaveBeenCalled());
  });

  it('la directora ve los números de quien comparte y no los de quien no', async () => {
    setup({ ...sinEquipo, integrantes: 2 }, [beti, cami]);
    await render(<TeamScreen />);
    expect(screen.getByText('Beti')).toBeTruthy();
    expect(screen.getByText(/Ventas: \$ 5.000 · 2 ventas/)).toBeTruthy();
    expect(screen.getByText(/25 % de su meta de \$ 20.000/)).toBeTruthy();
    expect(screen.getByText('Cami')).toBeTruthy();
    expect(screen.getByText('No comparte sus números.')).toBeTruthy();
    // Total del equipo: solo suma a quien comparte.
  });

  it('muestra metas y asistencia de cada integrante y cuántas van atrasadas', async () => {
    setup({ ...sinEquipo, integrantes: 2 }, [beti, cami], false, [], {
      m1: {
        metas: '1 de 2 metas cumplidas · 1 atrasada',
        atrasadas: 1,
        asistencia: 'Fue a 3 de 4 reuniones',
      },
    });
    await render(<TeamScreen />);
    expect(screen.getByText('Metas: 1 de 2 metas cumplidas · 1 atrasada')).toBeTruthy();
    expect(screen.getByText('Reuniones: Fue a 3 de 4 reuniones')).toBeTruthy();
    expect(screen.getByText('1 consultora va atrasada en sus metas.')).toBeTruthy();
  });

  it('en un mes pasado no muestra metas (son del período actual)', async () => {
    setup({ ...sinEquipo, integrantes: 1 }, [beti], true, [], {
      m1: { metas: '0 de 1 meta cumplida · 1 atrasada', atrasadas: 1, asistencia: null },
    });
    await render(<TeamScreen />);
    expect(screen.queryByText(/^Metas:/)).toBeNull();
  });

  it('muestra los puntos de cada integrante y el total del equipo', async () => {
    setup({ ...sinEquipo, integrantes: 2 }, [beti, cami]);
    await render(<TeamScreen />);
    expect(screen.getByText('Puntos del mes: 12.500')).toBeTruthy();
    // Total del equipo: Cami no comparte y no suma.
    expect(screen.getByText('12.500 puntos')).toBeTruthy();
    expect(screen.getByText('Puntos del equipo (solo quienes comparten)')).toBeTruthy();
    expect(screen.getByText('Ventas: $ 5.000')).toBeTruthy();
  });

  it('el selector de mes retrocede y deshabilita «siguiente» en el mes actual', async () => {
    const { month } = setup({ ...sinEquipo, integrantes: 1 }, [beti]);
    await render(<TeamScreen />);
    expect(screen.getByText('Diciembre 2026')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Ver mes anterior'));
    expect(month.prevMonth).toHaveBeenCalled();
    expect(screen.getByLabelText('Ver mes siguiente').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('en un mes pasado, «siguiente» está habilitado', async () => {
    const { month } = setup({ ...sinEquipo, integrantes: 1 }, [beti], true);
    await render(<TeamScreen />);
    await fireEvent.press(screen.getByLabelText('Ver mes siguiente'));
    expect(month.nextMonth).toHaveBeenCalled();
  });

  it('si comparte pero no hay datos del mes, lo aclara en vez de decir que no comparte', async () => {
    const nueva: TeamMember = { ...beti, id: 'm3', nombre: 'Lu', ventasMesCentavos: null };
    setup({ ...sinEquipo, integrantes: 1 }, [nueva]);
    await render(<TeamScreen />);
    expect(screen.getByText(/Sin datos de este mes \(empezó a compartir después\)/)).toBeTruthy();
    expect(screen.queryByText('No comparte sus números.')).toBeNull();
  });

  it('si nadie comparte, no muestra el total y lo aclara', async () => {
    setup({ ...sinEquipo, integrantes: 1 }, [cami]);
    await render(<TeamScreen />);
    expect(screen.getByText('Nadie compartió números de este mes.')).toBeTruthy();
    expect(screen.queryByText(/Puntos del equipo/)).toBeNull();
  });

  it('una integrante sin puntos muestra «0 puntos este mes»', async () => {
    setup({ ...sinEquipo, integrantes: 1 }, [{ ...beti, puntosMes: 0 }]);
    await render(<TeamScreen />);
    expect(screen.getByText('0 puntos este mes')).toBeTruthy();
  });

  it('saca a una integrante después de confirmar', async () => {
    const { actions } = setup({ ...sinEquipo, integrantes: 1 }, [cami]);
    mockedConfirm.mockResolvedValue(true);
    await render(<TeamScreen />);
    await fireEvent.press(screen.getByText('Sacar del equipo'));
    await waitFor(() => expect(actions.removeMember).toHaveBeenCalledWith('m2'));
  });

  it('no consulta integrantes si no es directora de nadie', async () => {
    setup(sinEquipo);
    await render(<TeamScreen />);
    expect(screen.queryByText('Mi equipo')).toBeNull();
  });

  describe('niveles y pedidos del mes', () => {
    const cora: TeamMember = {
      ...beti,
      id: 'm3',
      nombre: 'Cora',
      nivel: 2,
      patrocinadoraId: 'm1',
      puntosMes: 800,
      pedidosMes: 0,
      descuentoMes: null,
    };
    const dani: TeamMember = {
      ...beti,
      id: 'm4',
      nombre: 'Dani',
      nivel: 3,
      patrocinadoraId: 'm3',
      puntosMes: 0,
      pedidosMes: 0,
      descuentoMes: null,
    };

    it('muestra «Ya pidió» con puntos y descuento, y «Todavía no pidió» a quien falta', async () => {
      setup({ ...sinEquipo, integrantes: 2 }, [beti, cora]);
      await render(<TeamScreen />);
      expect(screen.getByText('Ya pidió ✓ · 12.500 puntos · 35 %')).toBeTruthy();
      expect(screen.getByText('Todavía no pidió este mes')).toBeTruthy();
    });

    it('resume cuántas ya pidieron y cuántas faltan, e indica los puntos del equipo', async () => {
      setup({ ...sinEquipo, integrantes: 3 }, [beti, cora, cami]);
      await render(<TeamScreen />);
      expect(screen.getByText('3 integrantes')).toBeTruthy();
      expect(screen.getByText('Ya pidieron este mes: 1 · Todavía no: 1')).toBeTruthy();
      expect(screen.getByText('1 no comparte sus números o no tiene datos del mes.')).toBeTruthy();
    });

    it('en un mes pasado no dice «todavía»', async () => {
      setup({ ...sinEquipo, integrantes: 2 }, [beti, cora], true);
      await render(<TeamScreen />);
      expect(screen.getByText('Pidió ✓ · 12.500 puntos · 35 %')).toBeTruthy();
      expect(screen.getByText('No pidió en este mes')).toBeTruthy();
      expect(screen.queryByText(/Todavía no pidió/)).toBeNull();
    });

    it('muestra el subequipo debajo de cada consultora, con su nivel', async () => {
      setup({ ...sinEquipo, integrantes: 3 }, [beti, cora, dani]);
      await render(<TeamScreen />);
      const names = screen.getAllByText(/^(Beti|Cora|Dani)$/).map((node) => node.props.children);
      expect(names).toEqual(['Beti', 'Cora', 'Dani']);
      expect(screen.getByText('Nivel 2')).toBeTruthy();
      expect(screen.getByText('Nivel 3')).toBeTruthy();
    });

    it('solo se puede sacar del equipo a las de nivel 1', async () => {
      setup({ ...sinEquipo, integrantes: 3 }, [beti, cora, dani]);
      await render(<TeamScreen />);
      expect(screen.getAllByText('Sacar del equipo')).toHaveLength(1);
    });
  });

  describe('novedades del equipo', () => {
    const pedido: TeamActivity = {
      orderId: 'o1',
      memberId: 'm3',
      nombre: 'Cora',
      nivel: 2,
      pedidoEl: '2026-12-08',
      puntos: 1200,
      descuentoPct: 35,
      estado: 'recibido',
      cargadoEl: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    };
    const cora: TeamMember = { ...beti, id: 'm3', nombre: 'Cora', nivel: 2, patrocinadoraId: 'm1' };

    it('lista los pedidos cargados con el equipo de quien la sumó', async () => {
      setup({ ...sinEquipo, integrantes: 2 }, [beti, cora], false, [pedido]);
      await render(<TeamScreen />);
      expect(screen.getByText('Novedades del equipo')).toBeTruthy();
      expect(
        screen.getByText(
          'Cora cargó su pedido · 1.200 puntos · 35 % · hace 2 horas · del equipo de Beti',
        ),
      ).toBeTruthy();
    });

    it('sin pedidos nuevos lo aclara', async () => {
      setup({ ...sinEquipo, integrantes: 1 }, [beti]);
      await render(<TeamScreen />);
      expect(
        screen.getByText('Todavía no hay pedidos nuevos de tu equipo en los últimos 30 días.'),
      ).toBeTruthy();
    });

    it('marca las novedades como vistas al abrir la pantalla', async () => {
      setup({ ...sinEquipo, integrantes: 2 }, [beti, cora], false, [pedido]);
      await render(<TeamScreen />);
      expect(mockedMarkSeen).toHaveBeenCalledWith([pedido]);
    });
  });

  describe('según el plan', () => {
    it('gratis: muestra la tarjeta de Pro, no el árbol, y conserva lo de «mi directora»', async () => {
      setPlan({ plan: 'gratis', hasta: null, limiteClientas: 7 });
      setup({ ...sinEquipo, integrantes: 2, patrocinadoraNombre: 'Ana', comparte: true }, [
        beti,
        cami,
      ]);
      await render(<TeamScreen />);
      expect(screen.getByText('Ver tu equipo es parte de Pro')).toBeTruthy();
      expect(
        screen.getByText(
          'Con Pro ves a tu primera y segunda línea; con Pro Líder, todo tu equipo.',
        ),
      ).toBeTruthy();
      expect(screen.queryByText('Mi equipo')).toBeNull();
      expect(screen.queryByText('Beti')).toBeNull();
      expect(screen.queryByText('Novedades del equipo')).toBeNull();
      expect(screen.queryByText('Para tu equipo')).toBeNull();
      // Lo que no depende del plan sigue.
      expect(screen.getByText('AB12CD34EF')).toBeTruthy();
      expect(screen.getByText('Salir del equipo')).toBeTruthy();
      await fireEvent.press(screen.getByText('Ver planes'));
      expect(mockPush).toHaveBeenCalledWith('/plan');
    });

    it('Pro: ve el equipo con el aviso de 2 niveles y sin herramientas de directora', async () => {
      setPlan({ plan: 'pro' });
      setup({ ...sinEquipo, integrantes: 1 }, [beti]);
      await render(<TeamScreen />);
      expect(
        screen.getByText('Ves 2 niveles de tu equipo. Con Pro Líder ves a todas.'),
      ).toBeTruthy();
      expect(screen.getByText('Beti')).toBeTruthy();
      expect(screen.queryByText('Herramientas de directora')).toBeNull();
      expect(screen.queryByText('Ver tu equipo es parte de Pro')).toBeNull();
      await fireEvent.press(screen.getByText('Ver planes'));
      expect(mockPush).toHaveBeenCalledWith('/plan');
    });

    it('Pro Líder: sin aviso y con acceso a las herramientas de directora', async () => {
      setPlan({ plan: 'pro_lider' });
      setup({ ...sinEquipo, integrantes: 1 }, [beti]);
      await render(<TeamScreen />);
      expect(screen.queryByText(/Ves 2 niveles/)).toBeNull();
      await fireEvent.press(screen.getByText('Herramientas de directora'));
      expect(mockPush).toHaveBeenCalledWith('/equipo/directora');
    });

    it('prueba de 14 días: también ve las herramientas', async () => {
      setPlan({ plan: 'prueba' });
      setup({ ...sinEquipo, integrantes: 1 }, [beti]);
      await render(<TeamScreen />);
      expect(screen.getByText('Herramientas de directora')).toBeTruthy();
    });

    it('mientras carga el plan no muestra el bloqueo ni el aviso', async () => {
      setPlan('loading');
      setup({ ...sinEquipo, integrantes: 1 }, [beti]);
      await render(<TeamScreen />);
      expect(screen.queryByText('Ver tu equipo es parte de Pro')).toBeNull();
      expect(screen.queryByText(/Ves 2 niveles/)).toBeNull();
      expect(screen.getByText('Beti')).toBeTruthy();
    });

    it('con 5 niveles muestra «Nivel 5»', async () => {
      const hondo: TeamMember = {
        ...beti,
        id: 'm9',
        nombre: 'Hondo',
        nivel: 5,
        patrocinadoraId: 'm1',
      };
      setup({ ...sinEquipo, integrantes: 2 }, [beti, hondo]);
      await render(<TeamScreen />);
      expect(screen.getByText('Nivel 5')).toBeTruthy();
    });
  });
});
