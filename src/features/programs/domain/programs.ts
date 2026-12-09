import { addDays, addMonths, daysBetween, formatDateAr, monthName } from '@/core/date/dates';
import type { DiscountPct } from '@/features/orders/domain/discount';
import type { OrderStatus } from '@/features/orders/domain/orderRecord';

import {
  CIRCULO_ROSA,
  CONSULTORA_ESTRELLA,
  CORTE_VENTAS,
  PROMO_PUNTOS_PEDIDO,
} from './programRules';

/** Lo único que los programas necesitan de cada pedido. */
export type ProgramOrder = {
  pedidoEl: string;
  estado: OrderStatus;
  puntos: number | null;
  /** null = la consultora todavía no anotó el descuento. */
  descuentoPct: DiscountPct | null;
};

/**
 * Dato que anota la consultora que ya venía en el Círculo Rosa antes de usar la app: en el mes
 * `ref` (AAAA-MM-01) cursaba el mes `mes` del Círculo. Antes de `ref` ya tenía `mes - 1` cumplidos.
 */
export type CirculoBase = { mes: number; ref: string };

export type Hito = { mes: number; premio: string };

export type CirculoRosa = {
  /** Meses seguidos con pedido con descuento, contando el actual solo si ya lo cumplió. */
  racha: number;
  cumplidoEsteMes: boolean;
  enCirculo: boolean;
  /** Promoción del mes según el mayor descuento: Gold, Silver o ninguna. */
  nivelMes: 'Gold' | 'Silver' | null;
  /** Próximo premio por alcanzar, o null si ya completó el año. */
  proximoHito: Hito | null;
  /** Día límite para no cortar la racha (último del mes). */
  limite: string;
};

export type Estrella = {
  /** «octubre a diciembre». */
  trimestre: string;
  puntos: number;
  nivel: string | null;
  siguiente: { nombre: string; desde: number; faltan: number } | null;
  /** Avance hacia el siguiente nivel (o 100 si llegó al último), de 0 a 100. */
  pct: number;
  fin: string;
  diasRestantes: number;
};

export type Corte = {
  /** «julio 2026 a junio 2027». */
  anio: string;
  /** Puntos que cuentan: como máximo el tope de cada mes. */
  puntos: number;
  meta: number;
  faltan: number;
  pct: number;
  /** Puntos por mes que hacen falta de acá al cierre, o 0 si ya llegó. */
  porMes: number;
  /** Falso si ni con el tope de cada mes que queda se llega este año. */
  alcanzable: boolean;
};

export type AvisoTono = 'logro' | 'recordatorio' | 'meta';
export type Aviso = { id: string; tono: AvisoTono; titulo: string; texto: string };

export type Programas = {
  circulo: CirculoRosa;
  estrella: Estrella;
  corte: Corte;
  /** Pedidos del mes que pasaron los puntos de la promoción. */
  pedidosPromo: string[];
  avisos: Aviso[];
  /** Lo que anotó la consultora sobre su mes del Círculo Rosa, o null si cuenta desde sus pedidos. */
  circuloBase: CirculoBase | null;
};

const vigentes = (orders: ProgramOrder[]) => orders.filter((o) => o.estado !== 'cancelado');
const mesDe = (iso: string) => iso.slice(0, 7);
const finDeMes = (iso: string) => addDays(addMonths(iso, 1), -1);
const pct = (value: number, total: number) =>
  total <= 0 ? 100 : Math.min(100, Math.max(0, Math.floor((value * 100) / total)));

/**
 * Racha del Círculo Rosa: meses seguidos con pedido con descuento, contando hacia atrás desde el
 * mes actual (o el anterior, si este todavía no cumplió). Con `base`, al llegar al mes anterior a
 * `base.ref` sin cortar se suman los `base.mes - 1` meses que ya traía y se termina de contar.
 */
