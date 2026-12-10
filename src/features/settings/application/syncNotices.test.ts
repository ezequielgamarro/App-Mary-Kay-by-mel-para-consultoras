import type { NoticeScheduler } from '../domain/noticeScheduler';
import type { Preferences } from '../domain/preferences';
import { syncNotices, type NoticeSyncDeps } from './syncNotices';

// Evita cargar el cliente real de Supabase (exige variables de entorno) en los tests.
jest.mock('@/features/sales/data/supabaseSaleRepository', () => ({ supabaseSaleRepository: {} }));
jest.mock('@/features/clients/data/supabaseClientRepository', () => ({
  supabaseClientRepository: {},
}));
jest.mock('@/features/products/data/supabaseProductRepository', () => ({
  supabaseProductRepository: {},
}));
jest.mock('@/features/orders/data/supabaseOrderRepository', () => ({
  supabaseOrderRepository: {},
}));
jest.mock('@/features/programs/data/supabaseCirculoRepository', () => ({
  supabaseCirculoRepository: {},
}));
jest.mock('@/features/goals/data/supabaseActivityGoalRepository', () => ({
  supabaseActivityGoalRepository: {},
}));
jest.mock('@/features/meetings/data/supabaseMeetingRepository', () => ({
  supabaseMeetingRepository: {},
}));
jest.mock('../data/expoNoticeScheduler', () => ({ expoNoticeScheduler: {} }));

const prefs: Preferences = {
  avisosActivos: true,
  horaAviso: 9,
  bloqueoBiometrico: false,
  descuentoPct: 30,
};

function setup(overrides: Partial<NoticeSyncDeps> = {}, granted = true) {
  const scheduler: NoticeScheduler = {
    hasPermission: jest.fn().mockResolvedValue(granted),
    requestPermission: jest.fn(),
    replaceAll: jest.fn().mockResolvedValue(undefined),
    cancelAll: jest.fn().mockResolvedValue(undefined),
  };
  const deps: NoticeSyncDeps = {
    scheduler,
    loadData: jest.fn().mockResolvedValue({
      ok: true,
      data: {
        sales: [],
        products: [],
        clients: [
          {
            id: 'c1',
            nombre: 'Marta',
            telefono: null,
            cumpleanos: '2000-11-12',
            notas: null,
            createdAt: '',
            updatedAt: '',
          },
        ],
      },
    }),
    // 10/11/2026 07:00 en Argentina (UTC-3).
    now: () => new Date('2026-11-10T10:00:00Z'),
    ...overrides,
  };
  return { scheduler, deps };
}

describe('syncNotices', () => {
  it('programa los avisos de los próximos días a la hora elegida', async () => {
    const { scheduler, deps } = setup();
    expect(await syncNotices(prefs, deps)).toBe(true);
    const [notices] = jest.mocked(scheduler.replaceAll).mock.calls[0];
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({
      title: 'Tu resumen de hoy',
      body: 'Hoy cumple años 1 clienta',
    });
    // 9:00 en Argentina (UTC-3) son las 12:00 UTC, sin importar el huso del teléfono.
    expect(notices[0].at.toISOString()).toBe('2026-11-12T12:00:00.000Z');
  });

  it('suma un aviso 2 horas antes de cada reunión, en hora argentina', async () => {
    const { scheduler, deps } = setup({
      loadData: jest.fn().mockResolvedValue({
        ok: true,
        data: {
          sales: [],
          products: [],
          clients: [],
          meetings: [
            {
              id: 'm1',
              userId: 'dire',
              titulo: 'Lanzamiento',
              descripcion: null,
              fecha: '2026-11-11',
              hora: '19:30',
              lugar: null,
              alcance: 'todo',
            },
          ],
        },
      }),
    });
    expect(await syncNotices(prefs, deps)).toBe(true);
    const [notices] = jest.mocked(scheduler.replaceAll).mock.calls[0];
    const reminder = notices.find((n) => n.title === 'Reunión de equipo');
    // 17:30 en Argentina (UTC-3) son las 20:30 UTC.
    expect(reminder?.at.toISOString()).toBe('2026-11-11T20:30:00.000Z');
  });

  it('a las 21 o más en hora argentina el instante cruza al día siguiente en UTC', async () => {
    const { scheduler, deps } = setup();
    await syncNotices({ ...prefs, horaAviso: 20 }, deps);
    const [notices] = jest.mocked(scheduler.replaceAll).mock.calls[0];
    expect(notices[0].at.toISOString()).toBe('2026-11-12T23:00:00.000Z');
  });

  it('dos ejecuciones simultáneas no duplican avisos y gana la última hora', async () => {
    const { scheduler, deps } = setup();
    const events: string[] = [];
    jest.mocked(scheduler.replaceAll).mockImplementation(async (notices) => {
      events.push(`replace:${notices[0].at.toISOString()}`);
      await Promise.resolve();
      events.push('done');
    });
    const first = syncNotices({ ...prefs, horaAviso: 9 }, deps);
    const second = syncNotices({ ...prefs, horaAviso: 18 }, deps);
    await Promise.all([first, second]);
    // La primera esperó su turno, vio que había una más nueva y se descartó.
    expect(events).toEqual(['replace:2026-11-12T21:00:00.000Z', 'done']);
  });

  it('las ejecuciones se hacen de a una', async () => {
    const { scheduler, deps } = setup();
    let running = 0;
    let maxRunning = 0;
    jest.mocked(scheduler.replaceAll).mockImplementation(async () => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running--;
    });
    const first = syncNotices(prefs, deps);
    await new Promise((resolve) => setTimeout(resolve, 1));
    const second = syncNotices({ ...prefs, horaAviso: 10 }, deps);
    await Promise.all([first, second]);
    expect(maxRunning).toBe(1);
  });

  it('cancela todo si los avisos están apagados o falta el permiso', async () => {
    const off = setup();
    await syncNotices({ ...prefs, avisosActivos: false }, off.deps);
    expect(off.scheduler.cancelAll).toHaveBeenCalled();
    expect(off.scheduler.replaceAll).not.toHaveBeenCalled();

    const denied = setup({}, false);
    await syncNotices(prefs, denied.deps);
    expect(denied.scheduler.cancelAll).toHaveBeenCalled();
    expect(denied.scheduler.replaceAll).not.toHaveBeenCalled();
  });

  it('no toca lo programado si no se pueden cargar los datos', async () => {
    const { scheduler, deps } = setup({
      loadData: jest.fn().mockResolvedValue({ ok: false, message: 'sin red' }),
    });
    expect(await syncNotices(prefs, deps)).toBe(false);
    expect(scheduler.replaceAll).not.toHaveBeenCalled();
    expect(scheduler.cancelAll).not.toHaveBeenCalled();
  });
});
