import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';
import { todayIso } from '@/core/date/dates';
import { supabaseProductRepository } from '@/features/products/data/supabaseProductRepository';
import type { ProductRepository } from '@/features/products/domain/productRepository';

import { supabaseSaleRepository } from '../data/supabaseSaleRepository';
import {
  buildPaymentInput,
  buildSaleInput,
  type DraftField,
  type PaymentMedium,
  type Sale,
  type SaleDetail,
  type SaleDraft,
} from '../domain/sale';
import {
  buildPaymentEdit,
  type PaymentEditContext,
  type PaymentEditField,
} from '../domain/paymentEdit';
import {
  buildSaleUpdateInput,
  draftFromSale,
  type SaleEditContext,
  type SaleEditPrepareResult,
} from '../domain/saleEdit';
import type { RepoResult, SaleRepository } from '../domain/saleRepository';

export function useSaleList(repository: SaleRepository = supabaseSaleRepository) {
  const load = useCallback(() => repository.list(), [repository]);
  return useLoad<Sale[]>(load, 'sales');
}

export function useSale(
  id: string | undefined,
  repository: SaleRepository = supabaseSaleRepository,
) {
  const load = useCallback(
    () =>
      id
        ? repository.get(id)
        : Promise.resolve<RepoResult<SaleDetail | null>>({ ok: true, data: null }),
    [id, repository],
  );
  return useLoad<SaleDetail | null>(load, id ? `sale:${id}` : undefined);
}

export type SaleEditData = { sale: SaleDetail; prepared: SaleEditPrepareResult };

/**
 * Venta a editar y su borrador: carga la venta y el stock actual del catálogo (el tope de cada
 * renglón es ese stock más lo que ya vendió la venta). Sin caché: se edita sobre datos frescos.
 */
export function useSaleEdit(
  id: string,
  repository: SaleRepository = supabaseSaleRepository,
  products: ProductRepository = supabaseProductRepository,
) {
  const load = useCallback(async (): Promise<RepoResult<SaleEditData | null>> => {
    const [sale, catalog] = await Promise.all([repository.get(id), products.list()]);
    if (!sale.ok) return sale;
    if (!catalog.ok) return catalog;
    if (sale.data === null) return { ok: true, data: null };
    const stockById = Object.fromEntries(catalog.data.map((p) => [p.id, p.stock]));
    return { ok: true, data: { sale: sale.data, prepared: draftFromSale(sale.data, stockById) } };
  }, [id, repository, products]);
  return useLoad<SaleEditData | null>(load);
}

export type RegisterResult =
  { ok: true; saleId: string } | { ok: false; message: string; field?: DraftField };

export type ActionResult = { ok: true } | { ok: false; message: string };
export type PaymentSaveResult =
  { ok: true } | { ok: false; message: string; field?: PaymentEditField };
export type SaveResult = { ok: true } | { ok: false; message: string; field?: DraftField };

/** Casos de uso de escritura: validan con las reglas del dominio y delegan en el repositorio. */
export function useSaleActions(repository: SaleRepository = supabaseSaleRepository) {
  const register = useCallback(
    async (draft: SaleDraft, today: string = todayIso()): Promise<RegisterResult> => {
      const built = buildSaleInput(draft, today);
      if (!built.ok) return { ok: false, message: built.message, field: built.field };
      const result = await repository.register(built.input);
      return result.ok ? { ok: true, saleId: result.data } : { ok: false, message: result.message };
    },
    [repository],
  );

  const addPayment = useCallback(
    async (
      saleId: string,
      text: string,
      medio: PaymentMedium,
      saldoCentavos: number,
    ): Promise<ActionResult> => {
      const built = buildPaymentInput(text, medio, saldoCentavos);
      if (!built.ok) return built;
      const result = await repository.addPayment(saleId, built.input);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  const removePayment = useCallback(
    async (paymentId: string): Promise<ActionResult> => {
      const result = await repository.removePayment(paymentId);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  const updatePayment = useCallback(
    async (
      paymentId: string,
      montoText: string,
      fechaText: string,
      context: Omit<PaymentEditContext, 'today'>,
      today: string = todayIso(),
    ): Promise<PaymentSaveResult> => {
      const built = buildPaymentEdit(montoText, fechaText, { ...context, today });
      if (!built.ok) return { ok: false, message: built.message, field: built.field };
      const result = await repository.updatePayment(paymentId, built.montoCentavos, built.pagadoEl);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  const cancel = useCallback(
    async (saleId: string): Promise<ActionResult> => {
      const result = await repository.cancel(saleId);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  const update = useCallback(
    async (
      saleId: string,
      draft: SaleDraft,
      vendidaEl: string,
      context: SaleEditContext,
      today: string = todayIso(),
    ): Promise<SaveResult> => {
      const built = buildSaleUpdateInput(draft, vendidaEl, context, today);
      if (!built.ok) return { ok: false, message: built.message, field: built.field };
      const result = await repository.update(saleId, built.input);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  const remove = useCallback(
    async (saleId: string): Promise<ActionResult> => {
      const result = await repository.remove(saleId);
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    [repository],
  );

  return { register, addPayment, removePayment, updatePayment, cancel, update, remove };
}
