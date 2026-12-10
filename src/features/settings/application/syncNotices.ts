import type { RepoResult } from '@/core/data/repoResult';
import { todayIso } from '@/core/date/dates';
import { supabaseActivityGoalRepository } from '@/features/goals/data/supabaseActivityGoalRepository';
import { supabaseMeetingRepository } from '@/features/meetings/data/supabaseMeetingRepository';
import { supabaseClientRepository } from '@/features/clients/data/supabaseClientRepository';
import { supabaseOrderRepository } from '@/features/orders/data/supabaseOrderRepository';
import { supabaseCirculoRepository } from '@/features/programs/data/supabaseCirculoRepository';
import { supabaseProductRepository } from '@/features/products/data/supabaseProductRepository';
import { supabaseSaleRepository } from '@/features/sales/data/supabaseSaleRepository';

import { expoNoticeScheduler } from '../data/expoNoticeScheduler';
import { planMeetingNotices, planNotices, type SummaryData } from '../domain/dailySummary';
import type { NoticeScheduler, ScheduledNotice } from '../domain/noticeScheduler';
import type { Preferences } from '../domain/preferences';

export type NoticeSyncDeps = {
  scheduler: NoticeScheduler;
  loadData: () => Promise<RepoResult<SummaryData>>;
  now: () => Date;
};

/**
 * Datos reales de la usuaria para armar el resumen (ventas, clientas, productos y pedidos).
 * Límite conocido: usa `list()` de cada repositorio, que trae como máximo 1000 filas; con más
 * datos el resumen se calcula solo sobre esas primeras filas.
 */
export async function loadSummaryData(): Promise<RepoResult<SummaryData>> {
  const [sales, clients, products, orders, circulo, goals, meetings] = await Promise.all([
    supabaseSaleRepository.list(),
    supabaseClientRepository.list(),
    supabaseProductRepository.list(),
    supabaseOrderRepository.list(),
    supabaseCirculoRepository.get(),
    supabaseActivityGoalRepository.mine(),
    supabaseMeetingRepository.list(),
  ]);
  if (!sales.ok) return sales;
  if (!clients.ok) return clients;
  if (!products.ok) return products;
  return {
    ok: true,
    data: {
      sales: sales.data,
      clients: clients.data,
      products: products.data,
      // Si los pedidos no cargan, el resumen sale igual, sin los recordatorios de programas.
      orders: orders.ok ? orders.data : [],
      // El mes del Círculo Rosa que anotó la consultora; si no carga, se cuenta solo con pedidos.
      circuloBase: circulo.ok ? circulo.data : null,
      // Metas y reuniones son opcionales: si no cargan, el resumen sale igual sin ellas.
      goals: goals.ok ? goals.data : [],
      meetings: meetings.ok ? meetings.data : [],
    },
  };
}

export const DEFAULT_NOTICE_DEPS: NoticeSyncDeps = {
  scheduler: expoNoticeScheduler,
  loadData: loadSummaryData,
  now: () => new Date(),
};

/** Instante del aviso de `date` (AAAA-MM-DD) a las `hour` en hora argentina (UTC-3, sin verano). */
function noticeInstant(date: string, hour: number, minute = 0): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour + 3, minute, 0));
}

let queue: Promise<unknown> = Promise.resolve();
let latestRun = 0;

/**
 * Recalcula y reprograma los avisos de los próximos 7 días. Sin avisos activos o sin permiso
 * deja todo cancelado. Si no se pueden cargar los datos, no toca lo que ya estaba programado.
 * Devuelve false si no se pudo dejar al día.
 */
export function syncNotices(
  preferences: Preferences,
  deps: NoticeSyncDeps = DEFAULT_NOTICE_DEPS,
): Promise<boolean> {
  // Las ejecuciones van de a una (cancelar y reprogramar no se puede mezclar) y, si llegó una más
  // nueva mientras esperaba su turno, la vieja se descarta: gana la última hora elegida.
  const run = ++latestRun;
  const result = queue.then(() => (run === latestRun ? runSync(preferences, deps) : true));
  queue = result.catch(() => undefined);
  return result;
}

async function runSync(preferences: Preferences, deps: NoticeSyncDeps): Promise<boolean> {
  try {
    if (!preferences.avisosActivos || !(await deps.scheduler.hasPermission())) {
      await deps.scheduler.cancelAll();
      return true;
    }
    const loaded = await deps.loadData();
    if (!loaded.ok) return false;

    const now = deps.now();
    const planned = planNotices(
      loaded.data,
      todayIso(now),
      preferences.horaAviso,
      // Argentina es UTC-3 todo el año: la hora local de la usuaria no depende del huso del teléfono.
      (now.getUTCHours() + 21) % 24,
    );
    const notices: ScheduledNotice[] = planned.map((n) => ({
      at: noticeInstant(n.date, n.hour),
      title: n.title,
      body: n.body,
    }));
    const localMinutes = ((now.getUTCHours() + 21) % 24) * 60 + now.getUTCMinutes();
    for (const n of planMeetingNotices(loaded.data.meetings ?? [], todayIso(now), localMinutes)) {
      notices.push({ at: noticeInstant(n.date, n.hour, n.minute), title: n.title, body: n.body });
    }
    await deps.scheduler.replaceAll(notices);
    return true;
  } catch {
    return false;
  }
}
