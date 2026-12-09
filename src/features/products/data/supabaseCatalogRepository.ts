import { supabase } from '@/core/supabase/client';

import type { CatalogProduct } from '../domain/catalog';
import type { CatalogRepository } from '../domain/catalogRepository';
import { CATALOG_COLUMNS, toCatalogProduct, type CatalogRow } from './catalogMapper';

const LOAD_ERROR = 'No pudimos cargar el catálogo. Revisá tu conexión y probá de nuevo.';

export const supabaseCatalogRepository: CatalogRepository = {
  async list() {
    const { data, error } = await supabase
      .from('catalog_products')
      .select(CATALOG_COLUMNS)
      .eq('activo', true)
      .order('nombre', { ascending: true })
      .order('tono', { ascending: true, nullsFirst: true })
      .returns<CatalogRow[]>();
    if (error) {
      console.warn('[catalog] error de Supabase', error);
      return { ok: false, message: LOAD_ERROR };
    }
    return {
      ok: true,
      data: data.map(toCatalogProduct).filter((item): item is CatalogProduct => item !== null),
    };
  },
};
