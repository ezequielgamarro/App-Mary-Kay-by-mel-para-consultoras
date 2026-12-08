import { useRouter } from 'expo-router';

import { formatArs } from '@/core/money/formatArs';
import { AppListItem } from '@/design-system';

import type { Debtor } from '../domain/debtors';

/** Fila de una clienta con saldo: abre su ficha. Vencidas en color de error. */
export function DebtorRow({ debtor }: { debtor: Debtor }) {
  const router = useRouter();
  return (
    <AppListItem
      title={debtor.nombre}
      supporting={debtor.nota}
      supportingColor={debtor.vencida ? 'error' : 'onSurfaceVariant'}
      trailing={formatArs(debtor.saldoCentavos)}
      trailingColor={debtor.vencida ? 'error' : 'onSurface'}
      onPress={() => router.push(`/clientas/${debtor.clientId}`)}
    />
  );
}
