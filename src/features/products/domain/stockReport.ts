import { stockStatus, type Product } from './product';

/** Cuántos productos se listan como «donde tenés más plata». */
export const TOP_VALOR_LIMIT = 5;

/** Nombre del grupo de los productos cargados a mano (sin ficha del catálogo). */
export const SIN_CATEGORIA = 'Cargados a mano';

export type StockGroup = { nombre: string; unidades: number; costoCentavos: number };

export type StockValueLine = {
  id: string;
  nombre: string;
  stock: number;
  costoCentavos: number;
};

export type StockReport = {
  /** Lo que pagaste por lo que tenés (la suma de cada lote, con su propio descuento). */
  costoCentavos: number;
  /** Lo que cobrarías si vendés todo al precio de cada producto. */
  ventaCentavos: number;
  /** Venta menos costo. */
  gananciaCentavos: number;
  unidades: number;
  /** Productos con al menos una unidad. */
  productosConStock: number;
  sinStock: number;
  stockBajo: number;
  /** Por categoría del catálogo, de mayor a menor valor al costo. */
  porCategoria: StockGroup[];
  /** Los productos con más plata al costo, de mayor a menor. */
  topValor: StockValueLine[];
};

/** Informe del stock: cuánto vale, cuánto ganarías vendiéndolo y dónde está la plata. */
export function stockReport(products: Product[]): StockReport {
  const grupos = new Map<string, StockGroup>();
  let costoCentavos = 0;
  let ventaCentavos = 0;
  let unidades = 0;
  let productosConStock = 0;
  let sinStock = 0;
  let stockBajo = 0;

  for (const p of products) {
    const estado = stockStatus(p);
    if (estado === 'sin_stock') sinStock += 1;
    if (estado === 'bajo') stockBajo += 1;
    if (p.stock <= 0) continue;
    const costo = p.valorCostoCentavos;
    costoCentavos += costo;
    ventaCentavos += p.precioCentavos * p.stock;
    unidades += p.stock;
    productosConStock += 1;
    const nombre = p.categoria ?? SIN_CATEGORIA;
    const grupo = grupos.get(nombre) ?? { nombre, unidades: 0, costoCentavos: 0 };
    grupo.unidades += p.stock;
    grupo.costoCentavos += costo;
    grupos.set(nombre, grupo);
  }

  const topValor = products
    .filter((p) => p.stock > 0 && p.valorCostoCentavos > 0)
    .map((p) => ({
      id: p.id,
      nombre: p.nombre,
      stock: p.stock,
      costoCentavos: p.valorCostoCentavos,
    }))
    .sort((a, b) => b.costoCentavos - a.costoCentavos || a.nombre.localeCompare(b.nombre, 'es'))
    .slice(0, TOP_VALOR_LIMIT);

  return {
    costoCentavos,
    ventaCentavos,
    gananciaCentavos: ventaCentavos - costoCentavos,
    unidades,
    productosConStock,
    sinStock,
    stockBajo,
    porCategoria: [...grupos.values()].sort(
      (a, b) => b.costoCentavos - a.costoCentavos || a.nombre.localeCompare(b.nombre, 'es'),
    ),
    topValor,
  };
}