export function circuloRosa(
  orders: ProgramOrder[],
  today: string,
  base: CirculoBase | null = null,
): CirculoRosa {
  const conDescuento = new Set(
    vigentes(orders)
      .filter((o) => (o.descuentoPct ?? 0) > 0)
      .map((o) => mesDe(o.pedidoEl)),
  );
  const cumplidoEsteMes = conDescuento.has(mesDe(today));
  let racha = 0;
  let mes = cumplidoEsteMes ? today : addMonths(today, -1);
  const refMes = base ? mesDe(base.ref) : null;
  // Se cuenta hacia atrás mientras haya pedido con descuento y no se pase del mes de referencia.
  while (conDescuento.has(mesDe(mes)) && (refMes === null || mesDe(mes) >= refMes)) {
    racha += 1;
    mes = addMonths(mes, -1);
  }
  // Si llegó a un mes anterior a la referencia sin cortar, suma los meses que ya traía.
  if (base && refMes !== null && mesDe(mes) < refMes) racha += Math.max(0, base.mes - 1);
  const mayorDelMes = Math.max(
    0,
    ...vigentes(orders)
      .filter((o) => mesDe(o.pedidoEl) === mesDe(today))
      .map((o) => o.descuentoPct ?? 0),
  );
  // El próximo premio es el del mes siguiente al último cumplido (si no pidió, es este mes).
  const proximo = CIRCULO_ROSA.hitos.find((h) => h.mes > racha) ?? null;
  return {
    racha,
    cumplidoEsteMes,
    enCirculo: racha >= CIRCULO_ROSA.mesesParaEntrar,
    nivelMes:
      mayorDelMes >= CIRCULO_ROSA.goldDesde
        ? 'Gold'
        : mayorDelMes >= CIRCULO_ROSA.silverDesde
          ? 'Silver'
          : null,
    proximoHito: proximo ? { mes: proximo.mes, premio: proximo.premio } : null,
    limite: finDeMes(today),
  };
}

const TRIMESTRES = ['enero a marzo', 'abril a junio', 'julio a septiembre', 'octubre a diciembre'];

export function consultoraEstrella(orders: ProgramOrder[], today: string): Estrella {
  const mes = Number(today.slice(5, 7));
  const indice = Math.floor((mes - 1) / 3);
  const inicio = `${today.slice(0, 4)}-${String(indice * 3 + 1).padStart(2, '0')}-01`;
  const fin = finDeMes(addMonths(inicio, 2));
  const puntos = vigentes(orders)
    .filter((o) => o.pedidoEl >= inicio && o.pedidoEl <= fin)
    .reduce((sum, o) => sum + (o.puntos ?? 0), 0);
  const niveles = CONSULTORA_ESTRELLA.niveles;
  const alcanzado = [...niveles].reverse().find((n) => puntos >= n.desde) ?? null;
  const proximo = niveles.find((n) => puntos < n.desde) ?? null;
  const base = alcanzado?.desde ?? 0;
  return {
    trimestre: TRIMESTRES[indice] ?? '',
    puntos,
    nivel: alcanzado?.nombre ?? null,
    siguiente: proximo
      ? { nombre: proximo.nombre, desde: proximo.desde, faltan: proximo.desde - puntos }
      : null,
    pct: proximo ? pct(puntos - base, proximo.desde - base) : 100,
    fin,
    diasRestantes: daysBetween(today, fin),
  };
}

