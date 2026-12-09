import { daysBetween } from '@/core/date/dates';
import type { Sale } from '@/features/sales/domain/sale';

/** Cuántas clientas con saldo se muestran en el inicio; el resto se ve en «Por cobrar». */
export const HOME_DEBTORS_LIMIT = 3;

/** «Por vencer»: ventas que vencen de hoy a esta cantidad de días. */
export const PROXIMOS_DIAS = 7;

export type Debtor = {
  clientId: string;
  nombre: string;
  saldoCentavos: number;
  /** Vencimiento más próximo entre sus ventas con saldo (AAAA-MM-DD), o null si ninguna tiene. */
  venceEl: string | null;
  vencida: boolean;
  nota: string;
};

/** Deudora con el detalle de sus ventas, para «Por cobrar» (el inicio no lo necesita). */
export type DebtorDetail = Debtor & {
  /** Saldo de sus ventas ya vencidas. */
  vencidoCentavos: number;
  /** Saldo de sus ventas que vencen en los próximos días (de hoy a {@link PROXIMOS_DIAS}). */
  porVencerCentavos: number;
};

export type DebtSummary = {
  totalCentavos: number;
  clientas: number;
  vencidoCentavos: number;
  /** Clientas con al menos una venta vencida. */
  clientasVencidas: number;
  porVencerCentavos: number;
  /** Saldo sin fecha de vencimiento o con vencimiento más adelante. */
  restoCentavos: number;
};

export function debtNote(venceEl: string | null, vencida: boolean, today: string): string {
  if (venceEl === null) return 'Con saldo';
  const days = daysBetween(venceEl, today);
  if (vencida) return days === 1 ? 'Vencido ayer' : `Vencido hace ${days} días`;
  if (days === 0) return 'Vence hoy';
  return days === -1 ? 'Vence mañana' : `Vence en ${-days} días`;
}

/**
 * Todas las clientas con saldo, a partir de las ventas: solo activas, con clienta y saldo mayor
 * a cero. Suma el saldo por clienta y toma el vencimiento más próximo. Vencidas primero,
 * después por monto (mayor primero) y por nombre.
 */
export function debtorsFromSales(sales: Sale[], today: string): DebtorDetail[] {
  const byClient = new Map<
    string,
    {
      nombre: string;
      saldoCentavos: number;
      venceEl: string | null;
      vencidoCentavos: number;
      porVencerCentavos: number;
    }
  >();
  for (const sale of sales) {
    if (sale.estado !== 'activa' || sale.clientId === null || sale.saldoCentavos <= 0) continue;
    const vencida = sale.venceEl !== null && sale.venceEl < today;
    const porVencer =
      sale.venceEl !== null && !vencida && daysBetween(today, sale.venceEl) <= PROXIMOS_DIAS;
    const vencidoCentavos = vencida ? sale.saldoCentavos : 0;
    const porVencerCentavos = porVencer ? sale.saldoCentavos : 0;
    const current = byClient.get(sale.clientId);
    if (!current) {
      byClient.set(sale.clientId, {
        nombre: sale.clientName ?? 'Sin nombre',
        saldoCentavos: sale.saldoCentavos,
        venceEl: sale.venceEl,
        vencidoCentavos,
        porVencerCentavos,
      });
      continue;
    }
    current.saldoCentavos += sale.saldoCentavos;
    current.vencidoCentavos += vencidoCentavos;
    current.porVencerCentavos += porVencerCentavos;
    if (sale.venceEl !== null && (current.venceEl === null || sale.venceEl < current.venceEl)) {
      current.venceEl = sale.venceEl;
    }
  }

  return [...byClient.entries()]
    .map(([clientId, d]): DebtorDetail => {
      const vencida = d.venceEl !== null && d.venceEl < today;
      return { clientId, ...d, vencida, nota: debtNote(d.venceEl, vencida, today) };
    })
    .sort(
      (a, b) =>
        Number(b.vencida) - Number(a.vencida) ||
        b.saldoCentavos - a.saldoCentavos ||
        a.nombre.localeCompare(b.nombre, 'es'),
    );
}

/** Suma de lo que deben todas las clientas. */
export function totalDebt(debtors: Debtor[]): number {
  return debtors.reduce((sum, d) => sum + d.saldoCentavos, 0);
}

/** Resumen de «Por cobrar»: cuánto está vencido, cuánto vence pronto y el resto. */
export function debtSummary(debtors: DebtorDetail[]): DebtSummary {
  const summary: DebtSummary = {
    totalCentavos: 0,
    clientas: debtors.length,
    vencidoCentavos: 0,
    clientasVencidas: 0,
    porVencerCentavos: 0,
    restoCentavos: 0,
  };
  for (const d of debtors) {
    summary.totalCentavos += d.saldoCentavos;
    summary.vencidoCentavos += d.vencidoCentavos;
    summary.porVencerCentavos += d.porVencerCentavos;
    if (d.vencidoCentavos > 0) summary.clientasVencidas += 1;
  }
  summary.restoCentavos =
    summary.totalCentavos - summary.vencidoCentavos - summary.porVencerCentavos;
  return summary;
}
