/** «12.500 puntos» (con separador de miles es-AR y singular/plural). */
export function formatPoints(points: number): string {
  return `${points.toLocaleString('es-AR')} ${points === 1 ? 'punto' : 'puntos'}`;
}
