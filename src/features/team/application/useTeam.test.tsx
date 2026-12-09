import { act, renderHook, waitFor } from '@testing-library/react-native';

import type { MyTeam, TeamActivity, TeamMember } from '../domain/team';
import type { TeamRepository, TeamSeenStore } from '../domain/teamRepository';
import {
  useMarkTeamSeen,
  useMyTeam,
  useTeamActions,
  useTeamActivity,
  useTeamMembers,
  useTeamNews,
} from './useTeam';

// Evita cargar el cliente real de Supabase (exige variables de entorno) en los tests.
jest.mock('../data/supabaseTeamRepository', () => ({ supabaseTeamRepository: {} }));
jest.mock('../data/kvTeamSeenStore', () => ({ kvTeamSeenStore: {} }));

const mio: MyTeam = {
  codigo: 'AB12CD34EF',
  patrocinadoraNombre: null,
  comparte: false,
  integrantes: 1,
};
const beti: TeamMember = {
  id: 'm1',
  nombre: 'Beti',
  comparte: true,
  ventasMesCentavos: 500000,
  cantidadVentas: 1,
  metaVentasCentavos: null,
  puntosMes: 800,
  nivel: 1,
  patrocinadoraId: null,
  pedidosMes: 1,
  descuentoMes: 35,
  ultimoPedidoEl: '2026-12-03',
};
const pedidoAna: TeamActivity = {
  orderId: 'o1',
  memberId: 'm1',
  nombre: 'Ana',
  nivel: 1,
  pedidoEl: '2026-12-08',
  puntos: 1200,
  descuentoPct: 35,
  estado: 'recibido',
  cargadoEl: '2026-12-08T13:00:00Z',
};

function fakeStore(seen: string | null): TeamSeenStore {
  return { get: jest.fn().mockResolvedValue(seen), set: jest.fn().mockResolvedValue(undefined) };
}

function fakeRepo(overrides: Partial<TeamRepository> = {}): TeamRepository {
  return {
    myTeam: jest.fn().mockResolvedValue({ ok: true, data: mio }),
    tree: jest.fn().mockResolvedValue({ ok: true, data: [beti] }),
    activity: jest.fn().mockResolvedValue({ ok: true, data: [pedidoAna] }),
    join: jest.fn().mockResolvedValue({ ok: true, data: null }),
    leave: jest.fn().mockResolvedValue({ ok: true, data: null }),
    setSharing: jest.fn().mockResolvedValue({ ok: true, data: null }),
    removeMember: jest.fn().mockResolvedValue({ ok: true, data: null }),
    ...overrides,
  };
}

describe('useMyTeam', () => {
  it('carga mi situación', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useMyTeam(repo));
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', data: mio }));
  });

  it('muestra el error del repositorio', async () => {
    const repo = fakeRepo({ myTeam: jest.fn().mockResolvedValue({ ok: false, message: 'caído' }) });
    const { result } = await renderHook(() => useMyTeam(repo));
    await waitFor(() =>
      expect(result.current.state).toEqual({ status: 'error', message: 'caído' }),
    );
  });
});

describe('useTeamMembers', () => {
  it('consulta las integrantes cuando está habilitado', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useTeamMembers(true, repo));
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', data: [beti] }));
  });

  it('no consulta nada si no tiene integrantes', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useTeamMembers(false, repo));
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', data: [] }));
    expect(repo.tree).not.toHaveBeenCalled();
  });
});

describe('useTeamMembers: mes', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'queueMicrotask'] });
    jest.setSystemTime(new Date('2026-12-06T15:00:00Z'));
  });
  afterEach(() => jest.useRealTimers());

  it('arranca en el mes actual y no puede pasar de ahí', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useTeamMembers(true, repo));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(result.current.mes).toBe('2026-12-01');
    expect(result.current.canGoNext).toBe(false);
    expect(repo.tree).toHaveBeenLastCalledWith('2026-12-01');
    await act(async () => result.current.nextMonth());
    expect(result.current.mes).toBe('2026-12-01');
  });

  it('retrocede de mes, recarga el resumen y puede volver al actual', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useTeamMembers(true, repo));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    await act(async () => result.current.prevMonth());
    await waitFor(() => expect(repo.tree).toHaveBeenLastCalledWith('2026-11-01'));
    expect(result.current.mes).toBe('2026-11-01');
    expect(result.current.canGoNext).toBe(true);
    await act(async () => result.current.nextMonth());
    await waitFor(() => expect(repo.tree).toHaveBeenLastCalledWith('2026-12-01'));
    expect(result.current.canGoNext).toBe(false);
  });
});

