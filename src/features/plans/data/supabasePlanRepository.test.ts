import { supabasePlanRepository } from './supabasePlanRepository';

const mockRpc = jest.fn();
jest.mock('@/core/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => mockRpc(...args) },
}));

// PostgREST elige la función por los nombres de sus parámetros: si uno opcional se manda como
// `undefined`, desaparece del JSON y la llamada no encuentra la función. Tienen que ir en null.
describe('supabasePlanRepository: los parámetros opcionales viajan como null', () => {
  beforeEach(() => mockRpc.mockResolvedValue({ data: [], error: null }));
  afterEach(() => mockRpc.mockReset());

  it('«Ya transferí» sin foto ni nota', async () => {
    await supabasePlanRepository.submitRequest({
      plan: 'pro',
      periodo: 'mes',
      comprobantePath: null,
      nota: null,
    });
    expect(mockRpc).toHaveBeenCalledWith('submit_payment_request', {
      p_plan: 'pro',
      p_periodo: 'mes',
      p_comprobante_path: null,
      p_nota: null,
    });
  });

  it('la lista «Todos» del panel', async () => {
    await supabasePlanRepository.adminRequests(null);
    expect(mockRpc).toHaveBeenCalledWith('admin_payment_requests', { p_estado: null });
  });

  it('rechazar sin días ni motivo', async () => {
    await supabasePlanRepository.resolve('r1', false, null, null);
    expect(mockRpc).toHaveBeenCalledWith('admin_resolve_payment', {
      p_id: 'r1',
      p_aprobar: false,
      p_dias: null,
      p_motivo: null,
    });
  });

  it('un aviso ya pendiente devuelve el mensaje claro', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { hint: 'PAGO_PENDIENTE' } });
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const result = await supabasePlanRepository.submitRequest({
      plan: 'pro',
      periodo: 'anio',
      comprobantePath: null,
      nota: null,
    });
    expect(result).toEqual({ ok: false, message: 'Ya tenés un aviso de pago esperando revisión.' });
  });
});
