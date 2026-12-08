import { daysBetween } from '@/core/date/dates';
import type { Sale } from '@/features/sales/domain/sale';

/** Cuántas clientas con saldo se muestran en el inicio; el resto se ve en «Por cobrar». */
export const HOME_DEBTORS_LIMIT = 3;

export type Debtor = {
  clientId: string;
  nombre: string;
  saldoCentavos: number;
  /** Vencimiento más próximo entre sus ventas con saldo (AAAA-MM-DD), o null si ninguna tiene. */
  venceEl: string | null;
  vencida: boolean;
  nota: string;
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
export function debtorsFromSales(sales: Sale[], today: string): Debtor[] {
  const byClient = new Map<
    string,
    { nombre: string; saldoCentavos: number; venceEl: string | null }
  >();
  for (const sale of sales) {
    if (sale.estado !== 'activa' || sale.clientId === null || sale.saldoCentavos <= 0) continue;
    const current = byClient.get(sale.clientId);
    if (!current) {
      byClient.set(sale.clientId, {
        nombre: sale.clientName ?? 'Sin nombre',
        saldoCentavos: sale.saldoCentavos,
        venceEl: sale.venceEl,
      });
      continue;
    }
    current.saldoCentavos += sale.saldoCentavos;
    if (sale.venceEl !== null && (current.venceEl === null || sale.venceEl < current.venceEl)) {
      current.venceEl = sale.venceEl;
    }
  }

  return [...byClient.entries()]
    .map(([clientId, d]): Debtor => {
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