describe('useTeamActivity', () => {
  it('trae las novedades de los últimos 30 días', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useTeamActivity(true, repo));
    await waitFor(() =>
      expect(result.current.state).toEqual({ status: 'ready', data: [pedidoAna] }),
    );
    expect(repo.activity).toHaveBeenCalledWith(30);
  });

  it('no consulta si no está habilitado', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useTeamActivity(false, repo));
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', data: [] }));
    expect(repo.activity).not.toHaveBeenCalled();
  });
});

describe('useMarkTeamSeen', () => {
  it('guarda el momento del pedido más reciente', async () => {
    const store = fakeStore('2026-12-01T00:00:00Z');
    await renderHook(() => useMarkTeamSeen([pedidoAna], store));
    await waitFor(() => expect(store.set).toHaveBeenCalledWith('2026-12-08T13:00:00Z'));
  });

  it('no retrocede si ya vio algo más nuevo, ni hace nada sin novedades', async () => {
    const store = fakeStore('2026-12-09T00:00:00Z');
    await renderHook(() => useMarkTeamSeen([pedidoAna], store));
    await renderHook(() => useMarkTeamSeen(null, store));
    await renderHook(() => useMarkTeamSeen([], store));
    await waitFor(() => expect(store.get).toHaveBeenCalledTimes(1));
    expect(store.set).not.toHaveBeenCalled();
  });
});

describe('useTeamNews', () => {
  it('devuelve los pedidos cargados después de lo último que vio', async () => {
    const repo = fakeRepo();
    const store = fakeStore('2026-12-05T00:00:00Z');
    const { result } = await renderHook(() => useTeamNews(repo, store));
    await waitFor(() => expect(result.current.news).not.toBeNull());
    expect(result.current.news).toEqual({
      cantidad: 1,
      nombres: [{ nombre: 'Ana', puntos: 1200 }],
    });
  });

  it('sin novedades o si falla la consulta, no hay aviso', async () => {
    const store = fakeStore('2026-12-09T00:00:00Z');
    // Los repositorios se crean afuera: si cambian en cada render, el hook recarga sin parar.
    const quietRepo = fakeRepo();
    const failingRepo = fakeRepo({
      activity: jest.fn().mockResolvedValue({ ok: false, message: 'caído' }),
    });
    const quiet = await renderHook(() => useTeamNews(quietRepo, store));
    const failing = await renderHook(() => useTeamNews(failingRepo, store));
    await waitFor(() => expect(store.get).toHaveBeenCalledTimes(2));
    expect(quiet.result.current.news).toBeNull();
    expect(failing.result.current.news).toBeNull();
  });
});

describe('useTeamActions', () => {
  it('normaliza el código antes de unirse', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useTeamActions(repo));
    expect(await result.current.join(' ab12cd34ef ')).toEqual({ ok: true });
    expect(repo.join).toHaveBeenCalledWith('AB12CD34EF');
  });

  it('rechaza un código mal escrito sin llamar al repositorio', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useTeamActions(repo));
    expect(await result.current.join('123')).toMatchObject({ ok: false });
    expect(repo.join).not.toHaveBeenCalled();
  });

  it('propaga el mensaje de la base (por ejemplo, código inexistente)', async () => {
    const repo = fakeRepo({
      join: jest.fn().mockResolvedValue({ ok: false, message: 'No encontramos ese código.' }),
    });
    const { result } = await renderHook(() => useTeamActions(repo));
    expect(await result.current.join('AB12CD34EF')).toEqual({
      ok: false,
      message: 'No encontramos ese código.',
    });
  });

  it('sale del equipo, cambia el permiso y saca a una integrante', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useTeamActions(repo));
    expect(await result.current.leave()).toEqual({ ok: true });
    expect(await result.current.setSharing(false)).toEqual({ ok: true });
    expect(repo.setSharing).toHaveBeenCalledWith(false);
    expect(await result.current.removeMember('m1')).toEqual({ ok: true });
    expect(repo.removeMember).toHaveBeenCalledWith('m1');
  });

  it('al cambiar de mes pasa a cargando y no muestra datos del mes anterior', async () => {
    const repo = fakeRepo();
    let resolveNov: (value: { ok: true; data: TeamMember[] }) => void = () => {};
    const { result } = await renderHook(() => useTeamMembers(true, repo));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    jest.mocked(repo.tree).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveNov = resolve;
        }),
    );
    await act(async () => result.current.prevMonth());
    expect(result.current.state).toEqual({ status: 'loading' });
    await act(async () => resolveNov({ ok: true, data: [] }));
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', data: [] }));
  });
});