export function corteVentas(orders: ProgramOrder[], today: string): Corte {
  const anioActual = Number(today.slice(0, 4));
  const mesActual = Number(today.slice(5, 7));
  const anioInicio = mesActual >= CORTE_VENTAS.inicioAnio ? anioActual : anioActual - 1;
  const inicio = `${anioInicio}-${String(CORTE_VENTAS.inicioAnio).padStart(2, '0')}-01`;
  const cierre = addMonths(inicio, 12);
  const porMes = new Map<string, number>();
  for (const o of vigentes(orders)) {
    if (o.pedidoEl < inicio || o.pedidoEl >= cierre) continue;
    porMes.set(mesDe(o.pedidoEl), (porMes.get(mesDe(o.pedidoEl)) ?? 0) + (o.puntos ?? 0));
  }
  const puntos = [...porMes.values()].reduce(
    (sum, value) => sum + Math.min(value, CORTE_VENTAS.topePorMes),
    0,
  );
  const faltan = Math.max(0, CORTE_VENTAS.meta - puntos);
  // Meses que quedan contando el actual (el año cierra el día anterior a `cierre`).
  const mesesRestantes =
    (Number(cierre.slice(0, 4)) - anioActual) * 12 + Number(cierre.slice(5, 7)) - mesActual;
  return {
    anio: `${monthName(inicio)} ${anioInicio} a ${monthName(addMonths(cierre, -1))} ${anioInicio + 1}`,
    puntos,
    meta: CORTE_VENTAS.meta,
    faltan,
    pct: pct(puntos, CORTE_VENTAS.meta),
    porMes: faltan === 0 ? 0 : Math.ceil(faltan / Math.max(1, mesesRestantes)),
    alcanzable: faltan <= CORTE_VENTAS.topePorMes * Math.max(0, mesesRestantes),
  };
}

/** «12.500»: número con separador de miles es-AR. */
export const miles = (n: number) => n.toLocaleString('es-AR');

function avisos(
  orders: ProgramOrder[],
  today: string,
  circulo: CirculoRosa,
  estrella: Estrella,
  corte: Corte,
  pedidosPromo: string[],
): Aviso[] {
  const lista: Aviso[] = [];
  // Un pedido sin descuento anotado no cuenta para la racha: se avisa de los del último año
  // (por ejemplo, los cargados con una versión anterior de la app).
  const desde = addMonths(today, -12);
  const sinDescuento = vigentes(orders)
    .filter((o) => o.descuentoPct === null && o.pedidoEl >= desde && o.pedidoEl <= today)
    .sort((a, b) => b.pedidoEl.localeCompare(a.pedidoEl));
  const diasMes = daysBetween(today, circulo.limite);

  if (sinDescuento.length > 0) {
    const fecha = formatDateAr(sinDescuento[0]!.pedidoEl);
    lista.push({
      id: 'anotar-descuento',
      tono: 'recordatorio',
      titulo:
        sinDescuento.length === 1
          ? 'Anotá el descuento de tu pedido'
          : `Anotá el descuento de ${sinDescuento.length} pedidos`,
      texto:
        sinDescuento.length === 1
          ? `Tu pedido del ${fecha} no tiene descuento anotado. Con ese dato la app cuenta tu racha del Círculo Rosa.`
          : `El más reciente es del ${fecha}. Abrilos en Pedidos y elegí el descuento: así la app cuenta bien tu racha del Círculo Rosa.`,
    });
  }

  if (circulo.cumplidoEsteMes && CIRCULO_ROSA.hitos.some((h) => h.mes === circulo.racha)) {
    const hito = CIRCULO_ROSA.hitos.find((h) => h.mes === circulo.racha)!;
    lista.push({
      id: 'circulo-hito',
      tono: 'logro',
      titulo: `¡Mes ${circulo.racha} seguido en el Círculo Rosa!`,
      texto: `Te ganaste ${hito.premio}. Consultá con tu directora cómo recibirlo.`,
    });
  } else if (!circulo.cumplidoEsteMes && circulo.racha > 0) {
    lista.push({
      id: 'circulo-racha',
      tono: 'recordatorio',
      titulo: `No cortes tu racha de ${circulo.racha} ${circulo.racha === 1 ? 'mes' : 'meses'}`,
      texto: `Hacé un pedido con descuento antes del ${formatDateAr(circulo.limite)}${
        diasMes <= 7 ? ` (quedan ${diasMes === 0 ? 'horas' : `${diasMes} días`})` : ''
      } y sumás el mes ${circulo.racha + 1}.`,
    });
  } else if (!circulo.cumplidoEsteMes) {
    lista.push({
      id: 'circulo-empezar',
      tono: 'meta',
      titulo: 'Empezá tu Círculo Rosa',
      texto: `Un pedido con descuento este mes es el mes 1. Con ${CIRCULO_ROSA.mesesParaEntrar} meses seguidos entrás y recibís un regalo.`,
    });
  }

  if (estrella.nivel !== null) {
    lista.push({
      id: 'estrella-logro',
      tono: 'logro',
      titulo: `¡Sos Consultora Estrella ${estrella.nivel}!`,
      texto: estrella.siguiente
        ? `Este trimestre ya lo lograste. Con ${miles(estrella.siguiente.faltan)} puntos más llegás a ${estrella.siguiente.nombre}.`
        : 'Llegaste al nivel más alto del trimestre. ¡Felicitaciones!',
    });
  } else if (estrella.siguiente && estrella.puntos > 0) {
    lista.push({
      id: 'estrella-meta',
      tono: 'meta',
      titulo: `Vas camino a ${estrella.siguiente.nombre}`,
      texto: `Te faltan ${miles(estrella.siguiente.faltan)} puntos y ${estrella.diasRestantes === 1 ? 'queda 1 día' : `quedan ${estrella.diasRestantes} días`} del trimestre de ${estrella.trimestre}.`,
    });
  }

  if (pedidosPromo.length > 0) {
    lista.push({
      id: 'promo-900',
      tono: 'logro',
      titulo: `Tu pedido pasó los ${miles(PROMO_PUNTOS_PEDIDO)} puntos`,
      texto:
        'Este mes tenés habilitadas las promociones extra. Fijate cuáles son en la revista del mes.',
    });
  }

  if (corte.faltan === 0) {
    lista.push({
      id: 'corte-logro',
      tono: 'logro',
      titulo: '¡Llegaste a la Corte de Ventas!',
      texto: `Sumaste ${miles(corte.puntos)} puntos en el año de Seminario.`,
    });
  }

  return lista;
}

