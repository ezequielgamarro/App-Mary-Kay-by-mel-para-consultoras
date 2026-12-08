import { supabase } from '@/core/supabase/client';

import type { HomeSummaryRepository } from '../domain/homeSummaryRepository';
import { toHomeTotals } from './homeTotalsMapper';

const GENERIC_ERROR = 'No pudimos cargar tus números. Revisá tu conexión y probá de nuevo.';

export const supabaseHomeSummaryRepository: HomeSummaryRepository = {
  async totals(today) {
    const { data, error } = await supabase.rpc('home_summary', { p_today: today });
    if (error) {
      // El detalle técnico va solo al log; la usuaria ve un mensaje claro.
      console.warn('[home] error de Supabase', error);
      return { ok: false, message: GENERIC_ERROR };
    }
    const totals = toHomeTotals(data);
    if (!totals) {
      console.warn('[home] respuesta inesperada de home_summary', data);
      return { ok: false, message: GENERIC_ERROR };
    }
    return { ok: true, data: totals };
  },
};
