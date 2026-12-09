import type { RepoResult } from '@/core/data/repoResult';

import type { CirculoBase } from './programs';

/** Contrato para leer y guardar «en qué mes del Círculo Rosa voy» (viene del perfil). */
export interface CirculoBaseRepository {
  /** null si la consultora nunca lo anotó: se cuenta solo con sus pedidos. */
  get(): Promise<RepoResult<CirculoBase | null>>;
  /** Anota el mes en que está hoy (1 en adelante); null vuelve a contar desde los pedidos. */
  set(mes: number | null): Promise<RepoResult<null>>;
}
