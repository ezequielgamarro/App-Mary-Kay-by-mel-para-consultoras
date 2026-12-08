import { supabaseSaleRepository } from './supabaseSaleRepository';

const mockRpc = jest.fn();
jest.mock('@/core/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => (mockRpc as (...a: unknown[]) => unknown)(...args) },
}));

beforeEach(() => jest.clearAllMocks());

describe('editar y eliminar ventas', () => {
  it('edita con update_sale y los nombres de la base', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    const r = await supabaseSaleRepository.update('s1', {
      clientId: 'c1',
      vendidaEl: '2026-11-01',
      venceEl: null,
      notas: null,
      items: [{ productId: 'p1', cantidad: 2, precioCentavos: 600000 }],
    });
    expect(r).toEqual({ ok: true, data: null });
    expect(mockRpc).toHaveBeenCalledWith('update_sale', {
      p_sale_id: 's1',
      p_client_id: 'c1',
      p_vendida_el: '2026-11-01',
      p_vence_el: null,
      p_notas: null,
      p_items: [{ product_id: 'p1', cantidad: 2, precio_centavos: 600000 }],
    });
  });

  it('elimina con delete_sale', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    expect(await supabaseSaleRepository.remove('s1')).toEqual({ ok: true, data: null });
    expect(mockRpc).toHaveBeenCalledWith('delete_sale', { p_sale_id: 's1' });
  });

  it('muestra el mensaje de la regla de negocio (BG007) y oculta lo técnico', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'BG007', message: 'El total no puede quedar por debajo de lo ya cobrado.' },
    });
    expect(await supabaseSaleRepository.remove('s1')).toEqual({
      ok: false,
      message: 'El total no puede quedar por debajo de lo ya cobrado.',
    });
    mockRpc.mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'denied' } });
    const r = await supabaseSaleRepository.remove('s1');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).not.toContain('denied');
  });
});
