import { supabaseProductRepository } from './supabaseProductRepository';

const mockInsert = jest.fn();
const mockFrom = jest.fn(() => ({ insert: mockInsert }));
const mockRpc = jest.fn();
jest.mock('@/core/supabase/client', () => ({
  supabase: {
    from: (...args: unknown[]) => (mockFrom as (...a: unknown[]) => unknown)(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

const input = {
  nombre: 'Crema',
  codigo: null,
  costoCentavos: 100,
  precioCentavos: 200,
  stock: 1,
  stockMinimo: 0,
  imagenPath: null,
};

beforeEach(() => jest.clearAllMocks());

describe('createMany', () => {
  it('inserta todas las filas en una sola llamada, sin user_id', async () => {
    mockInsert.mockResolvedValue({ error: null });
    const r = await supabaseProductRepository.createMany([input, { ...input, nombre: 'Labial' }]);
    expect(r).toEqual({ ok: true, data: 2 });
    expect(mockFrom).toHaveBeenCalledTimes(1);
    const rows = mockInsert.mock.calls[0][0];
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ nombre: 'Crema', costo_centavos: 100 });
    expect(rows[0]).not.toHaveProperty('user_id');
  });
  it('no llama a la base con una lista vacía', async () => {
    expect(await supabaseProductRepository.createMany([])).toEqual({ ok: true, data: 0 });
    expect(mockFrom).not.toHaveBeenCalled();
  });
  it('devuelve un mensaje amable si falla', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockInsert.mockResolvedValue({ error: { code: '23505' } });
    const r = await supabaseProductRepository.createMany([input]);
    expect(r).toEqual({
      ok: false,
      message: 'Ya tenés un producto con ese código o ya lo elegiste del catálogo.',
    });
  });
});

describe('lotes de stock', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));

  it('addStock llama al RPC con el descuento elegido', async () => {
    mockRpc.mockResolvedValue({ error: null });
    const r = await supabaseProductRepository.addStock('p1', 3, { descuentoPct: 35 });
    expect(r).toEqual({ ok: true, data: null });
    expect(mockRpc).toHaveBeenCalledWith('add_stock', {
      p_product_id: 'p1',
      p_cantidad: 3,
      p_descuento: 35,
    });
  });

  it('addStock con costo escrito manda p_costo_centavos y no el descuento', async () => {
    mockRpc.mockResolvedValue({ error: null });
    await supabaseProductRepository.addStock('p1', 2, { costoCentavos: 2_000_000 });
    expect(mockRpc).toHaveBeenCalledWith('add_stock', {
      p_product_id: 'p1',
      p_cantidad: 2,
      p_costo_centavos: 2_000_000,
    });
  });

  it('setLotCost llama al RPC de corrección', async () => {
    mockRpc.mockResolvedValue({ error: null });
    await supabaseProductRepository.setLotCost('l1', { descuentoPct: 25 });
    expect(mockRpc).toHaveBeenCalledWith('set_lot_cost', { p_lot_id: 'l1', p_descuento: 25 });
  });

  it('muestra el mensaje de la base cuando el código empieza con BS', async () => {
    mockRpc.mockResolvedValue({ error: { code: 'BS002', message: 'La cantidad no es válida.' } });
    const r = await supabaseProductRepository.addStock('p1', 0, { descuentoPct: 0 });
    expect(r).toEqual({ ok: false, message: 'La cantidad no es válida.' });
  });

  it('con otros errores muestra el mensaje genérico', async () => {
    mockRpc.mockResolvedValue({ error: { code: '500', message: 'boom' } });
    const r = await supabaseProductRepository.setLotCost('l1', { descuentoPct: 0 });
    expect(r).toMatchObject({ ok: false, message: expect.stringContaining('No pudimos') });
  });

  it('listLots trae solo los lotes con unidades, del más viejo al más nuevo', async () => {
    const order = jest.fn().mockReturnValue({
      returns: jest.fn().mockResolvedValue({
        data: [
          {
            id: 'l1',
            product_id: 'p1',
            order_id: null,
            origen: 'inicial',
            cantidad: 3,
            restante: 2,
            costo_centavos: 2_450_000,
            descuento_pct: 30,
            created_at: '2026-11-01T10:00:00Z',
          },
        ],
        error: null,
      }),
    });
    const gt = jest.fn().mockReturnValue({ order });
    const eq = jest.fn().mockReturnValue({ gt });
    mockFrom.mockReturnValueOnce({ select: () => ({ eq }) } as never);
    const r = await supabaseProductRepository.listLots('p1');
    expect(eq).toHaveBeenCalledWith('product_id', 'p1');
    expect(gt).toHaveBeenCalledWith('restante', 0);
    expect(order).toHaveBeenCalledWith('created_at', { ascending: true });
    // 30 % no es un tramo de la empresa: queda como «sin descuento anotado».
    expect(r).toMatchObject({ ok: true, data: [{ id: 'l1', restante: 2, descuentoPct: null }] });
  });
});
