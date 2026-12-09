import { supabase } from '@/core/supabase/client';

import type { ProductRepository, RepoResult } from '../domain/productRepository';
import type { StockCost } from '../domain/stockLot';
import {
  PRODUCT_COLUMNS,
  toInsertRow,
  toProduct,
  toWritableRow,
  type ProductRow,
} from './productMapper';
import { STOCK_LOT_COLUMNS, toStockLot, type StockLotRow } from './stockLotMapper';

const IMAGES_BUCKET = 'product-images';
/** Las URLs firmadas duran 1 hora: alcanza para una sesión de uso y no queda una copia pública. */
const SIGNED_URL_SECONDS = 3600;
const IMAGE_ERROR = 'No pudimos subir la foto. Revisá tu conexión y probá de nuevo.';
const GENERIC_ERROR = 'No pudimos completar la acción. Revisá tu conexión y probá de nuevo.';
const DUPLICATE_CODE = 'Ya tenés un producto con ese código o ya lo elegiste del catálogo.';

function fail<T>(error: object): RepoResult<T> {
  // El detalle técnico va solo al log; la usuaria ve un mensaje claro.
  console.warn('[products] error de Supabase', error);
  // 23505 = violación de unicidad: el índice (user_id, codigo).
  const code = 'code' in error ? error.code : undefined;
  // BS* = errores propios de la base (stock por lotes), con el mensaje ya en español.
  if (typeof code === 'string' && code.startsWith('BS') && 'message' in error) {
    if (typeof error.message === 'string' && error.message) {
      return { ok: false, message: error.message };
    }
  }
  return { ok: false, message: code === '23505' ? DUPLICATE_CODE : GENERIC_ERROR };
}

/** Argumentos del RPC según cómo se paga: con descuento o con costo escrito. */
function costArgs(cost: StockCost) {
  return 'costoCentavos' in cost
    ? { p_costo_centavos: cost.costoCentavos }
    : { p_descuento: cost.descuentoPct };
}

export const supabaseProductRepository: ProductRepository = {
  async list() {
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_COLUMNS)
      .order('nombre', { ascending: true })
      .returns<ProductRow[]>();
    if (error) return fail(error);
    return { ok: true, data: data.map(toProduct) };
  },

  async get(id) {
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_COLUMNS)
      .eq('id', id)
      .maybeSingle<ProductRow>();
    if (error) return fail(error);
    return { ok: true, data: data ? toProduct(data) : null };
  },

  async create(input) {
    const { data, error } = await supabase
      .from('products')
      .insert(toInsertRow(input))
      .select(PRODUCT_COLUMNS)
      .single<ProductRow>();
    if (error) return fail(error);
    return { ok: true, data: toProduct(data) };
  },

  async createMany(inputs) {
    if (inputs.length === 0) return { ok: true, data: 0 };
    const { error } = await supabase.from('products').insert(inputs.map(toInsertRow));
    if (error) return fail(error);
    return { ok: true, data: inputs.length };
  },

  async update(id, input) {
    const { data, error } = await supabase
      .from('products')
      .update(toWritableRow(input))
      .eq('id', id)
      .select(PRODUCT_COLUMNS)
      .single<ProductRow>();
    if (error) return fail(error);
    return { ok: true, data: toProduct(data) };
  },

  async setStock(id, stock) {
    const { data, error } = await supabase
      .from('products')
      .update({ stock })
      .eq('id', id)
      .select(PRODUCT_COLUMNS)
      .single<ProductRow>();
    if (error) return fail(error);
    return { ok: true, data: toProduct(data) };
  },

  async addStock(productId, cantidad, cost) {
    const { error } = await supabase.rpc('add_stock', {
      p_product_id: productId,
      p_cantidad: cantidad,
      ...costArgs(cost),
    });
    if (error) return fail(error);
    return { ok: true, data: null };
  },

  async listLots(productId) {
    const { data, error } = await supabase
      .from('stock_lots')
      .select(STOCK_LOT_COLUMNS)
      .eq('product_id', productId)
      .gt('restante', 0)
      .order('created_at', { ascending: true })
      .returns<StockLotRow[]>();
    if (error) return fail(error);
    return { ok: true, data: data.map(toStockLot) };
  },

  async setLotCost(lotId, cost) {
    const { error } = await supabase.rpc('set_lot_cost', { p_lot_id: lotId, ...costArgs(cost) });
    if (error) return fail(error);
    return { ok: true, data: null };
  },

  async remove(id) {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) return fail(error);
    return { ok: true, data: null };
  },

  async uploadImage(localUri) {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (!userId) return { ok: false, message: GENERIC_ERROR };

    try {
      const body = await (await fetch(localUri)).arrayBuffer();
      // Ruta nueva en cada subida: así nunca se sirve una versión vieja desde la caché.
      const path = `${userId}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await supabase.storage
        .from(IMAGES_BUCKET)
        .upload(path, body, { contentType: 'image/jpeg', upsert: false });
      if (error) {
        console.warn('[products] error al subir la imagen', error);
        return { ok: false, message: IMAGE_ERROR };
      }
      return { ok: true, data: path };
    } catch (error) {
      console.warn('[products] error al leer o subir la imagen', error);
      return { ok: false, message: IMAGE_ERROR };
    }
  },

  async removeImage(path) {
    const { error } = await supabase.storage.from(IMAGES_BUCKET).remove([path]);
    if (error) return fail(error);
    return { ok: true, data: null };
  },

  async signedImageUrls(paths) {
    if (paths.length === 0) return { ok: true, data: {} };
    const { data, error } = await supabase.storage
      .from(IMAGES_BUCKET)
      .createSignedUrls(paths, SIGNED_URL_SECONDS);
    if (error) return fail(error);
    const urls: Record<string, string> = {};
    for (const item of data) {
      if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
    }
    return { ok: true, data: urls };
  },
};
