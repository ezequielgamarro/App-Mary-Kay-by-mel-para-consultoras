import { useCallback } from 'react';

import { useLoad } from '@/core/data/useLoad';
import { supabaseSaleRepository } from '@/features/sales/data/supabaseSaleRepository';
import type { Sale } from '@/features/sales/domain/sale';
import type { SaleRepository } from '@/features/sales/domain/saleRepository';

import { supabaseClientRepository } from '../data/supabaseClientRepository';
import type { Client } from '../domain/client';
import type { ClientRepository } from '../domain/clientRepository';

type Repositories = { clients: ClientRepository; sales: SaleRepository };

const DEFAULT_REPOSITORIES: Repositories = {
  clients: supabaseClientRepository,
  sales: supabaseSaleRepository,
};

export type ClientAccount = {
  client: Client;
  /** Ventas de la clienta (activas y anuladas), de la más reciente a la más antigua. */
  sales: Sale[];
};

/** Ficha de una clienta con su cuenta corriente: sus ventas y lo que debe. */
export function useClientAccount(
  id: string | undefined,
  repositories: Repositories = DEFAULT_REPOSITORIES,
) {
  const load = useCallback(async () => {
    if (!id) return { ok: true as const, data: null };
    const [client, sales] = await Promise.all([
      repositories.clients.get(id),
      repositories.sales.list(),
    ]);
    if (!client.ok) return client;
    if (!sales.ok) return sales;
    if (client.data === null) return { ok: true as const, data: null };
    return {
      ok: true as const,
      data: { client: client.data, sales: sales.data.filter((sale) => sale.clientId === id) },
    };
  }, [id, repositories]);
  return useLoad<ClientAccount | null>(load, id ? `client-account:${id}` : undefined);
}
