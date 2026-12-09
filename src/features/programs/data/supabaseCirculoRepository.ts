import { supabase } from '@/core/supabase/client';

import type { CirculoBaseRepository } from '../domain/circuloRepository';
import { circuloErrorMessage, toCirculoBase, type CirculoRow } from './circuloMapper';

export const supabaseCirculoRepository: CirculoBaseRepository = {
  async get() {
    // La política de seguridad de `profiles` solo deja ver el perfil propio.
    const { data, error } = await supabase
      .from('profiles')
      .select('circulo_rosa_mes, circulo_rosa_ref')
      .maybeSingle<CirculoRow>();
    if (error) {
      console.warn('[programs] no se pudo leer el Círculo Rosa', error);
      return { ok: false, message: circuloErrorMessage(error) };
    }
    return { ok: true, data: toCirculoBase(data) };
  },

  async set(mes) {
    const { error } = await supabase.rpc('set_circulo_rosa', { p_mes: mes });
    if (error) {
      console.warn('[programs] no se pudo guardar el Círculo Rosa', error);
      return { ok: false, message: circuloErrorMessage(error) };
    }
    return { ok: true, data: null };
  },
};
