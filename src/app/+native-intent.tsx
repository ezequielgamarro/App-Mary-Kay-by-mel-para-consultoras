import { redirectAuthCallback } from '@/features/auth/application/nativeIntent';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return redirectAuthCallback(path);
}
