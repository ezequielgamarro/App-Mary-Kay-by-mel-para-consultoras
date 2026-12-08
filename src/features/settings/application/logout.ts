import { signOut } from '@/core/auth/actions';

import { expoNoticeScheduler } from '../data/expoNoticeScheduler';
import type { NoticeScheduler } from '../domain/noticeScheduler';

/** Cierra la sesión y deja de avisar: los avisos llevan datos de la usuaria. */
export async function performLogout(
  scheduler: Pick<NoticeScheduler, 'cancelAll'>,
  signOutFn: () => Promise<void>,
): Promise<void> {
  await scheduler.cancelAll();
  await signOutFn();
}

export const defaultLogout = () => performLogout(expoNoticeScheduler, signOut);
