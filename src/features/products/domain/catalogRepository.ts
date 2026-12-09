import type { RepoResult } from '@/core/data/repoResult';

import type { CatalogProduct } from './catalog';

/** Lectura del catálogo oficial: la app nunca lo modifica. */
export interface CatalogRepository {
  list(): Promise<RepoResult<CatalogProduct[]>>;
}
