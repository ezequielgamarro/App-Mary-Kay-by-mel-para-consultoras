import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';

import { supabasePlanRepository } from '../data/supabasePlanRepository';
import type {
  AdminPaymentRequest,
  MyPlan,
  PaymentInput,
  PaymentRequest,
  PaySettings,
} from '../domain/plan';
import type { PlanRepository } from '../domain/planRepository';

export function useMyPlan(repository: PlanRepository = supabasePlanRepository) {
  const load = useCallback(() => repository.myPlan(), [repository]);
  return useLoad<MyPlan>(load, 'plan:mine');
}

export function useMyRequests(repository: PlanRepository = supabasePlanRepository) {
  const load = useCallback(() => repository.myRequests(), [repository]);
  return useLoad<PaymentRequest[]>(load, 'plan:requests');
}

export function usePaySettings(repository: PlanRepository = supabasePlanRepository) {
  const load = useCallback(() => repository.settings(), [repository]);
  return useLoad<PaySettings>(load, 'plan:settings');
}

/** Avisos de pago de todas las consultoras (solo administración). Sin copia local. */
export function useAdminRequests(
  estado: 'pendiente' | null,
  repository: PlanRepository = supabasePlanRepository,
) {
  const load = useCallback(() => repository.adminRequests(estado), [estado, repository]);
  return useLoad<AdminPaymentRequest[]>(load);
}

export type PlanActionResult = { ok: true } | { ok: false; message: string };

export type SubmitPaymentForm = Omit<PaymentInput, 'comprobantePath' | 'nota'> & {
  /** Foto del comprobante ya elegida (JPEG local); opcional. */
  receiptUri: string | null;
  nota: string;
};

/** Casos de uso de la consultora: avisar un pago y retirar un aviso. */
export function usePlanActions(repository: PlanRepository = supabasePlanRepository) {
  const submit = useCallback(
    async (form: SubmitPaymentForm): Promise<PlanActionResult> => {
      let comprobantePath: string | null = null;
      if (form.receiptUri) {
        const uploaded = await repository.uploadReceipt(form.receiptUri);
        // Si la foto no sube no se avisa el pago: así no queda un aviso sin comprobante por error.
        if (!uploaded.ok) return { ok: false, message: uploaded.message };
        comprobantePath = uploaded.data;
      }
      const result = await repository.submitRequest({
        plan: form.plan,
        periodo: form.periodo,
        comprobantePath,
        nota: form.nota.trim() || null,
      });
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  const cancel = useCallback(
    async (id: string): Promise<PlanActionResult> => {
      const result = await repository.cancelRequest(id);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  return { submit, cancel };
}

/** Casos de uso de administración: resolver avisos y ver comprobantes. */
export function useAdminActions(repository: PlanRepository = supabasePlanRepository) {
  const resolve = useCallback(
    async (
      id: string,
      aprobar: boolean,
      dias: 30 | 365 | null,
      motivo: string | null,
    ): Promise<PlanActionResult> => {
      const result = await repository.resolve(id, aprobar, dias, motivo);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  const receiptUrl = useCallback(async (path: string) => repository.receiptUrl(path), [repository]);

  return { resolve, receiptUrl };
}
