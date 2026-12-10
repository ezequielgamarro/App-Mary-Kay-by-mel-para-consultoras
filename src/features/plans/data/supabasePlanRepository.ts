import type { RepoResult } from '@/core/data/repoResult';
import { supabase } from '@/core/supabase/client';

import type { PlanRepository } from '../domain/planRepository';
import {
  REQUEST_COLUMNS,
  SETTINGS_COLUMNS,
  toAdminRequest,
  toMyPlan,
  toRequest,
  toSettings,
  type AdminRequestRow,
  type MyPlanRow,
  type RequestRow,
  type SettingsRow,
} from './planMapper';

const RECEIPTS_BUCKET = 'comprobantes';
const RECEIPT_URL_SECONDS = 600;
const GENERIC_ERROR = 'No pudimos completar la acción. Revisá tu conexión y probá de nuevo.';
const RECEIPT_ERROR = 'No pudimos subir la foto. Revisá tu conexión y probá de nuevo.';
const HINT_MESSAGES: Record<string, string> = {
  PAGO_PENDIENTE: 'Ya tenés un aviso de pago esperando revisión.',
  YA_RESUELTO: 'Este aviso ya se resolvió.',
};

function fail<T>(error: object): RepoResult<T> {
  // El detalle técnico va solo al log; la usuaria ve un mensaje claro.
  console.warn('[planes] error de Supabase', error);
  const hint = 'hint' in error && typeof error.hint === 'string' ? error.hint : '';
  return { ok: false, message: HINT_MESSAGES[hint] ?? GENERIC_ERROR };
}

export const supabasePlanRepository: PlanRepository = {
  async myPlan() {
    const { data, error } = await supabase.rpc('my_plan');
    if (error) return fail(error);
    const row = (data as MyPlanRow[] | null)?.[0];
    if (!row) return { ok: false, message: GENERIC_ERROR };
    return { ok: true, data: toMyPlan(row) };
  },

  async settings() {
    const { data, error } = await supabase
      .from('app_settings')
      .select(SETTINGS_COLUMNS)
      .limit(1)
      .maybeSingle<SettingsRow>();
    if (error) return fail(error);
    if (!data) return { ok: false, message: GENERIC_ERROR };
    return { ok: true, data: toSettings(data) };
  },

  async myRequests() {
    const { data, error } = await supabase
      .from('payment_requests')
      .select(REQUEST_COLUMNS)
      .order('created_at', { ascending: false })
      .limit(20)
      .returns<RequestRow[]>();
    if (error) return fail(error);
    return { ok: true, data: data.map(toRequest) };
  },

  async uploadReceipt(localUri) {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (!userId) return { ok: false, message: GENERIC_ERROR };
    try {
      const body = await (await fetch(localUri)).arrayBuffer();
      const path = `${userId}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await supabase.storage
        .from(RECEIPTS_BUCKET)
        .upload(path, body, { contentType: 'image/jpeg', upsert: false });
      if (error) {
        console.warn('[planes] error al subir el comprobante', error);
        return { ok: false, message: RECEIPT_ERROR };
      }
      return { ok: true, data: path };
    } catch (error) {
      console.warn('[planes] error al leer o subir el comprobante', error);
      return { ok: false, message: RECEIPT_ERROR };
    }
  },

  async submitRequest(input) {
    const { error } = await supabase.rpc('submit_payment_request', {
      p_plan: input.plan,
      p_periodo: input.periodo,
      p_comprobante_path: input.comprobantePath ?? null,
      p_nota: input.nota ?? null,
    });
    if (error) return fail(error);
    return { ok: true, data: null };
  },

  async cancelRequest(id) {
    const { error } = await supabase.rpc('cancel_payment_request', { p_id: id });
    if (error) return fail(error);
    return { ok: true, data: null };
  },

  async adminRequests(estado) {
    const { data, error } = await supabase.rpc('admin_payment_requests', {
      p_estado: estado ?? null,
    });
    if (error) return fail(error);
    return { ok: true, data: ((data ?? []) as AdminRequestRow[]).map(toAdminRequest) };
  },

  async resolve(id, aprobar, dias, motivo) {
    const { error } = await supabase.rpc('admin_resolve_payment', {
      p_id: id,
      p_aprobar: aprobar,
      p_dias: dias ?? null,
      p_motivo: motivo ?? null,
    });
    if (error) return fail(error);
    return { ok: true, data: null };
  },

  async receiptUrl(path) {
    const { data, error } = await supabase.storage
      .from(RECEIPTS_BUCKET)
      .createSignedUrl(path, RECEIPT_URL_SECONDS);
    if (error || !data) return fail(error ?? {});
    return { ok: true, data: data.signedUrl };
  },
};
