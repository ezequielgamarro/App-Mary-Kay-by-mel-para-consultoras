import type { Sale, SaleDetail } from '@/features/sales/domain/sale';

import { fetchOwedSaleDetails } from './useOwedSaleDetails';

jest.mock('@/features/sales/data/supabaseSaleRepository', () => ({ supabaseSaleRepository: {} }));
const sale = (id: string, saldo: number, estado: Sale['estado'] = 'activa'): Sale => ({
  id,
  clientId: 'c1',
  clientName: 'Marta',
  vendidaEl: '2026-11-01',
  venceEl: null,
  notas: null,
  estado,
  totalCentavos: 1000,
  pagadoCentavos: 1000 - saldo,
  saldoCentavos: saldo,
  createdAt: '',
});

describe('fetchOwedSaleDetails', () => {
  it('pide solo el detalle de las ventas activas con saldo', async () => {
    const get = jest.fn(async (id: string) => ({
      ok: true as const,
      data: { ...sale(id, 500), items: [], payments: [] } as SaleDetail,
    }));
    const result = await fetchOwedSaleDetails({ get }, [
      sale('a', 500),
      sale('b', 0),
      sale('c', 500, 'anulada'),
    ]);
    expect(get.mock.calls.map((c) => c[0])).toEqual(['a']);
    expect(result).toEqual({ ok: true, data: [expect.objectContaining({ id: 'a' })] });
  });

  it('devuelve el error si alguna venta falla', async () => {
    const get = jest.fn(async () => ({ ok: false as const, message: 'Sin conexión.' }));
    expect(await fetchOwedSaleDetails({ get }, [sale('a', 500)])).toEqual({
      ok: false,
      message: 'Sin conexión.',
    });
  });
});
