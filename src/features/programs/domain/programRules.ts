/**
 * Reglas de los programas de reconocimiento, tomadas de los documentos oficiales de diciembre 2026
 * (Orden de Compra, revista Aplausos, tablas de Consultora Estrella y guía de Cortes).
 * La empresa las cambia de vez en cuando: si cambian, se actualizan acá y en el Manual.
 */

/** Círculo Rosa: pedidos con descuento en meses seguidos. */
export const CIRCULO_ROSA = {
  /** Meses seguidos con un pedido con descuento para entrar. */
  mesesParaEntrar: 3,
  /** Premio de cada mes seguido. */
  hitos: [
    { mes: 3, premio: 'regalo de bienvenida al Círculo Rosa' },
    { mes: 6, premio: 'un set especial a precio preferencial' },
    { mes: 8, premio: 'un accesorio a elección' },
    { mes: 10, premio: 'otro set especial a precio preferencial' },
    { mes: 12, premio: 'el regalo de aniversario' },
  ],
  /** Descuento mínimo del pedido del mes para las promociones Silver y Gold. */
  silverDesde: 35,
  goldDesde: 40,
} as const;

/** Consultora Estrella: puntos sumados en el trimestre calendario. */
export const CONSULTORA_ESTRELLA = {
  niveles: [
    { nombre: 'Zafiro', desde: 3600 },
    { nombre: 'Rubí', desde: 4800 },
    { nombre: 'Diamante', desde: 6000 },
    { nombre: 'Esmeralda', desde: 7200 },
  ],
} as const;

/** Corte de Ventas Personales del Seminario. */
export const CORTE_VENTAS = {
  meta: 50_000,
  topePorMes: 10_000,
  /**
   * Mes en que empieza el año de Seminario (1 = enero). Sin confirmar en los documentos:
   * se toma julio, como en años anteriores. Si la directora confirma otro, se cambia acá.
   */
  inicioAnio: 7,
} as const;

/** Un solo pedido con estos puntos habilita las promociones extra del mes. */
export const PROMO_PUNTOS_PEDIDO = 900;
