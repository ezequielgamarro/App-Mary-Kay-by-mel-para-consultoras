import type { RepoResult } from '@/core/data/repoResult';

import type { HomeTotals } from './homeSummary';

/** Totales del inicio. `today` es «hoy» en Argentina (AAAA-MM-DD) y define el mes. */
export interface HomeSummaryRepository {
  totals(today: string): Promise<RepoResult<HomeTotals>>;
}