/** Avance de la consultora en todos los programas. Es pura: recibe «hoy». */
export function programas(
  orders: ProgramOrder[],
  today: string,
  circuloBase: CirculoBase | null = null,
): Programas {
  const circulo = circuloRosa(orders, today, circuloBase);
  const estrella = consultoraEstrella(orders, today);
  const corte = corteVentas(orders, today);
  const pedidosPromo = vigentes(orders)
    .filter((o) => mesDe(o.pedidoEl) === mesDe(today) && (o.puntos ?? 0) >= PROMO_PUNTOS_PEDIDO)
    .map((o) => o.pedidoEl);
  return {
    circulo,
    estrella,
    corte,
    pedidosPromo,
    avisos: avisos(orders, today, circulo, estrella, corte, pedidosPromo),
    circuloBase,
  };
}

/** El aviso diario recuerda la racha cuando quedan esta cantidad de días o menos para fin de mes. */
export const DIAS_AVISO_CIRCULO = 5;
/** Ídem para Consultora Estrella, contando los días que quedan del trimestre. */
export const DIAS_AVISO_ESTRELLA = 7;

/**
 * Frases cortas para el aviso diario del teléfono (sin nombres: se ve con la pantalla bloqueada).
 * Solo cuando hay algo que hacer pronto: la racha en riesgo o el cierre del trimestre.
 */
export function recordatoriosDelDia(
  orders: ProgramOrder[],
  day: string,
  circuloBase: CirculoBase | null = null,
): string[] {
  const frases: string[] = [];
  const circulo = circuloRosa(orders, day, circuloBase);
  const dias = daysBetween(day, circulo.limite);
  if (!circulo.cumplidoEsteMes && circulo.racha > 0 && dias <= DIAS_AVISO_CIRCULO) {
    frases.push(
      dias === 0
        ? 'hoy es el último día para tu pedido con descuento del Círculo Rosa'
        : `quedan ${dias} ${dias === 1 ? 'día' : 'días'} para tu pedido con descuento del Círculo Rosa`,
    );
  }
  const estrella = consultoraEstrella(orders, day);
  if (estrella.siguiente && estrella.puntos > 0 && estrella.diasRestantes <= DIAS_AVISO_ESTRELLA) {
    frases.push(
      `te faltan ${miles(estrella.siguiente.faltan)} puntos para ${estrella.siguiente.nombre} antes del cierre del trimestre`,
    );
  }
  return frases;
}
