import { z } from 'zod';

import type { HomeTotals } from '../domain/homeSummary';

const centavos = z.coerce.number().int();

/** Forma del JSON que devuelve la función `home_summary` de la base. */
const homeTotalsRowSchema = z.object({
  vendido_mes: centavos,
  ventas_mes: centavos,
  ganancia_mes: centavos,
  gastos_mes: centavos,
  por_cobrar: centavos,
  valor_stock: centavos,
  productos_sin_stock: centavos,
  productos_stock_bajo: centavos,
  deudoras: z.array(
    z.object({
      client_id: z.string(),
      nombre: z.string(),
      saldo: centavos,
      vence_el: z.string().nullable(),
    }),
  ),
});

/** Valida y traduce la respuesta de la base. Devuelve null si no tiene la forma esperada. */
export function toHomeTotals(raw: unknown): HomeTotals | null {
  const parsed = homeTotalsRowSchema.safeParse(raw);
  if (!parsed.success) return null;
  const r = parsed.data;
  return {
    vendidoMesCentavos: r.vendido_mes,
    ventasMes: r.ventas_mes,
    gananciaMesCentavos: r.ganancia_mes,
    gastosMesCentavos: r.gastos_mes,
    porCobrarCentavos: r.por_cobrar,
    valorStockCentavos: r.valor_stock,
    productosSinStock: r.productos_sin_stock,
    productosStockBajo: r.productos_stock_bajo,
    deudoras: r.deudoras.map((d) => ({
      clientId: d.client_id,
      nombre: d.nombre,
      saldoCentavos: d.saldo,
      venceEl: d.vence_el,
    })),
  };
}
