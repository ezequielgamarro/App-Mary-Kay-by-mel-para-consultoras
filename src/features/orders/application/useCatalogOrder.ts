import { useCallback, useMemo, useState } from 'react';

import { formatDateAr, parseDateAr, todayIso } from '@/core/date/dates';
import { useDescuentoPct } from '@/features/settings/application/useDescuento';
import type { CatalogProduct } from '@/features/products/domain/catalog';

import { supabaseOrderRepository } from '../data/supabaseOrderRepository';
import {
  addToCart,
  cartLines,
  catalogOrderTotals,
  setCartQuantity,
  type CatalogCart,
} from '../domain/catalogOrder';
import { nearestDiscountPct, type DiscountPct } from '../domain/discount';
import type { OrderRepository } from '../domain/orderRepository';

export type CatalogOrderDeps = {
  repository?: OrderRepository;
  /** Reemplaza el descuento de Ajustes (tests). */
  defaultDescuentoPct?: number;
};

export type SaveCatalogOrderResult = { ok: true; orderId: string } | { ok: false; message: string };

/**
 * Pedido armado con el catálogo: el carrito vive en memoria, todo se recalcula con el descuento
 * de ESTE pedido (no se mezcla con los de otros) y se guarda de una con `registerCatalogOrder`.
 */
export function useCatalogOrder(catalog: CatalogProduct[], deps: CatalogOrderDeps = {}) {
  const repository = deps.repository ?? supabaseOrderRepository;
  const storedPct = useDescuentoPct();
  const [chosenPct, setChosenPct] = useState<DiscountPct | null>(null);
  // Mientras la usuaria no elige, vale el de Ajustes ajustado al tramo válido más cercano.
  const descuentoPct = chosenPct ?? nearestDiscountPct(deps.defaultDescuentoPct ?? storedPct);
  const [cart, setCart] = useState<CatalogCart>(new Map());
  const [fecha, setFecha] = useState(() => formatDateAr(todayIso()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines = useMemo(() => cartLines(cart, catalog), [cart, catalog]);
  const totals = useMemo(() => catalogOrderTotals(lines, descuentoPct), [lines, descuentoPct]);

  const change = useCallback((sku: string, delta: number) => {
    setCart((current) => addToCart(current, sku, delta));
  }, []);
  const setQuantity = useCallback((sku: string, cantidad: number) => {
    setCart((current) => setCartQuantity(current, sku, cantidad));
  }, []);

  const save = useCallback(async (): Promise<SaveCatalogOrderResult> => {
    if (saving) return { ok: false, message: 'Ya se está guardando el pedido.' };
    const fail = (message: string): SaveCatalogOrderResult => {
      setError(message);
      return { ok: false, message };
    };
    if (lines.length === 0) return fail('Elegí al menos un producto para el pedido.');
    const pedidoEl = parseDateAr(fecha);
    if (pedidoEl === null) return fail('Ingresá la fecha como DD/MM/AAAA.');
    if (pedidoEl > todayIso()) return fail('La fecha del pedido no puede ser futura.');
    setSaving(true);
    setError(null);
    const result = await repository.registerCatalogOrder({
      items: lines.map(({ item, cantidad }) => ({ sku: item.sku, cantidad })),
      descuentoPct,
      pedidoEl,
    });
    setSaving(false);
    if (!result.ok) return fail(result.message);
    return { ok: true, orderId: result.data };
  }, [saving, lines, fecha, repository, descuentoPct]);

  return {
    cart,
    lines,
    totals,
    descuentoPct,
    setDescuentoPct: setChosenPct,
    fecha,
    setFecha,
    change,
    setQuantity,
    save,
    saving,
    error,
  };
}
