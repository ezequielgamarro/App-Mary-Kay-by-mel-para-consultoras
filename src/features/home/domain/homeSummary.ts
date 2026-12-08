import { goalProgressPct, type Goal } from '@/features/goals/domain/goal';

import { debtNote, type Debtor } from './debtors';

export type { Debtor };

export type GoalProgress = {
  ventasMetaCentavos: number;
  ventasPct: number;
  /** Solo si la consultora definió una meta de ganancia. */
  gananciaMetaCentavos: number | null;
  gananciaPct: number | null;
};

export type HomeSummary = {
  /** Total vendido en el mes de `today` (ventas activas). */
  vendidoMesCentavos: number;
  ventasMes: number;
  gananciaMesCentavos: number;
  gastosMesCentavos: number;
  /** Ganancia del mes menos los gastos del mes (puede ser negativa). */
  gananciaNetaCentavos: number;
  /** Avance hacia la meta del mes, o null si todavía no la definió. */
  meta: GoalProgress | null;
  porCobrarCentavos: number;
  valorStockCentavos: number;
  productosSinStock: number;
  productosStockBajo: number;
  /** Clientas con saldo: vencidas primero, después por monto. */
  deudoras: Debtor[];
};

/** Una clienta con saldo, tal como la devuelve la base (sin la nota armada). */
export type DebtorTotals = {
  clientId: string;
  nombre: string;
  saldoCentavos: number;
  venceEl: string | null;
};

/** Totales del inicio calculados en la base (función `home_summary`). */
export type HomeTotals = {
  vendidoMesCentavos: number;
  ventasMes: number;
  gananciaMesCentavos: number;
  gastosMesCentavos: number;
  porCobrarCentavos: number;
  valorStockCentavos: number;
  productosSinStock: number;
  productosStockBajo: number;
  /** Hasta 5, vencidas primero y después por monto. */
  deudoras: DebtorTotals[];
};

/** Arma el resumen del inicio con los totales de la base y la meta del mes. Es pura: recibe «hoy». */
export function summaryFromTotals(
  totals: HomeTotals,
  today: string,
  goal: Goal | null,
): HomeSummary {
  return {
    vendidoMesCentavos: totals.vendidoMesCentavos,
    ventasMes: totals.ventasMes,
    gananciaMesCentavos: totals.gananciaMesCentavos,
    gastosMesCentavos: totals.gastosMesCentavos,
    gananciaNetaCentavos: totals.gananciaMesCentavos - totals.gastosMesCentavos,
    meta: goal
      ? {
          ventasMetaCentavos: goal.ventasCentavos,
          ventasPct: goalProgressPct(totals.vendidoMesCentavos, goal.ventasCentavos) ?? 0,
          gananciaMetaCentavos: goal.gananciaCentavos,
          gananciaPct: goalProgressPct(totals.gananciaMesCentavos, goal.gananciaCentavos),
        }
      : null,
    porCobrarCentavos: totals.porCobrarCentavos,
    valorStockCentavos: totals.valorStockCentavos,
    productosSinStock: totals.productosSinStock,
    productosStockBajo: totals.productosStockBajo,
    deudoras: totals.deudoras.map((d) => {
      const vencida = d.venceEl !== null && d.venceEl < today;
      return { ...d, vencida, nota: debtNote(d.venceEl, vencida, today) };
    }),
  };
}
