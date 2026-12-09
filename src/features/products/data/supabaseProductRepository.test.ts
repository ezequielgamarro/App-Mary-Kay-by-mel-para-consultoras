import { supabaseProductRepository } from './supabaseProductRepository';

const mockInsert = jest.fn();
const mockFrom = jest.fn(() => ({ insert: mockInsert }));
jest.mock('@/core/supabase/client', () => ({
  supabase: { from: (...args: unknown[]) => (mockFrom as (...a: unknown[]) => unknown)(...args) },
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
