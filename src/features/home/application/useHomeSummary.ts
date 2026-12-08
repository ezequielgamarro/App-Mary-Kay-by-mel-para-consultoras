import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';
import { todayIso } from '@/core/date/dates';
import { supabaseGoalRepository } from '@/features/goals/data/supabaseGoalRepository';
import { monthStart } from '@/features/goals/domain/goal';
import type { GoalRepository } from '@/features/goals/domain/goalRepository';

import { supabaseHomeSummaryRepository } from '../data/supabaseHomeSummaryRepository';
import { summaryFromTotals, type HomeSummary } from '../domain/homeSummary';
import type { HomeSummaryRepository } from '../domain/homeSummaryRepository';

type Repositories = {
  summary: HomeSummaryRepository;
  goals: GoalRepository;
};

const DEFAULT_REPOSITORIES: Repositories = {
  summary: supabaseHomeSummaryRepository,
  goals: supabaseGoalRepository,
};

/** Cifras reales del inicio: los totales se calculan en la base, sin el tope de 1000 filas. */
export function useHomeSummary(
  repositories: Repositories = DEFAULT_REPOSITORIES,
  today: () => string = todayIso,
) {
  const load = useCallback(async () => {
    const now = today();
    const [totals, goal] = await Promise.all([
      repositories.summary.totals(now),
      repositories.goals.get(monthStart(now)),
    ]);
    if (!totals.ok) return totals;
    if (!goal.ok) return goal;
    return { ok: true as const, data: summaryFromTotals(totals.data, now, goal.data) };
  }, [repositories, today]);
  return useLoad<HomeSummary>(load, 'home');
}
